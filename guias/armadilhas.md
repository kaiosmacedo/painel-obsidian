# Armadilhas (todas apareceram no cofre onde o painel nasceu)

| O que aparece | Por quê | O que fazer |
|---|---|---|
| A nota abre mostrando o código, não o painel | No modo de edição, o cursor caiu dentro do bloco `dataviewjs` | Deixe uma linha em branco entre as propriedades e o bloco (os modelos já têm) |
| O painel fica estreito, com metade das colunas | "Largura de linha legível" do Obsidian | `cssclasses: painel` na nota; o `view.css` do quadro e o da Home mudam `--file-line-width` (antes da 0.7.1, só o do quadro: a Home sem quadro ficava estreita) |
| O botão com link `obsidian://` para outro cofre abre a Home de lá, não a nota pedida | O outro cofre estava fechado, e o Homepage dele troca tudo pela Home ao abrir | Com o outro cofre já aberto, o botão abre a nota certa. Na primeira vez do dia, clique de novo |
| A semana de hábitos vaza da caixa à direita, com a janela menor | A grade pedia no mínimo 526px | Desde a 0.7.2, a grade encolhe até ~340px e esconde a barra quando a caixa fica estreita |
| Na Home, o quadro aparece no fim, depois da semana e do "Em andamento"; no diário, o que espera por você sai sem o pendente | Um `await` fora de função no `quadro/view.js`. O Dataview embrulha a view que tem "await" num `async` e não devolve a promessa, então o `await dv.view(...)` da Home e do dia não espera o quadro (aconteceu na 0.18.0, com a leitura do `conversas.json`) | No `quadro/`, nada de `await` no topo: arquivo se lê com `fs.readFileSync`, e o que é assíncrono fica dentro de função, como na ficha. O `testar.ps1` da skill confere. Na Home e no dia pode, porque cada nota os chama na última linha do bloco |
| Mudou o `view.js` e nada mudou na tela | O Dataview só roda de novo quando uma nota muda | Feche a aba e abra a nota de novo |
| Os arquivos `.js` e `.css` não aparecem na barra lateral | O Obsidian só lista os tipos que conhece | Normal: estão lá e o `dv.view` acha |
| `Failed to execute view` | O caminho do `dv.view` não acha `<pasta>/view.js` | Confira o caminho, sem `/view.js` no fim |
| A Home se redesenha sozinha de vez em quando | O Dataview atualiza quando o cofre muda | Normal; o mês, o dia e a semana escolhidos ficam guardados |
| A Home antiga, feita de caixas `[!dashboard]`, fica toda numa coluna | Ela dependia de um snippet de CSS que está desligado | Ou liga o snippet, ou leva o que vale para o painel novo |
| Ícone de editar por cima do botão "Buscar" | No modo de edição, o Obsidian mostra o botão do bloco ao passar o mouse | Abrir a Home no modo de leitura (Homepage → Reading view) |
| O preview do registro não abre no modo de edição (no quadro Kanban da área, no painel do dia) | No modo de edição, o preview pede Ctrl | Passar o mouse com Ctrl, ou usar o modo de leitura |
| O cartão não abre a ficha | No celular não há ficha (o toque abre o registro); no computador, o cartão sem registro do projeto, ou `PASTA_REGISTROS` vazio | Normal. Com registro, pare o mouse no cartão por meio segundo |
| O 💬 sumiu dos cartões de uma máquina | O `conversas.json` tem a hora da troca de conta daquela máquina, e os registros são de antes | Normal: o 💬 volta no primeiro registro da conversa nova (`guias/conversas.md`) |
| Um checkpoint antigo não aparece na ficha | O registro não diz qual é: "o resumo na mesma pasta", sem o nome. Ou o caminho é do disco de outra máquina ou é relativo a outro cofre ("cofre do trabalho, Projetos/…"), ou ele foi achado só pela pasta e é mais velho que o projeto, ou está numa subpasta de cópia antiga (`historico`, `old`, `backup`) | Normal; nada a corrigir no registro, que não se edita. No próximo registro, use `-Checkpoint` ou cite o nome do arquivo |
| A ficha mostra checkpoint, mas o cartão não tem 🎬 | O 🎬 vem só do que o Obsidian já sabe sem ler arquivo; o que só o texto de um registro antigo cita aparece depois que a ficha abre uma vez | Normal (`guias/modulos.md`, "De onde vêm os checkpoints") |
| "⚠ Vídeo: não existe mais" na ficha | O registro cita um arquivo que foi apagado ou movido | Normal: o painel só avisa e nunca apaga. Se o arquivo mudou de pasta, o próximo registro cita o lugar novo |
| Na ficha, um caminho aparece como texto, sem link | Arquivo fora do cofre só abre na máquina que gravou o registro; o caminho que não existe nunca vira link | Abrir pela máquina do registro, ou levar o arquivo para o cofre |
| "Open external link?" no clique do 💬 | O Obsidian pede confirmação para abrir outro app | No teste, marque "Always open claude:// links" e clique em "Open Link" (padrão da skill). Fica em `obsidian.json`, `openSchemes.claude`, por computador |
| A semana grava a data como texto estranho | Leitura pelo Dataview converte datas | O modelo lê pelo `metadataCache` e grava com `processFrontMatter`; não troque |
| Abrir o Obsidian pelo menu Iniciar abre o seletor de cofres | O executável abre o seletor quando já está rodando | Abra a nota pelo link `obsidian://open?vault=...&file=...` |
| Ao testar, aparecem dados de pasta privada na tela | A Home lê o diário e as notas recentes | Teste com `semPrivado: true`; na Home de verdade, olhe só a parte de cima |
| O dia escolhido no calendário ficou no dia de ontem | O dia escolhido fica guardado enquanto o Obsidian está aberto | "Hoje" volta para o dia de hoje |
