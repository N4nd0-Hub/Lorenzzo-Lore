"use strict";

/* Escrivaninha: edita os capítulos guardados no Supabase.
   Cada alteração é salva sozinha e aparece na hora para quem está com o livro aberto. */

const SUPABASE_URL = "https://spjzctkcuccnmpmevdfk.supabase.co";
const SUPABASE_KEY = "sb_publishable_QCCzRhL4Xd8inW7l4Z1alw_iRODSWvE";
const CHAVE_LOCAL = "lourenzzo-escritor";

const $ = id => document.getElementById(id);
const banco = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

let chave = null;
let capitulos = [];
let atualId = null;
let pendente = null;     // timer do salvamento
let salvando = false;
let sujo = false;        // há texto não salvo
let ultimoSalvo = new Map();
const aoAbrir = [];        // outras abas registram o que fazer ao entrar
const antesDeSair = [];    // salvamentos pendentes das outras abas

function romano(n) {
  let r = "";
  for (const [v, l] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])
    while (n >= v) { r += l; n -= v; }
  return r;
}
function lerChave() { try { return localStorage.getItem(CHAVE_LOCAL) || sessionStorage.getItem(CHAVE_LOCAL); } catch { return null; } }
function gravarChave(c, lembrar) {
  try {
    localStorage.removeItem(CHAVE_LOCAL); sessionStorage.removeItem(CHAVE_LOCAL);
    if (c) (lembrar ? localStorage : sessionStorage).setItem(CHAVE_LOCAL, c);
  } catch {}
}
function estado(texto, tipo = "") {
  $("estado").textContent = texto;
  $("estado").dataset.tipo = tipo;
}
function erroAmigavel(e) {
  const m = String(e?.message || e || "");
  if (/senha incorreta/i.test(m)) return "senha incorreta";
  if (/fetch|network|Failed/i.test(m)) return "sem conexão";
  return m || "erro desconhecido";
}

/* ---------- Entrada ---------- */
async function verificar(c) {
  const { data, error } = await banco.rpc("verificar_chave", { chave: c });
  if (error) throw error;
  return data === true;
}
$("form-entrar").addEventListener("submit", async e => {
  e.preventDefault();
  const c = $("senha").value;
  $("erro-entrar").hidden = true;
  const botao = e.submitter || $("form-entrar").querySelector("button");
  botao.disabled = true; botao.textContent = "Conferindo…";
  try {
    if (!(await verificar(c))) throw new Error("senha incorreta");
    chave = c;
    gravarChave(c, $("lembrar").checked);
    await abrirMesa();
  } catch (err) {
    $("erro-entrar").textContent = erroAmigavel(err) === "senha incorreta" ? "Senha incorreta." : "Não foi possível entrar: " + erroAmigavel(err) + ".";
    $("erro-entrar").hidden = false;
  } finally {
    botao.disabled = false; botao.textContent = "Entrar";
  }
});
$("sair").addEventListener("click", async () => {
  await salvarAgora();
  for (const f of antesDeSair) await f();
  gravarChave(null);
  location.reload();
});

/* ---------- Capítulos ---------- */
async function carregar() {
  const { data, error } = await banco.from("capitulos").select("id, ordem, titulo, texto, atualizado").order("ordem");
  if (error) throw error;
  capitulos = data;
  for (const c of data) if (!ultimoSalvo.has(c.id)) ultimoSalvo.set(c.id, c.titulo + "\u0000" + c.texto);
}
function capAtual() { return capitulos.find(c => c.id === atualId); }

function desenharLista() {
  const ol = $("lista");
  ol.replaceChildren(...capitulos.map((c, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = c.id === atualId ? "ativo" : "";
    b.innerHTML = `<span class="rom">${romano(i + 1)}</span><span class="nome"></span>`;
    b.querySelector(".nome").textContent = c.titulo || "Sem título";
    b.addEventListener("click", () => escolher(c.id));
    li.append(b);
    return li;
  }));
  const i = capitulos.findIndex(c => c.id === atualId);
  $("subir").disabled = i <= 0;
  $("descer").disabled = i < 0 || i >= capitulos.length - 1;
  $("apagar").disabled = i < 0;
  $("acoes").hidden = i < 0;
}

async function escolher(id) {
  await salvarAgora();
  atualId = id;
  const c = capAtual();
  const i = capitulos.indexOf(c);
  $("folha").hidden = !c;
  if (c) {
    $("num").textContent = "Capítulo " + romano(i + 1);
    $("titulo").value = c.titulo;
    $("texto").value = c.texto;
    contar();
  }
  desenharLista();
  try { localStorage.setItem("lourenzzo-ultimo-cap", id); } catch {}
}

function contar() {
  const t = $("texto").value;
  const palavras = (t.match(/\S+/g) || []).length;
  const pars = t.split(/\n+/).filter(l => l.trim()).length;
  $("contagem").textContent = `${palavras} palavra${palavras === 1 ? "" : "s"} · ${pars} parágrafo${pars === 1 ? "" : "s"}`;
}

/* ---------- Salvamento automático ---------- */
function agendar() {
  sujo = true;
  estado("Escrevendo…", "escrevendo");
  clearTimeout(pendente);
  pendente = setTimeout(salvarAgora, 700);
}
async function salvarAgora() {
  clearTimeout(pendente); pendente = null;
  const c = capAtual();
  if (!c || !sujo) return;
  if (salvando) { pendente = setTimeout(salvarAgora, 300); return; }
  const titulo = $("titulo").value.trim(), texto = $("texto").value;
  sujo = false; salvando = true;
  estado("Salvando…", "salvando");
  try {
    const { error } = await banco.rpc("salvar_capitulo", { chave, p_id: c.id, p_titulo: titulo, p_texto: texto });
    if (error) throw error;
    c.titulo = titulo; c.texto = texto;
    ultimoSalvo.set(c.id, titulo + "\u0000" + texto);
    const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (!sujo) estado(`Salvo às ${hora} · já está no livro`, "salvo");
    desenharLista();
  } catch (err) {
    sujo = true;
    if (erroAmigavel(err) === "senha incorreta") {
      estado("A senha mudou. Entre de novo.", "erro");
      gravarChave(null);
      setTimeout(() => location.reload(), 2500);
    } else {
      estado("Não salvou (" + erroAmigavel(err) + "). Tentando de novo…", "erro");
      pendente = setTimeout(salvarAgora, 3000);
    }
  } finally {
    salvando = false;
  }
}
$("titulo").addEventListener("input", agendar);
$("texto").addEventListener("input", () => { contar(); agendar(); });
$("titulo").addEventListener("blur", salvarAgora);
$("texto").addEventListener("blur", salvarAgora);
addEventListener("beforeunload", e => {
  if (sujo || salvando) { salvarAgora(); e.preventDefault(); e.returnValue = ""; }
});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); sujo = true; salvarAgora(); }
});

$("fala").addEventListener("click", () => {
  const t = $("texto"), a = t.selectionStart, b = t.selectionEnd;
  const antes = t.value.slice(0, a);
  const insercao = (antes && !antes.endsWith("\n") ? "\n" : "") + "— ";
  t.setRangeText(insercao, a, b, "end");
  t.focus();
  contar(); agendar();
});

/* ---------- Criar, mover, apagar ---------- */
async function rpc(nome, args) {
  const { data, error } = await banco.rpc(nome, { chave, ...args });
  if (error) throw error;
  return data;
}
$("novo").addEventListener("click", async () => {
  await salvarAgora();
  estado("Criando capítulo…", "salvando");
  try {
    const id = await rpc("criar_capitulo", { p_titulo: "" });
    await carregar();
    await escolher(id);
    $("titulo").focus();
    estado("Capítulo criado. Dê um título a ele.", "salvo");
  } catch (err) { estado("Não foi possível criar: " + erroAmigavel(err), "erro"); }
});
async function mover(direcao) {
  await salvarAgora();
  try {
    await rpc("mover_capitulo", { p_id: atualId, direcao });
    await carregar();
    await escolher(atualId);
    estado("Ordem atualizada.", "salvo");
  } catch (err) { estado("Não foi possível mover: " + erroAmigavel(err), "erro"); }
}
$("subir").addEventListener("click", () => mover(-1));
$("descer").addEventListener("click", () => mover(1));
$("apagar").addEventListener("click", async () => {
  const c = capAtual();
  if (!c) return;
  const nome = c.titulo || "Sem título";
  if (!confirm(`Apagar o capítulo "${nome}"? Isso não pode ser desfeito.\n\nDica: antes, use "Baixar este capítulo" em Mais opções para guardar uma cópia.`)) return;
  try {
    clearTimeout(pendente); sujo = false;
    await rpc("apagar_capitulo", { p_id: c.id });
    await carregar();
    await escolher(capitulos[0]?.id ?? null);
    estado(`"${nome}" foi apagado.`, "salvo");
  } catch (err) { estado("Não foi possível apagar: " + erroAmigavel(err), "erro"); }
});

/* ---------- Baixar e senha ---------- */
function baixar(nome, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const nomeArquivo = (i, t) => String(i + 1).padStart(2, "0") + "-" + (t || "sem-titulo").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".txt";
$("baixar-um").addEventListener("click", async () => {
  await salvarAgora();
  const c = capAtual(); if (!c) return;
  const i = capitulos.indexOf(c);
  baixar(nomeArquivo(i, c.titulo), `Lourenzzo\n${c.titulo}\n\n${c.texto.split(/\n+/).join("\n\n")}\n`);
});
$("baixar-todos").addEventListener("click", async () => {
  await salvarAgora();
  const todo = capitulos.map((c, i) => `CAPÍTULO ${romano(i + 1)} · ${c.titulo}\n\n${c.texto.split(/\n+/).join("\n\n")}`).join("\n\n\n");
  baixar("o-marcado-pela-penitencia.txt", `O Marcado pela Penitência\n\n\n${todo}\n`);
});
$("form-senha").addEventListener("submit", async e => {
  e.preventDefault();
  const nova = $("senha-nova").value;
  try {
    await rpc("trocar_chave", { nova });
    chave = nova;
    gravarChave(nova, !!localStorage.getItem(CHAVE_LOCAL));
    $("senha-nova").value = "";
    $("msg-senha").textContent = "Senha trocada.";
  } catch (err) { $("msg-senha").textContent = "Não foi possível trocar: " + erroAmigavel(err) + "."; }
});

/* ---------- Mudanças vindas de outro aparelho ---------- */
function ouvirMudancas() {
  banco.channel("escrivaninha")
    .on("postgres_changes", { event: "*", schema: "public", table: "capitulos" }, async () => {
      if (sujo || salvando) return;
      const antes = capAtual();
      await carregar();
      const agora = capAtual();
      if (agora && antes && (agora.texto !== $("texto").value || agora.titulo !== $("titulo").value.trim()) && document.activeElement !== $("texto")) {
        $("titulo").value = agora.titulo; $("texto").value = agora.texto; contar();
      }
      if (!agora) await escolher(capitulos[0]?.id ?? null);
      else desenharLista();
    })
    .subscribe();
}

async function abrirMesa() {
  await carregar();
  $("entrada").hidden = true;
  $("mesa").hidden = false;
  let ultimo = null;
  try { ultimo = localStorage.getItem("lourenzzo-ultimo-cap"); } catch {}
  await escolher(capitulos.some(c => c.id === ultimo) ? ultimo : capitulos[0]?.id ?? null);
  estado("Pronto. O que você escrever aparece na hora no livro.", "salvo");
  ouvirMudancas();
  for (const f of aoAbrir) { try { await f(); } catch (e) { console.error(e); } }
}

(async () => {
  const salva = lerChave();
  if (!salva) { $("senha").focus(); return; }
  try {
    if (await verificar(salva)) { chave = salva; await abrirMesa(); return; }
    gravarChave(null);
  } catch {}
  $("senha").focus();
})();

/* ---------- Abas ---------- */
document.querySelectorAll(".abas [role=tab]").forEach(aba => aba.addEventListener("click", async () => {
  await salvarAgora();
  for (const f of antesDeSair) await f();
  document.querySelectorAll(".abas [role=tab]").forEach(a => {
    const sel = a === aba;
    a.setAttribute("aria-selected", String(sel));
    $(a.getAttribute("aria-controls")).hidden = !sel;
  });
  try { localStorage.setItem("lourenzzo-aba", aba.id); } catch {}
  document.dispatchEvent(new CustomEvent("aba", { detail: aba.id }));
}));
aoAbrir.push(() => { let a = null; try { a = localStorage.getItem("lourenzzo-aba"); } catch {} if (a && $(a)) $(a).click(); });

/* ---------- Ligar trecho a uma anotação ---------- */
function preencherLigar(lista) {
  const sel = $("ligar-sel");
  sel.replaceChildren(new Option("✠ Ligar a uma anotação…", ""), ...lista.map(a => new Option(a.titulo || "Sem título", a.titulo || "")));
}
$("ligar-sel").addEventListener("change", () => {
  const alvo = $("ligar-sel").value;
  $("ligar-sel").value = "";
  if (!alvo) return;
  const t = $("texto"), a = t.selectionStart, b = t.selectionEnd;
  const trecho = t.value.slice(a, b).trim();
  if (!trecho) { estado("Selecione primeiro a palavra ou o trecho do capítulo que vai levar à anotação.", "erro"); t.focus(); return; }
  const marca = trecho === alvo ? `[[${trecho}]]` : `[[${trecho}|${alvo}]]`;
  t.setRangeText(marca, a, b, "end");
  t.focus();
  contar(); agendar();
});

/* ---------- Negrito, itálico, sublinhado, riscado ---------- */
function formatar(area, marca) {
  const a = area.selectionStart, b = area.selectionEnd, v = area.value;
  let sel = v.slice(a, b);
  // não leva espaços das pontas para dentro da marcação
  const ini = sel.match(/^\s*/)[0], fim = sel.match(/\s*$/)[0];
  sel = sel.slice(ini.length, sel.length - fim.length);
  const p0 = a + ini.length, p1 = b - fim.length;
  const antes = v.slice(Math.max(0, p0 - marca.length), p0);
  const depois = v.slice(p1, p1 + marca.length);
  const vizinhoAsterisco = marca === "*" && (v[p0 - 2] === "*" || v[p1 + 1] === "*");
  if (sel && antes === marca && depois === marca && !vizinhoAsterisco) {
    // já estava marcado: desfaz
    area.setRangeText(sel, p0 - marca.length, p1 + marca.length, "select");
  } else if (sel) {
    area.setRangeText(ini + marca + sel + marca + fim, a, b);
    area.setSelectionRange(p0 + marca.length, p0 + marca.length + sel.length);
  } else {
    area.setRangeText(marca + marca, a, b);
    area.setSelectionRange(a + marca.length, a + marca.length);
  }
  area.focus();
  area.dispatchEvent(new Event("input", { bubbles: true }));
}
document.querySelectorAll("[data-fmt]").forEach(b => {
  b.addEventListener("mousedown", e => e.preventDefault()); // mantém a seleção no texto
  b.addEventListener("click", () => formatar($(b.dataset.alvo), b.dataset.fmt));
});
for (const id of ["texto", "d-texto"]) {
  $(id)?.addEventListener("keydown", e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const marca = { b: "**", i: "*", u: "__" }[e.key.toLowerCase()];
    if (marca) { e.preventDefault(); formatar(e.target, marca); }
  });
}
