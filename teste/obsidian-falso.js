// Um Obsidian falso, so de leitura, para rodar o quadro/view.js fora do Obsidian: o Dataview, o cofre, o cache de
// metadados e um DOM minimo. Nunca le pasta privada (Cérebro), nem para indexar nomes.
// Uso: node obsidian-falso.js <pasta do cofre> <maquina> [--todos] [--indice <pasta>] [--html]
//   Imprime em JSON os cartoes abertos (com --todos, tambem os feitos), com o 🎬, os checkpoints da ficha e o texto da
//   ficha desenhada (com --html, tambem o HTML dela). --indice limita a busca de links por nome a uma pasta (como "Central").
const fs = require("fs"), path = require("path");
const args = process.argv.slice(2);
const COFRE = path.resolve(args[0] ?? "."), MAQUINA = args[1] ?? "TESTE";
const TODOS = args.includes("--todos"), INDICE = args.includes("--indice") ? args[args.indexOf("--indice") + 1] : "";
const VIEW = path.join(__dirname, "..", "modelos", "quadro", "view.js");
const privado = p => /^c[eé]rebro(\/|$)/i.test(p.normalize("NFC").replace(/\\/g, "/"));

// ---- o cofre: TFile e TFolder como o Obsidian, lidos do disco quando pedidos
const abs = p => path.join(COFRE, ...p.split("/"));
const cacheArq = new Map();
const arquivo = p => {
  p = p.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (privado(p)) return null;
  if (cacheArq.has(p)) return cacheArq.get(p);
  let s = null; try { s = fs.statSync(abs(p)); } catch { }
  let f = null;
  if (s?.isFile()) {
    const name = p.split("/").pop(), k = name.lastIndexOf(".");
    f = { path: p, name, basename: k > 0 ? name.slice(0, k) : name, extension: k > 0 ? name.slice(k + 1) : "", stat: { size: s.size, mtime: s.mtimeMs } };
    Object.defineProperty(f, "parent", { get: () => arquivo(p.includes("/") ? p.replace(/\/[^/]*$/, "") : "") });
  } else if (s?.isDirectory()) {
    f = { path: p, name: p.split("/").pop() };
    Object.defineProperty(f, "children", { get: () => fs.readdirSync(abs(p)).map(n => arquivo(p ? `${p}/${n}` : n)).filter(Boolean) });
  }
  cacheArq.set(p, f);
  return f;
};
const ler = p => fs.readFileSync(abs(p), "utf8");
const props = texto => {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/); const o = {}; let lista = null;
  if (!m) return o;
  const tira = v => v.replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, (_, x) => x.replace(/''/g, "'"));
  for (const l of m[1].split(/\r?\n/)) {
    const it = l.match(/^\s+-\s+(.*)$/);
    if (it && lista) { o[lista].push(tira(it[1].trim())); continue; }
    const kv = l.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    if (kv[2] === "") { o[kv[1]] = []; lista = kv[1]; } else { o[kv[1]] = tira(kv[2].trim()); lista = null; }
  }
  return o;
};
// os nomes do cofre (ou da pasta --indice), para achar [[nome]] como o Obsidian acha
let nomes = null;
const indexar = () => {
  nomes = new Map();
  const ir = p => { const f = arquivo(p); if (!f) return; if (f.children) f.children.forEach(x => ir(x.path)); else { for (const k of [f.name, f.extension === "md" ? f.basename : null]) if (k && !nomes.has(k.toLowerCase())) nomes.set(k.toLowerCase(), f); } };
  ir(INDICE);
};
const destino = (link, origem) => {
  link = link.split("|")[0].replace(/\\$/, "").split("#")[0].trim(); // numa tabela, "[[x.pdf\|texto]]"
  const direto = arquivo(link) ?? arquivo(link + ".md");
  if (direto && !direto.children) return direto;
  if (!nomes) indexar();
  return nomes.get(link.split("/").pop().toLowerCase()) ?? nomes.get((link.split("/").pop() + ".md").toLowerCase()) ?? null;
};
const resolvedLinks = new Proxy({}, {
  get: (_, p) => {
    if (typeof p !== "string") return undefined;
    const f = arquivo(p);
    if (!f || f.children || f.extension !== "md") return undefined;
    const o = {};
    for (const m of ler(p).matchAll(/!?\[\[([^\]]+)\]\]/g)) { const d = destino(m[1], p); if (d) o[d.path] = 1; }
    return o;
  },
});

// ---- o Dataview: dv.pages("pasta"), dv.page(link)
const pagina = f => {
  const texto = ler(f.path); let sec = null; const tasks = [];
  for (const l of texto.split(/\r?\n/)) {
    const h = l.match(/^## (.+)$/); if (h) { sec = h[1].trim(); continue; }
    const t = l.match(/^- \[[ xX]\] (.*)$/); if (t) tasks.push({ text: t[1], section: { subpath: sec } });
  }
  return { ...props(texto), file: { name: f.basename, path: f.path, tasks } };
};
const conjunto = a => ({ [Symbol.iterator]: () => a[Symbol.iterator](), array: () => a, where: f => conjunto(a.filter(f)),
  sort: f => conjunto([...a].sort((x, y) => String(f(x)).localeCompare(String(f(y))))) });
const paginasDe = pasta => { const f = arquivo(pasta); return (f?.children ?? []).filter(x => x.extension === "md").map(pagina); };

// ---- um DOM minimo: o bastante para a view desenhar e para ler o texto da ficha
class El {
  constructor(tag, doc) { this.tag = tag; this.doc = doc; this.children = []; this.attrs = {}; this.cls = ""; this.txt = ""; this.ouvintes = {}; this.style = { setProperty() { } }; this.parent = null; }
  get className() { return this.cls; } set className(v) { this.cls = v; }
  get classList() { const el = this; return { add: c => { if (!el.cls.split(" ").includes(c)) el.cls = `${el.cls} ${c}`.trim(); }, remove: c => { el.cls = el.cls.split(" ").filter(x => x !== c).join(" "); }, contains: c => el.cls.split(" ").includes(c) }; }
  get isConnected() { return !this.solto; } get ownerDocument() { return this.doc; } get offsetHeight() { return 0; }
  closest(sel) { const c = sel.replace(/^\./, ""); for (let x = this; x; x = x.parent) if (x.cls.split(" ").includes(c)) return x; return null; }
  createEl(tag, o = {}) { const e = new El(tag, this.doc); if (o.cls) e.cls = o.cls; if (o.text != null) e.txt = String(o.text); if (o.href != null) e.attrs.href = o.href; Object.assign(e.attrs, o.attr ?? {}); return this.appendChild(e); }
  createDiv(o) { return this.createEl("div", typeof o === "string" ? { cls: o } : o); }
  createSpan(o) { return this.createEl("span", typeof o === "string" ? { cls: o } : o); }
  appendChild(e) { e.parent = this; this.children.push(e); return e; }
  append(...xs) { for (const x of xs) { if (x instanceof El) this.appendChild(x); else { const t = new El("#text", this.doc); t.txt = String(x); this.appendChild(t); } } }
  replaceChildren(...xs) { this.children = []; this.append(...xs); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k]; }
  addEventListener(t, f) { (this.ouvintes[t] ??= []).push(f); }
  disparar(t, e = {}) { for (const f of this.ouvintes[t] ?? []) f({ preventDefault() { }, stopPropagation() { }, ...e }); }
  contains(e) { for (let x = e; x; x = x.parent) if (x === this) return true; return false; }
  matches() { return false; }
  getBoundingClientRect() { return { left: 0, right: 100, top: 0, bottom: 40 }; }
  todos(pred, saida = []) { if (pred(this)) saida.push(this); for (const c of this.children) c.todos(pred, saida); return saida; }
  get texto() { return this.tag === "#text" ? this.txt : this.txt + this.children.map(c => c.texto + (["div", "li"].includes(c.tag) ? "\n" : "")).join(""); }
  get html() {
    const e = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    if (this.tag === "#text") return e(this.txt);
    const at = Object.entries({ class: this.cls, ...this.attrs }).filter(([, v]) => v).map(([k, v]) => ` ${k}="${e(v)}"`).join("");
    return `<${this.tag}${at}>${e(this.txt)}${this.children.map(c => c.html).join("")}</${this.tag}>`;
  }
}
const janela = { addEventListener() { }, innerWidth: 1400, innerHeight: 900 };
const doc = { defaultView: janela, addEventListener() { }, createElement: tag => new El(tag, doc), elementFromPoint: () => doc.sobOMouse ?? null };
doc.body = new El("body", doc);
const container = new El("div", doc);

const app = {
  isMobile: false,
  vault: {
    adapter: { getBasePath: () => COFRE, getFullPath: p => abs(p), read: async p => ler(p) },
    getAbstractFileByPath: p => arquivo(p),
    cachedRead: async f => ler(f.path),
  },
  metadataCache: {
    getCache: p => { const h = (arquivo(p) ? ler(p) : "").match(/^# (.+)$/m); return h ? { headings: [{ heading: h[1], level: 1 }] } : {}; },
    getFileCache: f => ({ frontmatter: props(ler(f.path)) }),
    getFirstLinkpathDest: (link, origem) => destino(link, origem),
    resolvedLinks,
  },
  workspace: { openLinkText() { } },
};
const dv = { container, currentFilePath: "Central/Quadro geral.md", pages: src => conjunto(paginasDe(src.replace(/"/g, ""))), page: link => { const f = destino(String(link), ""); return f ? pagina(f) : undefined; } };
const exigir = m => {
  if (m === "os") return { hostname: () => MAQUINA };
  if (m === "fs") return { ...fs, statSync: (p, ...r) => { if (privado(path.relative(COFRE, String(p)))) throw new Error("privado"); return fs.statSync(p, ...r); }, readdirSync: (p, ...r) => { if (privado(path.relative(COFRE, String(p)))) return []; return fs.readdirSync(p, ...r); } };
  if (m === "electron") return { shell: { openPath() { } } };
  throw new Error(`sem ${m}`);
};

(async () => {
  const input = {};
  new Function("dv", "input", "app", "require", "window", "document", fs.readFileSync(VIEW, "utf8"))(dv, input, app, exigir, janela, doc);
  // --clicar <area> (pode repetir): o clique na etiqueta da area, que filtra os cartoes; o segundo clique desfaz
  for (let i = args.indexOf("--clicar"); i >= 0; i = args.indexOf("--clicar", i + 1))
    container.todos(e => e.cls.split(" ").includes("qg-area-link") && e.txt === args[i + 1])[0]?.onclick?.({ preventDefault() { }, stopPropagation() { } });
  const cards = container.todos(e => e.cls.split(" ").includes("qg-card"));
  const saida = [];
  for (const c of input.cartoes) {
    if (!TODOS && c.coluna === "Feito") continue;
    const t0 = Date.now(), cps = await input.checkpointsDe(c), ms = Date.now() - t0;
    // a ficha de verdade: o mouse para no cartao, e ela abre 350 ms depois
    // ficha: como abre; fichaToda: depois de clicar em cada "ver todos"
    let ficha = "", fichaToda = "", fichaHtml = "", novo = null, redesenho;
    // o mesmo projeto pode ter cartao em dois quadros: o cartao certo e o da area
    const el = cards.find(e => e.attrs["aria-label"] === `${c.projeto}: abrir o último registro` && e.todos(x => x.cls.split(" ").includes("qg-area"))[0]?.texto === c.area);
    if (el && c.registros.length) {
      el.disparar("pointerenter", { pointerType: "mouse", clientX: 5, clientY: 5 });
      // --redesenho "<projeto>" (ou "<projeto>|outro"): o painel se redesenha com o mouse parado no cartao, como a Home que
      // troca o desenho de uma vez: o cartao antigo sai da tela, e debaixo do mouse fica o cartao igual do desenho novo
      // (com "|outro", o de outro projeto)
      const redes = args.includes("--redesenho") ? args[args.indexOf("--redesenho") + 1] : "";
      if (redes.split("|")[0] === c.projeto) {
        el.solto = true;
        novo = new El("a", doc); novo.cls = "qg-card"; novo.attrs["data-qg"] = redes.endsWith("|outro") ? "outra|coisa" : el.attrs["data-qg"];
        doc.sobOMouse = novo;
      }
      await new Promise(r => setTimeout(r, 400));
      for (let i = 0; i < 50 && !janela.qgFicha?.el?.cls.includes("qg-ficha-aberta"); i++) await new Promise(r => setTimeout(r, 20));
      const f = janela.qgFicha?.el;
      ficha = f?.texto ?? "";
      if (args.includes("--html")) fichaHtml = f?.html ?? "";
      for (const m of f?.todos(e => e.cls.split(" ").includes("qg-f-mais")) ?? []) m.onclick?.({ preventDefault() { }, stopPropagation() { } });
      fichaToda = f?.texto ?? "";
      if (novo) { redesenho = f?.cls.includes("qg-ficha-aberta") && janela.qgFicha.dono === novo ? "segue" : "desistiu"; el.solto = false; doc.sobOMouse = null; }
      janela.qgFicha?.fechar();
    }
    // aguardando terceiros: a linha da lista curta (nao e cartao), com quem e ha quantos dias
    const linhaEspera = container.todos(e => e.cls.split(" ").includes("qg-espera-item") && e.attrs["aria-label"] === `${c.projeto}: abrir o último registro`)[0];
    saida.push({ area: c.area, coluna: c.coluna, projeto: c.projeto, visivel: !!el, marca: c.checkpoint, registros: c.registros.length, ms, fichaHtml,
      aguarda: c.aguarda ?? "", cobrar: !!c.cobrar, espera: linhaEspera ? linhaEspera.children.map(x => x.texto).join(" | ") : "",
      checkpoints: cps.map(cp => ({ titulo: cp.titulo, quando: cp.quando, maquina: cp.maquina ?? "", porNome: cp.porNome,
        arquivos: cp.arquivos.map(a => ({ nome: a.nome, onde: a.onde, alvo: a.alvo, tamanho: a.tamanho ?? null, falta: !!a.falta, rotulo: a.rotulo ?? "" })) })),
      ficha, fichaToda, redesenho,
      pendentes: c.registros.length ? (await input.pendentesDe(c.registros, c.registros[0])).map(p => ({ texto: p.texto, conversa: p.conversa ?? null })) : [] });
  }
  process.stdout.write(JSON.stringify(saida, null, 1));
})().catch(e => { console.error(e.stack); process.exit(1); });
