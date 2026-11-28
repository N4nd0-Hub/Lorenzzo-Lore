"use strict";

/* Escrivaninha · aba Anotações
   Editor visual da página do diário. A página ocupa o espaço disponível; clicar num
   item abre uma barrinha de opções colada nele; o texto se rearruma em volta na hora.
   Imagens podem ser enviadas pelo botão, arrastadas do computador ou coladas (Ctrl+V). */

(() => {
  const FUNCAO_IMG = SUPABASE_URL + "/functions/v1/enviar-imagem";
  const CORES = {
    bilhete: [["amarelo", "#f3e39b", "Amarelo"], ["branco", "#f4efe2", "Branco"], ["rosa", "#f1c9c0", "Rosa"], ["azul", "#c9dbe0", "Azul"]],
    carimbo: [["amarelo", "#9b1d16", "Vermelho"], ["azul", "#24446e", "Azul"]],
  };
  const PADROES = { bilhete: "Escreva aqui…", carimbo: "Sessão 1" };
  const PROPORCAO = .68;   // largura ÷ altura da área de texto da página do livro

  let lista = [];
  let atual = null;        // anotação aberta (cópia editável)
  let pagina = 0;          // página da anotação na tela
  let selecionado = null;  // id do item selecionado
  let timer = null, sujo = false, salvandoD = false;
  let novoTipo = null, trocarId = null, posNovo = null;
  let medidas = { W: 420, H: 620, fs: 18 };
  let paginas = [];

  const $ = id => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const visivel = () => !$("painel-diario").hidden;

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
    $("d-papel").hidden = i < 0;
    $("d-vazia").hidden = i >= 0;
    document.querySelector(".d-barra").classList.toggle("inativa", i < 0);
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
    medir(); render();
    try { localStorage.setItem("lourenzzo-ultima-anot", id || ""); } catch {}
  }

  /* ---------- tamanho da página: ocupa o palco ---------- */
  function medir() {
    const r = $("d-palco").getBoundingClientRect();
    if (!r.width) return;
    const estreito = innerWidth <= 1100;
    const moldura = 2 * (innerWidth <= 760 ? 12 : 22);   // borda de papel em volta
    const respiro = innerWidth <= 760 ? 12 : 40;
    const largura = r.width - moldura - respiro;
    const altura = estreito ? Infinity : r.height - moldura - respiro;
    // cabe na altura quando dá; em telas baixas, mantém uma largura confortável e o palco rola
    const W = Math.round(Math.max(Math.min(largura, 440), Math.min(largura, altura * PROPORCAO, 720), 240));
    const H = Math.round(W / PROPORCAO);
    medidas = { W, H, fs: W * .0437 };
    $("d-papel").style.width = W + "px";
    $("d-papel").style.height = H + "px";
  }

  /* ---------- desenhar a página ---------- */
  function render() {
    if (!visivel()) return;   // só desenha com a aba à vista (o tamanho depende da tela)
    if (!atual) { $("d-pagina").innerHTML = ""; $("d-item").hidden = true; return; }
    const { W, H, fs } = medidas;
    paginas = Diario.diagramar(atual, W, H, fs);
    pagina = Math.max(0, Math.min(pagina, paginas.length));
    const pg = paginas[pagina] || { linhas: [], itens: [] };
    $("d-pagina").innerHTML = Diario.htmlPagina(pg, W, H, true);
    const nova = pagina >= paginas.length;
    $("d-pag-num").textContent = nova ? `Página ${pagina + 1} (nova)` : `Página ${pagina + 1} de ${paginas.length}`;
    $("d-pag-ant").disabled = pagina <= 0;
    $("d-pag-prox").disabled = nova;
    $("d-pag-prox").title = pagina === paginas.length - 1 ? "Abrir uma página nova para colocar itens" : "Próxima página";
    if (selecionado) $("d-pagina").querySelector(`.di[data-id="${CSS.escape(selecionado)}"]`)?.classList.add("sel");
    painelItem();
  }
  let quadro = 0;
  const renderLogo = () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(render); };

  /* ---------- barrinha de opções do item ---------- */
  const itemSel = () => atual?.itens.find(i => i.id === selecionado) || null;
  function painelItem() {
    const it = itemSel();
    const caixa = $("d-item");
    if (!it || it.pag !== pagina) { caixa.hidden = true; return; }
    caixa.hidden = false;
    const imagem = Diario.ITENS[it.tipo].imagem;
    $("d-estilo").hidden = !imagem;
    $("d-estilo").value = it.tipo;
    $("d-item-tipo").hidden = imagem;
    $("d-item-tipo").textContent = Diario.ITENS[it.tipo].nome;
    $("d-leg").hidden = !imagem;
    $("d-txt").hidden = imagem;
    $("d-trocar-img").hidden = !imagem;
    if (document.activeElement !== $("d-leg")) $("d-leg").value = it.legenda;
    if (document.activeElement !== $("d-txt")) $("d-txt").value = it.texto;
    $("d-txt").rows = it.tipo === "carimbo" ? 1 : 2;
    const cores = CORES[it.tipo];
    $("d-cor").hidden = !cores;
    if (cores) $("d-cor").replaceChildren(...cores.map(([v, hex, nome]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "cor"; b.dataset.cor = v; b.title = nome;
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(it.cor === v)); b.setAttribute("aria-label", nome);
      b.style.background = hex;
      return b;
    }));
    $("d-contorno").textContent = it.contorno === "oval" ? "◯ Contorno oval" : "▭ Contorno reto";
    $("d-pag-rot").textContent = `pág. ${it.pag + 1}`;
    $("d-pag-menos").disabled = it.pag <= 0;
    posicionarBarra();
  }
  function posicionarBarra() {
    const caixa = $("d-item"), el = $("d-pagina").querySelector(".di.sel");
    if (!el || caixa.hidden) return;
    const papel = $("d-papel").getBoundingClientRect(), r = el.getBoundingClientRect();
    const w = caixa.offsetWidth, h = caixa.offsetHeight;
    const x = r.left + r.width / 2 - papel.left - w / 2;
    let y = r.bottom - papel.top + 16;
    if (y + h > papel.height + 8) y = r.top - papel.top - h - 42;
    if (y < -8) y = Math.max(-8, Math.min(papel.height - h, r.bottom - papel.top + 16));
    caixa.style.left = Math.max(-14, Math.min(papel.width - w + 14, x)) + "px";
    caixa.style.top = y + "px";
  }
  function mudarItem(campo, valor) {
    const it = itemSel(); if (!it) return;
    it[campo] = valor;
    agendarD(); renderLogo();
  }
  $("d-leg").addEventListener("input", e => mudarItem("legenda", e.target.value));
  $("d-txt").addEventListener("input", e => mudarItem("texto", e.target.value));
  $("d-estilo").addEventListener("change", e => {
    const it = itemSel(); if (!it) return;
    it.tipo = e.target.value;
    it.contorno = it.tipo === "foto" ? "caixa" : "oval";
    agendarD(); render();
  });
  $("d-cor").addEventListener("click", e => { const b = e.target.closest("[data-cor]"); if (b) mudarItem("cor", b.dataset.cor); });
  $("d-contorno").addEventListener("click", () => { const it = itemSel(); if (it) mudarItem("contorno", it.contorno === "oval" ? "caixa" : "oval"); });
  $("d-pag-menos").addEventListener("click", () => moverDePagina(-1));
  $("d-pag-mais").addEventListener("click", () => moverDePagina(1));
  function moverDePagina(d) {
    const it = itemSel(); if (!it) return;
    it.pag = Math.max(0, Math.min(40, it.pag + d));
    pagina = it.pag;
    agendarD(); render();
  }
  $("d-frente").addEventListener("click", () => {
    const it = itemSel(); if (!it) return;
    atual.itens = [...atual.itens.filter(i => i !== it), it];
    agendarD(); render();
  });
  $("d-remover").addEventListener("click", () => removerItem());
  $("d-trocar-img").addEventListener("click", () => { trocarId = selecionado; novoTipo = null; $("d-arquivo").click(); });

  function removerItem() {
    const it = itemSel(); if (!it) return;
    atual.itens = atual.itens.filter(i => i.id !== it.id);
    selecionado = null;
    agendarD(); render();
    if (it.caminho) apagarArquivo(it.caminho);
    estado(`${Diario.ITENS[it.tipo].nome} removido da página.`, "salvo");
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
    document.activeElement?.blur?.();
    selecionado = el.dataset.id;
    const it = itemSel(); if (!it) return;
    const r = el.getBoundingClientRect();
    gesto = { modo: e.target.dataset.alca || "mover", it, x0: e.clientX, y0: e.clientY, ix: it.x, iy: it.y, iw: it.w,
      cx: r.left + r.width / 2, cy: r.top + r.height / 2, moveu: false };
    $("d-item").classList.add("arrastando");
    render();
  });
  addEventListener("pointermove", e => {
    if (!gesto) return;
    const { it, modo } = gesto, { W, H } = medidas;
    gesto.moveu = true;
    if (modo === "mover") {
      it.x = Math.min(1, Math.max(0, gesto.ix + (e.clientX - gesto.x0) / W));
      it.y = Math.min(.98, Math.max(-.05, gesto.iy + (e.clientY - gesto.y0) / H));
    } else if (modo === "tam") {
      it.w = Math.min(1, Math.max(.12, gesto.iw + (e.clientX - gesto.x0) * 2 / W));
    } else if (modo === "giro") {
      const ang = Math.atan2(e.clientY - gesto.cy, e.clientX - gesto.cx) * 180 / Math.PI + 90;
      it.giro = Math.max(-30, Math.min(30, Math.round(((ang + 540) % 360) - 180)));
    }
    renderLogo();
  });
  addEventListener("pointerup", () => {
    if (!gesto) return;
    if (gesto.moveu) agendarD();
    gesto = null;
    $("d-item").classList.remove("arrastando");
    render();
  });
  addEventListener("keydown", e => {
    if (!visivel() || !selecionado) return;
    if (e.target.matches("input, textarea, select")) return;
    const it = itemSel(); if (!it) return;
    const passo = e.shiftKey ? .05 : .01;
    const mov = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
    if (mov) {
      e.preventDefault();
      it.x = Math.min(1, Math.max(0, it.x + mov[0]));
      it.y = Math.min(.98, Math.max(-.05, it.y + mov[1]));
      agendarD(); renderLogo(); return;
    }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removerItem(); }
    if (e.key === "Escape") { selecionado = null; render(); }
  });
  addEventListener("resize", () => { if (visivel()) { medir(); render(); } });
  if (window.ResizeObserver) new ResizeObserver(() => {
    if (!visivel() || !atual) return;
    const w = medidas.W; medir(); if (medidas.W !== w) render();
  }).observe($("d-palco"));

  /* ---------- novos itens ---------- */
  document.querySelectorAll("[data-novo]").forEach(b => b.addEventListener("click", () => {
    if (!atual) return;
    const tipo = b.dataset.novo;
    posNovo = null;
    if (Diario.ITENS[tipo].imagem) { novoTipo = tipo; trocarId = null; $("d-arquivo").click(); return; }
    adicionar({ tipo, texto: PADROES[tipo], giro: tipo === "carimbo" ? 8 : -4 });
    setTimeout(() => { $("d-txt").focus(); $("d-txt").select(); }, 30);
  }));
  function adicionar(parcial) {
    const base = Diario.ITENS[parcial.tipo];
    const it = Diario.normalizar({ id: uid(), pag: pagina, x: .5, y: .3, w: base.w, ar: base.ar, ...parcial });
    atual.itens.push(it);
    selecionado = it.id;
    agendarD(); render();
  }
  $("d-arquivo").addEventListener("change", e => {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (arq) enviarImagem(arq);
  });
  async function enviarImagem(arq) {
    if (!atual) return;
    if (!/^image\//.test(arq.type)) { estado("Esse arquivo não é uma imagem.", "erro"); return; }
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
      } else {
        const tipo = novoTipo || "foto";
        adicionar({ tipo, url: j.url, caminho: j.caminho, ar, giro: tipo === "foto" ? -3 : 0, contorno: tipo === "foto" ? "caixa" : "oval", ...(posNovo || {}) });
        novoTipo = null; posNovo = null;
      }
      estado("Imagem na página. Arraste para posicionar; o estilo muda na barrinha.", "salvo");
    } catch (err) {
      estado("Não foi possível enviar a imagem: " + erroAmigavel(err), "erro");
    }
  }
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

  /* arrastar imagem do computador para a página */
  let contaArraste = 0;
  const temArquivo = e => [...(e.dataTransfer?.types || [])].includes("Files");
  $("d-palco").addEventListener("dragenter", e => { if (!temArquivo(e) || !atual) return; e.preventDefault(); contaArraste++; $("d-soltar").hidden = false; });
  $("d-palco").addEventListener("dragleave", () => { if (--contaArraste <= 0) { contaArraste = 0; $("d-soltar").hidden = true; } });
  $("d-palco").addEventListener("dragover", e => { if (temArquivo(e)) e.preventDefault(); });
  $("d-palco").addEventListener("drop", e => {
    if (!temArquivo(e)) return;
    e.preventDefault();
    contaArraste = 0; $("d-soltar").hidden = true;
    const arq = [...e.dataTransfer.files].find(f => f.type.startsWith("image/"));
    if (!arq || !atual) return;
    const p = $("d-pagina").getBoundingClientRect();
    posNovo = { x: Math.min(1, Math.max(0, (e.clientX - p.left) / medidas.W)), y: Math.min(.9, Math.max(0, (e.clientY - p.top) / medidas.H - .1)) };
    novoTipo = null; trocarId = null;
    enviarImagem(arq);
  });
  /* colar imagem (Ctrl+V) */
  document.addEventListener("paste", e => {
    if (!visivel() || !atual) return;
    const arq = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/"));
    if (!arq) return;
    e.preventDefault();
    novoTipo = null; trocarId = null; posNovo = null;
    enviarImagem(arq);
  });

  /* ---------- campos de texto ---------- */
  $("d-tipo").replaceChildren(...Object.entries(Diario.TIPOS).map(([v, n]) => new Option(n, v)));
  const campo = (id, k) => $(id).addEventListener("input", () => { if (!atual) return; atual[k] = $(id).value; agendarD(); renderLogo(); });
  campo("d-titulo", "titulo"); campo("d-sub", "subtitulo"); campo("d-texto", "texto");
  $("d-tipo").addEventListener("change", () => { if (!atual) return; atual.tipo = $("d-tipo").value; agendarD(); });
  $("d-pag-ant").addEventListener("click", () => { pagina = Math.max(0, pagina - 1); selecionado = null; render(); });
  $("d-pag-prox").addEventListener("click", () => { pagina = Math.min(paginas.length, pagina + 1); selecionado = null; render(); });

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
  document.addEventListener("aba", e => { if (e.detail === "aba-diario") requestAnimationFrame(() => { medir(); render(); }); });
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
