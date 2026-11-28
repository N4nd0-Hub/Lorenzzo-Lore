"use strict";

/* Escrivaninha · aba Anotações
   Editor visual da página do diário: os itens são arrastados, girados e
   redimensionados direto na página, e o texto se rearruma em volta na hora. */

(() => {
  const FUNCAO_IMG = SUPABASE_URL + "/functions/v1/enviar-imagem";
  const CORES = {
    bilhete: [["amarelo", "Amarelo"], ["branco", "Branco"], ["rosa", "Rosa"], ["azul", "Azul"]],
    carimbo: [["amarelo", "Vermelho"], ["azul", "Azul"]],
  };
  const PADROES = { bilhete: "Escreva aqui…", carimbo: "Sessão 1" };

  let lista = [];
  let atual = null;        // anotação aberta (cópia editável)
  let pagina = 0;          // página da anotação na tela
  let selecionado = null;  // id do item selecionado
  let timer = null, sujo = false, salvandoD = false;
  let novoTipo = null, trocarId = null;
  let medidas = { W: 400, H: 590, fs: 17 };

  const $ = id => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2, 10);

  /* ---------- carregar e listar ---------- */
  async function carregarD() {
    const { data, error } = await banco.from("anotacoes").select("id, ordem, titulo, tipo, subtitulo, texto, imagens").order("ordem");
    if (error) throw error;
    lista = data.map(a => ({ ...a, itens: (a.imagens || []).map(Diario.normalizar) }));
    preencherLigar(lista);
  }
  function desenharListaD() {
    $("d-lista").replaceChildren(...lista.map(a => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button";
      b.className = a.id === atual?.id ? "ativo" : "";
      b.innerHTML = `<span class="rom"></span><span class="nome"></span>`;
      b.querySelector(".rom").textContent = (Diario.TIPOS[a.tipo] || "").slice(0, 3);
      b.querySelector(".nome").textContent = a.titulo || "Sem título";
      b.addEventListener("click", () => escolherD(a.id));
      li.append(b);
      return li;
    }));
    const i = lista.findIndex(a => a.id === atual?.id);
    $("d-subir").disabled = i <= 0;
    $("d-descer").disabled = i < 0 || i >= lista.length - 1;
    $("d-acoes").hidden = i < 0;
    $("d-mesa").hidden = i < 0;
    document.querySelector(".d-lado").hidden = i < 0;
  }
  async function escolherD(id) {
    await salvarD();
    const a = lista.find(x => x.id === id);
    atual = a ? structuredClone(a) : null;
    pagina = 0; selecionado = null;
    if (atual) {
      $("d-titulo").value = atual.titulo;
      $("d-tipo").value = atual.tipo || "jornada";
      $("d-sub").value = atual.subtitulo;
      $("d-texto").value = atual.texto;
    }
    desenharListaD();
    render();
    try { localStorage.setItem("lourenzzo-ultima-anot", id || ""); } catch {}
  }

  /* ---------- página ---------- */
  function medir() {
    const palco = $("d-palco");
    const moldura = innerWidth <= 760 ? 2 * (14 + 12) + 24 : 2 * (30 + 26) + 24;
    const largura = Math.max(240, Math.min(palco.clientWidth - moldura, 560));
    const W = Math.round(largura), H = Math.round(W / .68);
    medidas = { W, H, fs: W * .0437 };
    $("d-papel").style.width = W + "px";
    $("d-papel").style.height = H + "px";
  }
  let paginas = [];
  function render() {
    if (!atual) { $("d-pagina").innerHTML = ""; return; }
    const { W, H, fs } = medidas;
    paginas = Diario.diagramar(atual, W, H, fs);
    pagina = Math.min(pagina, paginas.length - 1);
    $("d-pagina").innerHTML = Diario.htmlPagina(paginas[pagina], W, H, true);
    $("d-pag-num").textContent = `Página ${pagina + 1} de ${paginas.length}`;
    $("d-pag-ant").disabled = pagina <= 0;
    if (selecionado) $("d-pagina").querySelector(`.di[data-id="${CSS.escape(selecionado)}"]`)?.classList.add("sel");
    painelItem();
  }
  let quadro = 0;
  const renderLogo = () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(render); };

  /* ---------- painel do item ---------- */
  const itemSel = () => atual?.itens.find(i => i.id === selecionado) || null;
  function painelItem() {
    const it = itemSel();
    $("d-item").hidden = !it;
    if (!it) return;
    const imagem = Diario.ITENS[it.tipo].imagem;
    $("d-item-tipo").textContent = Diario.ITENS[it.tipo].nome;
    $("d-leg-rot").hidden = !imagem;
    $("d-txt-rot").hidden = imagem;
    $("d-trocar-img").hidden = !imagem;
    $("d-cor-rot").hidden = !CORES[it.tipo];
    if (CORES[it.tipo]) {
      $("d-cor").replaceChildren(...CORES[it.tipo].map(([v, n]) => new Option(n, v)));
      $("d-cor").value = it.cor;
    }
    if (document.activeElement !== $("d-leg")) $("d-leg").value = it.legenda;
    if (document.activeElement !== $("d-txt")) $("d-txt").value = it.texto;
    $("d-contorno").value = it.contorno;
    $("d-tam").value = Math.round(it.w * 100);
    $("d-giro").value = Math.round(it.giro);
    const n = Math.max(paginas.length, it.pag + 1) + 1;
    $("d-pag").replaceChildren(...Array.from({ length: n }, (_, k) => new Option(`Página ${k + 1}${k === n - 1 ? " (nova)" : ""}`, k)));
    $("d-pag").value = it.pag;
  }
  function mudarItem(campo, valor) {
    const it = itemSel(); if (!it) return;
    it[campo] = valor;
    if (campo === "pag") pagina = valor;
    agendarD(); renderLogo();
  }
  $("d-leg").addEventListener("input", e => mudarItem("legenda", e.target.value));
  $("d-txt").addEventListener("input", e => mudarItem("texto", e.target.value));
  $("d-cor").addEventListener("change", e => mudarItem("cor", e.target.value));
  $("d-contorno").addEventListener("change", e => mudarItem("contorno", e.target.value));
  $("d-tam").addEventListener("input", e => mudarItem("w", Number(e.target.value) / 100));
  $("d-giro").addEventListener("input", e => mudarItem("giro", Number(e.target.value)));
  $("d-pag").addEventListener("change", e => mudarItem("pag", Number(e.target.value)));
  $("d-remover").addEventListener("click", () => removerItem());
  $("d-trocar-img").addEventListener("click", () => { trocarId = selecionado; novoTipo = null; $("d-arquivo").click(); });

  async function removerItem() {
    const it = itemSel(); if (!it) return;
    atual.itens = atual.itens.filter(i => i.id !== it.id);
    selecionado = null;
    agendarD(); render();
    if (it.caminho) apagarArquivo(it.caminho);
  }
  function apagarArquivo(caminho) {
    const f = new FormData(); f.append("chave", chave); f.append("apagar", caminho);
    fetch(FUNCAO_IMG, { method: "POST", headers: { apikey: SUPABASE_KEY }, body: f }).catch(() => {});
  }

  /* ---------- arrastar, girar, redimensionar ---------- */
  let gesto = null;
  $("d-pagina").addEventListener("pointerdown", e => {
    const el = e.target.closest(".di");
    if (!el) { if (selecionado) { selecionado = null; render(); } return; }
    e.preventDefault();
    selecionado = el.dataset.id;
    const it = itemSel(); if (!it) return;
    const caixaPag = $("d-pagina").getBoundingClientRect();
    const alca = e.target.dataset.alca;
    gesto = { modo: alca || "mover", it, x0: e.clientX, y0: e.clientY, ix: it.x, iy: it.y, iw: it.w, pag: caixaPag,
      cx: caixaPag.left + it.x * medidas.W, cy: caixaPag.top + it.y * medidas.H + (it.w * medidas.W * it.ar) / 2 };
    render();
  });
  addEventListener("pointermove", e => {
    if (!gesto) return;
    const { it, modo } = gesto, { W, H } = medidas;
    if (modo === "mover") {
      it.x = Math.min(1, Math.max(0, gesto.ix + (e.clientX - gesto.x0) / W));
      it.y = Math.min(.98, Math.max(-.05, gesto.iy + (e.clientY - gesto.y0) / H));
    } else if (modo === "tam") {
      const dx = (e.clientX - gesto.x0) * 2 / W;
      it.w = Math.min(1, Math.max(.12, gesto.iw + dx));
    } else if (modo === "giro") {
      const ang = Math.atan2(e.clientY - gesto.cy, e.clientX - gesto.cx) * 180 / Math.PI + 90;
      it.giro = Math.max(-30, Math.min(30, Math.round(((ang + 540) % 360) - 180)));
    }
    renderLogo();
  });
  addEventListener("pointerup", () => { if (gesto) { gesto = null; agendarD(); } });
  addEventListener("keydown", e => {
    if (!selecionado || $("painel-diario").hidden) return;
    if (e.target.matches("input, textarea, select")) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removerItem(); }
    if (e.key === "Escape") { selecionado = null; render(); }
  });

  /* ---------- novos itens ---------- */
  document.querySelectorAll("[data-novo]").forEach(b => b.addEventListener("click", () => {
    if (!atual) return;
    const tipo = b.dataset.novo;
    if (Diario.ITENS[tipo].imagem) { novoTipo = tipo; trocarId = null; $("d-arquivo").click(); return; }
    adicionar({ tipo, texto: PADROES[tipo], giro: tipo === "carimbo" ? 8 : -4 });
  }));
  function adicionar(parcial) {
    const base = Diario.ITENS[parcial.tipo];
    const it = Diario.normalizar({ id: uid(), pag: pagina, x: .5, y: .3, w: base.w, ar: base.ar, ...parcial });
    atual.itens.push(it);
    selecionado = it.id;
    agendarD(); render();
  }
  $("d-arquivo").addEventListener("change", async e => {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (!arq) return;
    try {
      estado("Preparando a imagem…", "salvando");
      const { blob, ar } = await reduzir(arq);
      estado("Enviando a imagem…", "salvando");
      const f = new FormData();
      f.append("chave", chave);
      f.append("arquivo", blob, "imagem." + (blob.type.split("/")[1] || "webp"));
      const r = await fetch(FUNCAO_IMG, { method: "POST", headers: { apikey: SUPABASE_KEY }, body: f });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.erro || "falha no envio");
      if (trocarId) {
        const it = atual.itens.find(i => i.id === trocarId);
        if (it) { if (it.caminho) apagarArquivo(it.caminho); Object.assign(it, { url: j.url, caminho: j.caminho, ar }); }
        trocarId = null;
        agendarD(); render();
      } else if (novoTipo) {
        adicionar({ tipo: novoTipo, url: j.url, caminho: j.caminho, ar, giro: novoTipo === "foto" ? -4 : 0, contorno: novoTipo === "foto" ? "caixa" : "oval" });
        novoTipo = null;
      }
      estado("Imagem colocada na página. Arraste para posicionar.", "salvo");
    } catch (err) {
      estado("Não foi possível enviar a imagem: " + erroAmigavel(err), "erro");
    }
  });
  /* reduz para no máx. 1600 px e converte para WEBP (mantém transparência) */
  async function reduzir(arq) {
    const bmp = await createImageBitmap(arq);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, "image/webp", .86));
    return { blob: blob && blob.type === "image/webp" ? blob : arq, ar: h / w };
  }

  /* ---------- campos ---------- */
  $("d-tipo").replaceChildren(...Object.entries(Diario.TIPOS).map(([v, n]) => new Option(n, v)));
  const campo = (id, k) => $(id).addEventListener("input", () => { if (!atual) return; atual[k] = $(id).value; agendarD(); renderLogo(); });
  campo("d-titulo", "titulo"); campo("d-sub", "subtitulo"); campo("d-texto", "texto");
  $("d-tipo").addEventListener("change", () => { if (!atual) return; atual.tipo = $("d-tipo").value; agendarD(); });
  $("d-pag-ant").addEventListener("click", () => { pagina = Math.max(0, pagina - 1); render(); });
  $("d-pag-prox").addEventListener("click", () => {
    if (pagina < paginas.length - 1) { pagina++; render(); }
    else { pagina = paginas.length; renderNova(); }
  });
  function renderNova() {
    // página em branco ao fim, para soltar itens nela
    const { W, H } = medidas;
    $("d-pagina").innerHTML = Diario.htmlPagina({ linhas: [], itens: [] }, W, H, true);
    $("d-pag-num").textContent = `Página ${pagina + 1} (nova, solte algo aqui)`;
    $("d-pag-ant").disabled = false;
    painelItem();
  }

  /* ---------- salvar ---------- */
  function agendarD() {
    sujo = true;
    estado("Escrevendo…", "escrevendo");
    clearTimeout(timer);
    timer = setTimeout(salvarD, 700);
  }
  async function salvarD() {
    clearTimeout(timer); timer = null;
    if (!atual || !sujo) return;
    if (salvandoD) { timer = setTimeout(salvarD, 300); return; }
    sujo = false; salvandoD = true;
    const copia = structuredClone(atual);
    estado("Salvando…", "salvando");
    try {
      const { error } = await banco.rpc("salvar_anotacao", {
        chave, p_id: copia.id, p_titulo: copia.titulo.trim(), p_tipo: copia.tipo, p_subtitulo: copia.subtitulo,
        p_texto: copia.texto, p_imagens: copia.itens,
      });
      if (error) throw error;
      const i = lista.findIndex(a => a.id === copia.id);
      if (i >= 0) lista[i] = copia;
      preencherLigar(lista);
      const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      if (!sujo) estado(`Salvo às ${hora} · já está no livro`, "salvo");
      desenharListaD();
    } catch (err) {
      sujo = true;
      estado("Não salvou (" + erroAmigavel(err) + "). Tentando de novo…", "erro");
      timer = setTimeout(salvarD, 3000);
    } finally { salvandoD = false; }
  }
  antesDeSair.push(salvarD);
  addEventListener("beforeunload", e => { if (sujo || salvandoD) { salvarD(); e.preventDefault(); e.returnValue = ""; } });

  /* ---------- criar, mover, apagar ---------- */
  $("d-nova").addEventListener("click", async () => {
    await salvarD();
    try {
      const id = await rpc("criar_anotacao", { p_titulo: "", p_tipo: "jornada" });
      await carregarD();
      await escolherD(id);
      $("d-titulo").focus();
      estado("Anotação criada. Dê um título e comece a escrever.", "salvo");
    } catch (err) { estado("Não foi possível criar: " + erroAmigavel(err), "erro"); }
  });
  async function moverD(direcao) {
    await salvarD();
    try { await rpc("mover_anotacao", { p_id: atual.id, direcao }); await carregarD(); desenharListaD(); estado("Ordem atualizada.", "salvo"); }
    catch (err) { estado("Não foi possível mover: " + erroAmigavel(err), "erro"); }
  }
  $("d-subir").addEventListener("click", () => moverD(-1));
  $("d-descer").addEventListener("click", () => moverD(1));
  $("d-apagar").addEventListener("click", async () => {
    if (!atual) return;
    const nome = atual.titulo || "Sem título";
    if (!confirm(`Apagar a anotação "${nome}" e as imagens dela? Isso não pode ser desfeito.`)) return;
    try {
      clearTimeout(timer); sujo = false;
      const caminhos = atual.itens.map(i => i.caminho).filter(Boolean);
      await rpc("apagar_anotacao", { p_id: atual.id });
      caminhos.forEach(apagarArquivo);
      atual = null;
      await carregarD();
      await escolherD(lista[0]?.id ?? null);
      estado(`"${nome}" foi apagada.`, "salvo");
    } catch (err) { estado("Não foi possível apagar: " + erroAmigavel(err), "erro"); }
  });

  /* ---------- entrada na aba ---------- */
  addEventListener("resize", () => { if (!$("painel-diario").hidden) { medir(); render(); } });
  document.addEventListener("aba", e => { if (e.detail === "aba-diario") { medir(); render(); } });
  aoAbrir.unshift(async () => {
    await Diario.carregarFonte();
    await carregarD();
    let ult = null; try { ult = localStorage.getItem("lourenzzo-ultima-anot"); } catch {}
    await escolherD(lista.some(a => a.id === ult) ? ult : lista[0]?.id ?? null);
    banco.channel("escrivaninha-diario")
      .on("postgres_changes", { event: "*", schema: "public", table: "anotacoes" }, async () => {
        if (sujo || salvandoD || gesto) return;
        await carregarD();
        if (atual && !lista.some(a => a.id === atual.id)) await escolherD(lista[0]?.id ?? null);
        else desenharListaD();
      }).subscribe();
  });
})();
