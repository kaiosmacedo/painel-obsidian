// Dia: o topo da nota do diario.
// - Faixa "Hoje": como estou (0 a 10, grava "Feeling" na propria nota), os habitos do dia (gravam na nota de habitos,
//   a mesma da semana na Home) e a agenda (reunioes abertas e recados para esta maquina).
// - A agenda tambem mostra os lembretes do Central (hoje e os 3 dias seguintes).
// - Esquerda: o que espera por mim, com o "pendente" do ultimo registro (o que ficou da conversa anterior).
// - Direita: o que esta em andamento e o que andou ontem e hoje, em drill-down: dia > area > projeto.
// - No alto, o atalho para o diario pessoal do dia (pasta privada): abre ou cria do modelo, sem ler nada.
// - Na linha do resumo, os alertas do Bom dia (bomdia.ps1 do kit), o combinado de ontem e o da semana, o "Resumo" (abre o Claude com o
//   pedido do resumo da manhã) e o "Fechar o dia", que roda a tarefa.
// Le o Central. O dia e o nome da nota (AAAA-MM-DD). Usado pelo modelo do diario (Templates/DailyTemplate.md).

// ---- ajuste
const VIEW_QUADRO = "Central/Painel/quadro";
const PASTA_REGISTROS = "Central/Diário de trabalho";
const PASTA_RECADOS = "Central/Recados";
const QUADROS_JSON = "Central/quadros.json";
const NOTA_QUADRO = "Central/Quadro geral.md";
const NOTA_HABITOS = "Hábitos.md";
const PASTA_DIARIO = "Diário";
const CAMPO_HUMOR = "Feeling";
const PASTA_LEMBRETES = "Central/Lembretes"; // notas com "lembrar:" (datas); aparecem na agenda do dia e nos 3 dias antes
const PASTA_PESSOAL = "Cérebro/Diário pessoal"; // o diário pessoal (pasta privada: a IA não lê); o painel só abre ou cria a nota do dia
const MODELO_PESSOAL = "Templates/Diário pessoal.md";
const PASTA_DIAS = "Central/Dias"; // o Bom dia de cada máquina (bomdia.ps1 do kit, às 6h30, sem IA): "AAAA-MM-DD MÁQUINA"
const TAREFA_DIA = "Kit de trabalho - bom dia"; // a tarefa do Windows do bomdia.ps1 -Agendar; o "🌙 Fechar o dia" roda ela
// ---- fim do ajuste

// ---- sem piscar: o mesmo bloco da Home (home/view.js, onde esta explicado). O Dataview redesenha o bloco 2,5 s depois
// de qualquer nota do cofre mudar, e comeca apagando tudo: o diario ficava em branco e a pagina pulava. Do segundo
// desenho em diante, o painel se desenha numa div fora da tela, e a ultima linha deste arquivo troca tudo de uma vez.
// Texto desenhado com dv.el chega depois da troca: espere com await dv.api.renderValue(...).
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

const chave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dataDe = x => x instanceof Date ? x.toISOString().slice(0, 10) : String(x).slice(0, 10);
const data = (d, o) => { const t = d.toLocaleDateString("pt-BR", o); return t[0].toUpperCase() + t.slice(1); };
const link = (pai, caminho, cls, texto = "") => pai.createEl("a", { cls: "internal-link " + cls, text: texto, href: caminho, attr: { "data-href": caminho } });
// nota recém-criada que o Dataview ainda não indexou: usa o caminho do bloco (o humor vem do metadataCache, abaixo)
const atual = dv.current() ?? { file: { name: dv.currentFilePath.replace(/^.*\//, "").replace(/\.md$/, ""), path: dv.currentFilePath } };
const m = atual.file.name.match(/^(\d{4})-(\d\d)-(\d\d)$/);
const dia = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(); dia.setHours(0, 0, 0, 0);
const desloca = n => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + n);
const D = chave(dia), ONTEM = chave(desloca(-1)), HOJE = chave(new Date());
let MAQUINA = ""; try { MAQUINA = require("os").hostname().toUpperCase(); } catch { /* celular */ }
const est = window.diaEstado ??= { aberto: {} }; // o que foi aberto ou fechado no drill-down sobrevive ao redesenho
const raiz = dv.container.createDiv({ cls: "dia" });

// ---- topo: o dia e a navegacao
const topo = raiz.createDiv({ cls: "dia-topo" });
topo.createDiv({ cls: "dia-data", text: data(dia, { weekday: "long", day: "numeric", month: "long" }) + (D === HOJE ? "" : D < HOJE ? " (passado)" : " (adiante)") });
const nav = topo.createDiv({ cls: "dia-nav" });
link(nav, `${PASTA_DIARIO}/${ONTEM}`, "dia-navlink", "‹ ontem");
link(nav, "Home.md", "dia-navlink", "Home");
link(nav, `${PASTA_DIARIO}/${chave(desloca(1))}`, "dia-navlink", "amanhã ›");
// o diário pessoal do mesmo dia: abre, ou cria do modelo (o código roda no Obsidian; nenhuma IA lê a nota)
const pessoal = nav.createEl("a", { cls: "dia-navlink dia-pessoal", text: "✎ diário pessoal", href: "#" });
pessoal.onclick = async e => {
  e.preventDefault();
  const caminho = `${PASTA_PESSOAL}/${D}.md`;
  let f = app.vault.getAbstractFileByPath(caminho);
  if (!f) {
    if (!app.vault.getAbstractFileByPath(PASTA_PESSOAL)) await app.vault.createFolder(PASTA_PESSOAL);
    const modelo = app.vault.getAbstractFileByPath(MODELO_PESSOAL);
    const texto = modelo ? (await app.vault.cachedRead(modelo)).replaceAll("{{date:YYYY-MM-DD}}", D) : `# ${D}\n`;
    f = await app.vault.create(caminho, texto);
  }
  await app.workspace.getLeaf(false).openFile(f);
};

// ---- dados: os cartoes (o mesmo leitor do Quadro geral, sem desenhar), recados, reunioes e registros
const q = { alvo: document.createElement("div"), estados: [] };
try { await dv.view(VIEW_QUADRO, q); } catch { /* sem quadro: o resto continua */ }
const cor = q.cor ?? (() => "var(--text-muted)");
const cartoes = q.cartoes ?? [];
const esperando = cartoes.filter(c => c.coluna === "Esperando você");
const andamento = cartoes.filter(c => c.coluna === "Em andamento");
const aguardando = cartoes.filter(c => c.coluna === "Aguardando terceiros").sort((a, b) => (b.diasEspera ?? -1) - (a.diasEspera ?? -1)); // kit 0.51.0
// o pendente do ultimo registro, nos dois formatos (na linha do rotulo ou em tarefas embaixo), pelo leitor do quadro
const pendenteDe = async alvo => {
  const f = app.metadataCache.getFirstLinkpathDest(alvo, "");
  if (!f || f.extension !== "md") return "";
  const texto = await app.vault.cachedRead(f);
  if (q.itens) return q.itens(texto, "Pendente").filter(i => !i.feito).map(i => i.texto).join(" · ");
  return texto.match(/^- \*\*Pendente:\*\* (.+)$/m)?.[1] ?? "";
};
// o 💬 de um registro: so na maquina que gravou e, depois da troca de conta do Claude, so os da conta nova (conversas.json)
const conversaDe = p => q.conversaDe ? q.conversaDe(p) : p.conversa && String(p.maquina).toUpperCase() === MAQUINA ? `claude://claude.ai/epitaxy/${p.conversa}` : null;
let donos = {}; try { donos = JSON.parse(await app.vault.adapter.read(QUADROS_JSON)); } catch { }
const minhas = Object.keys(donos).filter(a => String(donos[a]).toUpperCase() === MAQUINA);
const recados = [];
for (const a of minhas) {
  for (const f of app.vault.getAbstractFileByPath(`${PASTA_RECADOS}/${a}`)?.children ?? []) {
    if (f.extension !== "md" || f.name.endsWith(".lido.md")) continue;
    if (app.vault.getAbstractFileByPath(`${PASTA_RECADOS}/${a}/${f.basename}.lido.md`)) continue;
    recados.push({ area: a, f });
  }
}
const abertas = dv.pages().where(p => p.type === "reuniao" && p.situacao === "aberta" && !p.file.path.startsWith("Templates/")).array();
const ate = chave(desloca(3));
const lembretes = dv.pages(`"${PASTA_LEMBRETES}"`).array()
  .flatMap(p => [].concat(p.lembrar ?? []).map(x => ({ p, d: dataDe(x) })))
  .filter(x => x.d >= D && x.d <= ate).sort((a, b) => a.d.localeCompare(b.d))
  .filter((x, i, todos) => todos.findIndex(y => y.p.file.path === x.p.file.path) === i); // um por nota: a data mais próxima
const andou = dv.pages(`"${PASTA_REGISTROS}"`).where(p => p.file.name.startsWith(ONTEM) || p.file.name.startsWith(D))
  .sort(p => p.file.name, "desc").array();

// ---- a linha do resumo
const parados = esperando.filter(c => c.parado).length + andamento.filter(c => c.parado).length;
const resumo = raiz.createDiv({ cls: "dia-resumo" });
const chip = (n, txt, alerta) => { if (n) resumo.createSpan({ cls: "dia-chip" + (alerta ? " alerta" : ""), text: `${n} ${txt}` }); };
chip(esperando.length, "esperando você");
chip(parados, "parados há 3 dias ou mais", true);
chip(aguardando.filter(c => c.cobrar).length, "aguardando terceiros há 5 dias ou mais: cobrar?", true);
chip(recados.length, recados.length === 1 ? "recado para esta máquina" : "recados para esta máquina", true);
chip(abertas.length, abertas.length === 1 ? "reunião aberta" : "reuniões abertas", true);
const lembHoje = lembretes.filter(x => x.d === D).length;
chip(lembHoje, lembHoje === 1 ? "lembrete hoje" : "lembretes hoje", true);
// o Bom dia de cada máquina: os alertas viram chips, e a nota abre pelo "☀ Bom dia"
const bomdia = dv.pages(`"${PASTA_DIAS}"`).where(p => p.file.name.startsWith(D)).array();
for (const p of bomdia) {
  const n = Number(p.andou_sem_registro ?? 0), fx = Number(p.faxina ?? 0);
  chip(n, n === 1 ? "andou sem registro" : "andaram sem registro", true);
  if (p.folga_shorts != null && Number(p.folga_shorts) < 4) resumo.createSpan({ cls: "dia-chip alerta", text: `folga dos shorts: ${p.folga_shorts} dias` });
  const lv = Number(p.lives_sem_reels ?? 0);
  chip(lv, lv === 1 ? "live gravada sem reels" : "lives gravadas sem reels", true);
  chip(fx, fx === 1 ? "item na faxina" : "itens na faxina", true);
  // o "Para amanhã" de ontem: de manhã, quantos; depois que algo anda, quantos andaram
  const cb = Number(p.combinado_ontem ?? 0), ca = Number(p.combinado_andou ?? 0);
  if (cb) resumo.createSpan({ cls: "dia-chip", text: ca ? `↪ ${ca} de ${cb} combinados andaram` : `↪ ${cb} ${cb === 1 ? "combinado" : "combinados"} ontem` });
  // o combinado da semana (a revisão de domingo): quantos andaram desde segunda; o chip abre a lista com ✓ na nota do Bom dia
  const sn = Number(p.combinado_semana ?? 0), sa = Number(p.combinado_semana_andou ?? 0);
  if (sn) link(resumo, `${p.file.path}#Combinado da semana`, "dia-chip", `🗓 ${sa} de ${sn} do combinado da semana${bomdia.length > 1 ? ` (${p.maquina})` : ""}`);
}
if (!resumo.childElementCount) resumo.createSpan({ cls: "dia-chip", text: "Nada esperando você. Bom dia." });
for (const p of bomdia) link(resumo, p.file.path, "dia-chip", bomdia.length > 1 ? `☀ Bom dia ${p.maquina}` : "☀ Bom dia");
// fechar o dia: roda a tarefa do Bom dia desta máquina e abre a nota quando ela muda (só no computador; o dia de trabalho
// vai das 4h às 4h, como no bomdia.ps1, então à 1h da manhã o botão ainda está no diário de ontem)
const TRABALHO = chave(new Date(Date.now() - 4 * 36e5));
if (MAQUINA && D === TRABALHO) {
  // o resumo da manhã com IA: abre o Claude com o pedido escrito (nenhum token até o Enter); a conversa escreve na nota do dia
  const botaoResumo = resumo.createEl("a", { cls: "dia-chip", text: "✨ Resumo", href: "#", attr: { "aria-label": "Abrir o Claude com o pedido do resumo da manhã" } });
  botaoResumo.onclick = e => {
    e.preventDefault();
    window.open("claude://code/new?q=" + encodeURIComponent(`Resumo da manhã de ${D} no ${MAQUINA}: siga a seção "Resumo da manhã" da skill central do kit.`));
  };
  const fechar = resumo.createEl("a", { cls: "dia-chip", text: "🌙 Fechar o dia", href: "#" });
  fechar.onclick = e => {
    e.preventDefault();
    const caminho = `${PASTA_DIAS}/${D} ${MAQUINA}.md`;
    const antes = app.vault.getAbstractFileByPath(caminho)?.stat.mtime ?? 0;
    require("child_process").execFile("schtasks", ["/Run", "/TN", TAREFA_DIA], err => {
      if (err) return new Notice("O Bom dia não está agendado nesta máquina: bomdia.ps1 -Agendar, da skill central do kit.");
      new Notice("Fechando o dia… A fila dos shorts pode levar até um minuto.");
      let n = 0;
      const espera = setInterval(() => {
        const f = app.vault.getAbstractFileByPath(caminho);
        if (f && f.stat.mtime > antes) { clearInterval(espera); app.workspace.getLeaf("tab").openFile(f); }
        else if (++n > 240) { clearInterval(espera); new Notice("O fechamento não chegou em 2 minutos: veja a tarefa do Bom dia no Agendador de Tarefas."); }
      }, 500);
    });
  };
}

// ---- faixa "Hoje": como estou, habitos e agenda
const faixa = raiz.createDiv({ cls: "dia-faixa" });
const cartao = (titulo) => { const c = faixa.createDiv({ cls: "dia-cartao" }); c.createDiv({ cls: "dia-cartao-t", text: titulo }); return c; };

// como estou: 0 a 10, um clique; grava na propriedade da propria nota
const cHumor = cartao(D === HOJE ? "Como estou hoje" : "Como estava");
const arqNota = app.vault.getAbstractFileByPath(atual.file.path);
// dv.current() e o que o Dataview acabou de indexar (o metadataCache pode estar um passo atras no redesenho)
const v0 = atual[CAMPO_HUMOR] ?? atual[CAMPO_HUMOR.toLowerCase()] ?? app.metadataCache.getFileCache(arqNota)?.frontmatter?.[CAMPO_HUMOR];
let humor = v0 === null || v0 === undefined || v0 === "" ? null : Number(v0);
const rotulo = n => n === null ? "Toque num número" : n <= 2 ? "😞 Dia pesado" : n <= 4 ? "😕 Meio pra baixo" : n <= 6 ? "😐 Normal" : n <= 8 ? "🙂 Bem" : "😄 Ótimo";
const escala = cHumor.createDiv({ cls: "dia-humor" });
const legenda = cHumor.createDiv({ cls: "dia-humor-leg" });
const desenharHumor = () => {
  escala.empty();
  for (let n = 0; n <= 10; n++) {
    const b = escala.createEl("button", { cls: "dia-h-n" + (n === humor ? " sel" : ""), text: String(n), attr: { "aria-label": `Como estou: ${n} de 10` } });
    b.style.setProperty("--c", `hsl(${n * 12}, 62%, 48%)`);
    b.onclick = async () => {
      humor = n === humor ? null : n; desenharHumor();
      await app.fileManager.processFrontMatter(arqNota, fm => { fm[CAMPO_HUMOR] = humor; });
    };
  }
  legenda.setText(rotulo(humor));
};
desenharHumor();

// habitos do dia: o mesmo da semana na Home
const cHab = cartao(D === HOJE ? "Hábitos de hoje" : "Hábitos do dia");
const arqHab = app.vault.getAbstractFileByPath(NOTA_HABITOS);
const habitos = ((arqHab && app.metadataCache.getFileCache(arqHab)?.frontmatter?.habitos) ?? [])
  .map(h => ({ nome: h.nome, icone: h.icone ?? "", meta: Number(h.meta) || 0, dias: new Set((h.dias ?? []).map(dataDe)) }));
const linhaHab = cHab.createDiv({ cls: "dia-habitos" });
const iniSemana = chave(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() - dia.getDay()));
const desenharHabitos = () => {
  linhaHab.empty();
  for (const h of habitos) {
    const feito = h.dias.has(D);
    const naSemana = [...h.dias].filter(d => d >= iniSemana && d <= chave(desloca(6 - dia.getDay()))).length;
    const b = linhaHab.createEl("button", { cls: "dia-hab" + (feito ? " feito" : ""), attr: { "aria-label": `${h.nome}: ${feito ? "feito" : "não feito"} neste dia` } });
    b.createSpan({ text: `${feito ? "✓" : "○"} ${h.icone} ${h.nome}`.replace(/\s+/g, " ") });
    if (h.meta) b.createSpan({ cls: "dia-hab-meta", text: `${naSemana}/${h.meta} na semana` });
    b.disabled = D > HOJE;
    b.onclick = async () => {
      const marcar = !h.dias.has(D);
      marcar ? h.dias.add(D) : h.dias.delete(D);
      desenharHabitos();
      await app.fileManager.processFrontMatter(arqHab, fm => {
        const alvo = fm.habitos?.find(x => x.nome === h.nome); if (!alvo) return;
        const lista = (alvo.dias ?? []).map(dataDe).filter(d => d !== D);
        if (marcar) lista.push(D);
        alvo.dias = lista.sort();
      });
    };
  }
  if (!habitos.length) linhaHab.createSpan({ cls: "dia-vazio", text: "Sem hábitos na nota de hábitos." });
};
desenharHabitos();

// agenda: reunioes abertas e recados
const cAg = cartao("Agenda e recados");
for (const r of abertas) link(cAg, r.file.path, "dia-linha alerta", `◆ ${r.title ?? r.file.name}`);
for (const r of recados) link(cAg, r.f.path, "dia-linha alerta", `✉ ${r.area}: ${r.f.basename.replace(/^\d{4}-\d\d-\d\d \d{4} /, "")}`);
for (const x of lembretes) {
  const falta = Math.round((new Date(x.d + "T00:00") - dia) / 864e5);
  link(cAg, x.p.file.path, "dia-linha" + (falta ? "" : " alerta"), `⏰ ${falta ? `em ${falta} ${falta === 1 ? "dia" : "dias"}: ` : ""}${x.p.title ?? x.p.file.name}`);
}
if (!abertas.length && !recados.length && !lembretes.length) cAg.createDiv({ cls: "dia-vazio", text: "Nada marcado nem recado pendente." });

// ---- duas colunas
const colunas = raiz.createDiv({ cls: "dia-duas" });
const esq = colunas.createDiv({ cls: "dia-col" });
const dir = colunas.createDiv({ cls: "dia-col" });
const titulo = (pai, texto, ir, extra) => {
  const h = pai.createDiv({ cls: "dia-h" }); h.createSpan({ text: texto });
  if (extra) h.createSpan({ cls: "dia-h-extra", text: extra });
  if (ir) link(h, ir, "dia-ir", "abrir →");
};
const bolha = (pai, url) => {
  const b = pai.createSpan({ cls: "dia-conversa", text: "💬", attr: { role: "link", tabindex: "0", "aria-label": "Abrir a conversa no Claude" } });
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); window.open(url); };
};
const idade = c => c.dias === null ? "" : c.dias <= 0 ? `hoje ${c.hora}` : c.dias === 1 ? "ontem" : `há ${c.dias} dias`;

// o que espera por mim: cada cartao com o pendente do ultimo registro
titulo(esq, "O que espera por você", NOTA_QUADRO, String(esperando.length));
const caixaE = esq.createDiv({ cls: "dia-caixa" });
for (const c of esperando) {
  const item = link(caixaE, c.link, "dia-item");
  item.style.setProperty("--c", cor(c.area));
  const l1 = item.createDiv({ cls: "dia-l1" });
  l1.createSpan({ cls: "dia-area", text: c.area });
  l1.createSpan({ cls: "dia-proj", text: c.projeto });
  l1.createSpan({ cls: "dia-idade" + (c.parado ? " parado" : ""), text: idade(c) });
  // cada pendente com a conversa dele (o quadro descobre qual): aqui o 💬 so vai ao lado do que e de outra conversa; os
  // demais sao da conversa do cartao, que ja tem o balao na linha de cima
  let pends = [];
  try {
    if (q.pendentesDe && c.registros?.length) pends = (await q.pendentesDe(c.registros, c.registros.find(r => r.nome === c.link) ?? c.registros[0])).filter(i => !i.feito);
  } catch { /* quadro antigo ou registro que nao abriu: so o texto, como antes */ }
  if (pends.length) {
    const dp = item.createDiv({ cls: "dia-pend", text: "Pendente: " });
    pends.forEach((p, n) => { dp.createSpan({ text: (n ? " · " : "") + p.texto }); if (p.conversa && p.conversa !== c.conversa && MAQUINA) bolha(dp, p.conversa); });
  } else {
    const pend = await pendenteDe(c.link);
    item.createDiv({ cls: "dia-pend", text: pend ? `Pendente: ${pend}` : c.resumo });
  }
  if (c.conversa && MAQUINA) bolha(l1, c.conversa); // o link da conversa só abre no computador
}
if (!esperando.length) caixaE.createDiv({ cls: "dia-vazio", text: "Nada esperando você." });

// em andamento: na coluna da direita, em cima do que andou (curto e fixo; o drill-down abre embaixo dele)
titulo(dir, "Em andamento", null, String(andamento.length));
const caixaA = dir.createDiv({ cls: "dia-caixa" });
for (const c of andamento) {
  const item = link(caixaA, c.link, "dia-item curto");
  item.style.setProperty("--c", cor(c.area));
  const l1 = item.createDiv({ cls: "dia-l1" });
  l1.createSpan({ cls: "dia-area", text: c.area });
  l1.createSpan({ cls: "dia-proj", text: c.projeto });
  l1.createSpan({ cls: "dia-idade" + (c.parado ? " parado" : ""), text: idade(c) });
}
if (!andamento.length) caixaA.createDiv({ cls: "dia-vazio", text: "Nada em andamento." });

// aguardando terceiros: so aparece quando ha; quem e ha quantos dias, a espera mais longa no alto
if (aguardando.length) {
  titulo(dir, "Aguardando terceiros", null, String(aguardando.length));
  const caixaG = dir.createDiv({ cls: "dia-caixa" });
  for (const c of aguardando) {
    const item = link(caixaG, c.link, "dia-item curto");
    item.style.setProperty("--c", cor(c.area));
    const l1 = item.createDiv({ cls: "dia-l1" });
    l1.createSpan({ cls: "dia-area", text: c.area });
    l1.createSpan({ cls: "dia-proj", text: c.projeto });
    l1.createSpan({ cls: "dia-idade" + (c.cobrar ? " parado" : ""), text: q.espera ? q.espera(c) : idade(c) });
    if (c.aguarda) item.createDiv({ cls: "dia-pend", text: `Aguarda ${c.aguarda}` });
  }
}

// ---- o que andou, em drill-down: dia > area > projeto (o registro mais recente de cada um)
const det = (pai, cls, chaveEst, abertoPadrao) => {
  const d = pai.createEl("details", { cls });
  d.open = est.aberto[chaveEst] ?? abertoPadrao;
  d.addEventListener("toggle", () => { est.aberto[chaveEst] = d.open; });
  return d;
};
titulo(dir, "O que andou", null, `${andou.length} registros`);
const caixaO = dir.createDiv({ cls: "dia-caixa" });
const dias = [[D, D === HOJE ? "Hoje" : "Neste dia"], [ONTEM, D === HOJE ? "Ontem" : "Na véspera"]];
for (const [k, nome] of dias) {
  const doDia = andou.filter(p => p.file.name.startsWith(k));
  if (!doDia.length) continue;
  const porArea = new Map();
  for (const p of doDia) { const a = p.area ?? "Sem área"; if (!porArea.has(a)) porArea.set(a, []); porArea.get(a).push(p); }
  const dDia = det(caixaO, "dia-det-dia", `${k}|dia`, k === D);
  const sDia = dDia.createEl("summary");
  sDia.createSpan({ cls: "dia-det-nome", text: nome });
  sDia.createSpan({ cls: "dia-det-info", text: `${doDia.length} ${doDia.length === 1 ? "registro" : "registros"} em ${porArea.size} ${porArea.size === 1 ? "área" : "áreas"}` });
  for (const [area, regs] of porArea) {
    const projetos = new Map();
    for (const p of regs) { const pr = p.projeto ?? p.file.name; if (!projetos.has(pr)) projetos.set(pr, { p, n: 0 }); projetos.get(pr).n++; }
    const dArea = det(dDia, "dia-det-area", `${k}|${area}`, false);
    dArea.style.setProperty("--c", cor(area));
    const sArea = dArea.createEl("summary");
    sArea.createSpan({ cls: "dia-area", text: area });
    sArea.createSpan({ cls: "dia-det-conta", text: String(regs.length) });
    const nomes = [...projetos.keys()];
    sArea.createSpan({ cls: "dia-det-proj", text: nomes[0] + (nomes.length > 1 ? `  +${nomes.length - 1}` : "") });
    for (const [pr, { p, n }] of projetos) {
      const mm = p.file.name.match(/^(\d{4}-\d\d-\d\d) (\d\d)(\d\d) (\S+)/);
      const item = link(dArea, p.file.path, "dia-item curto");
      const l1 = item.createDiv({ cls: "dia-l1" });
      l1.createSpan({ cls: "dia-proj", text: pr });
      l1.createSpan({ cls: "dia-idade", text: (mm ? `${mm[2]}:${mm[3]}${mm[4].toUpperCase() !== MAQUINA ? " · " + mm[4] : ""}` : "") + (n > 1 ? ` · ${n}×` : "") });
      // a conversa so abre na maquina que gravou o registro (e, depois da troca de conta, so a da conta nova)
      const url = conversaDe(p);
      if (url) bolha(l1, url);
      const h1 = app.metadataCache.getCache(p.file.path)?.headings?.[0]?.heading;
      if (h1) item.createDiv({ cls: "dia-pend", text: h1 });
    }
  }
}
if (!andou.length) caixaO.createDiv({ cls: "dia-vazio", text: "Nenhum registro de trabalho." });
dv.container.trocar?.(); // sem piscar (ver o alto): o desenho novo entra de uma vez; no primeiro, nao ha o que trocar
