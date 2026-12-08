// Home: o dia, o que espera por mim no quadro, os habitos da semana, o calendario e as notas.
// So grava ao marcar um habito, na nota de habitos.
// input.semPrivado: desenha sem ler as PASTAS_PRIVADAS (para conferir o layout sem ver o que e pessoal).
// Modelo da skill painel-obsidian. Guia: guias/modulos.md.

// ---- ajuste ao cofre (a skill preenche na instalacao); "" desliga a parte
const VIEW_QUADRO = "Central/Painel/quadro";          // o desenho do quadro (pasta com view.js)
const NOTA_QUADRO = "Central/Quadro geral.md";        // a nota com o quadro inteiro
const ESTADOS_NA_HOME = ["Esperando você", "Em andamento", "A fazer"];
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
const TEMAS = [];                                     // temas instalados para trocar no botao ao lado do nome da imagem, como ["Minimal", "Vanilla AMOLED"]; [] esconde o botao
const ACOES = [["Diário de hoje", CMD_DIARIO_HOJE], ["Nova nota", "file-explorer:new-file"], ["Buscar", "switcher:open"]]; // [texto, comando ou link obsidian://]
// ---- fim do ajuste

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

// ---- o que houve em cada dia: registros do Central, reunioes e diario
const dias = {};
const dia = k => dias[k] ??= { registros: [], reunioes: [], diario: null };
if (PASTA_REGISTROS) for (const p of dv.pages(`"${PASTA_REGISTROS}"`)) {
  const m = p.file.name.match(/^(\d{4}-\d\d-\d\d) (\d\d)(\d\d)/);
  if (m) dia(m[1]).registros.push({ hora: `${m[2]}:${m[3]}`, area: p.area, projeto: p.projeto ?? p.file.name, caminho: p.file.path });
}
for (const p of dv.pages().where(p => p.type === "reuniao" && !privada(p.file.path) && !p.file.path.startsWith("Templates/"))) { // o modelo de reuniao nao conta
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
const css = app.customCss, instalados = Object.keys(css?.themes ?? {});
const temas = TEMAS.filter(t => !t || !instalados.length || instalados.includes(t));
if (cantos && temas.length && css?.setTheme) {
  const bt = cantos.createEl("button", { cls: "home-banner-nome", attr: { "aria-label": "Próximo tema" } });
  const rotular = nome => bt.setText(`◐ ${nome || "Padrão"}  ↻`);
  bt.onclick = () => { const prox = temas[(temas.indexOf(css.theme ?? "") + 1) % temas.length]; css.setTheme(prox); rotular(prox); };
  rotular(css.theme);
}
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

// ---- duas colunas: esquerda (Central, semana, Em Andamento) e direita (calendario, mexidas por ultimo)
const colunas = raiz.createDiv({ cls: "home-duas" });
const esq = colunas.createDiv({ cls: "home-col" });
const dir = colunas.createDiv({ cls: "home-col" });

const q = { alvo: esq, estados: ESTADOS_NA_HOME, link: NOTA_QUADRO };
if (VIEW_QUADRO) await dv.view(VIEW_QUADRO, q);
const cor = q.cor ?? (() => "var(--text-muted)");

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
    const titulo = app.metadataCache.getCache(r.caminho)?.headings?.[0]?.heading;
    const item = link(painel, r.caminho, "cal-item cal-reg");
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
if (PASTA_EM_ANDAMENTO) lista(esq, TITULO_EM_ANDAMENTO || PASTA_EM_ANDAMENTO, dv.pages(`"${PASTA_EM_ANDAMENTO}"`).sort(p => p.file.mtime, "desc").limit(6).array());
const fora = p => dentro(p, [...FORA_DE_RECENTES, PASTA_EM_ANDAMENTO]) || [dv.current().file.path, NOTA_HABITOS].includes(p) || privada(p);
lista(RECENTES_NA_ESQUERDA ? esq : dir, "Mexidas por último", dv.pages()
  .where(p => !fora(p.file.path))
  .sort(p => p.file.mtime, "desc").limit(6).array(), true);
