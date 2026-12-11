// Confere o "sem piscar" de uma view (home/ ou dia/), fora do Obsidian. Uso: node teste/sem-piscar.js <view.js>
// 1. A ultima linha do arquivo e o dv.container.trocar?.(): o que vier depois dela sairia fora do desenho trocado.
// 2. Nenhum "return" no topo da view: ele pularia a troca, e a tela ficaria com o desenho velho.
// 3. Simula o Dataview com um bloco falso: o primeiro desenho vai direto para a tela; do segundo em diante, o desenho
//    novo vai para fora da tela e entra de uma vez, sem a tela ficar vazia no meio. O bloco "sem piscar" e o do proprio
//    arquivo (de "const bloco = dv.component;" ate o "}" que fecha o if).
// Sai com "OK" ou com o motivo, uma linha.
const fs = require("fs");
const arquivo = process.argv[2];
const src = fs.readFileSync(arquivo, "utf8").replace(/\r\n/g, "\n");
const falha = m => { console.log(m); process.exit(0); };

const linhas = src.split("\n").filter(l => l.trim());
if (!/^dv\.container\.trocar\?\.\(\);/.test(linhas[linhas.length - 1].trim()))
  falha("a ultima linha tem de ser o dv.container.trocar?.() (veio: " + linhas[linhas.length - 1].trim().slice(0, 60) + ")");

// "return" no topo: conta as chaves, pulando textos e comentarios (os ${} dos textos com crase ficam dentro do texto)
let prof = 0, linha = 1, texto = null, escape = false, coment = null;
for (let i = 0; i < src.length; i++) {
  const c = src[i], n = src[i + 1];
  if (c === "\n") { linha++; if (coment === "//") coment = null; continue; }
  if (coment) { if (coment === "/*" && c === "*" && n === "/") { coment = null; i++; } continue; }
  if (texto) { if (escape) escape = false; else if (c === "\\") escape = true; else if (c === texto) texto = null; continue; }
  if (c === "/" && n === "/") { coment = "//"; i++; continue; }
  if (c === "/" && n === "*") { coment = "/*"; i++; continue; }
  if (c === '"' || c === "'" || c === "`") { texto = c; continue; }
  if (c === "{") prof++;
  else if (c === "}") prof--;
  else if (prof === 0 && src.startsWith("return", i) && !/\w/.test(src[i - 1] || "") && !/\w/.test(src[i + 6] || ""))
    falha("return no topo, na linha " + linha + ": a view sairia antes da troca e a tela ficaria com o desenho velho");
}

const m = src.match(/^const bloco = dv\.component;\n[\s\S]*?\n\}\n/m);
if (!m) falha("sem o bloco do sem piscar (const bloco = dv.component; ... })");

// um DOM de mentira: so o que o bloco usa
const vazios = []; // cada vez que a tela de verdade ficou vazia depois do primeiro desenho
const doc = { createElement: () => no("fora") };
function no(nome) {
  return {
    nome, ownerDocument: doc, filhos: [],
    get childNodes() { return this.filhos; },
    hasChildNodes() { return this.filhos.length > 0; },
    replaceChildren(...n) { this.filhos = n; if (this.nome === "tela" && !n.length && desenhos > 0) vazios.push(desenhos); },
    appendChild(x) { this.filhos.push(x); },
    limpar() { this.filhos = []; if (this.nome === "tela" && desenhos > 0) vazios.push(desenhos); }, // o innerHTML = "" do Dataview
  };
}
let desenhos = 0;
const tela = no("tela");
const roda = new Function("dv", m[0]); // so o bloco, com o dv falso
// o render do Dataview: apaga o bloco e roda a view, que desenha no container daquela hora e, no fim, chama a troca
const componente = {
  container: tela,
  async render() {
    this.container.limpar();
    const dv = { component: this, container: this.container };
    roda(dv);
    await new Promise(r => setTimeout(r, 1)); // a view espera algo no meio (o quadro, uma leitura)
    dv.container.appendChild("desenho " + (desenhos + 1));
    dv.container.trocar?.();
    desenhos++;
  },
};
(async () => {
  await componente.render();
  if (tela.filhos.join() !== "desenho 1") falha("o primeiro desenho deveria ir direto para a tela (veio: " + tela.filhos.join() + ")");
  if (!componente.semPiscar) falha("o bloco deveria trocar o render do componente no primeiro desenho");
  const durante = [];
  const p = componente.render();
  durante.push(tela.filhos.join());
  await p;
  if (vazios.length) falha("a tela ficou vazia no meio do desenho " + (vazios[0] + 1) + ": o painel pisca");
  if (durante[0] !== "desenho 1") falha("durante o segundo desenho, a tela deveria mostrar o primeiro (veio: " + durante[0] + ")");
  if (tela.filhos.join() !== "desenho 2") falha("o segundo desenho deveria entrar de uma vez (veio: " + tela.filhos.join() + ")");
  if (componente.container !== tela) falha("depois do desenho, o componente deveria voltar a apontar para a tela");
  await componente.render();
  if (tela.filhos.join() !== "desenho 3") falha("o terceiro desenho deveria trocar o segundo (veio: " + tela.filhos.join() + ")");
  console.log("OK");
})();
