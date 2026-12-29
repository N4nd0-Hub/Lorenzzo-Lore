"use strict";

/* ============================================================
   Até o Mar Nos Encontrar · livro interativo da lore de Lourenzzo

   Os capítulos ficam no Supabase e são escritos em escrever.html.
   Quem estiver com o livro aberto vê as mudanças na hora.
   Se o banco não responder, o livro usa os arquivos de capitulos/.
   ============================================================ */

const SUPABASE_URL = "https://spjzctkcuccnmpmevdfk.supabase.co";
const SUPABASE_KEY = "sb_publishable_QCCzRhL4Xd8inW7l4Z1alw_iRODSWvE";
const RESERVA = ["capitulos/01-o-encontro.txt"];
const PADRAO = {
  capa_l1: "Até o Mar", capa_l2: "nos", capa_l3: "Encontrar", capa_nome: "Lourenzzo",
  rosto_sobre: "A história de", rosto_l1: "Até o Mar", rosto_rubro: "nos", rosto_l2: "Encontrar",
  rosto_sub: "Crônica de Lourenzzo, órfão do mar,\ne do homem que o encontrou entre os escombros",
  rosto_pe: "Ordem da Santa Vigília",
  epigrafe: "O mar acolhe toda criatura nascida sob os céus. Confiamos à sua guarda aqueles de quem hoje nos despedimos.",
  epigrafe_autor: "Oração dos sepultamentos",
  diario_titulo: "Anotações de Lourenzzo", diario_sub: "Desenhos, recortes e lembranças da jornada",
  fim_titulo: "A história continua…",
  fim_texto: "",
};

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
let anotacoes = [];
let dadosLivro = { ...PADRAO };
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
const ESCALAS = [.85, .92, 1, 1.1, 1.2, 1.32, 1.45];
let escala = ler("lourenzzo-escala", 2);
if (!(escala in ESCALAS)) escala = 2;
let modo = ler("lourenzzo-modo", null) ?? (matchMedia("(max-width: 760px)").matches ? "rolagem" : "livro");
let rolando = false;

const ORNAMENTO = `<svg class="ornamento" viewBox="0 0 240 18" aria-hidden="true"><g fill="currentColor"><path d="M120 2l7 7-7 7-7-7z"/><path d="M8 9h96M136 9h96" stroke="currentColor" stroke-width="1.2"/><circle cx="104" cy="9" r="2"/><circle cx="136" cy="9" r="2"/><path d="M60 9c8-6 16-6 20 0-4-3-10-3-20 0zM180 9c-8-6-16-6-20 0 4-3 10-3 20 0z"/></g></svg>`;
const EMBLEMA = `<svg class="emblema" viewBox="-235 -250 470 580" aria-hidden="true"><g fill="currentColor"><path fill-rule="evenodd" d="M-21 -104 L21 -104 L21 -21 L104 -21 L104 21 L21 21 L21 250 L-21 250 L-21 21 L-104 21 L-104 -21 L-21 -21 Z M-12.5 -98 L-9.5 -98 L-9.5 -15 L-12.5 -15 Z M-12.5 15 L-9.5 15 L-9.5 244 L-12.5 244 Z M15 -12.5 L98 -12.5 L98 -9.5 L15 -9.5 Z M-98 -12.5 L-15 -12.5 L-15 -9.5 L-98 -9.5 Z M9.5 -98 L12.5 -98 L12.5 -15 L9.5 -15 Z M9.5 15 L12.5 15 L12.5 244 L9.5 244 Z M15 9.5 L98 9.5 L98 12.5 L15 12.5 Z M-98 9.5 L-15 9.5 L-15 12.5 L-98 12.5 Z M0 -12 C5 -5 5 -5 12 0 C5 5 5 5 0 12 C-5 5 -5 5 -12 0 C-5 -5 -5 -5 0 -12 Z"/><circle r="3.2"/><g transform="translate(0 -102)"><g fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"><path d="M-32 -12 C-54 -12 -70 2 -65 18 C-60 32 -41 30 -42 17 C-43 8 -53 9 -51 16"/><path d="M-38 -46 C-60 -52 -70 -74 -59 -86 C-49 -96 -34 -89 -39 -79 C-43 -72 -52 -76 -50 -81"/><path d="M32 -12 C54 -12 70 2 65 18 C60 32 41 30 42 17 C43 8 53 9 51 16"/><path d="M38 -46 C60 -52 70 -74 59 -86 C49 -96 34 -89 39 -79 C43 -72 52 -76 50 -81"/></g><path fill-rule="evenodd" d="M-19 4 C-19 -8 -36 -12 -40 -34 C-44 -58 -22 -82 0 -116 C22 -82 44 -58 40 -34 C36 -12 19 -8 19 4 L-19 4 Z M-16.3 -3.8 C-16.3 -14.2 -31 -17.6 -34.4 -36.5 C-37.8 -57.2 -18.9 -77.8 0 -107 C18.9 -77.8 37.8 -57.2 34.4 -36.5 C31 -17.6 16.3 -14.2 16.3 -3.8 L-16.3 -3.8 Z M-14.8 -8.3 C-14.8 -17.7 -28.1 -20.8 -31.2 -38 C-34.3 -56.7 -17.2 -75.4 0 -101.9 C17.2 -75.4 34.3 -56.7 31.2 -38 C28.1 -20.8 14.8 -17.7 14.8 -8.3 L-14.8 -8.3 Z M0 -98 C16 -80 21 -56 0 -24 C-21 -56 -16 -80 0 -98 Z"/><circle cy="-62" r="4.8"/></g><g transform="translate(102 0) rotate(90)"><g fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"><path d="M-32 -12 C-54 -12 -70 2 -65 18 C-60 32 -41 30 -42 17 C-43 8 -53 9 -51 16"/><path d="M-38 -46 C-60 -52 -70 -74 -59 -86 C-49 -96 -34 -89 -39 -79 C-43 -72 -52 -76 -50 -81"/><path d="M32 -12 C54 -12 70 2 65 18 C60 32 41 30 42 17 C43 8 53 9 51 16"/><path d="M38 -46 C60 -52 70 -74 59 -86 C49 -96 34 -89 39 -79 C43 -72 52 -76 50 -81"/></g><path fill-rule="evenodd" d="M-19 4 C-19 -8 -36 -12 -40 -34 C-44 -58 -22 -82 0 -116 C22 -82 44 -58 40 -34 C36 -12 19 -8 19 4 L-19 4 Z M-16.3 -3.8 C-16.3 -14.2 -31 -17.6 -34.4 -36.5 C-37.8 -57.2 -18.9 -77.8 0 -107 C18.9 -77.8 37.8 -57.2 34.4 -36.5 C31 -17.6 16.3 -14.2 16.3 -3.8 L-16.3 -3.8 Z M-14.8 -8.3 C-14.8 -17.7 -28.1 -20.8 -31.2 -38 C-34.3 -56.7 -17.2 -75.4 0 -101.9 C17.2 -75.4 34.3 -56.7 31.2 -38 C28.1 -20.8 14.8 -17.7 14.8 -8.3 L-14.8 -8.3 Z M0 -98 C16 -80 21 -56 0 -24 C-21 -56 -16 -80 0 -98 Z"/><circle cy="-62" r="4.8"/></g><g transform="translate(-102 0) rotate(-90)"><g fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"><path d="M-32 -12 C-54 -12 -70 2 -65 18 C-60 32 -41 30 -42 17 C-43 8 -53 9 -51 16"/><path d="M-38 -46 C-60 -52 -70 -74 -59 -86 C-49 -96 -34 -89 -39 -79 C-43 -72 -52 -76 -50 -81"/><path d="M32 -12 C54 -12 70 2 65 18 C60 32 41 30 42 17 C43 8 53 9 51 16"/><path d="M38 -46 C60 -52 70 -74 59 -86 C49 -96 34 -89 39 -79 C43 -72 52 -76 50 -81"/></g><path fill-rule="evenodd" d="M-19 4 C-19 -8 -36 -12 -40 -34 C-44 -58 -22 -82 0 -116 C22 -82 44 -58 40 -34 C36 -12 19 -8 19 4 L-19 4 Z M-16.3 -3.8 C-16.3 -14.2 -31 -17.6 -34.4 -36.5 C-37.8 -57.2 -18.9 -77.8 0 -107 C18.9 -77.8 37.8 -57.2 34.4 -36.5 C31 -17.6 16.3 -14.2 16.3 -3.8 L-16.3 -3.8 Z M-14.8 -8.3 C-14.8 -17.7 -28.1 -20.8 -31.2 -38 C-34.3 -56.7 -17.2 -75.4 0 -101.9 C17.2 -75.4 34.3 -56.7 31.2 -38 C28.1 -20.8 14.8 -17.7 14.8 -8.3 L-14.8 -8.3 Z M0 -98 C16 -80 21 -56 0 -24 C-21 -56 -16 -80 0 -98 Z"/><circle cy="-62" r="4.8"/></g><g transform="translate(0 248) rotate(180)"><g fill="none" stroke="currentColor" stroke-width="7.3" stroke-linecap="round"><path d="M-21.1 -7.9 C-35.6 -7.9 -46.2 1.3 -42.9 11.9 C-39.6 21.1 -27.1 19.8 -27.7 11.2 C-28.4 5.3 -35 5.9 -33.7 10.6"/><path d="M-25.1 -30.4 C-39.6 -34.3 -46.2 -48.8 -38.9 -56.8 C-32.3 -63.4 -22.4 -58.7 -25.7 -52.1 C-28.4 -47.5 -34.3 -50.2 -33 -53.5"/><path d="M21.1 -7.9 C35.6 -7.9 46.2 1.3 42.9 11.9 C39.6 21.1 27.1 19.8 27.7 11.2 C28.4 5.3 35 5.9 33.7 10.6"/><path d="M25.1 -30.4 C39.6 -34.3 46.2 -48.8 38.9 -56.8 C32.3 -63.4 22.4 -58.7 25.7 -52.1 C28.4 -47.5 34.3 -50.2 33 -53.5"/></g><path fill-rule="evenodd" d="M-12.5 2.6 C-12.5 -5.3 -23.8 -7.9 -26.4 -22.4 C-29 -38.3 -14.5 -54.1 0 -76.6 C14.5 -54.1 29 -38.3 26.4 -22.4 C23.8 -7.9 12.5 -5.3 12.5 2.6 L-12.5 2.6 Z M-10.8 -2.5 C-10.8 -9.3 -20.4 -11.6 -22.7 -24.1 C-25 -37.7 -12.5 -51.3 0 -70.6 C12.5 -51.3 25 -37.7 22.7 -24.1 C20.4 -11.6 10.8 -9.3 10.8 -2.5 L-10.8 -2.5 Z M-9.8 -5.5 C-9.8 -11.7 -18.5 -13.7 -20.6 -25.1 C-22.7 -37.4 -11.3 -49.8 0 -67.3 C11.3 -49.8 22.7 -37.4 20.6 -25.1 C18.5 -13.7 9.8 -11.7 9.8 -5.5 L-9.8 -5.5 Z M0 -64.7 C10.6 -52.8 13.9 -37 0 -15.8 C-13.9 -37 -10.6 -52.8 0 -64.7 Z"/><circle cy="-40.9" r="3.2"/></g></g></svg>`;

/* ---------------- Texto ---------------- */
function esc(s) { return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
const D = k => dadosLivro[k] ?? PADRAO[k] ?? "";
const quebras = t => esc(t).replace(/\n/g, "<br>");

function paragrafosDe(texto) {
  return String(texto || "").replace(/\r/g, "").split(/\n+/).map(p => p.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function montar(lista) {
  capitulos = lista.map((c, i) => {
    const pars = paragrafosDe(c.texto).map((texto, pi) => ({
      texto, chave: `${c.id}:${pi}`, pi,
      tokens: window.Diario ? Diario.palavras(texto) : (texto.match(/\S+/g) || []).map(t => ({ t })),
      fala: /^[—–-]/.test(texto), inicio: pi === 0 && /^\p{L}/u.test(texto), verso: pi + 1,
    }));
    return { id: String(c.id), numero: romano(i + 1), titulo: c.titulo || "Sem título", pars };
  });
}

async function doBanco() {
  if (!banco) throw new Error("sem banco");
  const [c, a, l] = await Promise.all([
    banco.from("capitulos").select("id, ordem, titulo, texto").order("ordem"),
    banco.from("anotacoes").select("id, ordem, titulo, tipo, subtitulo, texto, imagens").order("ordem"),
    banco.from("livro").select("dados").maybeSingle(),
  ]);
  if (c.error) throw c.error;
  anotacoes = a.error ? [] : a.data.map(x => ({ ...x, itens: x.imagens || [] }));
  dadosLivro = { ...PADRAO, ...((!l.error && l.data?.dados) || {}) };
  aplicarCapa();
  return c.data;
}

function aplicarCapa() {
  const t = document.querySelector(".capa-titulo");
  if (!t) return;
  t.querySelector(".t1").textContent = D("capa_l1");
  t.querySelector(".t2").textContent = D("capa_l2");
  t.querySelector(".t3").textContent = D("capa_l3");
  t.querySelector(".t2").hidden = !D("capa_l2");
  document.querySelector(".capa-nome").textContent = D("capa_nome");
  const nome = document.querySelector(".ex-l2"); if (nome) nome.textContent = D("capa_nome");
  document.title = [D("capa_l1"), D("capa_l2"), D("capa_l3")].filter(Boolean).join(" ") + " · " + D("capa_nome");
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

function htmlTokens(tokens) {
  return window.Diario ? Diario.htmlPalavras(tokens) : esc(tokens.map(t => t.t).join(" "));
}

function htmlPar(par, de, ate) {
  const cls = [];
  if (de > 0) cls.push("cont");
  if (par.fala) cls.push("fala");
  if (par.inicio && de === 0) cls.push("inicio");
  let h = `<p class="${cls.join(" ")}" data-k="${par.chave}">`;
  let toks = par.tokens.slice(de, ate);
  if (de === 0) {
    if (par.inicio) {
      const [primeira, ...resto] = [...toks[0].t];
      h += `<span class="capitular" aria-hidden="true">${esc(primeira)}</span><span class="sr-only">${esc(primeira)}</span>`;
      toks = [{ ...toks[0], t: resto.join("") }, ...toks.slice(1)];
    } else h += `<span class="vers">${par.verso}</span>`;
  }
  return h + htmlTokens(toks) + "</p>";
}

/* ---------------- Páginas ---------------- */
function casca(conteudo, { cabeca = "", numero = "", classe = "" } = {}) {
  return `<div class="miolo ${classe}">${cabeca ? `<div class="cabeca"><span>${cabeca}</span></div>` : ""}${conteudo}${numero ? `<div class="rodape">${numero}</div>` : ""}</div>`;
}

function paginaFixa(ancora, render) { return { ancora, render }; }
const cabecaLivro = () => [D("capa_l1"), D("capa_l2"), D("capa_l3")].filter(Boolean).join(" ");

function rosto() {
  return casca(`<div class="centro">
    <p class="sobre">${esc(D("rosto_sobre"))}</p>
    <h2>${esc(D("rosto_l1"))}${D("rosto_rubro") ? `<br><span class="rubro">${esc(D("rosto_rubro"))}</span>` : "<br>"} ${esc(D("rosto_l2"))}</h2>
    <p class="sub">${quebras(D("rosto_sub"))}</p>
    ${EMBLEMA}
    <p class="pe">${esc(D("rosto_pe"))}</p>
  </div>`, { classe: "rosto" });
}
function epigrafe() {
  return casca(`<div class="centro"><blockquote>${quebras(D("epigrafe"))}</blockquote><cite>${esc(D("epigrafe_autor"))}</cite>${ORNAMENTO}</div>`, { classe: "epigrafe" });
}
function sumario() {
  const itens = capitulos.map(c => {
    const pag = paginas.findIndex(p => p.ancora === `c${c.id}-abertura`);
    return `<li><button type="button" data-ir="${pag}"><span class="rom">${c.numero}</span><span>${esc(c.titulo)}</span><span class="pont"></span><span>${pag + 1}</span></button></li>`;
  }).join("");
  const diario = paginas.findIndex(p => p.ancora === "diario");
  return casca(`<h2>Sumário</h2>${ORNAMENTO}<ol>${itens}
    <li class="diario-item"><button type="button" data-ir="${diario}"><span class="rom">✎</span><span>${esc(D("diario_titulo"))}</span><span class="pont"></span><span>${diario + 1}</span></button></li>
  </ol>`, { classe: "sumario" });
}
function branca() {
  return casca(`<div class="centro">${EMBLEMA}</div>`, { classe: "branca" });
}
function fim() {
  return casca(`<div class="centro">
    ${ORNAMENTO}
    <p class="continua">${esc(D("fim_titulo"))}</p>
    ${D("fim_texto").trim() ? `<p class="conv">${quebras(D("fim_texto"))}</p>` : ""}
    <div class="botoes">
      <button class="botao-livro" type="button" data-ir="0">Voltar ao início</button>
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
    if (!rolando && lista.length % 2 === 1) lista.push(paginaFixa(`c${cap.id}-branca`, branca));
    let par = 0, de = 0, primeira = true;
    const total = cap.pars.length;
    if (!total) {
      const titulo = cap.titulo;
      lista.push({ ancora: `c${cap.id}-abertura`, cap: cap.id, par: 0, render: (num, lado) => casca(`<div class="texto"><div class="abertura"><div class="num">Capítulo ${cap.numero}</div><h2>${esc(cap.titulo)}</h2>${ORNAMENTO}</div><p class="vazio">Estas páginas ainda estão em branco…</p></div>`, { cabeca: lado === "esq" ? esc(cabecaLivro()) : esc(titulo), numero: num }) });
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
      // se o resto do capítulo é pouco, aperta um pouco as linhas desta página
      // para não deixar uma ou duas linhas sozinhas numa página nova
      let aperto = "";
      if (par < total) {
        let resto = htmlPar(cap.pars[par], de, cap.pars[par].tokens.length);
        for (let j = par + 1; j < total; j++) resto += htmlPar(cap.pars[j], 0, cap.pars[j].tokens.length);
        texto.classList.add("apertada");
        texto.innerHTML = html + resto;
        if (cabe(texto)) { html = texto.innerHTML; par = total; de = 0; aperto = " apertada"; }
        texto.classList.remove("apertada");
      }
      const corpo = html;
      const titulo = cap.titulo;
      lista.push({ ancora, cap: cap.id, par: inicioPar, render: (num, lado) => casca(`<div class="texto${aperto}">${corpo}</div>`, { cabeca: lado === "esq" ? esc(cabecaLivro()) : esc(titulo), numero: num }) });
      primeira = false;
    }
  }

  paginarDiario(lista, sonda, cabe);
  lista.push(paginaFixa("fim", fim));
  $("medidor").innerHTML = "";
  paginas = lista;
}

const ORDEM_TIPOS = ["tripulacao", "sessao", "jornada", "pessoa", "lugar", "outro"];
function paginarDiario(lista, sonda, cabe) {
  if (!rolando && lista.length % 2 === 1) lista.push(paginaFixa("diario-branca", branca));
  lista.push(paginaFixa("diario", () => casca(`<div class="centro diario-abre">
      <p class="sobre">Caderno de bordo</p>
      <h2>${esc(D("diario_titulo"))}</h2>
      <p class="sub">${quebras(D("diario_sub"))}</p>
      ${ORNAMENTO}
      ${anotacoes.length ? "" : `<p class="vazio-diario">Ainda não há nada escrito aqui.</p>`}
    </div>`, { classe: "rosto diario-rosto" })));
  if (!anotacoes.length || !window.Diario) return;

  // índice das anotações (agrupado por tipo)
  const grupos = ORDEM_TIPOS.map(t => [t, anotacoes.filter(a => (a.tipo || "jornada") === t)]).filter(([, l]) => l.length);
  const linhasIndice = grupos.flatMap(([t, l]) => [{ grupo: t }, ...l.map(a => ({ a }))]);
  const htmlIndice = (de, ate) => `${de === 0 ? `<h2>Índice</h2>` : ""}<ol class="indice">${linhasIndice.slice(de, ate).map(x => x.grupo
    ? `<li class="grupo">${esc(Diario.TIPOS[x.grupo])}</li>`
    : (() => { const k = paginas.findIndex(p => p.ancora === `a${x.a.id}-0`); return `<li><button type="button" data-ir="${k}"><span>${esc(x.a.titulo || "Sem título")}</span>${x.a.subtitulo ? `<small>${esc(x.a.subtitulo)}</small>` : ""}<span class="pont"></span><span>${k + 1}</span></button></li>`; })()).join("")}</ol>`;
  let ini = 0, k = 0;
  while (ini < linhasIndice.length) {
    let fimI = ini + 1;
    for (let t = linhasIndice.length; t > ini; t--) {
      sonda.innerHTML = casca(`<div class="texto">${htmlIndice(ini, t).replace(/data-ir="-1"/g, "")}</div>`, { cabeca: "x", numero: "0", classe: "sumario indice-pag" });
      if (cabe(sonda.querySelector(".texto"))) { fimI = t; break; }
    }
    const a0 = ini, b0 = fimI;
    lista.push({ ancora: `indice-${k++}`, render: (num, lado) => casca(`<div class="texto">${htmlIndice(a0, b0)}</div>`, { cabeca: lado === "esq" ? esc(D("diario_titulo")) : "Índice", numero: num, classe: "sumario indice-pag" }) });
    ini = fimI;
  }

  // área útil da página para a letra à mão
  sonda.innerHTML = casca(`<div class="texto"></div>`, { cabeca: "x", numero: "0" });
  const caixa = sonda.querySelector(".texto");
  const W = caixa.clientWidth, H = caixa.clientHeight;
  const fs = parseFloat(getComputedStyle($("medidor")).getPropertyValue("--fs")) || 17;
  for (const a of anotacoes) {
    const pags = Diario.diagramar(a, W, H, fs);
    pags.forEach((pg, n) => {
      const html = Diario.htmlPagina(pg, W, H);
      lista.push({ ancora: `a${a.id}-${n}`, anot: a.id, render: (num, lado) => casca(`<div class="texto diario">${html}</div>`, { cabeca: lado === "esq" ? esc(D("diario_titulo")) : esc(a.titulo || "Sem título"), numero: num, classe: "pag-diario" }) });
    });
  }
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
  const k = ESCALAS[escala];
  rolando = modo === "rolagem";
  unica = vw < 760 || vw / vh < 1.1;
  const topo = vw < 760 ? 74 : 58, baixo = unica ? 86 : 64;
  const altDisp = vh - topo - baixo;
  let ph = Math.min(altDisp, 920), pw = ph * .7;
  const maxW = unica ? vw - 28 : (vw - 140) / 2;
  if (pw > maxW) { pw = maxW; ph = Math.min(altDisp, pw / (unica ? .6 : .7)); }
  const fs = Math.max(13.5, Math.min(18.5, pw * .033)) * k;
  raiz.style.setProperty("--pw", pw.toFixed(1) + "px");
  raiz.style.setProperty("--ph", ph.toFixed(1) + "px");
  raiz.style.setProperty("--fs", fs.toFixed(2) + "px");
  $("cena").style.paddingTop = (topo - baixo) / 2 + "px";
  livro.classList.toggle("unica", unica);
  // modo rolagem: páginas mais largas, uma embaixo da outra (só o rolo e o medidor usam essas medidas)
  let chave = `${unica}|${pw.toFixed(0)}|${ph.toFixed(0)}|${k}`;
  for (const el of [$("rolo"), $("medidor")]) for (const v of ["--pw", "--ph", "--fs"]) el.style.removeProperty(v);
  let larguraTexto = pw * .755;
  if (rolando) {
    const rpw = Math.min(vw - (vw < 500 ? 16 : 40), 660);
    const rph = Math.round(rpw / .7);
    const rfs = Math.max(15, Math.min(19.5, rpw * .036)) * k;
    for (const el of [$("rolo"), $("medidor")]) {
      el.style.setProperty("--pw", rpw.toFixed(1) + "px");
      el.style.setProperty("--ph", rph + "px");
      el.style.setProperty("--fs", rfs.toFixed(2) + "px");
    }
    larguraTexto = rpw * .755;
    chave += `|r${rpw.toFixed(0)}`;
  }
  // em colunas estreitas, sem hifenização, o texto justificado abre buracos: alinha à esquerda
  raiz.classList.toggle("estreita", larguraTexto / (parseFloat(getComputedStyle(rolando ? $("medidor") : raiz).getPropertyValue("--fs")) || 17) < 24);
  return chave;
}

/* ---------------- Exibição ---------------- */
const esqDe = s => (s > 0 ? 2 * s - 1 : -1); // -1 = guarda (verso da capa)
const dirDe = s => 2 * s;
const porPagina = () => unica || rolando;
const maxAtual = () => (porPagina() ? paginas.length - 1 : Math.floor(paginas.length / 2));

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
  if (rolando) { desenharRolo(); return; }
  if (unica) {
    preencher($("p-dir"), atual, "dir", true);
    $("p-esq").innerHTML = "";
  } else {
    preencher($("p-esq"), esqDe(atual), "esq", true);
    preencher($("p-dir"), dirDe(atual) < paginas.length ? dirDe(atual) : -2, "dir", true);
  }
  atualizarSetas();
  marcarRecentes();
  depoisDeMover();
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
  if (rolando) { if (aberto) { atual = alvoIdx; rolarPara(atual); } return; }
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
  irPara(porPagina() ? k : Math.ceil(k / 2));
}

/* ---------------- Abrir / fechar ---------------- */
function abrir() {
  if (aberto) return;
  aberto = true;
  iniciarAudio(); capaSom();
  $("capa").setAttribute("aria-label", "Capa do livro");
  $("capa").tabIndex = -1;
  $("capa").blur();
  $("barra").hidden = false;
  atual = 0;
  if (rolando) {
    livro.classList.remove("fechado");
    setTimeout(() => { if (aberto && rolando) mostrarRolo(); }, 650);
  } else {
    livro.classList.remove("fechado");
    ["ant", "prox"].forEach(id => ($(id).hidden = false));
    dicaAte = Date.now() + 7000;
    setTimeout(atualizarProgresso, 7100);
    desenhar();
    setTimeout(() => { if (aberto) livro.classList.add("aberto"); }, 1300);
    setTimeout(() => { revelarVisiveis(); }, 1150);
  }
  const salva = ler("lourenzzo-posicao", null);
  setTimeout(() => oferecerRetomar(salva), rolando ? 1100 : 1700);
}
function fechar() {
  completarTudo(); fecharCartao(); fecharAjustes();
  aberto = false; capaSom();
  $("rolo").hidden = true; $("cena").hidden = false;
  if (!unica && atual !== 0 && !rolando) { atual = 0; desenhar(); }
  livro.classList.remove("aberto");
  requestAnimationFrame(() => livro.classList.add("fechado"));
  $("capa").setAttribute("aria-label", "Abrir o livro");
  $("capa").tabIndex = 0;
  ["barra", "ant", "prox", "dica", "progresso"].forEach(id => ($(id).hidden = true));
}

/* ---------------- Modo rolagem ---------------- */
let observador = null;
function mostrarRolo() {
  $("cena").hidden = true;
  ["ant", "prox", "dica"].forEach(id => ($(id).hidden = true));
  $("rolo").hidden = false;
  desenharRolo();
}
function desenharRolo() {
  const rolo = $("rolo");
  if (rolo.hidden) return;
  // guarda onde o leitor está dentro da página atual, para não pular
  const antes = rolo.querySelector(`[data-indice="${atual}"]`);
  const deslocamento = antes ? rolo.scrollTop - antes.offsetTop : 0;
  observador?.disconnect();
  rolo.innerHTML = paginas.map((p, i) => `<section class="pagina dir rolo-pag" data-indice="${i}" aria-label="Página ${i + 1}"></section>`).join("");
  observador = new IntersectionObserver(entradas => {
    for (const e of entradas) if (e.isIntersecting && !e.target.dataset.cheia) encherRolo(e.target);
  }, { root: rolo, rootMargin: "1600px 0px" });
  rolo.querySelectorAll(".rolo-pag").forEach(el => observador.observe(el));
  const alvo = rolo.querySelector(`[data-indice="${atual}"]`);
  if (alvo) { encherRolo(alvo); rolo.scrollTop = alvo.offsetTop + (antes ? deslocamento : -12); }
  atualizarProgresso();
}
function encherRolo(el) {
  const i = Number(el.dataset.indice);
  el.innerHTML = htmlPagina(i, "dir");
  el.dataset.cheia = "1";
  revelados.add(paginas[i]?.ancora);
  marcarRecentes();
}
function rolarPara(i, suave = true) {
  const el = $("rolo").querySelector(`[data-indice="${i}"]`);
  if (!el) return;
  encherRolo(el);
  $("rolo").scrollTo({ top: el.offsetTop - 12, behavior: suave && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
}
function indiceNoRolo() {
  const rolo = $("rolo"), topo = rolo.scrollTop + rolo.clientHeight * .3;
  let i = 0;
  for (const el of rolo.children) { if (el.offsetTop <= topo) i = Number(el.dataset.indice); else break; }
  return i;
}

/* ---------------- Posição, progresso e retomar ---------------- */
function rotuloDe(i) {
  const p = paginas[i];
  if (!p) return "";
  if (p.cap) { const c = capitulos.find(x => x.id === p.cap); if (c) return `Capítulo ${c.numero} · ${c.titulo}`; }
  if (p.anot) { const a = anotacoes.find(x => x.id === p.anot); return `${D("diario_titulo")} · ${a?.titulo || "Sem título"}`; }
  if (p.ancora?.startsWith("indice") || p.ancora === "diario") return D("diario_titulo");
  if (p.ancora === "sumario") return "Sumário";
  if (p.ancora === "fim") return "Fim";
  return "Abertura";
}
function paginaVisivel() {
  if (porPagina()) return atual;
  const d = dirDe(atual);
  return d < paginas.length ? d : esqDe(atual);
}
function atualizarProgresso() {
  if (!aberto || !paginas.length) { $("progresso").hidden = true; return; }
  const i = Math.max(0, paginaVisivel());
  $("progresso").hidden = false;
  $("prog-texto").textContent = !rolando && Date.now() < dicaAte
    ? (unica ? "Toque na página para terminar de escrever · deslize para virar" : "Clique na página para terminar de escrever · setas para virar")
    : `${rotuloDe(i)} · página ${i + 1} de ${paginas.length}`;
  $("prog-i").style.width = ((i + 1) / paginas.length * 100).toFixed(1) + "%";
}
let salvarPos = 0, dicaAte = 0;
function depoisDeMover() {
  atualizarProgresso();
  clearTimeout(salvarPos);
  salvarPos = setTimeout(() => { if (aberto) guardar("lourenzzo-posicao", posicaoVisivel()); }, 400);
}
function oferecerRetomar(pos) {
  if (!aberto || !pos?.ancora) return;
  const k = indiceDe(pos);
  const inicioLeitura = paginas.findIndex(p => p.cap);
  if (k <= Math.max(2, inicioLeitura) || k === paginaVisivel()) return;
  avisar(`Continuar de onde você parou? ${rotuloDe(k)}`, k, "Continuar", 15000, true);
}

/* ---------------- Ajustes de leitura ---------------- */
function abrirAjustes() { $("ajustes").hidden = false; $("b-ajustes").setAttribute("aria-expanded", "true"); }
function fecharAjustes() { $("ajustes").hidden = true; $("b-ajustes").setAttribute("aria-expanded", "false"); }
function relayout() {
  const pos = aberto ? posicaoVisivel() : null;
  medidas = medir();
  completarTudo();
  paginar();
  irParaIndiceSemAnimar(indiceDe(pos));
  if (!aberto) return;
  if (rolando) mostrarRolo();
  else {
    $("rolo").hidden = true; $("cena").hidden = false;
    ["ant", "prox"].forEach(id => ($(id).hidden = false));
    livro.classList.remove("fechado"); livro.classList.add("aberto");
    marcarVisiveisComoLidas();
    desenhar();
  }
  atualizarProgresso();
}

/* ---------------- Ao vivo ---------------- */
function avisar(texto, alvo, botao = "Ir até lá", ms = 7000, fixo = false) {
  const caixa = $("aviso");
  if (avisar.fixo && !caixa.hidden && !fixo) return; // o "continuar de onde parou" tem prioridade
  avisar.fixo = fixo;
  $("aviso-texto").textContent = texto;
  $("aviso-ir").textContent = botao;
  $("aviso-ir").hidden = alvo === undefined || alvo < 0;
  caixa.dataset.alvo = alvo ?? -1;
  caixa.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { caixa.hidden = true; avisar.fixo = false; }, ms);
}

function marcarRecentes() {
  const agora = Date.now();
  for (const [k, ate] of recentes) if (ate < agora) recentes.delete(k);
  document.querySelectorAll("#p-esq p[data-k], #p-dir p[data-k], #rolo p[data-k]").forEach(p => {
    const ate = recentes.get(p.dataset.k);
    p.classList.toggle("recente", !!ate);
    if (ate) p.style.setProperty("--resta", Math.max(0, ate - agora) + "ms");
  });
}

function posicaoVisivel() {
  const i = porPagina() ? atual : (dirDe(atual) < paginas.length ? dirDe(atual) : esqDe(atual));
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
  atual = Math.min(maxAtual(), porPagina() ? k : Math.ceil(k / 2));
}

function marcarVisiveisComoLidas() {
  const idx = porPagina() ? [atual] : [esqDe(atual), dirDe(atual)];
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
  const anotAntes = new Map(anotacoes.map(a => [a.id, JSON.stringify(a)]));
  const livroAntes = JSON.stringify(dadosLivro);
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
  let anotMudou = null;
  for (const a of anotacoes) if (anotAntes.get(a.id) !== JSON.stringify(a)) { anotMudou = a; break; }
  if (!primeiro && anotMudou) primeiro = { ancora: `a${anotMudou.id}-0` };
  if (!primeiro && livroAntes !== JSON.stringify(dadosLivro)) primeiro = { ancora: "rosto" };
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
      const visiveis = porPagina() ? [atual] : [esqDe(atual), dirDe(atual)];
      const cap = capitulos.find(c => c.id === primeiro.cap);
      const onde = cap ? `Capítulo ${cap.numero}` : anotMudou && primeiro.ancora?.startsWith("a") ? `Anotação: ${anotMudou.titulo || "sem título"}` : "Abertura do livro";
      if (!visiveis.includes(alvo)) avisar(`A lore foi atualizada · ${onde}`, alvo);
    }
  }
}

function ligarAoVivo() {
  if (!window.supabase) return;
  banco = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  banco.channel("lore")
    .on("postgres_changes", { event: "*", schema: "public", table: "capitulos" }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "anotacoes" }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "livro" }, aoMudar)
    .subscribe(estado => {
      aoVivo = estado === "SUBSCRIBED";
      $("ao-vivo").hidden = !aoVivo;
      if (aoVivo && livro.dataset.pronto) aoMudar(); // ao reconectar, busca o que mudou
    });
}

/* ---------------- Cartão das palavras marcadas ---------------- */
function acharAnotacao(nome) {
  const n = String(nome || "").trim().toLowerCase();
  return anotacoes.find(a => (a.titulo || "").trim().toLowerCase() === n) || null;
}
function abrirCartao(span) {
  const nome = span.dataset.anotacao;
  const a = acharAnotacao(nome);
  const img = a && (a.itens || []).map(x => Diario.normalizar(x)).find(x => x.url);
  $("cartao-img").hidden = !img;
  if (img) $("cartao-img").src = img.url;
  $("cartao-tipo").textContent = a ? (Diario.TIPOS[a.tipo] || "Anotação") + (a.subtitulo ? " · " + a.subtitulo : "") : "Anotação";
  $("cartao-titulo").textContent = a ? a.titulo || "Sem título" : nome;
  const limpo = a ? String(a.texto || "").replace(/\[\[([^\]|]+)(\|[^\]]*)?\]\]/g, "$1").replace(/~~|__|\*|^#\s*/gm, "").replace(/\s+/g, " ").trim() : "";
  $("cartao-texto").textContent = a ? (limpo.length > 220 ? limpo.slice(0, 220).replace(/\s+\S*$/, "") + "…" : limpo || "Ainda sem texto.") : "Lourenzzo ainda não escreveu sobre isso.";
  $("cartao-ir").hidden = !a;
  $("cartao").dataset.alvo = a ? paginas.findIndex(p => p.ancora === `a${a.id}-0`) : -1;
  const caixa = $("cartao");
  caixa.hidden = false;
  const r = span.getBoundingClientRect(), w = caixa.offsetWidth, h = caixa.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 10;
  if (y + h > innerHeight - 8) y = r.top - h - 10;
  caixa.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
  caixa.style.top = Math.max(8, y) + "px";
  (a ? $("cartao-ir") : $("cartao-x")).focus({ preventScroll: true });
}
function fecharCartao() { $("cartao").hidden = true; }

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
  raiz.style.setProperty("--vel", VELOCIDADES[vel][1] + "ms");
  $("aj-tinta").replaceChildren(...VELOCIDADES.map(([nome], i) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("role", "radio"); b.dataset.vel = i;
    b.textContent = nome[0].toUpperCase() + nome.slice(1);
    b.setAttribute("aria-checked", String(i === vel));
    return b;
  }));
  $("b-som").textContent = som ? "Ligado" : "Desligado";
  $("b-som").setAttribute("aria-checked", String(som));
  $("b-acompanhar").textContent = acompanhar ? "Sim" : "Não";
  $("b-acompanhar").setAttribute("aria-checked", String(acompanhar));
  $("aj-tam").textContent = Math.round(ESCALAS[escala] * 100) + "%";
  $("aj-menos").disabled = escala <= 0;
  $("aj-mais").disabled = escala >= ESCALAS.length - 1;
  document.querySelectorAll("[data-modo]").forEach(b => b.setAttribute("aria-checked", String(b.dataset.modo === modo)));
}

function ligarEventos() {
  $("capa").addEventListener("click", () => { if (!aberto) abrir(); });
  $("prox").addEventListener("click", proxima);
  $("ant").addEventListener("click", anterior);
  $("b-fechar").addEventListener("click", fechar);
  $("b-sumario").addEventListener("click", () => irParaPagina(paginas.findIndex(p => p.ancora === "sumario")));
  $("b-acompanhar").addEventListener("click", () => { acompanhar = !acompanhar; guardar("lourenzzo-acompanhar", acompanhar); rotularBotoes(); });
  $("aviso-ir").addEventListener("click", () => { $("aviso").hidden = true; avisar.fixo = false; irParaPagina(Number($("aviso").dataset.alvo)); });
  $("aviso-x").addEventListener("click", () => { $("aviso").hidden = true; avisar.fixo = false; });
  $("cartao-x").addEventListener("click", fecharCartao);
  $("cartao-ir").addEventListener("click", () => { const k = Number($("cartao").dataset.alvo); fecharCartao(); irParaPagina(k); });
  document.addEventListener("click", e => { if (!$("cartao").hidden && !e.target.closest("#cartao, .kw")) fecharCartao(); }, true);
  for (const lado of ["p-esq", "p-dir"]) $(lado).addEventListener("keydown", e => {
    const kw = e.target.closest(".kw[data-anotacao]");
    if (kw && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); abrirCartao(kw); }
  });
  $("aj-tinta").addEventListener("click", e => {
    const b = e.target.closest("[data-vel]"); if (!b) return;
    vel = Number(b.dataset.vel); guardar("lourenzzo-tinta", vel); rotularBotoes();
  });
  $("b-ajustes").addEventListener("click", () => ($("ajustes").hidden ? abrirAjustes() : fecharAjustes()));
  document.addEventListener("click", e => { if (!$("ajustes").hidden && !e.target.closest("#ajustes, #b-ajustes")) fecharAjustes(); });
  $("aj-menos").addEventListener("click", () => { if (escala > 0) { escala--; guardar("lourenzzo-escala", escala); rotularBotoes(); relayout(); } });
  $("aj-mais").addEventListener("click", () => { if (escala < ESCALAS.length - 1) { escala++; guardar("lourenzzo-escala", escala); rotularBotoes(); relayout(); } });
  document.querySelectorAll("[data-modo]").forEach(b => b.addEventListener("click", () => {
    if (modo === b.dataset.modo) return;
    modo = b.dataset.modo; guardar("lourenzzo-modo", modo); rotularBotoes(); relayout();
  }));
  // rolagem: posição, progresso e cliques
  let rolTimer = 0;
  $("rolo").addEventListener("scroll", () => {
    cancelAnimationFrame(rolTimer);
    rolTimer = requestAnimationFrame(() => { atual = indiceNoRolo(); depoisDeMover(); });
  }, { passive: true });
  $("rolo").addEventListener("click", e => {
    const kw = e.target.closest(".kw[data-anotacao]");
    if (kw) { e.stopPropagation(); abrirCartao(kw); return; }
    const ir = e.target.closest("[data-ir]");
    if (ir) irParaPagina(Number(ir.dataset.ir));
  });
  $("rolo").addEventListener("keydown", e => {
    const kw = e.target.closest(".kw[data-anotacao]");
    if (kw && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); abrirCartao(kw); }
  });
  $("b-som").addEventListener("click", () => { som = !som; guardar("lourenzzo-som", som); if (som) iniciarAudio(); rotularBotoes(); });

  for (const lado of ["p-esq", "p-dir"]) {
    $(lado).addEventListener("click", e => {
      const kw = e.target.closest(".kw[data-anotacao]");
      if (kw) { e.stopPropagation(); completarTudo(); abrirCartao(kw); return; }
      if (!$("cartao").hidden) { fecharCartao(); return; }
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
    if (e.target.closest?.(".kw") && (e.key === "Enter" || e.key === " ")) return;
    if (e.key === "Escape") { $("aviso").hidden = true; fecharCartao(); fecharAjustes(); completarTudo(); return; }
    if (rolando) return; // na rolagem, as setas rolam a página normalmente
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
      if (medir() === medidas) return;
      relayout();
    }, 220);
  });
}

/* ---------------- Impressão / PDF (?imprimir) ----------------
   Monta o livro inteiro em páginas A5, uma embaixo da outra, prontas para virar PDF. */
const IMPRIMIR = new URLSearchParams(location.search).has("imprimir");
function montarImpressao() {
  const q = new URLSearchParams(location.search);
  const pw = 559.4, ph = 793.7;                        // A5 (148 × 210 mm) a 96 dpi
  const fs = parseFloat(q.get("letra")) || 13.4;        // ~10 pt
  rolando = false; unica = false;
  raiz.classList.add("impressao"); raiz.classList.remove("estreita");
  raiz.style.setProperty("--pw", pw + "px");
  raiz.style.setProperty("--ph", ph + "px");
  raiz.style.setProperty("--fs", fs + "px");
  paginar();
  const capa = document.querySelector(".capa-frente").innerHTML;
  const guarda = document.querySelector(".capa .guarda").innerHTML;
  const partes = [
    `<section class="pagina capa-imp"><span class="face capa-frente">${capa}</span></section>`,
    `<section class="pagina esq guarda-pag">${guarda}</section>`,
  ];
  paginas.forEach((p, i) => {
    const lado = i % 2 === 0 ? "dir" : "esq";
    partes.push(`<section class="pagina ${lado}" id="pg-${i}">${p.render(String(i + 1), lado)}</section>`);
  });
  if (paginas.length % 2 === 0) partes.push(`<section class="pagina dir">${casca("", {})}</section>`);
  partes.push(`<section class="pagina contracapa"><span class="face capa-frente"><span class="contra-emblema">${EMBLEMA}</span></span></section>`);
  const alvo = document.createElement("main");
  alvo.className = "impressao-folhas";
  alvo.innerHTML = partes.join("");
  // sumário e índice viram links clicáveis no PDF
  alvo.querySelectorAll("button[data-ir]").forEach(b => {
    const a = document.createElement("a");
    a.href = "#pg-" + b.dataset.ir; a.innerHTML = b.innerHTML; b.replaceWith(a);
  });
  alvo.querySelectorAll(".fim .botoes").forEach(b => b.remove());
  document.body.replaceChildren(alvo);
  document.title = [D("capa_l1"), D("capa_l2"), D("capa_l3")].filter(Boolean).join(" ") + " — " + D("capa_nome");
}

async function iniciar() {
  if (IMPRIMIR) {
    try { await Promise.all(["400 18px 'EB Garamond'", "italic 18px 'EB Garamond'", "700 18px 'EB Garamond'", "400 18px UnifrakturMaguntia", "600 12px Cinzel", "italic 18px 'IM Fell English'", "400 18px Caveat"].map(f => document.fonts.load(f))); } catch {}
    await window.Diario?.carregarFonte?.();
    if (window.supabase) banco = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
    await carregarCapitulos();
    montarImpressao();
    const imgs = [...document.images];
    imgs.forEach(im => { im.loading = "eager"; im.decoding = "sync"; });
    await Promise.race([
      Promise.all(imgs.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))),
      new Promise(r => setTimeout(r, 30000)),
    ]);
    document.documentElement.dataset.pronto = "1";
    return;
  }
  rotularBotoes();
  medidas = medir();
  ligarEventos();
  try {
    await Promise.all(["400 18px 'EB Garamond'", "400 18px UnifrakturMaguntia", "600 12px Cinzel", "italic 18px 'IM Fell English'"].map(f => document.fonts.load(f)));
  } catch {}
  ligarAoVivo();
  await Promise.all([window.Diario?.carregarFonte(), document.fonts.load("400 18px Caveat")].filter(Boolean)).catch(() => {});
  await carregarCapitulos();
  paginar();
  desenhar();
  livro.dataset.pronto = "1";
}
iniciar();
