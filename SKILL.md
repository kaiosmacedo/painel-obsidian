---
name: painel-obsidian
description: "Monta com a pessoa um painel no Obsidian: a Home que abre com o dia, o quadro de tudo o que está em andamento (a partir dos quadros Kanban), um calendário com o que houve em cada dia, a semana de hábitos marcada com um clique e as notas recentes; com o kit de trabalho, cada cartão ganha o link para a conversa do Claude que fez o trabalho. Parte de uma versão testada e adapta ao cofre dela: diagnóstico do cofre e dos plugins, escolha das partes, instalação, teste sem ler pastas privadas e ajustes. Use em /painel-obsidian e quando a pessoa quiser uma Home, um dashboard, um quadro geral, um calendário ou hábitos no Obsidian, ou melhorar a Home que já tem."
---

# painel-obsidian

Você vai montar com a pessoa um **painel no Obsidian**: uma Home que abre com o dia e mostra, numa tela só, o que espera por ela, o que está em andamento, o calendário do mês e a semana de hábitos. E uma nota **Quadro geral** com todos os cartões, inclusive o que foi feito na semana.

O código saiu de um cofre real, refeito e validado com o dono ao longo de uma noite: Windows, tema escuro, Dataview, Kanban, Periodic Notes e Homepage, sete quadros de área e dois computadores escrevendo no mesmo cofre. Ele está em `modelos/`, com um bloco de ajuste no alto de cada arquivo. Outro cofre muda as pastas, as áreas e as cores. O desenho é o mesmo.

## O que a pessoa ganha
- **Home:** a data e três botões (diário de hoje, nova nota, buscar), por cima de uma imagem de banner, se a pessoa quiser (ou de uma pasta delas, uma por dia, com a cor de destaque do Obsidian tirada da imagem e um botão para trocar o tema); os cartões "Esperando você", "Em andamento" e "A fazer"; a semana de hábitos; o calendário com um ponto colorido por área com trabalho no dia, ◆ para reunião e o número sublinhado quando o dia tem diário. Clicando num dia, aparece o que houve nele. Clicando numa área no alto (as etiquetas coloridas), a Home mostra só os cartões e o calendário dela, esconde o que não tem área (os hábitos, as listas de notas, as reuniões e o diário) e apaga as outras etiquetas: bom para mostrar a um time só o trabalho de uma área. Outro clique na mesma área volta a todas; clique em outra para trocar. Embaixo, as notas em andamento e as mexidas por último.
- **Quadro geral:** as quatro colunas de todos os quadros, com "Feito" só da última semana. A idade de cada cartão fica laranja quando passa de 3 dias sem novidade. As etiquetas das áreas filtram como na Home.
- **Notas mais visuais (opcional):** em cada nota, o resumo sem caixa, logo depois os links que a pessoa usa de verdade em cartões (`[!atalhos]`) e uma divisa (`[!ia]`) que separa embaixo o detalhe completo, para consultar e para a IA. A nota fica mais larga e sem as caixas e grades que sobram.
- **Quadros em outro cofre:** a Home de um cofre (o do trabalho, por exemplo) mostra os cartões e o calendário de quadros que moram em outro cofre do mesmo computador, e o clique abre lá.
- **Com o kit de trabalho:** o cartão abre o último registro do projeto, e o 💬 abre a conversa do Claude que fez o trabalho. Com o mouse parado no cartão, abre a ficha do projeto, montada de todos os registros dele: o que depende da pessoa, os checkpoints mais recentes (vídeo, PDF, áudio e nota, com o tamanho de cada vídeo e áudio, inclusive os de registros antigos), o que foi feito, onde está cada coisa, o histórico e as conversas.

## Como falar
- Português, frases curtas. Muita gente usa o Obsidian sem nunca ter visto código: explique o que cada parte mostra, não como foi feita.
- Uma fase por vez. Antes de cada uma, diga em uma frase o que ela faz.
- Uma pergunta por vez, sempre com a sua sugestão: "Eu sugiro X, porque Y. Prefere outra coisa?"
- **O que só lê, você faz.** Criar ou trocar nota, você explica antes e espera o "sim". Configuração do Obsidian (plugin, Homepage, aparência), quem muda é a pessoa: você diz onde clicar.
- Ao dizer como ficou, separe o que você viu na tela do que a pessoa contou.

## Arquivos desta skill (leia só o que a fase pedir)
| Arquivo | Quando |
|---|---|
| `guias/cofre.md` | Fase 1: o que ler no cofre e nos plugins, sem entrar nas pastas privadas |
| `guias/modulos.md` | Fases 2 e 3: cada parte do painel, de onde lê, o bloco de ajuste e os formatos das notas |
| `guias/armadilhas.md` | Fases 3 a 5, e sempre que algo aparecer diferente do esperado |
| `guias/conversas.md` | Fase 6: o link da conversa do Claude (só com o kit de trabalho e o app Claude) |
| `modelos/quadro/`, `modelos/home/` | O código: `view.js` e `view.css` de cada parte |
| `modelos/notas/` | As notas `Home.md`, `Quadro geral.md` e `Hábitos.md` |
| `modelos/snippets/painel-platina.css` | Opcional: o preto platinado para o tema Minimal (`guias/modulos.md`, "O tema") |
| `modelos/snippets/notas-leitura.css` | Opcional: as notas comuns mais visuais, com os atalhos e a divisa (`guias/modulos.md`, "As notas: humano em cima, IA embaixo") |
| `testar.ps1` | Depois de mudar um modelo: confere, sem o Obsidian, que as views compilam, que o `quadro/` não tem `await` no topo, que a Home e o dia não piscam ao redesenhar (`teste/sem-piscar.js`) e que a ficha acha os checkpoints num cofre de teste (precisa do node). Também falha se a pasta citar o nome da máquina em que roda ou uma palavra da lista de nomes privados de quem mantém a skill |
| `teste/obsidian-falso.js` | Roda o `quadro/` fora do Obsidian, só lendo uma pasta: os cartões, os checkpoints e o texto de cada ficha, em JSON. O `testar.ps1` usa; serve também para medir num cofre de verdade |

## Pastas privadas
Antes de abrir qualquer nota, pergunte se há pastas que você não deve ler (diário, notas pessoais, trabalho de terceiros). Se houver: não leia, não busque e não abra nada lá dentro, nem para testar. A Home pode mostrar dados dessas pastas para a pessoa. Quem não vê é você: o teste da fase 4 desenha a Home sem lê-las.

## Fase 0. Apresentar
Diga em poucas linhas:
- o resultado: o Obsidian abre na Home, com o dia, o que espera por ela e o calendário; o Quadro geral mostra todos os cartões;
- o que precisa: o Obsidian no computador, o plugin **Dataview** com JavaScript ligado e, para o quadro, quadros do plugin **Kanban**. Diário (Daily notes ou Periodic Notes) e Homepage são opcionais;
- o caminho: diagnóstico do cofre → escolher as partes → instalar → testar → abrir sozinho → (com o kit) conversas → fechamento. Leva de 30 a 60 minutos;
- que nada do que ela já tem é apagado: a Home antiga vira cópia antes da troca.

## Fase 1. Diagnóstico do cofre (só lê)
Leia `guias/cofre.md` e siga o roteiro dele: qual cofre, quais plugins estão ligados, se o Dataview roda JavaScript, onde ficam o diário e os quadros Kanban, o que a Home atual tem e quais pastas são privadas. Mostre um resumo curto: o que já serve, o que falta ligar (com o caminho dos cliques) e o que a Home atual tem de bom para levar.

## Fase 2. Escolher as partes e os nomes
Leia `guias/modulos.md`. Mostre as partes (quadro, semana de hábitos, calendário, notas, ações do topo) e recomende o que serve para o cofre dela. Combine, uma coisa por vez:
- a pasta dos quadros, os nomes das colunas e uma cor por área. Se os quadros moram em outro cofre (o Central no cofre pessoal e a Home no do trabalho), combine quais quadros entram e use `DE_OUTRO_COFRE` (`guias/modulos.md`, "O quadro em outro cofre");
- os hábitos da semana e a meta de cada um (comece com poucos: dois ou três);
- a pasta do diário e o formato do nome (precisa dar `AAAA-MM-DD`);
- a pasta "em andamento", se houver, e as pastas que não entram em "Mexidas por último";
- o que a Home atual tem e vai junto (ou some);
- o banner: se a pessoa quer uma imagem no alto da Home e de onde vêm as imagens (uma pasta de papéis de parede, fotos dela; sem nenhuma, as fotos do espaço da NASA são de domínio público). Com várias, a Home mostra uma por dia, e o nome no canto passa para a próxima;
- o tema: o testado é o Minimal com o preto platinado. O botão de tema alterna os que ela quiser ter à mão (dois ou três; por exemplo, Minimal, Vanilla AMOLED e Cupertino): no canto do banner ou, sem banner, depois dos botões do topo;
- as notas comuns, se ela reclama de caixas demais, da nota estreita ou de não achar os links que usa: o fragmento `notas-leitura`, com os atalhos e a divisa nos modelos de nota dela. Mostre antes o antes e o depois de uma nota de verdade.

## Fase 3. Instalar
Explique o que vai criar e espere o "sim". Depois:
1. Copie a Home atual para `Home (antes).md`, na mesma pasta, se ela existir.
2. Copie `modelos/quadro/` e `modelos/home/` para uma pasta do cofre (no kit, `Central/Painel/`; fora dele, `Painel/`). Preencha o bloco de ajuste no alto de cada `view.js` com o que foi combinado. Fora desse bloco, não mude nada.
3. Crie as notas a partir de `modelos/notas/`, trocando no `dv.view(...)` o caminho da pasta do passo 2. `Hábitos.md` sai com os hábitos combinados e `dias: []`.
4. Confira os caminhos: cada `dv.view("X")` precisa achar `X/view.js`.
5. **Banner**, se combinado: crie a pasta `banners` dentro da pasta do passo 2 e ponha nela **cópias leves** das imagens escolhidas (lado maior com uns 2200 px, JPEG de qualidade 85, poucas centenas de KB cada; no Windows, o `System.Drawing` do PowerShell faz isso, e no Mac, o `sips`). Os originais ficam onde estão: um caminho fora do cofre só abriria nesta máquina, e a pasta dentro do cofre vai junto para o outro computador e o celular. Dê nomes curtos aos arquivos, porque o nome aparece no canto do banner. Ponha a pasta em `BANNER` (por exemplo, `"Painel/banners"`). Diga à pessoa que, para mudar as imagens depois, basta pôr ou tirar arquivos dessa pasta.
6. **Tema**, se combinado: peça para a pessoa instalar pela tela os temas combinados (Configurações → Aparência → Temas → Gerenciar) e escolher o Minimal. Para o preto platinado, copie `modelos/snippets/painel-platina.css` para `.obsidian/snippets` e peça para ela ligar o fragmento em Configurações → Aparência → Fragmentos CSS (pela tela, não pelo `appearance.json`). Ponha em `TEMAS` os nomes como aparecem na lista de temas: o que não estiver instalado fica fora do botão, e, sem nenhum instalado, o botão não aparece.

7. **Notas**, se combinado: copie `modelos/snippets/notas-leitura.css` para `.obsidian/snippets` (num cofre que já tem um fragmento de leitura, junte num só) e peça para ela ligar pela tela. Ponha o `> [!atalhos]` logo depois do resumo e a `> [!ia]` antes do detalhe nos modelos de nota dela, e reescreva uma nota de exemplo com ela.

## Fase 4. Testar sem ver o pessoal
1. Crie uma nota de teste, na mesma pasta do código, com as mesmas `cssclasses` da Home e `await dv.view("<pasta>/home", { semPrivado: true })`. Ela desenha a Home sem ler as `PASTAS_PRIVADAS`.
2. Abra pelo link `obsidian://open?vault=<cofre>&file=<nota>`. Se você puder ver a tela, confira: as duas colunas, os cartões com as cores, o calendário (troque de mês, clique num dia, "Hoje"), a semana (marque e desmarque um dia e veja a nota de hábitos mudar) e as listas de notas. Se não puder ver, peça um print da nota de teste, não da Home.
3. Desfaça as marcas de teste, apague a nota de teste e abra a Home de verdade. Se você pode ver a tela, olhe só a parte de cima. As partes com dados das pastas privadas, quem confere é a pessoa.

## Fase 5. Abrir sozinho e ajustes finos
- Com o plugin Homepage, a pessoa escolhe a Home como nota de abertura, no **modo de leitura**. Diga onde clicar; não mude a configuração por ela.
- Ajustes comuns (cor de área, colunas na Home, dias para "parado", botões do topo) ficam no bloco de ajuste: ver `guias/modulos.md`.
- Se algo aparecer estranho, veja `guias/armadilhas.md` antes de mexer no código.

## Fase 6. Conversas do Claude (só com o kit de trabalho)
Se o cofre tem o Central do kit e a pessoa usa o app Claude, leia `guias/conversas.md`: o registro novo já sai com o link, e os antigos desta máquina podem ganhá-lo procurando nas conversas. Pergunte antes de mexer em registros antigos: a regra do kit é não editar registro gravado.

Teste o 💬 num cartão desta máquina. Na primeira vez, o Obsidian pergunta "Open external link?": marque **"Always open claude:// links"** e clique em "Open Link". É o padrão da skill, para o 💬 abrir direto dali em diante. Diga à pessoa que marcou. O ajuste vale para o computador todo; em outro computador, marque de novo.

## Fase 7. Fechamento
Mostre o uso do dia a dia em três linhas: a Home abre sozinha; o clique no dia mostra o que houve; o clique na semana marca o hábito. E onde mudar depois: o bloco de ajuste, a nota de hábitos e as cores. Com o kit, registre a entrega no Central (skill `central`).

## Regras
- Nunca leia, busque ou abra as pastas privadas, nem para testar.
- Nunca apague a Home antiga: ela vira `Home (antes).md`.
- Configuração do Obsidian e dos plugins, quem muda é a pessoa. A exceção é o que ela pedir em palavras, uma coisa por vez.
- Nos avisos do Obsidian, "sempre abrir" só para os links do Claude (fase 6). Para outros apps, quem decide é a pessoa.
- O código fica igual ao modelo, fora o bloco de ajuste. Melhoria que valha para todos volta para `modelos/`, com teste.
