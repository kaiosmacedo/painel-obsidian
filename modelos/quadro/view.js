// Quadro geral: le os quadros Kanban de uma pasta e mostra os cartoes por estado. Nao grava nada.
// Usado pela nota Quadro geral (todos os estados) e pela Home (input.alvo e input.estados).
// Depois de rodar, input.cartoes tem os cartoes lidos, input.cor(area) a cor de cada area, input.itens(texto, rotulo)
// le um campo de um registro e input.conversaDe(registro) da o link da conversa, ou null (o painel do dia usa os quatro).
// input.checkpointsDe(cartao) devolve (promessa) os checkpoints do projeto, do mais novo ao mais velho, como a ficha mostra.
// input.pendentesDe(registros, registro) devolve (promessa) os pendentes desse registro, cada um com a conversa dele.
// Clique no cartao: abre o ultimo registro do projeto. Clique numa area: so os cartoes dela (outro clique volta a todas;
// com Ctrl ou o botao do meio, abre o quadro dela). input.aoFiltrar(area ou null) avisa a Home, que filtra o calendario.
// Mouse parado no cartao: a ficha do projeto, montada de todos os registros dele (no lugar do preview do Obsidian).
// No celular nao ha ficha: o toque abre o registro.
// Modelo da skill painel-obsidian. Guias: guias/modulos.md e guias/conversas.md.

// ---- ajuste ao cofre (a skill preenche na instalacao)
const PASTA_QUADROS = "Central/Quadros"; // um quadro do plugin Kanban por area; o nome do arquivo e o nome da area
const PASTA_REGISTROS = "Central/Diário de trabalho"; // registros "AAAA-MM-DD HHmm MAQUINA Projeto" do kit: a ficha e as marcas do cartao; "" desliga
const CONVERSAS_JSON = "Central/Painel/conversas.json"; // a troca de conta do Claude, por maquina: { "MAQUINA": "AAAA-MM-DD HH:MM" }; sem ele, nada muda
const PASTAS_CHECKPOINTS = ["Central/Checkpoints", "Central/Semanas"]; // resumos para decidir e revisoes: a ficha acha os do projeto pelo nome citado nos registros; [] desliga
const CORES = { Trabalho: "#1f6feb", Estudos: "#db2777", Pessoal: "#1f9d55" }; // uma cor por area; area sem cor fica cinza
const SECOES = [ // os nomes sao os das colunas dos quadros, na ordem em que aparecem aqui
  { nome: "Esperando você", alerta: true },
  { nome: "Em andamento", alerta: true },
  { nome: "A fazer" },
  { nome: "Aguardando terceiros", espera: true }, // espera outra pessoa (kit 0.51.0): uma lista curta, com quem e ha quantos dias
  { nome: "Feito", dias: 7 }, // so a ultima semana; o resto fica no quadro da area
];
const DIAS_PARADO = 3; // sem registro novo ha 3 dias ou mais: a idade fica laranja
const DIAS_COBRAR = 5; // aguardando terceiros ha 5 dias ou mais: a espera fica laranja, com "cobrar?"
// ---- fim do ajuste

const opcoes = input ?? {};
const cor = opcoes.cor = area => CORES[area] ?? "var(--text-muted)";
const ORIGEM = dv.currentFilePath ?? "";

// link de arquivo e de conversa so abrem na maquina que gravou o registro: no celular (sem "os") nao ha maquina
let MAQUINA = ""; try { MAQUINA = require("os").hostname().toUpperCase(); } catch { /* celular */ }
let fs = null; try { fs = require("fs"); } catch { }

// a troca de conta do Claude: o registro de uma maquina gravado antes da hora da troca tem a conversa na conta antiga
// leitura sincrona, de proposito: com um "await" solto aqui, o dv.view da Home nao espera este arquivo terminar
// (o Dataview embrulha a view num async sem devolver a promessa) e o quadro e desenhado depois do resto da pagina.
// No celular nao ha "fs" nem maquina: la nao existe 💬, e a troca de conta nao faz diferenca.
// Regra desta view, que a Home e o dia chamam: nenhum "await" fora de funcao (o testar.ps1 da skill confere).
const trocas = {};
if (CONVERSAS_JSON && fs && app.vault.adapter.getFullPath) try {
  for (const [m, h] of Object.entries(JSON.parse(fs.readFileSync(app.vault.adapter.getFullPath(CONVERSAS_JSON), "utf8")))) {
    const t = String(h?.troca ?? h).trim().replace("T", " ").slice(0, 16);
    if (/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t)) trocas[m.toUpperCase()] = t;
  }
} catch { /* sem o arquivo: tudo como antes */ }
const quandoDe = nome => { const m = String(nome ?? "").match(/^(\d{4})-(\d\d)-(\d\d) (\d\d)(\d\d) (\S+)/); return m ? { chave: `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`, curto: `${m[3]}/${m[2]} ${m[4]}:${m[5]}`, maquina: m[6].toUpperCase() } : null; };
const contaAntiga = (maquina, chave) => { const t = trocas[String(maquina ?? "").toUpperCase()]; return !!t && !!chave && chave < t; };
const urlConversa = id => `claude://claude.ai/epitaxy/${id}`;
// a pagina de um registro (dv.page) ou um registro lido aqui: o link do 💬, ou null
// O 💬 abre a conversa dona, a que toca a frente ("dona:" no registro); sem ela, quem registrou. Assim, o toque de
// outra conversa (o resumo da manha, quem cumpriu um pendente) nao muda para onde o cartao abre.
const conversaDe = opcoes.conversaDe = r => {
  const id = r?.dona || r?.conversa;
  if (!id || !MAQUINA || String(r.maquina).toUpperCase() !== MAQUINA) return null;
  if (contaAntiga(r.maquina, r.quando ?? quandoDe(r.file?.name)?.chave)) return null;
  return urlConversa(String(id));
};

// ---- um campo do registro: "- **Rotulo:** texto" (antes da 0.18.0 do kit, um paragrafo: aqui vira uma frase por item)
// ou o rotulo sozinho com os itens embaixo. Devolve { texto, nivel, feito }. Mesmo leitor do campos.ps1 do kit.
// Virgula sem espaco antes de maiuscula ("um item,Outro item") e lista que chegou grudada ao registrar: um item cada.
const frases = (t, rotulo) => (rotulo === "Onde está" ? t.split(/\s+;\s+|;\s+/) : [t])
  .flatMap(p => p.split(/(?<=\S),(?=\p{Lu})/u))
  .flatMap(p => p.split(/(?<=[.!?])\s+(?=["“'(\[`*]?[A-ZÀ-Ý])/u)).map(s => s.trim()).filter(Boolean);
const itens = opcoes.itens = (texto, rotulo) => {
  const linhas = String(texto ?? "").split(/\r?\n/), marca = `- **${rotulo}:**`;
  const i = linhas.findIndex(l => l.startsWith(marca));
  if (i < 0) return [];
  const resto = linhas[i].slice(marca.length).trim(), sub = [];
  for (let j = i + 1; j < linhas.length && /^[ \t]+\S/.test(linhas[j]); j++) {
    const recuo = linhas[j].replace(/\t/g, "    ").match(/^ */)[0].length;
    const m = linhas[j].trim().match(/^(?:[-*+] )?(?:\[([ xX])\] )?(.*)$/);
    sub.push({ texto: m[2], nivel: recuo >= 8 ? 1 : 0, feito: !!m[1] && m[1] !== " " });
  }
  if (!sub.length) return frases(resto, rotulo).map(texto => ({ texto, nivel: 0, feito: false }));
  if (resto) return [{ texto: resto, nivel: 0, feito: false }, ...sub.map(s => ({ ...s, nivel: 1 }))]; // antigo: a linha apresenta a lista
  return sub;
};

// ---- os registros de cada projeto, do mais novo ao mais velho (so as propriedades; o texto, so quando a ficha abre)
const lista = v => v == null ? [] : typeof v.array === "function" ? v.array() : Array.isArray(v) ? v : [v];
const artefatosDe = v => lista(v).map(String).map(s => { const k = s.indexOf("|"); return k < 0 ? { rotulo: "", alvo: s.trim() } : { rotulo: s.slice(0, k).trim(), alvo: s.slice(k + 1).trim() }; }).filter(a => a.alvo);
const porProjeto = new Map();
if (PASTA_REGISTROS) for (const p of dv.pages(`"${PASTA_REGISTROS}"`)) {
  const q = quandoDe(p.file.name);
  if (!q || !p.projeto) continue;
  const k = String(p.projeto); // so o nome: a frente que passou para outra maquina (outro quadro) segue com um historico so
  if (!porProjeto.has(k)) porProjeto.set(k, []);
  porProjeto.get(k).push({ nome: p.file.name, path: p.file.path, quando: q.chave, curto: q.curto, maquina: String(p.maquina ?? q.maquina).toUpperCase(), area: String(p.area ?? ""),
    conversa: p.conversa ? String(p.conversa) : "", dona: p.dona ? String(p.dona) : "",
    nomeConversa: String(p.conversa_nome ?? ""), nomeDona: String(p.dona_nome ?? ""),
    continuaDe: lista(p.continua_de).map(String), nadaAntes: String(p.nada_antes ?? ""), artefatos: artefatosDe(p.artefatos),
    pendenteDe: artefatosDe(p.pendente_de), // "conversa | pendente", no formato dos artefatos: rotulo = a conversa, alvo = o texto
    aguarda: String(p.aguarda ?? ""), aguardaDesde: p.aguarda_desde ? String(p.aguarda_desde).slice(0, 10) : "" }); // o -Estado aguardando
}
for (const l of porProjeto.values()) l.sort((a, b) => b.nome.localeCompare(a.nome));

// ---- o 🎬 do cartao: so o que o Obsidian ja sabe sem ler arquivo (os artefatos do registro, os links dele para um
// checkpoint e a nota de checkpoint com "projeto:"). A busca completa e a da ficha, mais embaixo.
const EXT_VIDEO = /^(mp4|mov|webm|mkv|avi)$/i, EXT_AUDIO = /^(m4a|mp3|wav|ogg|opus|aac)$/i;
const extDe = n => (String(n ?? "").match(/\.([^./\\]+)$/)?.[1] ?? "").toLowerCase();
const baseDe = n => String(n ?? "").split(/[\\/]/).pop().replace(/\.[^./\\]+$/, "");
const ehAV = n => EXT_VIDEO.test(extDe(n)) || EXT_AUDIO.test(extDe(n));
const ehMidia = n => ehAV(n) || extDe(n) === "pdf";
const nasPastas = (p, pastas) => pastas.some(d => p === d || p.startsWith(d + "/"));
const arquivosDe = pasta => (app.vault.getAbstractFileByPath(pasta)?.children ?? []).filter(f => f.extension);
const linksDe = path => Object.keys(app.metadataCache.resolvedLinks?.[path] ?? {});
const comProjeto = new Map(); // projeto -> notas de checkpoint que dizem "projeto:" nas propriedades
for (const f of PASTAS_CHECKPOINTS.flatMap(arquivosDe)) if (f.extension === "md") {
  const p = app.metadataCache.getFileCache(f)?.frontmatter?.projeto;
  if (p) { const k = String(p); if (!comProjeto.has(k)) comProjeto.set(k, []); comProjeto.get(k).push(f); }
}
const temCheckpoint = (projeto, regs) => comProjeto.has(projeto) ||
  regs.some(r => r.artefatos.length || linksDe(r.path).some(p => ehMidia(p) || nasPastas(p, PASTAS_CHECKPOINTS)));

const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
const quadros = dv.pages(`"${PASTA_QUADROS}"`).sort(p => p.file.name).array();
const cartoes = opcoes.cartoes = [];
for (const p of quadros) for (const t of p.file.tasks) {
  // cartao: **Projeto** · resumo [[AAAA-MM-DD HHmm MAQUINA Projeto]]
  const m = t.text.match(/^\*\*(.+?)\*\*\s*·?\s*(.*?)\s*(?:\[\[([^\]|]+)(?:\|[^\]]*)?\]\])?\s*$/);
  const reg = m?.[3];
  const d = reg?.match(/^(\d{4})-(\d\d)-(\d\d) (\d\d)(\d\d)/);
  const coluna = t.section?.subpath ?? "";
  const dias = d ? Math.round((hoje - new Date(d[1], d[2] - 1, d[3])) / 864e5) : null;
  const projeto = m ? m[1] : t.text;
  const registros = porProjeto.get(projeto.replace(/"/g, "'")) ?? [];
  const comConversa = registros.find(r => (r.dona || r.conversa) && r.maquina === MAQUINA) ?? registros.find(r => r.dona || r.conversa); // o registro mais recente do projeto com conversa que abre nesta maquina
  // aguardando terceiros: quem e desde quando, do registro do cartao; sem aguarda_desde, conta da data do registro
  const doCartao = registros.find(r => r.nome === reg);
  const desde = doCartao?.aguardaDesde?.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  const diasEspera = desde ? Math.round((hoje - new Date(desde[1], desde[2] - 1, desde[3])) / 864e5) : dias;
  cartoes.push({
    aguarda: doCartao?.aguarda ?? "", diasEspera, cobrar: SECOES.some(s => s.espera && s.nome === coluna) && diasEspera >= DIAS_COBRAR,
    area: p.file.name, coluna, dias, projeto, resumo: m?.[2] ?? "", link: reg ?? p.file.path,
    quando: d ? d[0] : "", hora: d ? `${d[4]}:${d[5]}` : "",
    parado: dias >= DIAS_PARADO && SECOES.some(s => s.alerta && s.nome === coluna),
    conversa: comConversa ? conversaDe(comConversa) : reg ? conversaDe(dv.page(reg)) : null,
    registros, checkpoint: temCheckpoint(projeto, registros),
  });
}
cartoes.sort((a, b) => b.quando.localeCompare(a.quando));
const idade = c => c.dias === null ? "" : c.dias <= 0 ? `hoje ${c.hora}` : c.dias === 1 ? "ontem" : `há ${c.dias} dias`;
const espera = opcoes.espera = c => c.diasEspera === null ? "" : (c.diasEspera <= 0 ? "desde hoje" : c.diasEspera === 1 ? "há 1 dia" : `há ${c.diasEspera} dias`) + (c.cobrar ? " · cobrar?" : "");

// ---- abrir: nota do cofre, endereco, arquivo do disco ou conversa (estes dois so na maquina do registro)
const local = alvo => /^(file|claude):/i.test(alvo) || /^([A-Za-z]:[\\/]|\\\\)/.test(alvo);
const podeAbrir = (alvo, maquina) => !local(alvo) || (!!MAQUINA && String(maquina).toUpperCase() === MAQUINA);
const caminhoDe = alvo => { if (!/^file:/i.test(alvo)) return alvo; const p = decodeURIComponent(new URL(alvo).pathname); return /^\/[A-Za-z]:/.test(p) ? p.slice(1).replace(/\//g, "\\") : p; };
const abrir = (alvo, e) => {
  e?.preventDefault(); e?.stopPropagation();
  const novo = !!(e?.ctrlKey || e?.metaKey || e?.button === 1);
  if (/^(file:|[A-Za-z]:[\\/]|\\\\)/i.test(alvo)) {
    const p = caminhoDe(alvo);
    try { require("electron").shell.openPath(p); } catch { window.open(alvo); }
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(alvo)) window.open(alvo);
  else { ficha.fechar(); app.workspace.openLinkText(alvo.replace(/\.md$/, ""), ORIGEM, novo); }
};
const ligar = (pai, texto, alvo, maquina, cls = "qg-f-link", dica) => {
  if (!podeAbrir(alvo, maquina)) return pai.createSpan({ cls: `qg-f-fora ${cls}`, text: texto, attr: { "aria-label": `Só abre no ${maquina}` } });
  const a = pai.createEl("a", { cls, text: texto, href: "#", attr: dica ? { "aria-label": dica } : {} });
  a.onclick = e => abrir(alvo, e);
  a.addEventListener("auxclick", e => { if (e.button === 1) abrir(alvo, e); });
  return a;
};
// caminho do disco escrito no texto (registro antigo): vira link so aqui e se existir; o trecho mais longo que existe
const caminhoNoTexto = (t, i) => {
  let c = t.slice(i).split(/[;`"<>|*?]/)[0];
  while (c.length > 3) {
    c = c.replace(/[\s.,:)]+$/, "");
    try { if (fs?.existsSync(c)) return c; } catch { }
    const k = Math.max(c.lastIndexOf(" "), c.lastIndexOf("("), c.lastIndexOf(","));
    if (k <= 3) break;
    c = c.slice(0, k);
  }
  return null;
};
// o texto de um item, com os links do registro: [[nota|texto]], [texto](alvo), `codigo`, **negrito**, enderecos e caminhos
const RX = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[((?:\\.|[^\]])+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*(.+?)\*\*|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?])|(?<![\w/\\])([A-Za-z]:\\)/g;
const inline = (pai, texto, maquina) => {
  let i = 0, m;
  const solto = s => { if (s) pai.append(s); };
  RX.lastIndex = 0;
  while ((m = RX.exec(texto))) {
    solto(texto.slice(i, m.index));
    if (m[1]) ligar(pai, m[2] ?? m[1].split("/").pop(), m[1], maquina);
    else if (m[3]) ligar(pai, m[3].replace(/\\([!-/:-@[-`{-~])/g, "$1"), m[4], maquina); // so pontuacao se escapa: "C:\Users" fica
    else if (m[5]) { const p = maquina === MAQUINA && /^[A-Za-z]:\\/.test(m[5]) ? caminhoNoTexto(m[5], 0) : null; if (p === m[5]) ligar(pai, p, p, maquina); else pai.createEl("code", { text: m[5] }); }
    else if (m[6]) pai.createEl("strong", { text: m[6] });
    else if (m[7]) ligar(pai, m[7].replace(/^https?:\/\/(www\.)?/, ""), m[7], maquina);
    else {
      const p = maquina === MAQUINA ? caminhoNoTexto(texto, m.index) : null;
      if (!p) { solto(m[8]); i = RX.lastIndex; continue; }
      ligar(pai, p, p, maquina); RX.lastIndex = m.index + p.length;
    }
    i = RX.lastIndex;
  }
  solto(texto.slice(i));
};

// ---- a ficha do cartao: um popover so por janela (a nota pode estar numa janela separada), montado quando o mouse para
const doc = dv.container?.ownerDocument ?? document, janela = doc.defaultView ?? window;
const ficha = janela.qgFicha ??= {};
if (!ficha.el?.isConnected) {
  ficha.el = doc.body.createDiv({ cls: "qg-ficha", attr: { role: "dialog", "aria-label": "Ficha do cartão" } });
  ficha.el.addEventListener("pointerenter", () => clearTimeout(ficha.timer));
  ficha.el.addEventListener("pointerleave", () => ficha.sair());
}
ficha.fechar = () => { clearTimeout(ficha.timer); ficha.dono = null; ficha.el.classList.remove("qg-ficha-aberta"); };
ficha.sair = () => { clearTimeout(ficha.timer); ficha.timer = setTimeout(ficha.fechar, 250); };
if (!ficha.ouvindo) {
  ficha.ouvindo = true;
  janela.addEventListener("scroll", e => { if (!ficha.el.contains(e.target)) ficha.fechar(); }, true);
  doc.addEventListener("keydown", e => { if (e.key === "Escape") ficha.fechar(); });
  doc.addEventListener("pointerdown", e => { if (!ficha.el.contains(e.target) && !ficha.dono?.contains(e.target)) ficha.fechar(); }, true);
}
if (!ficha.ouvindoMouse) { // onde o mouse esta: depois de um redesenho, diz qual cartao ficou debaixo dele (ver ficha.abrir)
  ficha.ouvindoMouse = true;
  doc.addEventListener("pointermove", e => { ficha.x = e.clientX; ficha.y = e.clientY; }, { capture: true, passive: true });
}
const ler = async r => { if (r.texto == null) { const f = app.vault.getAbstractFileByPath(r.path); r.texto = f ? await app.vault.cachedRead(f) : ""; } return r.texto; };
// ---- os pendentes de um registro, cada um com a conversa dele (o 💬 ao lado): a que o escreveu primeiro, isto e, a do
// registro mais velho da sequencia em que o mesmo texto aparece; ou a escrita num registro dessa sequencia ("pendente_de:",
// quando o pendente e de outra conversa). So abre na maquina que gravou; sem conversa, vale o 💬 do cartao.
// regs: os registros do projeto, do mais novo ao mais velho; ult: o que fala pelo cartao. O painel do dia usa o mesmo.
const pendentesDe = opcoes.pendentesDe = async (regs, ult) => {
  const pend = itens(await ler(ult), "Pendente"), deLa = regs.slice(Math.max(0, regs.indexOf(ult)));
  const nomeDe = id => regs.find(r => r.conversa === id && r.nomeConversa)?.nomeConversa ?? regs.find(r => r.dona === id && r.nomeDona)?.nomeDona ?? "";
  for (const p of pend.filter(i => !i.feito)) {
    let de = null;
    for (const r of deLa) {
      if (r !== ult && !itens(await ler(r), "Pendente").some(i => !i.feito && i.texto === p.texto)) break;
      // o pendente unico fica na linha do rotulo e sai uma frase por item: a frase esta dentro do texto escrito ao lado
      const escrita = r.pendenteDe.find(x => x.alvo === p.texto || x.alvo.includes(p.texto))?.rotulo;
      de = { conversa: escrita ?? r.conversa, maquina: r.maquina, quando: r.quando };
      if (escrita) break;
    }
    p.conversa = de?.conversa ? conversaDe(de) : null;
    if (p.conversa) p.dica = "Abrir a conversa deste pendente" + (nomeDe(de.conversa) ? `: ${nomeDe(de.conversa)}` : "");
  }
  return pend;
};
const tituloDe = r => app.metadataCache.getCache(r.path)?.headings?.[0]?.heading ?? r.texto?.match(/^# (.+)$/m)?.[1] ?? r.nome;
const ICONES = [[/\.(mp4|mov|webm|mkv|avi)$/i, "🎬", "Vídeo"], [/\.pdf$/i, "📄", "PDF"], [/\.(m4a|mp3|wav|ogg|opus|aac)$/i, "🔊", "Áudio"], [/\.md$/i, "📝", "Nota"]];
const tipoDe = alvo => {
  const base = (/^obsidian:/i.test(alvo) ? decodeURIComponent(alvo.match(/[?&]file=([^&]+)/)?.[1] ?? "") : alvo).split(/[?#]/)[0];
  return ICONES.find(([rx]) => rx.test(base)) ?? (/^https?:/i.test(alvo) ? [null, "🔗", "Link"] : local(alvo) ? [null, "📎", "Arquivo"] : [null, "📝", "Nota"]);
};

// ---- os checkpoints do projeto, para a ficha. De onde vem cada um, nesta ordem:
// (a) os artefatos: dos registros (desde a 0.18.0 do kit);
// (b) o que o texto de um registro cita: um arquivo ou um nome de conjunto ("<nome> (PDF, áudio, nota)"), no Central ou no disco,
//     e uma pasta citada, onde valem os conjuntos de mesmo nome com PDF e áudio ou vídeo (ate 3 niveis abaixo);
// (c) as notas de PASTAS_CHECKPOINTS cujo nome um registro cita, ou com "projeto:" igual ao do cartao.
// Conjunto: os arquivos de mesmo nome numa pasta (o .pdf, o .m4a, o .mp4 e a nota .md). Disco, so na maquina do registro.
// Nada aqui grava ou apaga: o arquivo citado que sumiu vira aviso. Roda quando a ficha abre, com cache de 2 minutos.
const BASE = (() => { try { return String(app.vault.adapter.getBasePath?.() ?? "").replace(/[\\/]+$/, ""); } catch { return ""; } })();
const RAIZES = [...new Set([PASTA_REGISTROS, ...PASTAS_CHECKPOINTS].filter(Boolean).map(p => p.split("/")[0]))];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FIM = /[;`"<>|*?\r\n[\]]/; // onde um caminho citado acaba
const EXTS = "mp4|mov|webm|mkv|avi|m4a|mp3|wav|ogg|opus|aac|pdf";
const RX_COFRE = RAIZES.length ? new RegExp(`(?<![\\w/\\\\])(?:${RAIZES.map(esc).join("|")})[\\\\/]`, "g") : null;
const RX_DISCO = /(?<![\w/\\])[A-Za-z]:\\/g;
const RX_FALTA_COFRE = RAIZES.length ? new RegExp(`(?<![\\w/\\\\])(?:${RAIZES.map(esc).join("|")})[\\\\/][^;\`"<>|*?\\r\\n[\\]]*?\\.(?:${EXTS})(?=$|[\\s;,.)'|\\]])`, "gi") : null;
const RX_FALTA_DISCO = new RegExp(`(?<![\\w/\\\\])[A-Za-z]:\\\\[^;\`"<>|*?\\r\\n[\\]]*?\\.(?:${EXTS})(?=$|[\\s;,.)'|\\]])`, "gi");
const dataDe = (...ts) => { for (const t of ts) { const m = String(t ?? "").match(/(?<!\d)(20\d\d)-?(0[1-9]|1[0-2])-?(0[1-9]|[12]\d|3[01])(?!\d)/); if (m) return `${m[1]}-${m[2]}-${m[3]}`; } return ""; };
const isoDe = ms => { const d = new Date(ms), z = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
const tamanho = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / (b < 1e9 ? 1e6 : 1e9)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${b < 1e9 ? "MB" : "GB"}`;
// um caminho do disco dentro do cofre vira o caminho no cofre ("" e a raiz); fora dele, null
const doCofre = abs => {
  const a = abs.replace(/\//g, "\\").replace(/\\+$/, ""), b = BASE.replace(/\//g, "\\");
  if (!b) return null;
  if (a.toLowerCase() === b.toLowerCase()) return "";
  return a.toLowerCase().startsWith(b.toLowerCase() + "\\") ? a.slice(b.length + 1).replace(/\\/g, "/") : null;
};
const statDe = p => { try { return fs.statSync(p); } catch { return null; } };
let lidas = new Map(); // as pastas do disco lidas numa busca
const lerPasta = p => { if (!lidas.has(p)) { try { lidas.set(p, fs.readdirSync(/^[A-Za-z]:$/.test(p) ? p + "\\" : p, { withFileTypes: true })); } catch { lidas.set(p, []); } } return lidas.get(p); };
const juntarCaminho = (pasta, nome, onde) => onde === "v" ? (pasta ? `${pasta}/${nome}` : nome) : `${pasta.replace(/\\+$/, "")}\\${nome}`;
const arqCofre = f => ({ onde: "v", alvo: f.path, nome: f.name, tamanho: f.stat?.size, mtime: f.stat?.mtime });
const arqDisco = p => { const s = statDe(p); return s?.isFile() ? { onde: "d", alvo: p, nome: p.split("\\").pop(), tamanho: s.size, mtime: s.mtimeMs } : null; };
// os itens de uma pasta (do cofre ou do disco): { nome, pasta }
const itensDe = (pasta, onde) => onde === "v"
  ? (app.vault.getAbstractFileByPath(pasta)?.children ?? []).map(f => ({ nome: f.name, pasta: !f.extension }))
  : lerPasta(pasta).map(e => ({ nome: e.name, pasta: e.isDirectory() }));
const conjunto = (pasta, base, onde) => itensDe(pasta, onde).filter(i => !i.pasta && baseDe(i.nome).toLowerCase() === base.toLowerCase())
  .map(i => onde === "v" ? arqCofre(app.vault.getAbstractFileByPath(juntarCaminho(pasta, i.nome, "v"))) : arqDisco(juntarCaminho(pasta, i.nome, "d"))).filter(a => a?.alvo);
// os conjuntos com PDF e audio ou video dentro de uma pasta citada, ate 3 niveis abaixo e 3000 itens.
// A saida costuma ficar um ou dois niveis abaixo da pasta citada ("saida", "checkpoint 2026-12-04/saida").
// Historico, copia antiga e lixeira nao contam: la ficam as versoes velhas do mesmo deck.
const PULAR = /^(\.|node_modules$|bin$|obj$|hist[oó]rico$|historicos?$|old$|antigos?$|backup$|bak$|lixeira$|trash$)/i;
const varrer = (raiz, onde) => {
  const achados = []; let vistos = 0;
  const ir = (pasta, nivel) => {
    const its = itensDe(pasta, onde); vistos += its.length;
    if (vistos > 3000) return;
    const porBase = new Map();
    for (const i of its) if (!i.pasta) { const b = baseDe(i.nome).toLowerCase(); porBase.set(b, [...(porBase.get(b) ?? []), i.nome]); }
    for (const nomes of porBase.values()) if (nomes.some(n => extDe(n) === "pdf") && nomes.some(ehAV)) achados.push({ pasta, base: baseDe(nomes[0]) });
    if (nivel < 3) for (const i of its) if (i.pasta && !PULAR.test(i.nome)) ir(juntarCaminho(pasta, i.nome, onde), nivel + 1);
  };
  ir(raiz, 0);
  return achados;
};
// o trecho mais longo do comeco de t que existe: um arquivo, uma pasta ou um nome de conjunto ("<pasta>/<nome sem extensao>")
const achar = (t, onde) => {
  let c = t.split(FIM)[0];
  while (c.length > 3) {
    c = c.replace(/[\s.,:;)'(]+$/, "");
    const p = onde === "v" ? c.replace(/\\/g, "/") : c;
    if (onde === "v") {
      const f = app.vault.getAbstractFileByPath(p);
      if (f) return f.extension ? { tipo: "arquivo", onde, pasta: f.parent?.path ?? p.replace(/\/[^/]*$/, ""), base: f.basename, f } : { tipo: "pasta", onde, pasta: p };
    } else {
      const s = statDe(p);
      if (s) return s.isFile() ? { tipo: "arquivo", onde, pasta: p.replace(/\\[^\\]*$/, ""), base: baseDe(p) } : { tipo: "pasta", onde, pasta: p };
    }
    const k = p.search(onde === "v" ? /\/[^/]*$/ : /\\[^\\]*$/);
    if (k > (onde === "v" ? 0 : 2) && conjunto(p.slice(0, k), p.slice(k + 1), onde).length) return { tipo: "base", onde, pasta: p.slice(0, k), base: p.slice(k + 1) };
    const corte = Math.max(c.lastIndexOf(" "), c.lastIndexOf("("), c.lastIndexOf(","), c.lastIndexOf(":"));
    if (corte <= 3) break;
    c = c.slice(0, corte);
  }
  return null;
};
const PASTAS_LARGAS = new Set(["", ...RAIZES, PASTA_REGISTROS, PASTA_QUADROS, ...PASTAS_CHECKPOINTS].map(p => p.toLowerCase()));
// um artefato do registro (a): nota ou arquivo do cofre, arquivo do disco (conferido so na maquina do registro) ou endereco
const doArtefato = (a, aqui) => {
  const extra = { rotulo: a.rotulo };
  if (/^(https?|obsidian|claude):/i.test(a.alvo))
    return { ...extra, onde: "u", alvo: a.alvo, nome: /^obsidian:/i.test(a.alvo) ? decodeURIComponent(a.alvo.match(/[?&]file=([^&]+)/)?.[1] ?? "").split("/").pop() : "" };
  const p = /^file:/i.test(a.alvo) ? caminhoDe(a.alvo) : a.alvo;
  const rel = /^([A-Za-z]:[\\/]|\\\\)/.test(p) ? doCofre(p) : p.replace(/\\/g, "/");
  if (rel != null) { const f = app.vault.getAbstractFileByPath(rel); return f ? { ...extra, ...arqCofre(f) } : { ...extra, onde: "v", alvo: rel, nome: rel.split("/").pop(), falta: true }; }
  if (!aqui) return { ...extra, onde: "d", alvo: p, nome: p.split(/[\\/]/).pop() }; // outra maquina: nao da para conferir
  return { ...extra, ...(arqDisco(p) ?? { onde: "d", alvo: p, nome: p.split(/[\\/]/).pop(), falta: true }) };
};
const buscarCheckpoints = c => {
  const regs = c.registros, porChave = new Map();
  lidas = new Map();
  const primeiro = regs.length ? regs[regs.length - 1].quando.slice(0, 10) : "";
  const desde = primeiro ? isoDe(new Date(`${primeiro}T00:00`).getTime() - 864e5).slice(0, 10) : ""; // um dia de folga
  const juntar = cp => {
    const v = porChave.get(cp.chave);
    if (!v) { porChave.set(cp.chave, cp); return; }
    v.porNome ||= cp.porNome;
    if (cp.doRegistro && !v.doRegistro) Object.assign(v, { quando: cp.quando, doRegistro: true, maquina: cp.maquina });
    else if (!v.doRegistro && cp.doTexto && (!v.doTexto || cp.quando < v.quando)) Object.assign(v, { quando: cp.quando, doTexto: true }); // o primeiro registro que cita
    for (const a of cp.arquivos) if (!v.arquivos.some(b => b.alvo.toLowerCase() === a.alvo.toLowerCase())) v.arquivos.push(a);
  };
  // um conjunto achado vira checkpoint se tem midia, ou se e uma nota de PASTAS_CHECKPOINTS (com os links dela para midia).
  // A data: a do nome, se ele tem; senao, a do primeiro registro que cita o conjunto pelo nome; senao, a do arquivo
  // (o arquivo copiado ou sincronizado muda de data, o registro nao).
  const doConjunto = (pasta, base, onde, o) => {
    const arqs = conjunto(pasta, base, onde).filter(a => ehMidia(a.nome) || extDe(a.nome) === "md"); // o .html e o resto do conjunto nao entram
    const nota = onde === "v" && nasPastas(pasta, PASTAS_CHECKPOINTS) ? arqs.find(a => extDe(a.nome) === "md") : null;
    if (nota) for (const l of linksDe(nota.alvo)) if (ehMidia(l) && !arqs.some(a => a.alvo === l)) { const f = app.vault.getAbstractFileByPath(l); if (f) arqs.push(arqCofre(f)); }
    if (!arqs.some(a => ehMidia(a.nome)) && !nota) return;
    const mid = arqs.filter(a => ehMidia(a.nome)), mt = Math.max(0, ...(mid.length ? mid : arqs).map(a => a.mtime ?? 0));
    const doNome = dataDe(base, pasta), doTexto = !doNome && !!o.quando;
    const dia = doNome || (doTexto ? o.quando.slice(0, 10) : mt ? isoDe(mt).slice(0, 10) : "");
    if (!o.porNome && dia && dia < desde) return; // achado so pela pasta e mais velho que o projeto: nao e dele
    juntar({ chave: `${onde}:${pasta}/${base}`.toLowerCase(), titulo: base, doTexto,
      quando: doTexto ? o.quando : dia + (mt && isoDe(mt).startsWith(dia) ? isoDe(mt).slice(10) : ""),
      arquivos: arqs, porNome: !!o.porNome, maquina: onde === "d" ? o.maquina : null });
  };
  const falta = (alvo, onde, r) => juntar({ chave: `${onde}:${alvo.replace(/[\\/][^\\/]*$/, "")}/${baseDe(alvo)}`.toLowerCase(), titulo: baseDe(alvo), quando: r.quando,
    arquivos: [{ onde, alvo, nome: alvo.split(/[\\/]/).pop(), falta: true }], porNome: true, doTexto: true, maquina: onde === "d" ? r.maquina : null });
  const indice = PASTAS_CHECKPOINTS.flatMap(arquivosDe);
  for (const r of regs) {
    // o corpo, sem as propriedades: o "projeto:" nao conta como citacao, e os artefatos ja vem lidos em r.artefatos
    const texto = (r.texto ?? "").replace(/^---\r?\n[\s\S]*?\r?\n---/, ""), aqui = !!fs && !!MAQUINA && r.maquina === MAQUINA;
    // (a) os artefatos do registro
    if (r.artefatos.length) {
      const arqs = r.artefatos.map(a => doArtefato(a, aqui));
      const princ = arqs.find(a => a.onde !== "u" && extDe(a.nome) === "md") ?? arqs.find(a => a.onde !== "u") ?? arqs[0];
      const chave = princ.onde === "u" ? `r:${r.path}` : `${princ.onde}:${princ.alvo.replace(/[\\/][^\\/]*$/, "")}/${baseDe(princ.nome)}`.toLowerCase();
      juntar({ chave, titulo: baseDe(princ.nome) || tituloDe(r), quando: r.quando, arquivos: arqs, porNome: true, doRegistro: true, maquina: r.maquina });
      // o resto do conjunto ao lado (o video gerado depois, o audio que o registro nao listou) entra no mesmo checkpoint
      if (princ.onde === "v" || (princ.onde === "d" && aqui)) {
        const pasta = princ.alvo.replace(princ.onde === "v" ? /\/[^/]*$/ : /\\[^\\]*$/, "");
        doConjunto(pasta === princ.alvo ? "" : pasta, baseDe(princ.nome), princ.onde, { porNome: true, maquina: r.maquina, quando: r.quando });
      }
    }
    // (b) caminhos citados no texto: no cofre, em qualquer maquina; no disco, so na do registro
    const citar = (t, onde) => {
      const a = achar(t, onde);
      if (!a) return;
      if (a.onde === "d") { const rel = doCofre(a.pasta); if (rel != null) Object.assign(a, { onde: "v", pasta: rel }); } // o cofre citado pelo caminho do disco
      if (a.tipo !== "pasta") return doConjunto(a.pasta, a.base, a.onde, { porNome: true, maquina: r.maquina, quando: r.quando });
      if (PASTAS_LARGAS.has(a.pasta.toLowerCase()) || /^[A-Za-z]:\\?$/.test(a.pasta)) return; // pasta larga demais para dizer do que se trata
      for (const s of varrer(a.pasta, a.onde)) doConjunto(s.pasta, s.base, a.onde, { porNome: false, maquina: r.maquina });
    };
    if (RX_COFRE) for (const m of texto.matchAll(RX_COFRE)) citar(texto.slice(m.index), "v");
    if (aqui) {
      for (const m of texto.matchAll(RX_DISCO)) citar(texto.slice(m.index), "d");
      for (const m of texto.matchAll(/file:\/\/\/[^)\s>]+/gi)) { try { citar(caminhoDe(m[0]), "d"); } catch { } }
    }
    for (const m of texto.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
      const link = m[1].replace(/\\$/, "").trim(); // numa tabela, o "|" do link vem escapado: "[[x.pdf\|texto]]"
      const f = app.metadataCache.getFirstLinkpathDest?.(link, r.path);
      if (f?.extension) { if (ehMidia(f.name) || nasPastas(f.path, PASTAS_CHECKPOINTS)) doConjunto(f.parent?.path ?? "", f.basename, "v", { porNome: true, quando: r.quando }); }
      else if (ehMidia(link)) falta(link, "v", r);
    }
    // o arquivo citado que nao existe mais (numa pasta que existe: assim, dois nomes seguidos no texto nao viram um)
    const doisNomes = p => /\.[a-z0-9]{1,5}[\s,;]/i.test(p.replace(/\.[^.]+$/, ""));
    if (RX_FALTA_COFRE) for (const m of texto.matchAll(RX_FALTA_COFRE)) {
      const p = m[0].replace(/\\/g, "/"), pasta = p.replace(/\/[^/]*$/, "");
      if (!doisNomes(p) && !app.vault.getAbstractFileByPath(p) && app.vault.getAbstractFileByPath(pasta)) falta(p, "v", r);
    }
    if (aqui) for (const m of texto.matchAll(RX_FALTA_DISCO)) {
      const p = m[0], pasta = p.replace(/\\[^\\]*$/, "");
      if (!doisNomes(p) && doCofre(p) == null && !statDe(p) && statDe(pasta)?.isDirectory()) falta(p, "d", r);
    }
    // (c) o nome de uma nota ou de um conjunto de PASTAS_CHECKPOINTS citado sem o caminho (nome com 12 letras ou mais)
    const baixo = texto.toLowerCase(), letra = ch => /[\p{L}\p{N}]/u.test(ch ?? " ");
    for (const f of indice) {
      const b = f.basename.toLowerCase();
      if (b.length < 12) continue;
      for (let k = baixo.indexOf(b); k >= 0; k = baixo.indexOf(b, k + 1))
        if (!letra(baixo[k - 1]) && !/[\\/]/.test(baixo[k - 1] ?? "") && !letra(baixo[k + b.length])) { doConjunto(f.parent?.path ?? "", f.basename, "v", { porNome: true, quando: r.quando }); break; }
    }
  }
  for (const f of comProjeto.get(c.projeto) ?? []) doConjunto(f.parent?.path ?? "", f.basename, "v", { porNome: true });
  // nao se repete: o que ja aparece inteiro em outro checkpoint (o audio que a nota do checkpoint cita) e o mesmo nome
  // em outro lugar (a copia no cofre do trabalho do que saiu no disco: mesmo nome e PDF do mesmo tamanho; dois decks
  // diferentes de nome igual, como um "resumo" em duas pastas, aparecem os dois). Fica o do registro, o citado pelo
  // nome, o mais completo e o do cofre, nessa ordem.
  const vistos = new Set(), nomes = new Map(), aceitos = [], n = b => (b ? 1 : 0);
  const pdfDe = cp => cp.arquivos.find(a => !a.falta && extDe(a.nome) === "pdf")?.tamanho;
  const ordem = (a, b) => n(b.doRegistro) - n(a.doRegistro) || n(b.porNome) - n(a.porNome) ||
    b.arquivos.filter(x => !x.falta).length - a.arquivos.filter(x => !x.falta).length || n(a.chave.startsWith("d:")) - n(b.chave.startsWith("d:"));
  for (const cp of [...porChave.values()].sort(ordem)) {
    const ks = cp.arquivos.map(a => a.alvo.toLowerCase()), nome = cp.titulo.toLowerCase(), t = pdfDe(cp), ja = nomes.get(nome) ?? [];
    if ((ks.length && ks.every(k => vistos.has(k))) || ja.some(x => x == null || t == null || x === t)) continue;
    ks.forEach(k => vistos.add(k)); nomes.set(nome, [...ja, t]);
    aceitos.push(cp);
  }
  return aceitos.sort((a, b) => b.quando.localeCompare(a.quando));
};
// com cache por projeto: 2 minutos, ou ate chegar um registro novo
const cacheCps = janela.qgCheckpoints ??= new Map();
const checkpointsDe = opcoes.checkpointsDe = async c => {
  const k = `${c.area}|${c.projeto}`, ass = `${c.registros.length}|${c.registros[0]?.nome}`, v = cacheCps.get(k);
  if (v && v.ass === ass && Date.now() - v.em < 120000) return v.lista;
  await Promise.all(c.registros.map(ler));
  const lista = buscarCheckpoints(c);
  cacheCps.set(k, { ass, em: Date.now(), lista });
  return lista;
};
const montar = async (c, caixa) => {
  // quem fala pela frente e o registro mais novo de um quadro que nao a fechou: o cartao no "Feito" de onde ela saiu
  // (o "passou para o outro quadro", gravado depois do primeiro registro de la) nao cobre o que o outro quadro diz
  const fechadas = new Set(cartoes.filter(x => x.projeto === c.projeto && x.coluna === "Feito").map(x => x.area));
  const regs = c.registros, ult = regs.find(r => !fechadas.has(r.area || c.area)) ?? regs[0];
  await Promise.all(regs.map(ler));
  const sec = (titulo, extra) => {
    const s = caixa.createDiv({ cls: "qg-f-sec" }), h = s.createDiv({ cls: "qg-f-h", text: titulo });
    if (extra) h.createSpan({ cls: "qg-f-extra", text: extra });
    return s;
  };
  const listar = (pai, its, maquina) => {
    const ul = pai.createEl("ul", { cls: "qg-f-lista" });
    for (const it of its) {
      const li = ul.createEl("li", { cls: (it.nivel ? "qg-f-n1 " : "") + (it.feito ? "qg-f-ok" : "") });
      inline(li, it.texto, maquina);
      if (it.conversa) ligar(li, "💬", it.conversa, MAQUINA, "qg-f-link qg-f-conversa", it.dica); // so os pendentes trazem
    }
  };
  const vazio = (pai, texto) => pai.createDiv({ cls: "qg-f-vazio", text: texto });
  const quando = r => r.curto + (r.maquina !== MAQUINA ? ` · ${r.maquina}` : "");

  // 1. cabecalho: area, projeto, estado, idade e o 💬
  const cab = caixa.createDiv({ cls: "qg-f-cab" });
  cab.createSpan({ cls: "qg-area", text: c.area });
  cab.createSpan({ cls: "qg-f-estado", text: c.coluna });
  cab.createSpan({ cls: "qg-idade" + (c.parado ? " qg-parado" : ""), text: idade(c) });
  if (c.conversa) ligar(cab, "💬 conversa", c.conversa, MAQUINA, "qg-f-link qg-f-conversa");
  if (c.aguarda) cab.createSpan({ cls: "qg-f-extra" + (c.cobrar ? " qg-parado" : ""), text: `aguarda ${c.aguarda}, ${espera(c)}` });
  const fora = !!ult.area && ult.area !== c.area; // o ultimo registro e de outro quadro: a frente segue la, em outra maquina
  if (fora) cab.createSpan({ cls: "qg-f-extra", text: `segue no quadro ${ult.area}, no ${ult.maquina}` });
  caixa.createDiv({ cls: "qg-f-proj", text: c.projeto });
  caixa.createDiv({ cls: "qg-f-titulo", text: tituloDe(ult) });
  // de onde a frente vem: "Continua de" (as frentes de antes, com o ultimo registro de cada uma) ou o que foi procurado
  const origem = [...new Set(regs.flatMap(r => r.continuaDe))], nadaAntes = regs.map(r => r.nadaAntes).find(Boolean);
  if (origem.length || nadaAntes) {
    const o = caixa.createDiv({ cls: "qg-f-extra qg-f-origem" });
    o.createSpan({ text: origem.length ? "Continua de: " : `Nada antes; procurado: ${nadaAntes}` });
    origem.forEach((p, n) => { if (n) o.createSpan({ text: " · " }); const u = porProjeto.get(p)?.[0]; if (u) ligar(o, p, u.path, u.maquina); else o.createSpan({ text: p }); });
  }

  // 2. o que depende do dono (fora do "Esperando você", o que falta): o pendente do ultimo registro
  const pend = await pendentesDe(regs, ult);
  const s2 = sec(c.coluna === "Esperando você" && !fora ? "Depende de você" : "Falta");
  if (pend.length) listar(s2, pend, ult.maquina); else vazio(s2, "Nada pendente no último registro.");

  // 3. checkpoints: os tres mais recentes do projeto, com o tamanho de cada video e audio; "ver todos" mostra o resto
  const cps = await checkpointsDe(c);
  if (cps.length) {
    const total = cps.flatMap(cp => cp.arquivos).filter(a => !a.falta && ehAV(a.nome) && a.tamanho).reduce((s, a) => s + a.tamanho, 0);
    const s3 = sec("Checkpoints", [cps.length > 3 ? `${cps.length}` : "", total ? `${tamanho(total)} em vídeo e áudio` : ""].filter(Boolean).join(" · "));
    const caixaCps = s3.createDiv();
    const ORDEM = ["Vídeo", "PDF", "Áudio", "Nota"];
    const pintarCps = n => {
      caixaCps.replaceChildren();
      for (const cp of cps.slice(0, n)) {
        const d = caixaCps.createDiv({ cls: "qg-f-cp" }), cab = d.createDiv({ cls: "qg-f-cp-cab" });
        const [a, m, dd] = cp.quando.slice(0, 10).split("-");
        if (dd) cab.createSpan({ cls: "qg-f-data", text: `${dd}/${m}${a !== String(hoje.getFullYear()) ? `/${a.slice(2)}` : ""}` });
        cab.createSpan({ cls: "qg-f-cp-titulo", text: cp.titulo });
        if (cp.maquina && cp.maquina !== MAQUINA) cab.createSpan({ cls: "qg-f-extra", text: `no ${cp.maquina}` });
        const bs = d.createDiv({ cls: "qg-f-botoes" }), vezes = {};
        const arqs = cp.arquivos.map(x => ({ x, t: tipoDe(x.nome || x.alvo) })).sort((p, q) => (ORDEM.indexOf(p.t[2]) + 1 || 9) - (ORDEM.indexOf(q.t[2]) + 1 || 9));
        for (const { x, t: [, icone, nome] } of arqs) {
          const n = vezes[nome] = (vezes[nome] ?? 0) + 1, rot = x.rotulo || (n > 1 ? `${nome} ${n}` : nome);
          if (x.falta) { bs.createSpan({ cls: "qg-f-botao qg-f-falta", text: `⚠ ${rot}: não existe mais`, attr: { title: x.alvo } }); continue; }
          const b = ligar(bs, `${icone} ${rot}`, x.alvo, x.onde === "d" ? cp.maquina : MAQUINA, "qg-f-botao");
          b.setAttribute("title", x.nome || x.alvo);
          if (x.tamanho && ehAV(x.nome)) b.createSpan({ cls: "qg-f-tam", text: tamanho(x.tamanho) });
        }
      }
    };
    pintarCps(3);
    if (cps.length > 3) {
      const mais = s3.createEl("a", { cls: "qg-f-mais", text: `ver todos (${cps.length})`, href: "#" });
      mais.onclick = e => { e.preventDefault(); e.stopPropagation(); pintarCps(cps.length); mais.remove(); };
    }
  }

  // 4. feito por ultimo: os itens do ultimo registro (e o decidido)
  const s4 = sec("Feito por último", quando(ult));
  const feito = itens(ult.texto, "Feito"), decidido = itens(ult.texto, "Decidido");
  if (feito.length) listar(s4, feito, ult.maquina); else vazio(s4, "Sem a lista do que foi feito: veja o título.");
  if (decidido.length) { s4.createDiv({ cls: "qg-f-sub", text: "Decidido" }); listar(s4, decidido, ult.maquina); }

  // 5. onde esta: do registro mais recente que diz
  const ro = regs.find(r => itens(r.texto, "Onde está").length);
  if (ro) listar(sec("Onde está", ro === ult ? "" : quando(ro)), itens(ro.texto, "Onde está"), ro.maquina);

  // 6. historico: os cinco mais recentes; "ver todos" abre a lista inteira aqui
  const s6 = sec("Histórico", `${regs.length} ${regs.length === 1 ? "registro" : "registros"}`);
  const ul = s6.createEl("ul", { cls: "qg-f-hist" });
  const pintar = n => {
    ul.replaceChildren();
    for (const r of regs.slice(0, n)) { const li = ul.createEl("li"); li.createSpan({ cls: "qg-f-data", text: quando(r) }); ligar(li, tituloDe(r), r.path, r.maquina); }
  };
  pintar(5);
  if (regs.length > 5) {
    const mais = s6.createEl("a", { cls: "qg-f-mais", text: `ver todos (${regs.length})`, href: "#" });
    mais.onclick = e => { e.preventDefault(); e.stopPropagation(); pintar(regs.length); mais.remove(); };
  }

  // 7. conversas: a que toca a frente (a dona) primeiro; depois as outras, com o nome de cada uma (o titulo dela no app,
  // que o registro guarda; nos registros antigos, o titulo do ultimo registro dela) e quando registraram ou tocaram
  const convs = new Map(), nomes = new Map();
  for (const r of regs) {
    if (r.conversa && r.nomeConversa && !nomes.has(r.conversa)) nomes.set(r.conversa, r.nomeConversa);
    if (r.dona && r.nomeDona && !nomes.has(r.dona)) nomes.set(r.dona, r.nomeDona);
    if (!r.conversa) continue;
    if (!convs.has(r.conversa)) convs.set(r.conversa, { id: r.conversa, ultimo: r, primeiro: r, maquina: r.maquina, n: 0, toques: 0 });
    const v = convs.get(r.conversa); v.primeiro = r; v.n++; if (r.dona && r.dona !== r.conversa) v.toques++;
  }
  for (const r of regs) if (r.dona && !convs.has(r.dona)) convs.set(r.dona, { id: r.dona, ultimo: r, primeiro: r, maquina: r.maquina, n: 0, toques: 0 }); // recebeu a frente e ainda nao registrou
  if (convs.size) {
    const s7 = sec("Conversas");
    const rd = [ult, ...regs].find(r => r.dona || r.conversa), donaId = rd.dona || rd.conversa; // a dona e a do registro que fala pela frente
    const todas = [...convs.values()].sort((a, b) => (b.id === donaId) - (a.id === donaId));
    if (contaAntiga(todas[0].maquina, todas[0].ultimo.quando)) vazio(s7, "Ainda sem conversa na conta nova: o cartão ganha o 💬 no primeiro registro dela.");
    const ul7 = s7.createEl("ul", { cls: "qg-f-lista qg-f-convs" });
    todas.forEach((v, n) => {
      const antiga = contaAntiga(v.maquina, v.ultimo.quando);
      const li = ul7.createEl("li");
      const dona = v.id === donaId && !antiga;
      const nome = (dona ? "Toca a frente: " : "") + (nomes.get(v.id) ?? tituloDe(v.ultimo));
      if (antiga) li.createSpan({ cls: "qg-f-fora", text: nome }); else ligar(li, nome, urlConversa(v.id), v.maquina);
      const periodo = v.primeiro === v.ultimo ? v.ultimo.curto.slice(0, 5) : `${v.primeiro.curto.slice(0, 5)} a ${v.ultimo.curto.slice(0, 5)}`;
      const datas = !v.n ? "recebeu a frente, ainda sem registro" : (v.toques === v.n && !dona ? "tocou em " : "") + periodo;
      li.createSpan({ cls: "qg-f-extra", text: [datas, v.maquina !== MAQUINA ? `no ${v.maquina}` : "", antiga ? "conversa da conta antiga" : ""].filter(Boolean).join(" · ") });
    });
  }
};
ficha.abrir = async (c, cartao) => {
  ficha.dono = cartao;
  const caixa = doc.createElement("div"); caixa.className = "qg-f-caixa";
  caixa.style.setProperty("--qg-cor", cor(c.area));
  try { await montar(c, caixa); } catch (e) { caixa.replaceChildren(); caixa.createDiv({ cls: "qg-f-vazio", text: `A ficha não abriu: ${e.message}` }); }
  if (ficha.dono !== cartao) return; // o mouse saiu, ou foi para outro cartao
  if (!cartao.isConnected) {
    // o painel se redesenhou por baixo do mouse (a cada nota que muda no cofre; a Home e o painel do dia trocam o desenho
    // de uma vez, sem piscar, e ninguem ve): a ficha segue no cartao igual do desenho novo, se o mouse continua nele.
    // Antes ela desistia aqui, ja com a cor trocada: ficava o texto do cartao anterior com a cor do novo, ou nao abria.
    const novo = doc.elementFromPoint?.(ficha.x ?? -1, ficha.y ?? -1)?.closest?.(".qg-card");
    if (!novo || novo.getAttribute("data-qg") !== cartao.getAttribute("data-qg")) return;
    ficha.dono = cartao = novo;
  }
  ficha.el.style.setProperty("--qg-cor", cor(c.area)); // so com o conteudo pronto: a ficha que nao abre nao pinta a anterior
  ficha.el.replaceChildren(caixa);
  ficha.el.classList.add("qg-ficha-aberta");
  // ao lado do cartao, onde couber; senao, embaixo
  const r = cartao.getBoundingClientRect(), W = janela.innerWidth, H = janela.innerHeight, w = Math.min(420, W - 16);
  ficha.el.style.width = `${w}px`;
  let x = r.right + 8, y = r.top;
  if (x + w > W - 8) x = r.left - w - 8;
  if (x < 8) { x = Math.min(Math.max(8, r.left), W - w - 8); y = r.bottom + 6; }
  const h = ficha.el.offsetHeight;
  ficha.el.style.left = `${x}px`;
  ficha.el.style.top = `${Math.max(8, Math.min(y, H - h - 8))}px`;
};
const agendar = (c, cartao) => { clearTimeout(ficha.timer); ficha.dono = cartao; ficha.timer = setTimeout(() => ficha.abrir(c, cartao), 350); };

// ---- desenho
// O filtro da area fica em window.painelArea: vale na Home e no Quadro geral e sobrevive ao redesenho, ate fechar o Obsidian.
const raiz = (opcoes.alvo ?? dv.container).createDiv({ cls: "qg" });
const desenharQuadro = () => {
  raiz.replaceChildren();
  const quadroDe = nome => quadros.find(p => p.file.name === nome);
  if (!quadroDe(window.painelArea)) window.painelArea = null; // a area sumiu: volta a todas
  const filtro = window.painelArea;
  const areas = raiz.createDiv({ cls: "qg-areas" + (filtro ? " qg-filtrando" : "") });
  for (const p of quadros) {
    const nome = p.file.name, sel = nome === filtro;
    const a = areas.createEl("a", { cls: "qg-area-link" + (sel ? " qg-area-sel" : ""), text: nome, href: "#",
      attr: { role: "button", "aria-pressed": String(sel), "aria-label": sel ? "Mostrar todas as áreas" : `Mostrar só ${nome} (Ctrl: abrir o quadro)` } });
    a.style.setProperty("--qg-cor", cor(nome));
    a.onclick = e => {
      if (e.ctrlKey || e.metaKey) return abrir(p.file.path, e);
      e.preventDefault(); ficha.fechar();
      window.painelArea = sel ? null : nome;
      desenharQuadro();
      opcoes.aoFiltrar?.(window.painelArea);
    };
    a.addEventListener("auxclick", e => { if (e.button === 1) abrir(p.file.path, e); });
  }

  for (const [i, s] of SECOES.filter(s => !opcoes.estados || opcoes.estados.includes(s.nome)).entries()) {
    const todos = cartoes.filter(c => c.coluna === s.nome && (!filtro || c.area === filtro));
    const itensSec = s.dias ? todos.filter(c => c.dias !== null && c.dias < s.dias) : todos;
    const sec = raiz.createDiv({ cls: (itensSec.length ? "" : "qg-vazia ") + (s.dias ? "qg-feito" : "") });
    const titulo = sec.createDiv({ cls: "qg-titulo", text: s.dias ? `${s.nome} nos últimos ${s.dias} dias` : s.nome });
    titulo.createSpan({ cls: "qg-conta", text: String(itensSec.length) });
    // input.link (a Home passa a nota do Quadro geral): atalho na ponta da primeira faixa
    // com uma area filtrada, o atalho abre o quadro dela (no Quadro geral tambem)
    const atalho = filtro ? quadroDe(filtro).file.path : opcoes.link;
    if (i === 0 && atalho) titulo.createEl("a", { cls: "internal-link qg-abrir", text: filtro ? `Abrir o quadro ${filtro} ↗` : "Abrir o Quadro geral ↗", href: atalho, attr: { "data-href": atalho } });
    // aguardando terceiros: nao e trabalho do dono, entao nao vira cartao; uma linha por frente, a espera mais longa no alto
    if (s.espera && itensSec.length) {
      const lista = sec.createDiv({ cls: "qg-espera" });
      for (const c of [...itensSec].sort((a, b) => (b.diasEspera ?? -1) - (a.diasEspera ?? -1))) {
        const a = lista.createEl("a", { cls: "qg-espera-item", href: "#", attr: { "aria-label": `${c.projeto}: abrir o último registro`, "data-qg": `${c.area}|${c.projeto}` } });
        a.style.setProperty("--qg-cor", cor(c.area));
        a.onclick = e => abrir(c.link, e);
        a.addEventListener("auxclick", e => { if (e.button === 1) abrir(c.link, e); });
        if (c.registros.length && !app.isMobile) {
          a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { ficha.x = e.clientX; ficha.y = e.clientY; agendar(c, a); } });
          a.addEventListener("pointerleave", () => ficha.sair());
        }
        a.createSpan({ cls: "qg-area", text: c.area });
        a.createSpan({ cls: "qg-projeto", text: c.projeto });
        a.createSpan({ cls: "qg-quem", text: c.aguarda ? `aguarda ${c.aguarda}` : c.resumo });
        a.createSpan({ cls: "qg-idade" + (c.cobrar ? " qg-parado" : ""), text: espera(c) });
      }
      continue;
    }
    if (itensSec.length) {
      const grade = sec.createDiv({ cls: "qg-grade" });
      for (const c of itensSec) {
        // sem a classe internal-link: o preview do Obsidian nao abre, e quem abre o registro e o clique daqui
        const a = grade.createEl("a", { cls: "qg-card", href: "#", attr: { "aria-label": `${c.projeto}: abrir o último registro`, "data-qg": `${c.area}|${c.projeto}` } });
        a.style.setProperty("--qg-cor", cor(c.area));
        a.onclick = e => abrir(c.link, e);
        a.addEventListener("auxclick", e => { if (e.button === 1) abrir(c.link, e); });
        if (c.registros.length && !app.isMobile) {
          a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { ficha.x = e.clientX; ficha.y = e.clientY; agendar(c, a); } });
          a.addEventListener("pointerleave", () => ficha.sair());
          a.addEventListener("focus", () => { if (a.matches(":focus-visible")) agendar(c, a); });
          a.addEventListener("blur", () => ficha.sair());
        }
        const topo = a.createSpan({ cls: "qg-topo" });
        topo.createSpan({ cls: "qg-area", text: c.area });
        const lado = topo.createSpan({ cls: "qg-topo-lado" });
        if (c.checkpoint || cacheCps.get(`${c.area}|${c.projeto}`)?.lista.length) lado.createSpan({ cls: "qg-marca", text: "🎬", attr: { "aria-label": "Tem checkpoint" } });
        if (c.registros.length > 1) lado.createSpan({ cls: "qg-marca qg-vezes", text: `×${c.registros.length}`, attr: { "aria-label": `${c.registros.length} registros` } });
        if (c.conversa) {
          const abrirConversa = e => { e.preventDefault(); e.stopPropagation(); window.open(c.conversa); };
          const b = lado.createSpan({ cls: "qg-conversa", text: "💬", attr: { role: "link", tabindex: "0", "aria-label": "Abrir a conversa no Claude" } });
          b.onclick = abrirConversa;
          b.onkeydown = e => { if (e.key === "Enter") abrirConversa(e); };
        }
        lado.createSpan({ cls: "qg-idade" + (c.parado ? " qg-parado" : ""), text: idade(c) });
        a.createSpan({ cls: "qg-projeto", text: c.projeto });
        if (c.resumo) a.createSpan({ cls: "qg-resumo", text: c.resumo });
      }
    }
    if (itensSec.length < todos.length) sec.createDiv({ cls: "qg-mais", text: `+ ${todos.length - itensSec.length} mais antigos nos quadros das áreas` });
  }
};
desenharQuadro();
