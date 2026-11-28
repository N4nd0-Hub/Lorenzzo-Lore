"use strict";

/* ============================================================
   O Marcado pela Penitência · livro interativo da lore de Lourenzzo

   Os capítulos ficam no Supabase e são escritos em escrever.html.
   Quem estiver com o livro aberto vê as mudanças na hora.
   Se o banco não responder, o livro usa os arquivos de capitulos/.
   ============================================================ */

const SUPABASE_URL = "https://spjzctkcuccnmpmevdfk.supabase.co";
const SUPABASE_KEY = "sb_publishable_QCCzRhL4Xd8inW7l4Z1alw_iRODSWvE";
const RESERVA = ["capitulos/01-o-encontro.txt"];

const VELOCIDADES = [["lenta", 30], ["normal", 14], ["rápida", 5], ["instantânea", 0]];
function romano(n) {
  let r = "";
  for (const [v, l] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])
    while (n >= v) { r += l; n -= v; }
  return r;
}

const $ = id => document.getElementById(id);
const livro = $("livro"), raiz = document.documentElement;
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } };

let capitulos = [];
let paginas = [];
let unica = false, aberto = false, ocupado = false;
let atual = 0;             // dupla atual (desktop) ou página atual (celular)
let revelados = new Set(); // âncoras das páginas já escritas
let vel = ler("lourenzzo-tinta", 1);
let som = ler("lourenzzo-som", true);
let reveladoAtivo = [];
let medidas = "";
let banco = null, aoVivo = false;
let recentes = new Map();   // "idCapitulo:paragrafo" -> momento até quando destacar
let acompanhar = ler("lourenzzo-acompanhar", false);

const ORNAMENTO = `<svg class="ornamento" viewBox="0 0 240 18" aria-hidden="true"><g fill="currentColor"><path d="M120 2l7 7-7 7-7-7z"/><path d="M8 9h96M136 9h96" stroke="currentColor" stroke-width="1.2"/><circle cx="104" cy="9" r="2"/><circle cx="136" cy="9" r="2"/><path d="M60 9c8-6 16-6 20 0-4-3-10-3-20 0zM180 9c-8-6-16-6-20 0 4-3 10-3 20 0z"/></g></svg>`;
const EMBLEMA = `<svg class="emblema" viewBox="-70 -80 140 160" aria-hidden="true"><g fill="currentColor"><path d="M-8 -56 H8 V-22 H34 V-6 H8 V28 H-8 V-6 H-34 V-22 H-8 Z"/><path d="M-54 36 q9-9 18 0 t18 0 t18 0 t18 0 t18 0 t18 0 v6 q-9-9-18 0 t-18 0 t-18 0 t-18 0 t-18 0 t-18 0 Z"/><path d="M-45 52 q9-9 18 0 t18 0 t18 0 t18 0 t18 0 v5 q-9-9-18 0 t-18 0 t-18 0 t-18 0 t-18 0 Z"/></g><circle r="70" fill="none" stroke="currentColor" stroke-width="3"/><circle r="62" fill="none" stroke="currentColor" stroke-width="1"/></svg>`;

/* ---------------- Texto ---------------- */
function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

function paragrafosDe(texto) {
  return String(texto || "").replace(/\r/g, "").split(/\n+/).map(p => p.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function montar(lista) {
  capitulos = lista.map((c, i) => {
    const pars = paragrafosDe(c.texto).map((texto, pi) => ({
      texto, chave: `${c.id}:${pi}`, pi,
      tokens: texto.match(/\S+/g) || [],
      fala: /^[—–-]/.test(texto), inicio: pi === 0 && /^\p{L}/u.test(texto), verso: pi + 1,
    }));
    return { id: String(c.id), numero: romano(i + 1), titulo: c.titulo || "Sem título", pars };
  });
}

async function doBanco() {
  if (!banco) throw new Error("sem banco");
  const { data, error } = await banco.from("capitulos").select("id, ordem, titulo, texto").order("ordem");
  if (error) throw error;
  return data;
}

async function daReserva() {
  return Promise.all(RESERVA.map(async (arquivo, i) => {
    try {
      const r = await fetch(arquivo, { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      const linhas = (await r.text()).replace(/\r/g, "").split("\n");
      const cheias = linhas.map(l => l.trim());
      const idx = cheias.findIndex(Boolean);
      const idx2 = cheias.findIndex((l, j) => j > idx && l);
      return { id: "r" + i, titulo: cheias[idx2], texto: cheias.slice(idx2 + 1).join("\n") };
    } catch {
      return { id: "r" + i, titulo: "Capítulo indisponível", texto: "" };
    }
  }));
}

async function carregarCapitulos() {
  try { montar(await doBanco()); return true; }
  catch { montar(await daReserva()); return false; }
}

function htmlTokens(tokens) { return esc(tokens.join(" ")); }

function htmlPar(par, de, ate) {
  const cls = [];
  if (de > 0) cls.push("cont");
  if (par.fala) cls.push("fala");
  if (par.inicio && de === 0) cls.push("inicio");
  let h = `<p class="${cls.join(" ")}" data-k="${par.chave}">`;
  let toks = par.tokens.slice(de, ate);
  if (de === 0) {
    if (par.inicio) {
      const [primeira, ...resto] = [...toks[0]];
      h += `<span class="capitular" aria-hidden="true">${esc(primeira)}</span><span class="sr-only">${esc(primeira)}</span>`;
      toks = [resto.join(""), ...toks.slice(1)];
    } else h += `<span class="vers">${par.verso}</span>`;
  }
  return h + htmlTokens(toks) + "</p>";
}

/* ---------------- Páginas ---------------- */
function casca(conteudo, { cabeca = "", numero = "", classe = "" } = {}) {
  return `<div class="miolo ${classe}">${cabeca ? `<div class="cabeca"><span>${cabeca}</span></div>` : ""}${conteudo}${numero ? `<div class="rodape">${numero}</div>` : ""}</div>`;
}

function paginaFixa(ancora, render) { return { ancora, render }; }

function rosto() {
  return casca(`<div class="centro">
    <p class="sobre">A história de</p>
    <h2>O Marcado<br><span class="rubro">pela</span> Penitência</h2>
    <p class="sub">Crônica de Lourenzzo, órfão do mar,<br>e do homem que o encontrou entre os escombros</p>
    ${EMBLEMA}
    <p class="pe">Ordem da Santa Vigília</p>
  </div>`, { classe: "rosto" });
}
function epigrafe() {
  return casca(`<div class="centro"><blockquote>O mar acolhe toda criatura nascida sob os céus. Confiamos à sua guarda aqueles de quem hoje nos despedimos.</blockquote><cite>Oração dos sepultamentos</cite>${ORNAMENTO}</div>`, { classe: "epigrafe" });
}
function sumario() {
  const itens = capitulos.map(c => {
    const pag = paginas.findIndex(p => p.ancora === `c${c.id}-abertura`);
    return `<li><button type="button" data-ir="${pag}"><span class="rom">${c.numero}</span><span>${esc(c.titulo)}</span><span class="pont"></span><span>${pag + 1}</span></button></li>`;
  }).join("");
  return casca(`<h2>Sumário</h2>${ORNAMENTO}<ol>${itens}
    <li class="jogo-item"><a href="jogo.html"><span class="rom">▸</span><span>Prólogo jogável: o treino na floresta</span><span class="pont"></span><span>↗</span></a></li>
  </ol>`, { classe: "sumario" });
}
function branca() {
  return casca(`<div class="centro">${EMBLEMA}</div>`, { classe: "branca" });
}
function fim() {
  return casca(`<div class="centro">
    ${ORNAMENTO}
    <p class="continua">A história continua…</p>
    <p class="conv">Anos depois do incêndio, numa floresta do West Blue, Padre Quinn colocou um chicote nas mãos do menino.</p>
    <div class="botoes">
      <a class="botao-livro" href="jogo.html">Jogar o prólogo</a>
      <button class="botao-livro sec" type="button" data-ir="0">Voltar ao início</button>
    </div>
  </div>`, { classe: "fim" });
}

function medidor(lado) {
  const m = $("medidor");
  m.innerHTML = `<section class="pagina ${lado}"></section>`;
  return m.firstChild;
}

function paginar() {
  const lista = [paginaFixa("rosto", rosto), paginaFixa("epigrafe", epigrafe), paginaFixa("sumario", sumario)];
  const sonda = medidor("dir");
  const cabe = el => {
    if (el.scrollHeight > el.clientHeight) return false;
    const ult = el.lastElementChild;
    return !ult || ult.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom - 3;
  };

  for (const cap of capitulos) {
    if (lista.length % 2 === 1) lista.push(paginaFixa(`c${cap.id}-branca`, branca));
    let par = 0, de = 0, primeira = true;
    const total = cap.pars.length;
    if (!total) {
      const titulo = cap.titulo;
      lista.push({ ancora: `c${cap.id}-abertura`, cap: cap.id, par: 0, render: (num, lado) => casca(`<div class="texto"><div class="abertura"><div class="num">Capítulo ${cap.numero}</div><h2>${esc(cap.titulo)}</h2>${ORNAMENTO}</div><p class="vazio">Estas páginas ainda estão em branco…</p></div>`, { cabeca: lado === "esq" ? "O Marcado pela Penitência" : titulo, numero: num }) });
      continue;
    }
    while (par < total) {
      const abertura = primeira ? `<div class="abertura"><div class="num">Capítulo ${cap.numero}</div><h2>${esc(cap.titulo)}</h2>${ORNAMENTO}</div>` : "";
      sonda.innerHTML = casca(`<div class="texto">${abertura}</div>`, { cabeca: "x", numero: "0" });
      const texto = sonda.querySelector(".texto");
      const ancora = primeira ? `c${cap.id}-abertura` : `c${cap.id}-${par}-${de}`;
      const inicioPar = par;
      let html = abertura;
      let usou = false;
      while (par < total) {
        const p = cap.pars[par];
        texto.innerHTML = html + htmlPar(p, de, p.tokens.length);
        if (cabe(texto)) { html = texto.innerHTML; par++; de = 0; usou = true; continue; }
        let lo = de, hi = p.tokens.length; // maior "ate" que cabe
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          texto.innerHTML = html + htmlPar(p, de, mid);
          if (cabe(texto)) lo = mid; else hi = mid;
        }
        if (lo > de && (lo - de >= 3 || !usou)) {
          // evita deixar uma ou duas palavras sozinhas no fim do parágrafo
          const restante = p.tokens.length - lo;
          if (restante > 0 && restante < 3 && lo - de > 4) lo -= 3 - restante;
          html += htmlPar(p, de, lo); de = lo;
        } else if (!usou) { html += htmlPar(p, de, de + 1); de++; }
        break;
      }
      const corpo = html;
      const titulo = cap.titulo;
      lista.push({ ancora, cap: cap.id, par: inicioPar, render: (num, lado) => casca(`<div class="texto">${corpo}</div>`, { cabeca: lado === "esq" ? "O Marcado pela Penitência" : titulo, numero: num }) });
      primeira = false;
    }
  }

  lista.push(paginaFixa("fim", fim));
  $("medidor").innerHTML = "";
  paginas = lista;
}

function htmlPagina(i, lado) {
  if (i === -1) return document.querySelector(".capa .guarda").innerHTML;
  if (i === -2) return "";
  if (i === null || i < 0 || i >= paginas.length) return "";
  const p = paginas[i];
  return p.render(String(i + 1), lado);
}

/* ---------------- Medidas ---------------- */
function medir() {
  const vw = innerWidth, vh = innerHeight;
  unica = vw < 760 || vw / vh < 1.1;
  const topo = vw < 760 ? 74 : 58, baixo = unica ? 86 : 64;
  const altDisp = vh - topo - baixo;
  let ph = Math.min(altDisp, 920), pw = ph * .7;
  const maxW = unica ? vw - 28 : (vw - 140) / 2;
  if (pw > maxW) { pw = maxW; ph = Math.min(altDisp, pw / (unica ? .6 : .7)); }
  const fs = Math.max(13.5, Math.min(18.5, pw * .033));
  raiz.style.setProperty("--pw", pw.toFixed(1) + "px");
  raiz.style.setProperty("--ph", ph.toFixed(1) + "px");
  raiz.style.setProperty("--fs", fs.toFixed(2) + "px");
  $("cena").style.paddingTop = (topo - baixo) / 2 + "px";
  livro.classList.toggle("unica", unica);
  return `${unica}|${pw.toFixed(0)}|${ph.toFixed(0)}`;
}

/* ---------------- Exibição ---------------- */
const esqDe = s => (s > 0 ? 2 * s - 1 : -1); // -1 = guarda (verso da capa)
const dirDe = s => 2 * s;
const maxAtual = () => (unica ? paginas.length - 1 : Math.floor(paginas.length / 2));

function preencher(alvo, i, lado, pendente) {
  alvo.innerHTML = htmlPagina(i, lado);
  alvo.dataset.indice = i === null || i < 0 ? "" : i;
  alvo.classList.toggle("vazia", i === null || i >= paginas.length);
  alvo.classList.toggle("guarda-pag", i === -1 || i === -2);
  if (pendente && i !== null && i >= 0 && i < paginas.length && !revelados.has(paginas[i].ancora) && VELOCIDADES[vel][1] > 0) {
    alvo.querySelectorAll(".texto, .centro").forEach(n => (n.style.visibility = "hidden"));
  }
}

function desenhar() {
  if (unica) {
    preencher($("p-dir"), atual, "dir", true);
    $("p-esq").innerHTML = "";
  } else {
    preencher($("p-esq"), esqDe(atual), "esq", true);
    preencher($("p-dir"), dirDe(atual) < paginas.length ? dirDe(atual) : -2, "dir", true);
  }
  atualizarSetas();
  marcarRecentes();
}

function atualizarSetas() {
  $("ant").disabled = atual <= 0;
  $("prox").disabled = atual >= maxAtual();
}

/* ---------------- Tinta ---------------- */
function embrulhar(raizNo) {
  let i = 0;
  const andar = no => {
    for (const filho of [...no.childNodes]) {
      if (filho.nodeType === 3) {
        if (!filho.nodeValue.trim()) continue;
        const frag = document.createDocumentFragment();
        for (const parte of filho.nodeValue.split(/(\s+)/)) {
          if (!parte) continue;
          if (/^\s+$/.test(parte)) { frag.append(parte); continue; }
          const w = document.createElement("span"); w.className = "w";
          for (const ch of parte) {
            const c = document.createElement("span"); c.className = "c"; c.textContent = ch;
            c.style.setProperty("--i", i++); w.append(c);
          }
          frag.append(w);
        }
        filho.replaceWith(frag);
      } else if (filho.nodeType === 1 && !filho.classList.contains("sr-only") && filho.tagName !== "svg") andar(filho);
    }
  };
  andar(raizNo);
  return i;
}

function revelar(alvo) {
  return new Promise(resolve => {
    const i = Number(alvo.dataset.indice);
    if (alvo.dataset.indice === "" || !paginas[i]) return resolve();
    const ancora = paginas[i].ancora;
    const partes = alvo.querySelectorAll(".texto, .centro");
    const ms = VELOCIDADES[vel][1];
    if (revelados.has(ancora) || !ms) {
      revelados.add(ancora);
      partes.forEach(n => (n.style.visibility = ""));
      return resolve();
    }
    revelados.add(ancora);
    let total = 0;
    const originais = [...partes].map(n => n.innerHTML);
    partes.forEach(n => { total += embrulhar(n); n.style.visibility = ""; });
    alvo.classList.add("revelando");
    const item = { alvo, resolve, timer: 0 };
    const terminar = () => {
      clearTimeout(item.timer);
      alvo.classList.remove("revelando");
      // devolve o texto sem as letras separadas (mesma diagramação da paginação)
      partes.forEach((n, k) => { if (n.isConnected) n.innerHTML = originais[k]; });
      marcarRecentes();
      reveladoAtivo = reveladoAtivo.filter(x => x !== item);
      resolve();
    };
    item.terminar = terminar;
    item.timer = setTimeout(terminar, total * ms + 650);
    reveladoAtivo.push(item);
    tinta(total * ms);
  });
}
function completarTudo() { [...reveladoAtivo].forEach(r => r.terminar()); }

async function revelarVisiveis() {
  if (unica) await revelar($("p-dir"));
  else { await revelar($("p-esq")); await revelar($("p-dir")); }
}

/* ---------------- Virar ---------------- */
function irPara(alvoIdx, animar = true) {
  alvoIdx = Math.max(0, Math.min(maxAtual(), alvoIdx));
  if (ocupado || alvoIdx === atual || !aberto) return;
  completarTudo();
  const folha = $("folha"), frente = $("folha-frente"), verso = $("folha-verso");
  const indo = alvoIdx > atual;
  if (!animar || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    atual = alvoIdx; desenhar(); revelarVisiveis(); return;
  }
  ocupado = true;
  folheio();
  const de = atual;
  const dir = s => (dirDe(s) < paginas.length ? dirDe(s) : -2);
  if (unica) {
    preencher(frente, indo ? de : alvoIdx, "dir", true);
    verso.innerHTML = "";
    if (indo) preencher($("p-dir"), alvoIdx, "dir", true);
  } else if (indo) {
    preencher(frente, dir(de), "dir", true);
    preencher(verso, esqDe(alvoIdx), "esq", true);
    preencher($("p-dir"), dir(alvoIdx), "dir", true);
  } else {
    preencher(verso, esqDe(de), "esq", true);
    preencher(frente, dir(alvoIdx), "dir", true);
    preencher($("p-esq"), esqDe(alvoIdx), "esq", true);
  }
  folha.hidden = false;
  folha.className = "folha " + (indo ? "indo" : "voltando");
  const acabar = () => {
    folha.removeEventListener("animationend", acabar);
    atual = alvoIdx;
    desenhar();
    folha.hidden = true; folha.className = "folha";
    ocupado = false;
    revelarVisiveis();
  };
  folha.addEventListener("animationend", acabar);
}
const proxima = () => irPara(atual + 1);
const anterior = () => irPara(atual - 1);
function irParaPagina(k) {
  if (k < 0) return;
  irPara(unica ? k : Math.ceil(k / 2));
}

/* ---------------- Abrir / fechar ---------------- */
function abrir() {
  if (aberto) return;
  aberto = true;
  iniciarAudio(); capaSom();
  livro.classList.remove("fechado");
  $("capa").setAttribute("aria-label", "Capa do livro");
  $("capa").tabIndex = -1;
  ["barra", "ant", "prox", "dica", "credito"].forEach(id => ($(id).hidden = false));
  $("dica").textContent = unica ? "Toque na página para terminar de escrever · deslize para virar" : "Clique na página para terminar de escrever · setas para virar";
  $("capa").blur();
  atual = 0; desenhar();
  setTimeout(() => { if (aberto) livro.classList.add("aberto"); }, 1300);
  setTimeout(() => { revelarVisiveis(); }, 1150);
  setTimeout(() => ($("dica").hidden = true), 9000);
}
function fechar() {
  completarTudo();
  aberto = false; capaSom();
  if (!unica && atual !== 0) { atual = 0; desenhar(); }
  livro.classList.remove("aberto");
  requestAnimationFrame(() => livro.classList.add("fechado"));
  $("capa").setAttribute("aria-label", "Abrir o livro");
  $("capa").tabIndex = 0;
  ["barra", "ant", "prox", "dica", "credito"].forEach(id => ($(id).hidden = true));
}

/* ---------------- Ao vivo ---------------- */
function avisar(texto, alvo) {
  const caixa = $("aviso");
  $("aviso-texto").textContent = texto;
  $("aviso-ir").hidden = alvo === undefined || alvo < 0;
  caixa.dataset.alvo = alvo ?? -1;
  caixa.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => (caixa.hidden = true), 7000);
}

function marcarRecentes() {
  const agora = Date.now();
  for (const [k, ate] of recentes) if (ate < agora) recentes.delete(k);
  document.querySelectorAll("#p-esq p[data-k], #p-dir p[data-k]").forEach(p => {
    const ate = recentes.get(p.dataset.k);
    p.classList.toggle("recente", !!ate);
    if (ate) p.style.setProperty("--resta", Math.max(0, ate - agora) + "ms");
  });
}

function posicaoVisivel() {
  const i = unica ? atual : (dirDe(atual) < paginas.length ? dirDe(atual) : esqDe(atual));
  const p = paginas[Math.max(0, i)];
  return p ? { ancora: p.ancora, cap: p.cap, par: p.par } : null;
}

function indiceDe(pos) {
  if (!pos) return 0;
  let k = paginas.findIndex(p => p.ancora === pos.ancora);
  if (k >= 0) return k;
  if (pos.cap) {
    for (let i = 0; i < paginas.length; i++) if (paginas[i].cap === pos.cap && (paginas[i].par ?? 0) <= (pos.par ?? 0)) k = i;
  }
  return Math.max(0, k);
}

function irParaIndiceSemAnimar(k) {
  atual = Math.min(maxAtual(), unica ? k : Math.ceil(k / 2));
}

function marcarVisiveisComoLidas() {
  const idx = unica ? [atual] : [esqDe(atual), dirDe(atual)];
  idx.forEach(i => { if (paginas[i]) revelados.add(paginas[i].ancora); });
}

let recarregando = null;
function aoMudar() {
  clearTimeout(recarregando);
  recarregando = setTimeout(recarregarAoVivo, 250);
}

async function recarregarAoVivo() {
  const antes = new Map();
  capitulos.forEach(c => c.pars.forEach(p => antes.set(p.chave, p.texto)));
  const titulosAntes = new Map(capitulos.map(c => [c.id, c.titulo]));
  let lista;
  try { lista = await doBanco(); } catch { return; }
  const pos = posicaoVisivel();
  completarTudo();
  montar(lista);
  let primeiro = null;
  const ate = Date.now() + 4500;
  for (const c of capitulos) {
    if (!titulosAntes.has(c.id) || titulosAntes.get(c.id) !== c.titulo) primeiro ??= { cap: c.id, par: 0, ancora: `c${c.id}-abertura` };
    for (const p of c.pars) {
      if (antes.get(p.chave) !== p.texto) {
        recentes.set(p.chave, ate);
        primeiro ??= { cap: c.id, par: p.pi };
      }
    }
  }
  paginar();
  if (acompanhar && primeiro) irParaIndiceSemAnimar(indiceDe(primeiro));
  else irParaIndiceSemAnimar(indiceDe(pos));
  if (aberto) {
    marcarVisiveisComoLidas();
    desenhar();
    revelarVisiveis();
    marcarRecentes();
    if (primeiro) {
      const alvo = indiceDe(primeiro);
      const visiveis = unica ? [atual] : [esqDe(atual), dirDe(atual)];
      const cap = capitulos.find(c => c.id === primeiro.cap);
      if (!visiveis.includes(alvo)) avisar(`A lore foi atualizada · Capítulo ${cap?.numero ?? ""}`, alvo);
    }
  }
}

function ligarAoVivo() {
  if (!window.supabase) return;
  banco = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  banco.channel("lore")
    .on("postgres_changes", { event: "*", schema: "public", table: "capitulos" }, aoMudar)
    .subscribe(estado => {
      aoVivo = estado === "SUBSCRIBED";
      $("ao-vivo").hidden = !aoVivo;
      if (aoVivo && livro.dataset.pronto) aoMudar(); // ao reconectar, busca o que mudou
    });
}

/* ---------------- Som ---------------- */
let audio;
function iniciarAudio() {
  if (!som || audio) return;
  const A = window.AudioContext || window.webkitAudioContext;
  if (A) audio = new A();
}
function ruido(seg, freq, q, vol, ataque = .02) {
  if (!som || !audio) return;
  const t = audio.currentTime, n = Math.floor(audio.sampleRate * seg);
  const buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = audio.createBufferSource(); src.buffer = buf;
  const f = audio.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * .45, t + seg);
  const g = audio.createGain(); g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(.0001, t + seg);
  src.connect(f).connect(g).connect(audio.destination); src.start(t);
}
function folheio() { ruido(.42, 2600, .7, .22, .09); setTimeout(() => ruido(.12, 1500, 1.2, .12), 380); }
function capaSom() { iniciarAudio(); ruido(.5, 380, 1.5, .35, .01); ruido(.9, 900, .5, .08, .2); }
function tinta(ms) { if (ms > 400) ruido(Math.min(ms / 1000, 2.5), 5200, 2.5, .018, .3); }
/* ---------------- Eventos ---------------- */
function rotularBotoes() {
  $("b-tinta").textContent = "Tinta: " + VELOCIDADES[vel][0];
  raiz.style.setProperty("--vel", VELOCIDADES[vel][1] + "ms");
  $("b-som").textContent = som ? "Som ligado" : "Som desligado";
  $("b-som").setAttribute("aria-pressed", String(som));
  $("b-acompanhar").textContent = acompanhar ? "Acompanhar: sim" : "Acompanhar: não";
  $("b-acompanhar").setAttribute("aria-pressed", String(acompanhar));
}

function ligarEventos() {
  $("capa").addEventListener("click", () => { if (!aberto) abrir(); });
  $("prox").addEventListener("click", proxima);
  $("ant").addEventListener("click", anterior);
  $("b-fechar").addEventListener("click", fechar);
  $("b-sumario").addEventListener("click", () => irParaPagina(paginas.findIndex(p => p.ancora === "sumario")));
  $("b-acompanhar").addEventListener("click", () => { acompanhar = !acompanhar; guardar("lourenzzo-acompanhar", acompanhar); rotularBotoes(); });
  $("aviso-ir").addEventListener("click", () => { $("aviso").hidden = true; irParaPagina(Number($("aviso").dataset.alvo)); });
  $("aviso-x").addEventListener("click", () => ($("aviso").hidden = true));
  $("b-tinta").addEventListener("click", () => { vel = (vel + 1) % VELOCIDADES.length; guardar("lourenzzo-tinta", vel); rotularBotoes(); });
  $("b-som").addEventListener("click", () => { som = !som; guardar("lourenzzo-som", som); if (som) iniciarAudio(); rotularBotoes(); });

  for (const lado of ["p-esq", "p-dir"]) {
    $(lado).addEventListener("click", e => {
      const ir = e.target.closest("[data-ir]");
      if (ir) { irParaPagina(Number(ir.dataset.ir)); return; }
      if (e.target.closest("a,button")) return;
      if (reveladoAtivo.length) { completarTudo(); return; }
      if (unica) {
        const r = $(lado).getBoundingClientRect();
        (e.clientX - r.left < r.width * .35 ? anterior : proxima)();
      } else (lado === "p-dir" ? proxima : anterior)();
    });
  }

  addEventListener("keydown", e => {
    if (!aberto) { if ((e.key === "Enter" || e.key === " ") && document.activeElement === $("capa")) return; if (e.key === "ArrowRight") abrir(); return; }
    if (e.key === "Escape") { $("aviso").hidden = true; completarTudo(); return; }
    if (e.target.matches?.("button, a") && (e.key === " " || e.key === "Enter")) return;
    if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); reveladoAtivo.length ? completarTudo() : proxima(); }
    if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); anterior(); }
  });

  let toque = null;
  $("cena").addEventListener("touchstart", e => { toque = [e.touches[0].clientX, e.touches[0].clientY, Date.now()]; }, { passive: true });
  $("cena").addEventListener("touchend", e => {
    if (!toque || !aberto) return;
    const dx = e.changedTouches[0].clientX - toque[0], dy = e.changedTouches[0].clientY - toque[1];
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - toque[2] < 700) {
      e.preventDefault();
      (dx < 0 ? proxima : anterior)();
    }
    toque = null;
  });

  let espera;
  addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const nova = medir();
      if (nova === medidas) return;
      medidas = nova;
      completarTudo();
      const pos = posicaoVisivel();
      paginar();
      irParaIndiceSemAnimar(indiceDe(pos));
      if (aberto) { desenhar(); revelarVisiveis(); }
    }, 220);
  });
}

async function iniciar() {
  rotularBotoes();
  medidas = medir();
  ligarEventos();
  try {
    await Promise.all(["400 18px 'EB Garamond'", "400 18px UnifrakturMaguntia", "600 12px Cinzel", "italic 18px 'IM Fell English'"].map(f => document.fonts.load(f)));
  } catch {}
  ligarAoVivo();
  await carregarCapitulos();
  paginar();
  desenhar();
  livro.dataset.pronto = "1";
}
iniciar();
