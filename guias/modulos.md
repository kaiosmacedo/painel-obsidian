# As partes do painel

São três partes de código, cada uma com `view.js` e `view.css`, carregadas pelo Dataview com `await dv.view("<pasta>")`:

- `quadro/`: o quadro. Usado pela nota Quadro geral (todas as colunas) e pela Home (só as colunas de `ESTADOS_NA_HOME`).
- `home/`: a Home inteira. Chama o `quadro/` para a parte dos cartões.
- `dia/`: o topo da nota do diário. Chama o `quadro/` só para ler os cartões, sem desenhar. Ver "O diário" abaixo.

As duas notas usam `cssclasses: painel`, que deixa a nota usar a largura da janela, até 1500px. A Home usa também `sem-titulo`, que esconde o título e as propriedades.

## Bloco de ajuste do `quadro/view.js`
| Nome | O que é |
|---|---|
| `PASTA_QUADROS` | A pasta com um quadro Kanban por área |
| `PASTA_REGISTROS` | Os registros do kit (`AAAA-MM-DD HHmm MÁQUINA Projeto`): a ficha do cartão e as marcas. Vazio desliga as duas, e o cartão fica como antes |
| `CONVERSAS_JSON` | A hora da troca de conta do Claude, por máquina: ver `guias/conversas.md`. Sem o arquivo, nada muda |
| `PASTAS_CHECKPOINTS` | Onde ficam os resumos para decidir e as revisões (`["Central/Checkpoints", "Central/Semanas"]`): a ficha acha ali os checkpoints que os registros citam pelo nome. `[]` desliga essa busca |
| `CORES` | Uma cor por área: `{ "Nome do arquivo": "#rrggbb" }`. Área sem cor fica cinza |
| `SECOES` | As colunas, na ordem. `alerta: true` deixa a idade laranja quando parado; `dias: 7` mostra só os da última semana; `espera: true` ("Aguardando terceiros", do kit 0.51.0) desenha uma linha por frente, com quem se espera e há quantos dias, no lugar dos cartões |
| `DIAS_PARADO` | Depois de quantos dias sem novidade a idade fica laranja |
| `DIAS_COBRAR` | Na coluna de espera, depois de quantos dias a espera fica laranja, com "cobrar?" (5). Os dias contam do `aguarda_desde:` do registro; sem ele, da data do registro |

O cartão `- [ ] **Projeto** · resumo [[registro]]` vira título, resumo e idade. A idade sai da data no nome do registro (`AAAA-MM-DD HHmm ...`). O clique abre o registro (com Ctrl, numa aba nova). Sem registro, o clique abre o quadro da área.

**As etiquetas das áreas**, no alto, filtram: o clique numa área deixa só os cartões dela, acende a etiqueta e apaga as outras; o clique em outra troca o filtro, e o segundo clique na mesma volta a todas. Com uma área filtrada, o atalho da primeira faixa vira "Abrir o quadro <área> ↗", e o Ctrl (ou o botão do meio) na etiqueta abre o quadro Kanban dela. O filtro vale na Home e no Quadro geral ao mesmo tempo (fica em `window.painelArea`), sobrevive quando o painel se redesenha e some ao fechar o Obsidian. Na Home, o calendário e o dia escolhido mostram só os registros da área (`input.aoFiltrar` avisa a Home), e o que não tem área some enquanto o filtro vale: a semana de hábitos, as listas de notas, as reuniões abertas do topo e, no calendário, as reuniões e o diário. Assim dá para mostrar a Home a outras pessoas sem o que é pessoal. O painel do dia não filtra.

No rosto do cartão entram duas marcas: 🎬 quando o projeto tem checkpoint e `×N` quando o projeto tem mais de um registro. O 🎬 vem só do que o Obsidian já sabe sem ler arquivo: os `artefatos:` de um registro, um link do registro para um vídeo, um PDF, um áudio ou uma nota de `PASTAS_CHECKPOINTS`, ou uma nota de checkpoint com `projeto:` igual ao do cartão. O checkpoint que só o texto de um registro antigo cita ganha o 🎬 depois que a ficha do cartão abre uma vez.

### A ficha do cartão
Com o mouse parado no cartão, abre a ficha do projeto no lugar do preview do Obsidian. Ela é montada de todos os registros do projeto, e não só do último. Os registros do mesmo projeto gravados em outro quadro, por outra máquina, entram no mesmo histórico; se o mais recente é de lá, o alto da ficha diz "segue no quadro" e o nome dele. O cartão que já está no "Feito" não fala pela frente: se o quadro de origem fecha o cartão depois, os dois cartões seguem mostrando o último registro do quadro que continua com ela. Uma lista que chegou grudada por vírgula ("um item,Outro item") aparece com um item por linha:

1. **Cabeçalho:** a área, o projeto, a coluna, a idade e o 💬.
2. **Depende de você** ("Falta", fora do "Esperando você"): o pendente do último registro, em lista. A tarefa marcada aparece riscada.
3. **Checkpoints:** os três mais recentes do projeto, cada um com a data, o nome e os botões Vídeo, PDF, Áudio e Nota que existirem. Ao lado de cada vídeo e áudio, o tamanho; no título da parte, o total em vídeo e áudio, para decidir o que apagar. "ver todos" mostra o resto. Veja "De onde vêm os checkpoints" abaixo.
4. **Feito por último:** os itens do último registro, e o decidido.
5. **Onde está:** os links, do registro mais recente que diz.
6. **Histórico:** os cinco registros mais recentes, com a data e o título, cada um abrindo o registro; "ver todos" abre a lista inteira ali mesmo.
7. **Conversas:** a atual, com link; as anteriores, com o título do último registro de cada uma e, se for o caso, "conversa da conta antiga".

- **O registro antigo**, com cada campo num parágrafo, entra quebrado por frase, e o "Onde está" também no `;`. O arquivo não muda. Um caminho do disco escrito no texto vira link se existir nesta máquina.
- **Link de arquivo** (`file:///`, `C:\…`) e **de conversa** só abrem na máquina que gravou o registro; nas outras, viram texto. O arquivo e a nota do cofre abrem em qualquer máquina, e o endereço também.
- **No celular** não há ficha: o toque abre o registro, como antes.
- A ficha vale na Home e no Quadro geral, que usam o mesmo `quadro/`. O quadro Kanban de cada área continua com o preview do Obsidian.
- Os campos se leem pelo rótulo (`- **Pendente:**`, `- **Feito:**`…), na linha ou na lista embaixo dele. O `quadro/` devolve o leitor em `input.itens` e o link da conversa em `input.conversaDe`, e o painel do dia usa os dois.

#### De onde vêm os checkpoints
Um checkpoint é um conjunto: os arquivos de mesmo nome numa pasta (o `.pdf`, o `.m4a`, o `.mp4` e a nota `.md`). A ficha junta, de todos os registros do projeto:

1. **Os artefatos** do registro (`artefatos:`, desde a 0.18.0 do kit), mais o resto do conjunto ao lado, como o vídeo gerado depois.
2. **O que o texto de um registro antigo cita**, sem mexer nele:
   - um arquivo ou um nome de conjunto, num caminho do cofre ("Central/Checkpoints/X - resumo para decidir (PDF, áudio, nota)") ou num link `[[…]]`. A nota de checkpoint traz junto o vídeo, o PDF e o áudio que ela cita, mesmo com outro nome;
   - um caminho do disco, mas só na máquina que gravou o registro e só no computador;
   - uma pasta citada, do cofre ou do disco. Ali valem os conjuntos com PDF e áudio ou vídeo, até três níveis abaixo. O conjunto achado só pela pasta e mais velho que o primeiro registro do projeto não entra: a pasta pode guardar coisa de outra frente. A raiz do cofre, o `Central`, as pastas do kit e as próprias `PASTAS_CHECKPOINTS` são largas demais e não contam como pasta citada. Dentro dela, as subpastas de cópia antiga (`historico`, `old`, `antigos`, `backup`, `bak`, `lixeira`, `trash`) e as ocultas não entram.
3. **As notas de `PASTAS_CHECKPOINTS`** cujo nome (com 12 letras ou mais) aparece solto no texto de um registro, ou que têm `projeto:` igual ao do cartão.

- **A data** é a do nome do arquivo, quando ele tem uma. Senão, é a do primeiro registro que cita o conjunto pelo nome (o arquivo copiado ou sincronizado muda de data, o registro não). Para o que só a pasta trouxe, é a data do arquivo.
- **O mesmo nome em dois lugares** (a saída no disco e a cópia no cofre, com o PDF do mesmo tamanho) aparece uma vez só. Dois decks diferentes com o mesmo nome, como um "resumo" em duas pastas datadas, aparecem os dois. Fica o que o registro traz nos artefatos; depois, o que ele cita pelo nome, o que tem mais arquivos e o do cofre, que abre em qualquer máquina.
- **O arquivo citado que sumiu** (numa pasta que ainda existe) aparece como "⚠ …: não existe mais". O painel nunca apaga nada.
- **A busca pesada**, que lê os registros e lista as pastas, roda só quando a ficha abre, com cache de dois minutos por projeto, ou até chegar um registro novo. No `quadro/` não há `await` fora de função (`guias/armadilhas.md`).
- `input.checkpointsDe(cartão)` devolve a mesma lista que a ficha mostra.
- **Para medir num cofre**, só lendo: `node teste/obsidian-falso.js "<pasta do cofre>" <MÁQUINA> --indice Central` lista os cartões abertos, com os checkpoints de cada um.

## Bloco de ajuste do `home/view.js`
Um texto vazio (`""`) desliga a parte.

| Nome | O que é |
|---|---|
| `VIEW_QUADRO` | A pasta do `quadro/`. Vazio: a Home fica sem cartões |
| `NOTA_QUADRO` | A nota Quadro geral: vira o atalho "Abrir o Quadro geral ↗", na ponta da primeira faixa de cartões |
| `ESTADOS_NA_HOME` | As colunas que aparecem na Home. "Aguardando terceiros" sai como lista curta (quem e há quantos dias), como no quadro |
| `PASTA_REGISTROS` | Registros de trabalho: viram os pontos coloridos do calendário e a lista do dia |
| `PASTA_DIARIO` | O diário: sublinhado no calendário e "Diário do dia" |
| `CMD_DIARIO_HOJE` | O comando que abre o diário de hoje: `periodic-notes:open-daily-note` ou `daily-notes` |
| `NOTA_HABITOS` | A nota da semana de hábitos |
| `PASTA_EM_ANDAMENTO` | A lista da esquerda, embaixo |
| `TITULO_EM_ANDAMENTO` | O título dessa lista. Vazio usa o nome da pasta (útil quando a pasta não tem acento, como `Reunioes` → "Reuniões") |
| `FORA_DE_RECENTES` | Pastas que não entram em "Mexidas por último" |
| `RECENTES_NA_ESQUERDA` | `true` leva "Mexidas por último" para a coluna da esquerda. Bom quando a Home não tem quadro nem hábitos: a esquerda ganha conteúdo e tudo cabe numa tela |
| `PASTAS_PRIVADAS` | O que o teste com `semPrivado` não lê |
| `ACOES` | Os botões do topo: `[texto, id do comando ou link]`. O primeiro fica em destaque. Um link `obsidian://open?vault=<outro cofre>&file=<nota>` abre nota de outro cofre (por exemplo, o Quadro geral do cofre onde mora o Central) |
| `BANNER` | Uma imagem do cofre, ou uma pasta de imagens, no alto da Home, atrás da data e dos botões, escurecida nas pontas para o texto aparecer. A imagem fica **dentro do cofre** (uma cópia leve, de uns 2200 px de largura e algumas centenas de KB; a instalação cria a pasta, na fase 3), para abrir no outro computador e no celular; um caminho do disco só abriria nesta máquina. Com uma pasta, a Home troca de imagem a cada dia (na ordem dos nomes), e o nome da imagem, no canto de cima, passa para a próxima com um clique (↻). O nome do arquivo é o que aparece ali: vale dar nomes curtos. Ela substitui os plugins de banner (como o Pixel Banner), que podem ser desinstalados. `""` desliga |
| `BANNER_FOCO` | A parte da imagem que aparece na faixa, como no `background-position` do CSS: `"center"`, `"60% 50%"`, `"top"` |
| `BANNER_COR` | `true`: a cor de destaque do Obsidian inteiro (botões, links, o dia de hoje no calendário) sai da imagem do banner, a cor mais forte dela, ou prata quando a imagem quase não tem cor. Troca junto com a imagem. Com o tema Minimal e o fragmento de "O tema", abaixo, o fundo também puxa um fio dessa cor. A cor vale até fechar o Obsidian; ao abrir, a Home a põe de novo. `false` deixa a cor do tema |
| `TEMAS` | Os temas instalados que o botão ◐ alterna: `["Minimal", "Vanilla AMOLED", "Cupertino"]` (`""` é o tema padrão do Obsidian). Com banner, o botão fica no canto, ao lado do nome da imagem; sem banner, depois dos botões de `ACOES`. A troca vale para o Obsidian todo, como em Configurações → Aparência. `[]` esconde o botão. Usa o `app.customCss` do Obsidian, que não tem documentação pública: se ele mudar, o botão some e o resto da Home segue |
| `DE_OUTRO_COFRE` | Quando os quadros e os registros moram em **outro cofre** (por exemplo, a Home do cofre do trabalho com os cartões do Central, que fica no cofre pessoal): `{ cofre: "<nome do outro cofre>", quadros: ["<pasta>/<área>.md"], cores: { "<área>": "#rrggbb" }, conversas: "<caminho do conversas.json>" }`. `null` (o padrão) lê o cofre aberto. Ver "O quadro em outro cofre", abaixo |

Para achar o id de um comando: Configurações → Atalhos mostra o nome; o id é o do plugin mais o do comando (`file-explorer:new-file`, `switcher:open`). Na dúvida, rode `app.commands.listCommands()` no console do Obsidian.

### O quadro em outro cofre
O Dataview só enxerga o cofre aberto. Quando os quadros e os registros ficam em outro cofre do mesmo computador, a Home os lê pelo disco, com `DE_OUTRO_COFRE`:

- **Onde está o outro cofre:** a Home acha o caminho pelo nome, na lista de cofres do Obsidian (`obsidian.json`, no Windows, no Mac e no Linux) ou, sem ela, na pasta vizinha com o mesmo nome. Só no computador: no celular, a parte dos cartões não aparece.
- **No ajuste:** `VIEW_QUADRO` fica `""` (a Home desenha os cartões sozinha), e `PASTA_REGISTROS` e `NOTA_QUADRO` são caminhos **dentro do outro cofre** (`"Central/Diário de trabalho"`). `quadros` lista só os quadros que interessam a este cofre, e `cores` dá a cor de cada área.
- **Os cartões** seguem `ESTADOS_NA_HOME`, com a contagem, a idade (laranja quando parado há `3` dias ou mais, fora de "A fazer") e o 💬 do `conversas` (o mesmo `conversas.json` do quadro). O clique abre o registro no outro cofre, por um link `obsidian://`, e o atalho "Abrir o quadro <área> ↗" abre o quadro de lá.
- **O calendário** ganha os pontos das áreas de `quadros` e a lista do dia, que também abre no outro cofre.
- **Não vem junto:** a ficha que abre com o mouse parado no cartão e o filtro por área, que precisam do `quadro/`. Para eles, abra a Home do outro cofre (um botão em `ACOES`).
- **Não use link simbólico** para trazer a pasta do outro cofre: ela entraria no índice, na busca e na sincronização deste cofre, e quem abre o cofre em outro lugar veria uma pasta quebrada ou duplicada.

### O tema
O painel funciona em qualquer tema: as caixas, os cartões e a ficha do cartão ficam um degrau acima da página (uma mistura da cor do texto com o fundo), com borda fina, um brilho no alto e sombra; a ficha leva a cor da área no canto e nos títulos, e o cartão sobe e brilha na cor da área com o mouse. O banner tem embaixo um brilho na cor de destaque, e o primeiro botão do topo é laminado (degradê da cor de destaque e um reflexo que passa de tempos em tempos). O tema testado e recomendado é o **Minimal**, com o fragmento `modelos/snippets/painel-platina.css`: no modo escuro, um preto platinado (fundo quase preto tingido pela cor de destaque e texto prateado). Com o `BANNER_COR`, o fundo, as bordas e os botões mudam junto com a imagem do dia; imagem quase sem cor deixa o fundo quase neutro. O mesmo fragmento deixa as notas comuns mais largas, em qualquer tema (1000px no Obsidian, 62rem no Minimal, até 92% da tela): sem ele, elas param em 700px ou 40rem, no meio. A Home, o Quadro geral e o diário têm a largura deles. Para instalar, copie o fragmento para `.obsidian/snippets` e ligue em Configurações → Aparência → Fragmentos CSS. Troque o tema e os fragmentos pela tela de Configurações, e não pelo `appearance.json` (ver `guias/armadilhas.md`).

## As partes da Home
- **Topo:** a data, as reuniões abertas e os botões.
- **Coluna da esquerda:** os cartões, a semana de hábitos e a pasta em andamento.
- **Coluna da direita, com 320px:** o calendário e "Mexidas por último". Abaixo de 860px de largura, as duas colunas viram uma.

### Semana de hábitos
A nota de hábitos guarda tudo nas propriedades:

```yaml
habitos:
  - nome: Yoga
    icone: "🧘"
    meta: 3
    dias: []
```

O clique num dia marca ou desmarca e grava em `dias` (`AAAA-MM-DD`). Os dias que ainda não chegaram ficam bloqueados. A barra fica verde ao bater a meta. As setas trocam de semana, para marcar um dia esquecido. A semana vai de domingo a sábado.

### Calendário
- Um ponto por área com registro no dia (até 4), ◆ para reunião e o número sublinhado quando o dia tem diário.
- O clique no dia mostra embaixo: o diário (ou o botão para criar o de hoje), as reuniões e um item por projeto, do mais recente para o mais antigo, com até 6 itens e um botão para ver o resto. Passando o mouse no item, aparece o título do registro.
- O mês e o dia escolhidos não se perdem quando a Home se redesenha.

### Notas
- Cada nota aparece pelo `title` das propriedades, quando tem; senão, pelo nome do arquivo.
- A pasta em andamento, pelas mexidas mais recentes.
- "Mexidas por último": todo o cofre, menos `FORA_DE_RECENTES`, a pasta em andamento, a própria Home e a nota de hábitos.
- A nota com o mesmo nome da pasta em andamento (a nota-mapa, como `Reunioes/Reunioes.md`) não entra na lista dela.
- As reuniões da pasta de modelos do Obsidian (a do plugin Modelos, ou `Templates`) não contam como reunião aberta nem como ◆ no calendário.
- A Home não pisca ao se redesenhar: ela monta tudo fora da tela e troca de uma vez (a última linha do `view.js`, `dv.container.trocar?.()`, faz a troca; não a tire).

## O diário: o resumo do dia no topo da nota

O `dia/` é o começo da nota do diário. O modelo está em `modelos/notas/Diario - modelo.md`; ele substitui o modelo do diário do cofre, e o antigo fica guardado ao lado. O dia é o nome da nota (`AAAA-MM-DD`). A nota mostra:

- **O resumo:** quantos cartões esperam a pessoa, quantos estão parados, os recados para esta máquina e as reuniões abertas.
- **A faixa Hoje**, em três cartões:
  - **Como estou:** a escala de 0 a 10, um clique, com a cor do vermelho ao verde e uma palavra ("Bem", "Meio pra baixo"). Grava em `Feeling` na própria nota; o segundo clique no mesmo número apaga. Substitui a barra do Meta Bind, que o CSS esconde nas notas antigas.
  - **Hábitos:** os do dia, marcados com um clique na mesma nota de hábitos da Home, com quantas vezes na semana.
  - **Agenda e recados:** as reuniões abertas e os recados para esta máquina.
- **O que espera por você:** cada cartão com o "Pendente" do último registro, que é o que ficou da conversa anterior (os itens numa linha, sem as tarefas marcadas), e o 💬 da conversa.
- **Em andamento.**
- **O que andou**, em drill-down: hoje e ontem, cada dia dividido por área. A área fechada mostra a contagem e o projeto mais recente; aberta, um item por projeto com a hora, a máquina (se for a outra), quantas vezes andou e o 💬. Hoje abre sozinho; o resto abre com um clique, e o que a pessoa abriu continua aberto quando a nota se redesenha.

A navegação no alto vai para ontem, para a Home, para amanhã e para o **diário pessoal** do mesmo dia: o atalho abre a nota (ou cria do modelo `modelos/notas/Diario pessoal - modelo.md`) numa pasta privada, que nenhuma IA lê. Gratidão e journaling ficam lá; o diário do painel é o de trabalho.

- **Colunas:** à esquerda, o que espera por você; à direita, o que está em andamento (curto, em cima) e o drill-down do que andou.
- **Lembretes:** a agenda mostra as notas de `PASTA_LEMBRETES` com `lembrar:` (datas) no dia e nos três dias antes; no dia, vira um chip. O vigia do kit avisa no Windows.
- **Pé da nota:** as caixas de escrita (notas do dia e revisão do dia) ficam lado a lado, num callout `colunas` com um callout por caixa; o CSS do `dia/` faz a grade.
- **Sem piscar:** como a Home, o painel do dia monta fora da tela e troca de uma vez quando o Dataview o redesenha (a cada nota que muda no cofre). Ao acrescentar uma parte, desenhe antes da última linha (`dv.container.trocar?.()`) e espere o texto do `dv.el` com `await dv.api.renderValue(...)`.


| Nome no bloco de ajuste de `dia/view.js` | O que é |
|---|---|
| `VIEW_QUADRO`, `NOTA_QUADRO` | Como na Home |
| `PASTA_REGISTROS`, `PASTA_RECADOS`, `QUADROS_JSON` | O Central do kit: registros, recados por área e as máquinas donas (os recados mostrados são só os das áreas desta máquina) |
| `NOTA_HABITOS` | A mesma nota de hábitos da Home |
| `PASTA_DIARIO` | Onde ficam as notas do diário (para a navegação) |
| `PASTA_LEMBRETES` | As notas de lembrete (`lembrar:` com as datas) |
| `PASTA_PESSOAL`, `MODELO_PESSOAL` | O diário pessoal (pasta privada) e o modelo dele |
| `CAMPO_HUMOR` | A propriedade do "Como estou" na nota do dia (`Feeling`; troque se o cofre já usa outra) |

O diário costuma ser pasta privada. O `dia/` não lê nada do diário além do nome e do `Feeling` da nota aberta, e só grava o `Feeling` dela. Para testar, crie a nota `AAAA-MM-DD` numa pasta de teste fora do diário e apague depois.

## As notas: humano em cima, IA embaixo (opcional)

O fragmento `modelos/snippets/notas-leitura.css` cuida das notas comuns, para quem usa o cofre com uma IA: a nota abre para a pessoa, visual, e o detalhe completo fica embaixo, para consultar e para a IA ler. Tudo continua em Markdown comum, e a IA lê os links normalmente. Ofereça quando a pessoa reclamar de caixas demais, da nota estreita ou de não achar os links que usa.

A nota fica nesta ordem:

```markdown
> [!summary] Em uma frase
> O que é, para quê e o estado, em até três frases.

> [!atalhos] Os módulos
> - **[[Módulo 1|1 · Os nomes]]**
>   *Uma linha: o que se acha ali.*
>   [[modulo-1.mp4|▶ Vídeo 4min40]] [[modulo-1.pdf|PDF]] [[modulo-1.m4a|Áudio]]
> - **[[Módulo 2|2 · O mapa]]**
>   *Uma linha.*
>   [[modulo-2.mp4|▶ Vídeo 5min]] [[modulo-2.pdf|PDF]]
>
> [[#Plano|Plano]] [[#Cola|Cola]] [[Projeto]]

(a ficha e os pontos principais)

> [!ia] Daqui para baixo, o detalhe completo: para consultar e para a IA

## Plano
...
```

- **O resumo** perde a caixa e fica com um traço da cor de destaque à esquerda.
- **Os atalhos** (`[!atalhos]`) vêm logo depois do resumo: os links que a pessoa usa de verdade (o vídeo, o PDF, a planilha, a nota de cada parte). Cada item da lista vira um cartão, numa grade que se ajusta à largura: o negrito é o título (pode ser o link da nota), o itálico explica e os links viram botões, o primeiro aceso. Um parágrafo de links embaixo da lista vira uma fileira de botões menores, bom para as seções da própria nota.
- **A divisa** (`[!ia]`) é uma linha fina com o texto no meio. Embaixo dela fica tudo, com os links certos; o que está nos atalhos não precisa se repetir numa tabela.
- **Sem caixas:** a ficha (a tabela com o cabeçalho vazio, `| | |`) perde a grade e fica com o rótulo apagado; as outras tabelas perdem as linhas de lado; os blocos recolhidos (`> [!note]-`, para evidências e histórico) perdem a caixa.
- **Mais larga:** a nota vai até 1200px (75rem no Minimal). A Home e os painéis têm a largura deles.
- **Os modelos de nota** do cofre ganham o `[!atalhos]` e a `[!ia]`; as notas antigas, quando forem mexidas. Diga à pessoa o que muda em todas as notas na hora (as caixas, a largura) e o que só muda nas que ganharem os blocos.
- Mostre antes o antes e o depois de uma nota de verdade: numa cópia dela, com uma `cssclasses` só dela (por exemplo, `proposta-nota`) e o fragmento valendo só para essa classe (`.proposta-nota .callout…`, `.proposta-nota table…`). Com o sim, tire a classe do fragmento, para valer em todas.
