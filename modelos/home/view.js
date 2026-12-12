// Home: o dia, o que espera por mim no quadro, os habitos da semana, o calendario e as notas.
// So grava ao marcar um habito, na nota de habitos.
// input.semPrivado: desenha sem ler as PASTAS_PRIVADAS (para conferir o layout sem ver o que e pessoal).
// Modelo da skill painel-obsidian. Guia: guias/modulos.md.

// ---- ajuste ao cofre (a skill preenche na instalacao); "" desliga a parte
const VIEW_QUADRO = "Central/Painel/quadro";          // o desenho do quadro (pasta com view.js)
const NOTA_QUADRO = "Central/Quadro geral.md";        // a nota com o quadro inteiro
const ESTADOS_NA_HOME = ["Esperando você", "Em andamento", "A fazer", "Aguardando terceiros"]; // o ultimo vira lista curta (quem e ha quantos dias)
const PASTA_REGISTROS = "Central/Diário de trabalho"; // registros "AAAA-MM-DD HHmm ..." com area e projeto: viram pontos no calendario
const PASTA_DIARIO = "Diário";                        // notas diarias AAAA-MM-DD: sublinhado no calendario
const CMD_DIARIO_HOJE = "periodic-notes:open-daily-note"; // core: "daily-notes"
const NOTA_HABITOS = "Hábitos.md";
const PASTA_EM_ANDAMENTO = "Em Andamento";
const TITULO_EM_ANDAMENTO = "";       // o titulo da lista; vazio usa o nome da pasta
const FORA_DE_RECENTES = ["Central", "Diário", "Templates"]; // pastas que nao entram em "Mexidas por ultimo"
const RECENTES_NA_ESQUERDA = false; // "Mexidas por ultimo" na coluna da esquerda (bom quando ela tem pouco: sem quadro nem habitos)
const PASTAS_PRIVADAS = ["Diário"];                   // o teste sem o pessoal nao le estas pastas
const BANNER = "";                                    // uma imagem do cofre, ou uma pasta de imagens (uma por dia), atras da data e dos botoes; "" desliga
const BANNER_FOCO = "center";                         // a parte da imagem que aparece na faixa, como no CSS: "60% 50%", "top", "right"
const BANNER_COR = true;                              // a cor de destaque do Obsidian inteiro sai da imagem do dia
const TEMAS = [];                                     // temas instalados para trocar num botao (no canto do banner; sem banner, depois das ACOES), como ["Minimal", "Vanilla AMOLED", ""] ("" e o padrao do Obsidian); [] esconde o botao
const ACOES = [["Diário de hoje", CMD_DIARIO_HOJE], ["Nova nota", "file-explorer:new-file"], ["Buscar", "switcher:open"]]; // [texto, comando ou link obsidian://]
// O quadro e os registros moram em OUTRO cofre (um cofre do trabalho e o Central no pessoal, por exemplo): o Dataview so le o
// cofre aberto, entao a Home le os de la pelo disco, e o clique abre la. Com ele, VIEW_QUADRO fica "", e PASTA_REGISTROS e
// NOTA_QUADRO sao caminhos no cofre de la. null desliga.
// { cofre: "<nome do cofre de la, como na lista de cofres>", quadros: ["Central/Quadros/<area>.md"], cores: { <area>: "#1f6feb" },
//   conversas: "Central/Painel/conversas.json" (a troca de conta do Claude; "" sem ela) }
const DE_OUTRO_COFRE = null;
// ---- fim do ajuste

// ---- sem piscar: o Dataview redesenha o bloco 2,5 s depois de qualquer nota do cofre mudar, e comeca apagando tudo
// (container.innerHTML = ""): o painel ficava em branco e a pagina pulava. Do segundo desenho em diante, o bloco se
// desenha numa div fora da tela, e a ultima linha deste arquivo troca tudo de uma vez (trocar). Nao da para trocar
// quando o render do Dataview acaba: o dv.view nao espera uma view com await. Mexe em partes internas do Dataview
// 0.5.68 (component.render e component.container); se uma versao nova mudar isso, o painel so volta a piscar.
// A ultima linha deste arquivo tem de ser o dv.container.trocar?.().
const bloco = dv.component;
if (bloco && "container" in bloco && !bloco.semPiscar) {
  bloco.semPiscar = true;
  const renderDoDataview = bloco.render;
  bloco.render = async function () {
    const real = this.container, fora = real.ownerDocument.createElement("div");
    fora.trocar = () => real.replaceChildren(...fora.childNodes);
    this.container = fora; // fora da tela, o maybeRefresh do Dataview nao comeca outro desenho por cima
    try { await renderDoDataview.call(this); } finally { this.container = real; }
    if (!real.hasChildNodes()) fora.trocar(); // o Dataview apagou o bloco para mostrar um erro: o erro aparece
  };
}

const semPrivado = input?.semPrivado ?? false;
const dentro = (caminho, pastas) => pastas.some(p => p && (caminho === p || caminho.startsWith(p + "/")));
const privada = caminho => semPrivado && dentro(caminho, PASTAS_PRIVADAS);
const comDiario = PASTA_DIARIO && !privada(PASTA_DIARIO);
const chave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dataDe = x => x instanceof Date ? x.toISOString().slice(0, 10) : String(x).slice(0, 10);
const data = (d, o) => { const t = d.toLocaleDateString("pt-BR", o); return t[0].toUpperCase() + t.slice(1); };
const link = (pai, caminho, cls, texto = "") => pai.createEl("a", { cls: "internal-link " + cls, text: texto, href: caminho, attr: { "data-href": caminho } });
const ha = ms => { const min = Math.max(0, Math.round((Date.now() - ms) / 6e4)); return min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : min < 2880 ? "ontem" : `há ${Math.round(min / 1440)} dias`; };
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
const HOJE = chave(hoje);
const est = window.homeEstado ??= {}; // mes, dia e semana escolhidos sobrevivem quando a Home se redesenha
const raiz = dv.container.createDiv({ cls: "home" });

// ---- o Central em outro cofre (DE_OUTRO_COFRE): o caminho de la pela lista de cofres do proprio Obsidian (ou, sem ela, a
// pasta vizinha com o nome do cofre). So no computador: no celular nao ha disco, e os cartoes e os pontos do calendario somem.
// O registro gravado nao muda (regra do kit): a area, o projeto e a conversa de cada um ficam guardados ate fechar o Obsidian.
let fs = null, nodePath = null; try { fs = require("fs"); nodePath = require("path"); } catch { /* celular */ }
let MAQUINA = ""; try { MAQUINA = require("os").hostname().toUpperCase(); } catch { }
const la = (() => {
  if (!DE_OUTRO_COFRE?.cofre || !fs) return null;
  const os = require("os"), nome = DE_OUTRO_COFRE.cofre;
  const config = process.platform === "win32" ? nodePath.join(process.env.APPDATA ?? "", "obsidian")
    : process.platform === "darwin" ? nodePath.join(os.homedir(), "Library", "Application Support", "obsidian") : nodePath.join(os.homedir(), ".config", "obsidian");
  let raizLa = null;
  try { raizLa = Object.values(JSON.parse(fs.readFileSync(nodePath.join(config, "obsidian.json"), "utf8")).vaults ?? {}).map(v => v.path).find(p => nodePath.basename(p) === nome) ?? null; } catch { }
  if (!raizLa) { try { const viz = nodePath.join(nodePath.dirname(app.vault.adapter.getBasePath()), nome); if (fs.existsSync(viz)) raizLa = viz; } catch { } }
  if (!raizLa) return null;
  const ler = rel => { try { return fs.readFileSync(nodePath.join(raizLa, rel), "utf8"); } catch { return null; } };
  return { raiz: raizLa, ler, url: rel => `obsidian://open?vault=${encodeURIComponent(nome)}&file=${encodeURIComponent(rel.replace(/\.md$/, ""))}` };
})();
// as propriedades simples ("chave: valor") do cabecalho de uma nota lida pelo disco: so o que a Home usa
const propsDe = texto => {
  const o = {};
  for (const l of (String(texto ?? "").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "").split(/\r?\n/)) {
    const m = l.match(/^([\w-]+):[ \t]*(.*?)[ \t]*$/);
    if (m && m[2]) o[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return o;
};
const areasDeLa = (DE_OUTRO_COFRE?.quadros ?? []).map(q => q.split("/").pop().replace(/\.md$/, ""));
// a nota: no cofre daqui, o link do Obsidian (com o preview); no de la, abre la pelo obsidian://
const abrirNota = (pai, alvo, cls, texto = "", fora = false) => {
  if (!fora) return link(pai, alvo, cls, texto);
  const a = pai.createEl("a", { cls, text: texto, href: la.url(alvo), attr: { "aria-label": `Abre no cofre ${DE_OUTRO_COFRE.cofre}` } });
  a.onclick = e => { e.preventDefault(); e.stopPropagation(); window.open(la.url(alvo)); };
  return a;
};
// os registros de la: { nome: { area, projeto, conversa, dona, maquina } }
const regsDeLa = {};
if (la && PASTA_REGISTROS) {
  const memo = window.homeRegistrosDeLa ??= {};
  let nomes = []; try { nomes = fs.readdirSync(nodePath.join(la.raiz, PASTA_REGISTROS)).filter(n => /^\d{4}-\d\d-\d\d \d{4} .+\.md$/.test(n)); } catch { }
  for (const n of nomes) {
    const k = `${la.raiz}|${n}`;
    if (!memo[k]) { const p = propsDe(la.ler(`${PASTA_REGISTROS}/${n}`)); memo[k] = { area: p.area ?? "", projeto: p.projeto ?? "", conversa: p.conversa ?? "", dona: p.dona ?? "", maquina: (p.maquina ?? n.split(" ")[2]).toUpperCase(), aguarda: (p.aguarda ?? "").replace(/''/g, "'"), aguardaDesde: p.aguarda_desde ?? "" }; }
    regsDeLa[n.replace(/\.md$/, "")] = memo[k];
  }
}
// a troca de conta do Claude (conversas.json de la): a conversa gravada antes da troca nao abre mais
const trocas = {};
if (la && DE_OUTRO_COFRE.conversas) try {
  for (const [m, h] of Object.entries(JSON.parse(la.ler(DE_OUTRO_COFRE.conversas) ?? "{}"))) { const t = String(h?.troca ?? h).trim().replace("T", " ").slice(0, 16); if (/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t)) trocas[m.toUpperCase()] = t; }
} catch { }
const conversaDeLa = nome => {
  const r = regsDeLa[nome], id = r?.dona || r?.conversa, q = nome.match(/^(\d{4}-\d\d-\d\d) (\d\d)(\d\d)/);
  if (!id || !MAQUINA || r.maquina !== MAQUINA) return null; // so abre na maquina que gravou
  if (trocas[MAQUINA] && q && `${q[1]} ${q[2]}:${q[3]}` < trocas[MAQUINA]) return null;
  return `claude://claude.ai/epitaxy/${id}`;
};

// ---- o que houve em cada dia: registros do Central, reunioes e diario
const dias = {};
const dia = k => dias[k] ??= { registros: [], reunioes: [], diario: null };
if (la) {
  for (const [nome, r] of Object.entries(regsDeLa)) {
    const m = nome.match(/^(\d{4}-\d\d-\d\d) (\d\d)(\d\d)/);
    if (areasDeLa.includes(r.area)) dia(m[1]).registros.push({ hora: `${m[2]}:${m[3]}`, area: r.area, projeto: r.projeto || nome, caminho: `${PASTA_REGISTROS}/${nome}.md`, fora: true });
  }
} else if (PASTA_REGISTROS && !DE_OUTRO_COFRE) for (const p of dv.pages(`"${PASTA_REGISTROS}"`)) {
  const m = p.file.name.match(/^(\d{4}-\d\d-\d\d) (\d\d)(\d\d)/);
  if (m) dia(m[1]).registros.push({ hora: `${m[2]}:${m[3]}`, area: p.area, projeto: p.projeto ?? p.file.name, caminho: p.file.path });
}
// o modelo de reuniao nao conta: a pasta de modelos do Obsidian (plugin Modelos) e a "Templates"
const MODELOS = [app.internalPlugins?.plugins?.templates?.instance?.options?.folder, "Templates"].filter(Boolean).map(p => p.replace(/\/+$/, ""));
for (const p of dv.pages().where(p => p.type === "reuniao" && !privada(p.file.path) && !dentro(p.file.path, MODELOS))) {
  const k = p.file.name.match(/^\d{4}-\d\d-\d\d/)?.[0] ?? p.data?.toFormat?.("yyyy-MM-dd");
  if (k) dia(k).reunioes.push({ titulo: p.title ?? p.file.name, aberta: p.situacao === "aberta", caminho: p.file.path });
}
if (comDiario) for (const p of dv.pages(`"${PASTA_DIARIO}"`)) if (/^\d{4}-\d\d-\d\d$/.test(p.file.name)) dia(p.file.name).diario = p.file.path;

// ---- topo: o dia, reunioes abertas e acoes; com BANNER, por cima da imagem do dia
// BANNER e uma imagem ou uma pasta de imagens: da pasta, uma por dia (a mesma em todo aparelho), em ordem de nome; o
// nome da imagem, no canto, passa para a proxima ate fechar o Obsidian. Com BANNER_COR, a cor de destaque do Obsidian
// inteiro sai da imagem: o matiz que mais aparece entre os pixels com cor; imagem sem cor da prateado.
const origem = BANNER ? app.vault.getAbstractFileByPath(BANNER) : null;
const imagens = !origem ? [] : origem.children
  ? origem.children.filter(f => /^(jpe?g|png|webp|avif)$/i.test(f.extension ?? "")).sort((a, b) => a.name.localeCompare(b.name))
  : [origem];
const corDe = async arq => {
  const cache = window.painelCores ??= {}, k = `${arq.path}|${arq.stat.mtime}`;
  if (cache[k]) return cache[k];
  const img = await createImageBitmap(new Blob([await app.vault.readBinary(arq)])); // do arquivo, e nao do app://: o canvas nao fica bloqueado
  const W = 48, H = 18, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0, W, H); img.close?.();
  const px = cx.getImageData(0, 0, W, H).data, peso = Array(36).fill(0), sat = Array(36).fill(0);
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (d < .08 || l < .1 || l > .92) continue; // cinza, preto ou branco
    const s = d / (1 - Math.abs(2 * l - 1)), h = ((max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360;
    peso[Math.floor(h / 10)] += s * d; sat[Math.floor(h / 10)] += s * s * d;
  }
  const viz = k => [(k + 35) % 36, k, (k + 1) % 36], soma = (a, ks) => ks.reduce((t, k) => t + a[k], 0);
  const topo3 = [...peso.keys()].reduce((m, k) => soma(peso, viz(k)) > soma(peso, viz(m)) ? k : m, 0);
  const total = soma(peso, viz(topo3)), escuro = document.body.classList.contains("theme-dark");
  const h = (viz(topo3).reduce((t, k) => t + ((k - topo3 + 54) % 36 - 18 + topo3) * 10 * peso[k], 0) / (total || 1) + 5 + 360) % 360; // +5: o meio da faixa de 10 graus
  return cache[k] = total < 2 ? { h: 220, s: 10, l: escuro ? 74 : 40 } // quase sem cor: prateado
    : { h: Math.round(h), s: Math.round(Math.min(78, Math.max(22, soma(sat, viz(topo3)) / total * 130))), l: escuro ? 66 : 42 };
};
const topo = raiz.createDiv({ cls: "home-topo" + (imagens.length ? " home-banner" : "") });
const cantos = imagens.length ? topo.createDiv({ cls: "home-banner-cantos" }) : null;
// o tema: o botao do canto passa para o proximo de TEMAS que esta instalado; vale para o Obsidian todo, como em
// Configuracoes > Aparencia (app.customCss e do Obsidian, sem documentacao publica: sem ele, o botao nao aparece)
// Sem banner, o mesmo botao vem depois das ACOES.
const css = app.customCss, instalados = Object.keys(css?.themes ?? {});
const temas = TEMAS.filter(t => !t || !instalados.length || instalados.includes(t));
const botaoTema = pai => {
  if (!temas.length || !css?.setTheme) return;
  const bt = pai.createEl("button", { cls: cantos ? "home-banner-nome" : "home-tema", attr: { "aria-label": "Próximo tema" } });
  const rotular = nome => bt.setText(`◐ ${nome || "Padrão"}  ↻`);
  bt.onclick = () => { const prox = temas[(temas.indexOf(css.theme ?? "") + 1) % temas.length]; css.setTheme(prox); rotular(prox); };
  rotular(css.theme);
};
if (cantos) botaoTema(cantos);
const nomeBanner = cantos ? cantos.createEl("button", { cls: "home-banner-nome" }) : null;
const pintarBanner = () => {
  const arq = imagens[(Math.floor(hoje.getTime() / 864e5) + (est.banner ?? 0)) % imagens.length];
  topo.style.setProperty("--home-banner", `url("${app.vault.getResourcePath(arq)}")`);
  topo.style.setProperty("--home-banner-foco", BANNER_FOCO);
  nomeBanner.setText(imagens.length > 1 ? `${arq.basename}  ↻` : arq.basename);
  nomeBanner.disabled = imagens.length < 2;
  if (BANNER_COR) corDe(arq).then(c => {
    const b = document.body.style;
    b.setProperty("--accent-h", String(c.h)); b.setProperty("--accent-s", `${c.s}%`); b.setProperty("--accent-l", `${c.l}%`);
  }).catch(() => { /* sem a cor: fica a do tema */ });
};
if (nomeBanner) {
  nomeBanner.setAttr("aria-label", "Próxima imagem");
  nomeBanner.onclick = () => { est.banner = (est.banner ?? 0) + 1; pintarBanner(); };
  pintarBanner();
}
const hojeEl = topo.createDiv();
hojeEl.createDiv({ cls: "home-data", text: data(hoje, { weekday: "long", day: "numeric", month: "long" }) });
const abertas = Object.values(dias).flatMap(d => d.reunioes).filter(r => r.aberta);
if (abertas.length) { const sub = hojeEl.createDiv({ cls: "home-avisos home-pessoal" }); for (const r of abertas) link(sub, r.caminho, "home-aviso", `Reunião aberta: ${r.titulo}`); }
const acoes = topo.createDiv({ cls: "home-acoes" });
ACOES.forEach(([texto, cmd], i) => {
  acoes.createEl("button", { text: texto, cls: i ? "" : "mod-cta" }).onclick = () => cmd.includes("://") ? window.open(cmd) : app.commands.executeCommandById(cmd);
});
if (!cantos) botaoTema(acoes);

// ---- duas colunas: esquerda (Central, semana, Em Andamento) e direita (calendario, mexidas por ultimo)
const colunas = raiz.createDiv({ cls: "home-duas" });
const esq = colunas.createDiv({ cls: "home-col" });
const dir = colunas.createDiv({ cls: "home-col" });

const q = { alvo: esq, estados: ESTADOS_NA_HOME, link: NOTA_QUADRO };
if (VIEW_QUADRO && !DE_OUTRO_COFRE) await dv.view(VIEW_QUADRO, q);
const cor = DE_OUTRO_COFRE ? (area => DE_OUTRO_COFRE.cores?.[area] ?? "var(--text-muted)") : q.cor ?? (() => "var(--text-muted)");

// ---- os cartoes do quadro de outro cofre: os mesmos estados, a cor da area, a idade e o 💬; o clique abre o ultimo
// registro la. Sem a ficha do Quadro geral (ela le o cofre inteiro de la) e sem as etiquetas das areas.
// "Aguardando terceiros" (kit 0.51.0) nao vira cartao: uma linha por frente, com quem e ha quantos dias, como no Quadro geral.
const ESPERA = "Aguardando terceiros", DIAS_COBRAR = 5;
if (DE_OUTRO_COFRE) {
  const qd = esq.createDiv({ cls: "qg home-la" });
  if (!la) qd.createDiv({ cls: "cal-vazio", text: `O quadro mora no cofre ${DE_OUTRO_COFRE.cofre}, que não está neste computador.` });
  const cartoes = [];
  if (la) for (const qp of DE_OUTRO_COFRE.quadros ?? []) {
    const area = qp.split("/").pop().replace(/\.md$/, "");
    let coluna = "";
    for (const l of (la.ler(qp) ?? "").split(/\r?\n/)) {
      const h = l.match(/^## (.+?)\s*$/);
      if (h) { coluna = h[1]; continue; }
      const t = l.match(/^- \[[ xX]\] (.+)$/);
      if (!t || !ESTADOS_NA_HOME.includes(coluna)) continue;
      // cartao do kit: **Projeto** · resumo [[AAAA-MM-DD HHmm MAQUINA Projeto]]; em outro formato, o texto inteiro
      const m = t[1].match(/^\*\*(.+?)\*\*\s*·?\s*(.*?)\s*(?:\[\[([^\]|]+)(?:\|[^\]]*)?\]\])?\s*$/);
      const reg = m?.[3], d = reg?.match(/^(\d{4})-(\d\d)-(\d\d) (\d\d)(\d\d)/);
      const dias = d ? Math.round((hoje - new Date(d[1], d[2] - 1, d[3])) / 864e5) : null;
      // aguardando terceiros: quem e desde quando (aguarda_desde do registro; sem ele, a data do registro)
      const rl = reg ? regsDeLa[reg] : null, desde = rl?.aguardaDesde?.match(/^(\d{4})-(\d\d)-(\d\d)$/);
      const diasEspera = desde ? Math.round((hoje - new Date(desde[1], desde[2] - 1, desde[3])) / 864e5) : dias;
      cartoes.push({ area, coluna, projeto: m ? m[1] : t[1], resumo: m?.[2] ?? "", quadro: qp, reg: reg && rl ? reg : null,
        dias, hora: d ? `${d[4]}:${d[5]}` : "", quando: reg ?? "", aguarda: rl?.aguarda ?? "", diasEspera, cobrar: coluna === ESPERA && diasEspera >= DIAS_COBRAR });
    }
  }
  cartoes.sort((a, b) => b.quando.localeCompare(a.quando));
  const idade = c => c.dias === null ? "" : c.dias <= 0 ? `hoje ${c.hora}` : c.dias === 1 ? "ontem" : `há ${c.dias} dias`;
  if (la) ESTADOS_NA_HOME.forEach((estado, i) => {
    const doEstado = cartoes.filter(c => c.coluna === estado);
    const sec = qd.createDiv({ cls: doEstado.length ? "" : "qg-vazia" });
    const titulo = sec.createDiv({ cls: "qg-titulo", text: estado });
    titulo.createSpan({ cls: "qg-conta", text: String(doEstado.length) });
    const atalho = NOTA_QUADRO || (DE_OUTRO_COFRE.quadros?.length === 1 ? DE_OUTRO_COFRE.quadros[0] : "");
    if (i === 0 && atalho) abrirNota(titulo, atalho, "qg-abrir", `Abrir o quadro ${NOTA_QUADRO ? "geral" : areasDeLa[0]} ↗`, true);
    if (!doEstado.length) return;
    if (estado === ESPERA) {
      const lista = sec.createDiv({ cls: "qg-espera" });
      for (const c of [...doEstado].sort((a, b) => (b.diasEspera ?? -1) - (a.diasEspera ?? -1))) {
        const a = abrirNota(lista, c.reg ? `${PASTA_REGISTROS}/${c.reg}.md` : c.quadro, "qg-espera-item", "", true);
        a.setAttr("aria-label", `${c.projeto}: abrir o último registro no cofre ${DE_OUTRO_COFRE.cofre}`);
        a.style.setProperty("--qg-cor", cor(c.area));
        a.createSpan({ cls: "qg-area", text: c.area });
        a.createSpan({ cls: "qg-projeto", text: c.projeto });
        a.createSpan({ cls: "qg-quem", text: c.aguarda ? `aguarda ${c.aguarda}` : c.resumo });
        const n = c.diasEspera;
        a.createSpan({ cls: "qg-idade" + (c.cobrar ? " qg-parado" : ""), text: n === null ? "" : (n <= 0 ? "desde hoje" : n === 1 ? "há 1 dia" : `há ${n} dias`) + (c.cobrar ? " · cobrar?" : "") });
      }
      return;
    }
    const grade = sec.createDiv({ cls: "qg-grade" });
    for (const c of doEstado) {
      const a = abrirNota(grade, c.reg ? `${PASTA_REGISTROS}/${c.reg}.md` : c.quadro, "qg-card", "", true);
      a.setAttr("aria-label", `${c.projeto}: abrir o último registro no cofre ${DE_OUTRO_COFRE.cofre}`);
      a.style.setProperty("--qg-cor", cor(c.area));
      const topoC = a.createSpan({ cls: "qg-topo" });
      topoC.createSpan({ cls: "qg-area", text: c.area });
      const lado = topoC.createSpan({ cls: "qg-topo-lado" });
      const conversa = c.reg ? conversaDeLa(c.reg) : null;
      if (conversa) {
        const b = lado.createSpan({ cls: "qg-conversa", text: "💬", attr: { role: "link", tabindex: "0", "aria-label": "Abrir a conversa no Claude" } });
        const abrirConversa = e => { e.preventDefault(); e.stopPropagation(); window.open(conversa); };
        b.onclick = abrirConversa; b.onkeydown = e => { if (e.key === "Enter") abrirConversa(e); };
      }
      lado.createSpan({ cls: "qg-idade" + (c.dias >= 3 && estado !== "A fazer" ? " qg-parado" : ""), text: idade(c) });
      a.createSpan({ cls: "qg-projeto", text: c.projeto });
      if (c.resumo) a.createSpan({ cls: "qg-resumo", text: c.resumo });
    }
  });
}

// ---- semana: os habitos da NOTA_HABITOS, clique no dia marca ou desmarca
const arqHabitos = NOTA_HABITOS ? app.vault.getAbstractFileByPath(NOTA_HABITOS) : null;
const habitos = ((arqHabitos && app.metadataCache.getFileCache(arqHabitos)?.frontmatter?.habitos) ?? [])
  .map(h => ({ nome: h.nome, icone: h.icone ?? "", meta: Number(h.meta) || 1, dias: new Set((h.dias ?? []).map(dataDe)) }));
est.semana ??= 0;
const hab = NOTA_HABITOS ? esq.createDiv({ cls: "home-caixa hab home-pessoal" }) : null;
const marcar = async (h, k) => {
  const feito = !h.dias.has(k);
  feito ? h.dias.add(k) : h.dias.delete(k);
  desenharSemana(); // na hora; a nota grava em seguida
  await app.fileManager.processFrontMatter(arqHabitos, fm => {
    const alvo = fm.habitos?.find(x => x.nome === h.nome); if (!alvo) return;
    const lista = (alvo.dias ?? []).map(dataDe).filter(d => d !== k);
    if (feito) lista.push(k);
    alvo.dias = lista.sort();
  });
};
const desenharSemana = () => {
  if (!hab) return;
  hab.empty();
  const ini = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - hoje.getDay() + 7 * est.semana); // domingo
  const dias7 = [...Array(7)].map((_, i) => new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i));
  const cab = hab.createDiv({ cls: "hab-cab" });
  cab.createSpan({ cls: "hab-titulo", text: "Semana" });
  const curta = d => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
  cab.createSpan({ cls: "hab-periodo", text: `${dias7[0].getMonth() === dias7[6].getMonth() ? dias7[0].getDate() : curta(dias7[0])} a ${curta(dias7[6])}` });
  const ir = n => () => { est.semana = n; desenharSemana(); };
  cab.createEl("button", { cls: "home-nav", text: "‹", attr: { "aria-label": "Semana anterior" } }).onclick = ir(est.semana - 1);
  if (est.semana) cab.createEl("button", { cls: "home-nav home-nav-hoje", text: "Esta semana" }).onclick = ir(0);
  const prox = cab.createEl("button", { cls: "home-nav", text: "›", attr: { "aria-label": "Próxima semana" } });
  prox.onclick = ir(est.semana + 1); prox.disabled = est.semana >= 0;
  if (!arqHabitos) { hab.createDiv({ cls: "cal-vazio", text: `Crie a nota ${NOTA_HABITOS} para acompanhar hábitos.` }); return; }

  const grade = hab.createDiv({ cls: "hab-grade" });
  link(grade, NOTA_HABITOS, "hab-editar", "editar hábitos");
  for (const d of dias7) grade.createDiv({ cls: "hab-dia" + (chave(d) === HOJE ? " hoje" : ""), text: `${data(d, { weekday: "short" }).slice(0, 3)} ${d.getDate()}` });
  grade.createDiv();
  for (const h of habitos) {
    grade.createDiv({ cls: "hab-nome", text: `${h.icone} ${h.nome}`.trim() });
    for (const d of dias7) {
      const k = chave(d), feito = h.dias.has(k);
      const cel = grade.createEl("button", {
        cls: "hab-cel" + (feito ? " feito" : "") + (k === HOJE ? " hoje" : ""), text: feito ? "✓" : "",
        attr: { "aria-label": `${h.nome}, ${d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric" })}: ${feito ? "feito" : "não feito"}` },
      });
      cel.disabled = k > HOJE;
      cel.onclick = () => marcar(h, k);
    }
    const n = dias7.filter(d => h.dias.has(chave(d))).length;
    const meta = grade.createDiv({ cls: "hab-meta" + (n >= h.meta ? " ok" : "") });
    meta.createDiv({ cls: "hab-barra" }).createSpan().style.width = `${Math.min(100, (n / h.meta) * 100)}%`;
    meta.createSpan({ text: n >= h.meta ? `${n}/${h.meta} ✓` : `${n}/${h.meta}` });
  }
  if (!habitos.length) hab.createDiv({ cls: "cal-vazio", text: "Nenhum hábito na nota ainda." });
};
desenharSemana();

// ---- calendario: um ponto por area com trabalho no dia, losango para reuniao, sublinhado se tem diario
est.mes ??= new Date(hoje.getFullYear(), hoje.getMonth(), 1);
est.sel ??= HOJE;
const cal = dir.createDiv({ cls: "cal" });
// com uma area filtrada nas etiquetas do quadro, o dia so tem os registros dela: sem reuniao nem diario
const infoDe = k => { const i = dias[k]; return i && window.painelArea ? { registros: i.registros.filter(r => String(r.area) === window.painelArea), reunioes: [], diario: null } : i; };
const desenhar = () => {
  cal.empty();
  const cab = cal.createDiv({ cls: "cal-cab" });
  const ir = n => () => { est.mes = new Date(est.mes.getFullYear(), est.mes.getMonth() + n, 1); desenhar(); };
  cab.createEl("button", { cls: "home-nav", text: "‹", attr: { "aria-label": "Mês anterior" } }).onclick = ir(-1);
  cab.createDiv({ cls: "cal-mes", text: data(est.mes, { month: "long", year: "numeric" }) });
  cab.createEl("button", { cls: "home-nav", text: "›", attr: { "aria-label": "Próximo mês" } }).onclick = ir(1);
  cab.createEl("button", { cls: "home-nav home-nav-hoje", text: "Hoje" }).onclick = () => { est.mes = new Date(hoje.getFullYear(), hoje.getMonth(), 1); est.sel = HOJE; desenhar(); };

  const grade = cal.createDiv({ cls: "cal-grade" });
  for (const s of ["D", "S", "T", "Q", "Q", "S", "S"]) grade.createDiv({ cls: "cal-sem", text: s });
  const ano = est.mes.getFullYear(), mes = est.mes.getMonth(), recuo = est.mes.getDay();
  const semanas = Math.ceil((recuo + new Date(ano, mes + 1, 0).getDate()) / 7);
  for (let i = 0; i < semanas * 7; i++) {
    const d = new Date(ano, mes, 1 - recuo + i), k = chave(d), info = infoDe(k);
    const partes = [info?.registros.length && `${info.registros.length} registros`, info?.reunioes.length && `${info.reunioes.length} reunião`, info?.diario && "diário"].filter(Boolean);
    const cel = grade.createEl("button", {
      cls: ["cal-dia", d.getMonth() !== mes && "fora", k === HOJE && "hoje", k === est.sel && "sel", info?.diario && "diario"].filter(Boolean).join(" "),
      attr: { "aria-label": data(d, { day: "numeric", month: "long" }) + (partes.length ? `: ${partes.join(", ")}` : "") },
    });
    cel.createSpan({ cls: "cal-num", text: String(d.getDate()) });
    const marcas = cel.createSpan({ cls: "cal-marcas" });
    for (const area of [...new Set(info?.registros.map(r => r.area))].slice(0, 4)) marcas.createSpan({ cls: "cal-ponto" }).style.background = cor(area);
    if (info?.reunioes.length) marcas.createSpan({ cls: "cal-reuniao" });
    cel.onclick = () => { est.sel = k; est.tudo = false; desenhar(); };
  }
  const leg = cal.createDiv({ cls: "cal-legenda" });
  if (PASTA_REGISTROS) leg.createSpan({ text: "● trabalho registrado" });
  if (!window.painelArea) leg.createSpan({ text: "◆ reunião" });
  if (comDiario && !window.painelArea) leg.createSpan({ cls: "cal-leg-diario", text: "sublinhado: diário" });

  // o dia escolhido: diario, reunioes e um item por projeto (o registro mais recente)
  const info = infoDe(est.sel) ?? { registros: [], reunioes: [], diario: null };
  const [a, m, d] = est.sel.split("-").map(Number);
  const painel = cal.createDiv({ cls: "cal-painel" });
  painel.createDiv({ cls: "cal-painel-titulo", text: data(new Date(a, m - 1, d), { weekday: "long", day: "numeric", month: "long" }) });
  if (info.diario) link(painel, info.diario, "cal-item", "📓 Diário do dia");
  else if (est.sel === HOJE && comDiario && !window.painelArea) painel.createEl("button", { cls: "cal-botao", text: "Criar o diário de hoje" }).onclick = () => app.commands.executeCommandById(CMD_DIARIO_HOJE);
  for (const r of info.reunioes) link(painel, r.caminho, "cal-item", `◆ ${r.titulo}${r.aberta ? " (aberta)" : ""}`);
  const projetos = new Map();
  for (const r of [...info.registros].sort((x, y) => y.hora.localeCompare(x.hora))) {
    const g = projetos.get(r.projeto); if (g) g.n++; else projetos.set(r.projeto, { ...r, n: 1 });
  }
  const MAX = 6, todos = [...projetos.values()];
  for (const r of est.tudo ? todos : todos.slice(0, MAX)) {
    const titulo = r.fora ? null : app.metadataCache.getCache(r.caminho)?.headings?.[0]?.heading;
    const item = abrirNota(painel, r.caminho, "cal-item cal-reg", "", r.fora);
    if (titulo) item.setAttr("aria-label", titulo);
    item.style.setProperty("--qg-cor", cor(r.area));
    item.createSpan({ cls: "cal-ponto" });
    item.createSpan({ cls: "cal-reg-hora", text: r.hora });
    item.createSpan({ cls: "cal-reg-projeto", text: r.projeto });
    if (r.n > 1) item.createSpan({ cls: "cal-reg-n", text: `×${r.n}` });
  }
  if (todos.length > MAX) painel.createEl("button", { cls: "cal-botao", text: est.tudo ? "Mostrar menos" : `+ ${todos.length - MAX} projetos neste dia` }).onclick = () => { est.tudo = !est.tudo; desenhar(); };
  if (!info.diario && !info.reunioes.length && !projetos.size && est.sel !== HOJE) painel.createDiv({ cls: "cal-vazio", text: "Nada neste dia." });
};
desenhar();
// clicou numa area do quadro: o calendario e o dia mostram so ela, e o que nao tem area (habitos, notas, reunioes) some
const filtrar = () => raiz.classList.toggle("home-filtrando", !!window.painelArea);
filtrar();
q.aoFiltrar = () => { filtrar(); desenhar(); };

// ---- notas: o que esta em andamento (esquerda) e o que mexi por ultimo (direita)
const lista = (pai, titulo, paginas, comPasta) => {
  pai.createDiv({ cls: "home-h home-pessoal", text: titulo });
  const caixa = pai.createDiv({ cls: "home-caixa home-lista home-pessoal" });
  for (const p of paginas) {
    const a = link(caixa, p.file.path, "home-nota");
    a.createSpan({ cls: "home-nota-nome", text: String(p.title ?? p.file.name) }); // o title da nota, se houver
    if (comPasta && p.file.folder) a.createSpan({ cls: "home-nota-pasta", text: p.file.folder.split("/")[0] });
    a.createSpan({ cls: "home-nota-quando", text: ha(p.file.mtime.toMillis()) });
  }
  if (!paginas.length) caixa.createDiv({ cls: "cal-vazio", text: "Nada aqui." });
};
// a nota-mapa da pasta (o mesmo nome da pasta, como Reunioes/Reunioes.md) nao entra na lista dela
if (PASTA_EM_ANDAMENTO) lista(esq, TITULO_EM_ANDAMENTO || PASTA_EM_ANDAMENTO, dv.pages(`"${PASTA_EM_ANDAMENTO}"`)
  .where(p => p.file.name !== p.file.folder.split("/").pop()).sort(p => p.file.mtime, "desc").limit(6).array());
const fora = p => dentro(p, [...FORA_DE_RECENTES, PASTA_EM_ANDAMENTO]) || [dv.current().file.path, NOTA_HABITOS].includes(p) || privada(p);
lista(RECENTES_NA_ESQUERDA ? esq : dir, "Mexidas por último", dv.pages()
  .where(p => !fora(p.file.path))
  .sort(p => p.file.mtime, "desc").limit(6).array(), true);
dv.container.trocar?.(); // sem piscar (ver o alto): o desenho novo entra de uma vez; no primeiro, nao ha o que trocar
