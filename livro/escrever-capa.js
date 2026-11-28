"use strict";

/* Escrivaninha · aba Capa e abertura: textos da capa, folha de rosto, oração, seção de anotações e última página. */
(() => {
  const $ = id => document.getElementById(id);
  const campos = [...document.querySelectorAll("#capa-form [data-k]")];
  let dados = {}, timer = null, sujo = false, ocupado = false;

  async function carregar() {
    const { data, error } = await banco.from("livro").select("dados").maybeSingle();
    if (error) throw error;
    dados = { ...(data?.dados || {}) };
    for (const c of campos) if (document.activeElement !== c) c.value = dados[c.dataset.k] ?? "";
  }
  async function salvar() {
    clearTimeout(timer); timer = null;
    if (!sujo) return;
    if (ocupado) { timer = setTimeout(salvar, 300); return; }
    sujo = false; ocupado = true;
    estado("Salvando…", "salvando");
    try {
      const { error } = await banco.rpc("salvar_livro", { chave, p_dados: dados });
      if (error) throw error;
      const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      if (!sujo) estado(`Salvo às ${hora} · já está no livro`, "salvo");
    } catch (err) {
      sujo = true;
      estado("Não salvou (" + erroAmigavel(err) + "). Tentando de novo…", "erro");
      timer = setTimeout(salvar, 3000);
    } finally { ocupado = false; }
  }
  for (const c of campos) c.addEventListener("input", () => {
    dados[c.dataset.k] = c.value;
    sujo = true; estado("Escrevendo…", "escrevendo");
    clearTimeout(timer); timer = setTimeout(salvar, 700);
  });
  $("capa-form").addEventListener("submit", e => e.preventDefault());
  antesDeSair.push(salvar);
  aoAbrir.unshift(async () => {
    await carregar();
    banco.channel("escrivaninha-capa")
      .on("postgres_changes", { event: "*", schema: "public", table: "livro" }, () => { if (!sujo && !ocupado) carregar(); })
      .subscribe();
  });
})();
