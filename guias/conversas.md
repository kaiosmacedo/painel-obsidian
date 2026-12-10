# O link da conversa do Claude no cartão

Só com o kit de trabalho (Central com quadros e registros) e o app Claude no computador.

## Como funciona
- O app Claude abre uma conversa pelo link `claude://claude.ai/epitaxy/<id>`, em que `<id>` é `local_...`. É o mesmo link que a ferramenta `get_session` devolve no campo `link`.
- Nas conversas do app, o id está na variável de ambiente `CLAUDE_CODE_HOST_SESSION_ID`.
- O `registrar.ps1` do kit (desde a 0.5.1) lê essa variável e grava no registro a propriedade `conversa: local_...` e, logo abaixo do título, a linha `- **Conversa:** [abrir no Claude, no MAQUINA](claude://...)`. Fica no alto porque é o que aparece no preview do registro (no quadro Kanban de cada área, que continua com o preview do Obsidian).
- O registro pode trazer também `dona: local_...`, a conversa que toca a frente, quando ela não é quem gravou: o `-Toque` (outra conversa só mexeu numa parte) e o `-Dona` (a frente passou adiante) do `registrar.ps1`. Os nomes das conversas no app vão em `conversa_nome:` e `dona_nome:`.
- O `quadro/view.js` mostra o 💬 no cartão pela conversa dona do registro mais recente do projeto (a `dona:`; sem ela, a `conversa:`), quando a `maquina` desse registro é o computador onde o Obsidian está aberto. A conversa só existe na máquina que gravou o registro; em outra, o link cairia na tela inicial do app.
- A ficha do cartão (o mouse parado nele) lista as conversas do projeto: primeiro a que toca a frente ("Toca a frente"), depois as outras, com link, as datas ("tocou em", para quem só deu toques) e a máquina. O nome é o da conversa no app; nos registros de antes, o título do último registro dela.
- Cada pendente aberto tem o próprio 💬: na ficha, ao lado do item; no painel do dia, só no pendente que é de outra conversa que não a do cartão. Abre a conversa que escreveu o pendente primeiro: a do registro mais velho da sequência em que o mesmo texto aparece. Quando um registro dessa sequência traz `pendente_de:` (`'local_... | <o pendente>'`, gravado pelo `@local_...` no fim de um item do `-Pendente`), vale a conversa escrita ali. Como o do cartão, só aparece na máquina que gravou.
- Embaixo do título, a ficha mostra de onde a frente vem: "Continua de", com o link do último registro de cada frente de antes (a propriedade `continua_de:`), ou "Nada antes", com o que foi procurado (`nada_antes:`).

## Depois de uma troca de conta do Claude
A lista de conversas é da conta. Na conta nova, o link de uma conversa antiga cai na tela inicial do app.

- `Central/Painel/conversas.json` (o `CONVERSAS_JSON` do bloco de ajuste) guarda a hora da troca de cada máquina: `{ "NOME-DA-MAQUINA": "2026-12-08 14:30" }`. Ele nasce na troca, não na instalação.
- O painel esconde o 💬 dos registros daquela máquina gravados antes dessa hora: no cartão, na ficha e no "O que andou" do diário. Na ficha, essas conversas aparecem como "conversa da conta antiga".
- O cartão volta a ter 💬 no primeiro registro da conversa nova. O registro antigo não muda.
- Sem o arquivo, ou sem a máquina nele, tudo fica como antes. A máquina que não trocou de conta fica fora do arquivo.

## Registros antigos desta máquina
Antes, pergunte: a regra do kit é não editar registro gravado, e isto é uma exceção.

1. Liste os registros desta máquina: `Central/Diário de trabalho/* <MAQUINA> *.md`, sem `conversa:`.
2. Para cada um, procure a conversa com `search_session_transcripts`, consulta `trabalho\<nome do registro>` e `include_archived: true`. O trecho certo é a saída do `registrar.ps1`: `...\<nome>.md Quadro: <área> -> <coluna>`.
3. Quando vierem várias conversas, descarte:
   - a que só listou a pasta (o trecho segue com outro caminho, não com `Quadro:`);
   - a que recebeu o relato de outra conversa (o trecho aparece entre aspas ou dentro de uma nota entre conversas);
   - a cópia (fork) que herdou a conversa original: fique com a original, que é quem a cópia aponta em `startedBy`.
4. Faça primeiro um ensaio que só confere (os 29 do primeiro cofre passaram assim) e depois grave. Em cada registro, a gravação faz duas coisas:
   - põe `conversa: <id>` antes do `---` que fecha as propriedades;
   - põe a linha da conversa logo abaixo do título.
   Fora isso, nada muda no registro.
5. Os registros de outra máquina ficam como estão: só aquela máquina conhece as conversas dela.

## Codex e outros
A propriedade `conversa` pode guardar outro tipo de link mais tarde. Para isso, o `registrar.ps1` precisa saber ler o id daquele app, e o `conversaDe` do `quadro/view.js` precisa montar o link certo.
