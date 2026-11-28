"use strict";

/* ============================================================
   Diário de Lourenzzo: diagramação compartilhada pelo livro e
   pela escrivaninha.

   Cada anotação tem texto (escrito à mão) e itens soltos na página
   (foto, desenho, recorte, bilhete, carimbo). Os itens ficam onde
   foram arrastados e o texto é distribuído linha por linha nos
   espaços livres entre eles, contornando cada um.

   Posições e tamanhos dos itens são frações da área da página
   (0 a 1), então valem para qualquer tamanho de tela.
   ============================================================ */

(function () {
  const TIPOS = { jornada: "Jornada", tripulacao: "Tripulação", sessao: "Sessão", lugar: "Lugar", pessoa: "Pessoa", outro: "Outro" };
  const ITENS = {
    foto: { nome: "Foto", w: .44, ar: .8, imagem: true },
    desenho: { nome: "Desenho", w: .46, ar: .8, imagem: true },
    recorte: { nome: "Recorte", w: .4, ar: 1, imagem: true },
    bilhete: { nome: "Bilhete", w: .36, ar: .62 },
    carimbo: { nome: "Carimbo", w: .34, ar: .38 },
  };
  const FONTE = "Caveat";
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const urlOk = u => /^https:\/\/[a-z0-9.-]+\.supabase\.co\/storage\/v1\/object\/public\//i.test(String(u || ""));
  const num = (v, p, a = 0, b = 1) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : p; };

  let canvas;
  function medidor() { return (canvas ??= document.createElement("canvas")).getContext("2d"); }
  function fonte(tam, negrito, italico) { return `${italico ? "italic " : ""}${negrito ? 700 : 400} ${tam}px ${FONTE}, "Segoe Print", cursive`; }

  /* item com valores seguros */
  function normalizar(it, i = 0) {
    const tipo = ITENS[it?.tipo] ? it.tipo : "bilhete";
    const base = ITENS[tipo];
    return {
      id: String(it?.id || "i" + i),
      tipo,
      url: urlOk(it?.url) ? it.url : "",
      caminho: String(it?.caminho || ""),
      texto: String(it?.texto ?? "").slice(0, 400),
      legenda: String(it?.legenda ?? "").slice(0, 160),
      pag: Math.max(0, Math.min(40, Math.round(Number(it?.pag) || 0))),
      x: num(it?.x, .5), y: num(it?.y, .2),
      w: num(it?.w, base.w, .12, 1),
      ar: num(it?.ar, base.ar, .15, 4),
      giro: num(it?.giro, 0, -30, 30),
      contorno: it?.contorno === "oval" ? "oval" : "caixa",
      cor: ["amarelo", "branco", "rosa", "azul"].includes(it?.cor) ? it.cor : "amarelo",
    };
  }

  /* caixa do item em px (sem a rotação) e caixa de desvio do texto */
  function caixa(it, W, H) {
    const w = it.w * W;
    let h = w * it.ar;
    if (it.tipo === "foto") h = w * it.ar + w * .08 + (it.legenda ? w * .12 : w * .02);
    else if (it.legenda && (it.tipo === "desenho" || it.tipo === "recorte")) h = w * it.ar + w * .11;
    const x = it.x * W - w / 2, y = it.y * H;
    return { x, y, w, h };
  }
  function obstaculo(it, W, H, folga) {
    const c = caixa(it, W, H);
    const rad = it.giro * Math.PI / 180, cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
    const bw = c.w * cs + c.h * sn, bh = c.w * sn + c.h * cs;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    return { oval: it.contorno === "oval", cx, cy, rx: bw / 2 + folga, ry: bh / 2 + folga };
  }
  /* trecho horizontal bloqueado por um obstáculo na faixa [y0, y1] */
  function bloqueio(o, y0, y1) {
    if (y1 <= o.cy - o.ry || y0 >= o.cy + o.ry) return null;
    if (!o.oval) return [o.cx - o.rx, o.cx + o.rx];
    // parte mais larga da elipse dentro da faixa
    const perto = y1 < o.cy ? y1 : y0 > o.cy ? y0 : o.cy;
    const d = Math.abs(perto - o.cy) / o.ry;
    const meia = o.rx * Math.sqrt(Math.max(0, 1 - d * d));
    return [o.cx - meia, o.cx + meia];
  }
  function livres(obs, y0, y1, W, minimo) {
    let trechos = [[0, W]];
    for (const o of obs) {
      const b = bloqueio(o, y0, y1);
      if (!b) continue;
      const novos = [];
      for (const [a, z] of trechos) {
        if (b[1] <= a || b[0] >= z) { novos.push([a, z]); continue; }
        if (b[0] > a) novos.push([a, b[0]]);
        if (b[1] < z) novos.push([b[1], z]);
      }
      trechos = novos;
    }
    return trechos.filter(([a, z]) => z - a >= minimo);
  }

  /* texto -> palavras com estilo.
     Marcações só valem em pares (abre e fecha), então um * ou _ solto continua sendo texto. */
  const MARCAS = [
    ["**", "\u0001", "\u0002"], ["__", "\u0003", "\u0004"], ["~~", "\u0005", "\u0006"], ["*", "\u000e", "\u000f"],
  ];
  const ESTILO = { "\u0001": "neg", "\u0002": "neg", "\u0003": "sub", "\u0004": "sub", "\u0005": "risco", "\u0006": "risco", "\u000e": "ital", "\u000f": "ital" };
  function marcar(texto) {
    let t = String(texto);
    for (const [m, abre, fecha] of MARCAS) {
      const q = m.replace(/[*~_]/g, "\\$&");
      const re = new RegExp(`(^|[^\\S\\n]|[(\\[“"'—–-])${q}(?=[^\\s*~_])([^\\n]*?[^\\s*~_])${q}(?=$|[\\s.,;:!?…)\\]”"'—–-])`, "g");
      let antes;
      do { antes = t; t = t.replace(re, (_, pre, miolo) => pre + abre + miolo + fecha); } while (t !== antes);
    }
    return t;
  }
  function palavras(texto) {
    const out = [];
    const est = { neg: false, sub: false, risco: false, ital: false };
    let atual = null, link = null;
    const novo = () => ({ t: "", ...est, link });
    const fechar = () => { if (atual && atual.t) out.push(atual); atual = null; };
    const partes = marcar(texto).match(/(\[\[|\]\]|[\u0001-\u0006\u000e\u000f]|\s+|[^\s\[\]\u0001-\u0006\u000e\u000f]+|[\[\]])/g) || [];
    for (let i = 0; i < partes.length; i++) {
      const p = partes[i];
      if (/^\s+$/.test(p)) { fechar(); if (out.length) out[out.length - 1].colado = false; continue; }
      if (ESTILO[p]) {
        // a marcação muda o estilo das próximas letras, mesmo no meio da palavra
        if (atual && atual.t) { out.push({ ...atual, colado: true }); atual = null; }
        est[ESTILO[p]] = "\u0001\u0003\u0005\u000e".includes(p);
        continue;
      }
      if (p === "[[") {
        let j = i + 1, dentro = "";
        while (j < partes.length && partes[j] !== "]]") dentro += partes[j++];
        if (j < partes.length && dentro.trim()) {
          fechar();
          const limpo = dentro.replace(/[\u0001-\u0006\u000e\u000f]/g, "");
          const [vis, alvo] = limpo.split("|");
          link = (alvo || vis).trim();
          for (const w of vis.trim().split(/\s+/).filter(Boolean)) out.push({ t: w, ...est, link });
          link = null; i = j; continue;
        }
      }
      if (!atual) atual = novo();
      atual.t += p;
    }
    fechar();
    return out;
  }

  function blocosDe(entrada) {
    const blocos = [];
    if (entrada.titulo) blocos.push({ estilo: "titulo", escala: 1.75, palavras: palavras(entrada.titulo) });
    if (entrada.subtitulo) blocos.push({ estilo: "sub", escala: .92, palavras: palavras(entrada.subtitulo) });
    for (const linha of String(entrada.texto || "").replace(/\r/g, "").split(/\n/)) {
      if (!linha.trim()) { blocos.push({ estilo: "espaco" }); continue; }
      const t = linha.trim();
      if (/^#\s+/.test(t)) blocos.push({ estilo: "titulo2", escala: 1.3, palavras: palavras(t.replace(/^#\s+/, "")) });
      else blocos.push({ estilo: t.startsWith("—") ? "fala" : "par", escala: 1, palavras: palavras(t) });
    }
    return blocos;
  }

  /* diagrama a anotação em páginas de W×H px com fonte base fs */
  function diagramar(entrada, W, H, fs) {
    const itens = (Array.isArray(entrada.itens) ? entrada.itens : []).map(normalizar);
    const ctx = medidor();
    const folga = Math.max(6, W * .022);
    const paginas = [];
    const pagina = n => (paginas[n] ??= { linhas: [], itens: itens.filter(it => it.pag === n), obs: itens.filter(it => it.pag === n).map(it => obstaculo(it, W, H, folga)) });
    let p = 0, y = 0;
    pagina(0);
    const largura = (w, tam) => { ctx.font = fonte(tam, w.neg, w.ital); return ctx.measureText(w.t).width; };

    for (const b of blocosDe(entrada)) {
      if (b.estilo === "espaco") { y += fs * .7; continue; }
      const tam = fs * b.escala * 1.22;
      const lh = tam * 1.18;
      ctx.font = fonte(tam, false);
      const espaco = ctx.measureText(" ").width;
      const recuo = b.estilo === "par" ? tam * .9 : 0;
      let i = 0, primeira = true;
      if (b.estilo === "titulo2") y += fs * .3;
      while (i < b.palavras.length) {
        if (y + lh > H) { p++; y = 0; pagina(p); }
        const pg = pagina(p);
        const trechos = livres(pg.obs, y, y + lh, W, tam * 2.6);
        let colocou = false;
        for (const [a0, z] of trechos) {
          let a = a0 + (primeira && a0 < 1 ? recuo : 0);
          const segmento = [];
          let x = a;
          while (i < b.palavras.length) {
            const w = b.palavras[i], lw = largura(w, tam);
            const precisa = segmento.length && !segmento[segmento.length - 1].colado ? espaco + lw : lw;
            if (x + precisa > z && segmento.length) break;
            if (x + precisa > z && !segmento.length && z - a < W * .5) break; // trecho curto: tenta o próximo
            segmento.push(w); x += precisa; i++;
          }
          if (segmento.length) {
            pg.linhas.push({ x: a, y, tam, estilo: b.estilo, palavras: segmento });
            colocou = true; primeira = false;
          }
          if (i >= b.palavras.length) break;
        }
        y += lh;
      }
      y += b.estilo === "titulo" ? fs * .2 : fs * .28;
    }
    const total = Math.max(paginas.length, itens.reduce((m, it) => Math.max(m, it.pag + 1), 1));
    for (let n = 0; n < total; n++) pagina(n);
    return paginas.map((pg, n) => ({ n, linhas: pg.linhas, itens: pg.itens }));
  }

  /* agrupa palavras vizinhas com o mesmo estilo, para o sublinhado e o risco seguirem pelos espaços */
  /* agrupa palavras vizinhas com o mesmo estilo, para o sublinhado e o risco seguirem pelos espaços */
  function htmlPalavras(lista) {
    let h = "", link = null, cls = null;
    const fecharCls = () => { if (cls) h += "</span>"; cls = null; };
    const fecharLink = () => { fecharCls(); if (link) h += "</span>"; link = null; };
    lista.forEach((w, k) => {
      const sep = k && !lista[k - 1].colado ? " " : "";
      const l = w.link || null;
      const c = [w.risco && "risco", w.sub && "sub", w.neg && "neg", w.ital && "ital"].filter(Boolean).join(" ") || null;
      if (l !== link) {
        fecharLink();
        h += sep;
        if (l) h += `<span class="kw" data-anotacao="${esc(l)}" role="button" tabindex="0">`;
        link = l;
      } else if (c !== cls) { fecharCls(); h += sep; }
      else h += sep;
      if (c !== cls) { if (c) h += `<span class="${c}">`; cls = c; }
      h += esc(w.t);
    });
    fecharLink();
    return h;
  }

  function htmlItem(it, W, H, editavel = false) {
    const c = caixa(it, W, H);
    const st = `left:${c.x.toFixed(1)}px;top:${c.y.toFixed(1)}px;width:${c.w.toFixed(1)}px;height:${c.h.toFixed(1)}px;transform:rotate(${it.giro}deg);--w:${c.w.toFixed(1)}px`;
    const attrs = `class="di di-${it.tipo}${it.contorno === "oval" ? " di-oval" : ""} cor-${it.cor}" data-id="${esc(it.id)}" style="${st}"`;
    const alca = editavel ? `<i class="alca giro" data-alca="giro" title="Girar"></i><i class="alca tam" data-alca="tam" title="Redimensionar"></i>` : "";
    const img = it.url ? `<img src="${esc(it.url)}" alt="${esc(it.legenda || ITENS[it.tipo].nome)}" draggable="false" crossorigin="anonymous" loading="lazy">` : `<span class="sem-img">sem imagem</span>`;
    const leg = it.legenda ? `<span class="leg">${esc(it.legenda)}</span>` : "";
    let corpo = "";
    if (it.tipo === "foto") corpo = `<span class="fita"></span><span class="moldura" style="height:${(c.w * it.ar).toFixed(1)}px">${img}</span>${leg}`;
    else if (it.tipo === "desenho" || it.tipo === "recorte") corpo = `<span class="moldura" style="height:${(c.w * it.ar).toFixed(1)}px">${img}</span>${leg}`;
    else if (it.tipo === "bilhete") corpo = `<span class="fita"></span><span class="txt">${esc(it.texto || "…")}</span>`;
    else corpo = `<span class="txt">${esc(it.texto || "CARIMBO")}</span>`;
    return `<div ${attrs}>${corpo}${alca}</div>`;
  }

  /* HTML de uma página já diagramada */
  function htmlPagina(pg, W, H, editavel = false) {
    const linhas = pg.linhas.map(l =>
      `<span class="dl dl-${l.estilo}" style="left:${l.x.toFixed(1)}px;top:${l.y.toFixed(1)}px;font-size:${l.tam.toFixed(2)}px">${htmlPalavras(l.palavras)}</span>`).join("");
    const itens = pg.itens.map(it => htmlItem(it, W, H, editavel)).join("");
    return `<div class="diario-pag" style="width:${W}px;height:${H}px">${itens}<div class="diario-txt">${linhas}</div></div>`;
  }

  async function carregarFonte() {
    try { await Promise.all([document.fonts.load(`400 20px ${FONTE}`), document.fonts.load(`700 20px ${FONTE}`)]); } catch {}
  }

  window.Diario = { TIPOS, ITENS, normalizar, diagramar, htmlPagina, htmlItem, palavras, htmlPalavras, carregarFonte, esc };
})();
