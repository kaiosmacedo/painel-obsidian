# Confere os modelos do painel sem o Obsidian. Uso: pwsh -NoProfile -File testar.ps1 (precisa do node)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$modelos = Join-Path $PSScriptRoot 'modelos'
function Exigir($cond, $msg) { if (-not $cond) { throw $msg } }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'o teste precisa do node (https://nodejs.org)' }

# Compila o texto de uma view como o Dataview: com "await" no texto, ele embrulha tudo num async sem devolver a promessa.
# -SemAwaitNoTopo: compila tambem como funcao comum, que so aceita "await" dentro de funcao async.
function Compilar([string] $arquivo, [switch] $SemAwaitNoTopo) {
    $js = @'
const src = require("fs").readFileSync(process.argv[1], "utf8");
try { new Function("dv", "input", "return (async () => {\n" + src + "\n})()"); } catch (e) { console.log("SINTAXE: " + e.message); process.exit(0); }
if (process.argv[2] === "1") try { new Function("dv", "input", src); } catch (e) { console.log("TOPO: " + e.message); process.exit(0); }
console.log("OK");
'@
    (node -e $js $arquivo $(if ($SemAwaitNoTopo) { '1' } else { '0' }) | Out-String).Trim()
}

# 1. Sintaxe das tres views.
foreach ($v in 'quadro', 'dia', 'home') {
    $r = Compilar (Join-Path $modelos "$v\view.js")
    Exigir ($r -eq 'OK') "$v/view.js nao compila: $r"
}

# 2. O quadro/ e chamado de dentro da Home e do dia (await dv.view): um "await" fora de funcao faz o dv.view voltar
#    antes da hora, e o quadro sai no fim da Home, com input.itens e input.conversaDe ainda vazios para o dia.
$r = Compilar (Join-Path $modelos 'quadro\view.js') -SemAwaitNoTopo
Exigir ($r -eq 'OK') "quadro/view.js tem await fora de funcao (a Home desenha o quadro no fim): $r"
# o teste pega o erro: um await solto no topo de uma copia tem de falhar
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('kit-painel-' + [guid]::NewGuid().ToString('N') + '.js')
try {
    [IO.File]::WriteAllText($tmp, "const x = await Promise.resolve(1);`n" + [IO.File]::ReadAllText((Join-Path $modelos 'quadro\view.js')), [Text.UTF8Encoding]::new($false))
    Exigir ((Compilar $tmp -SemAwaitNoTopo) -like 'TOPO:*') 'o teste deveria pegar um await no topo'
} finally { Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue }

# 3. A Home e o dia podem ter await no topo porque sao a ultima linha do bloco da nota: nada vem depois deles.
foreach ($n in 'Home.md', 'Diario - modelo.md', 'Quadro geral.md') {
    $t = [IO.File]::ReadAllText((Join-Path $modelos "notas\$n"))
    Exigir ($t -match '(?s)```dataviewjs\r?\n(.*?)```') "$n sem bloco dataviewjs"
    $codigo = @($Matches[1] -split '\r?\n' | Where-Object { $_.Trim() -and $_.Trim() -notmatch '^//' })
    Exigir ($codigo[-1].Trim() -match '^await dv\.view\(') "$n`: o dv.view tem de ser a ultima linha do bloco (o que vem depois sai antes da view)"
}

# 3b. A Home e o dia nao piscam quando o Dataview redesenha: o desenho novo vai para fora da tela e entra de uma vez
#     (teste/sem-piscar.js: a ultima linha e a troca, nenhum return no topo, e dois desenhos sem a tela ficar vazia).
foreach ($v in 'home', 'dia') {
    $r = (node (Join-Path $PSScriptRoot 'teste\sem-piscar.js') (Join-Path $modelos "$v\view.js") | Out-String).Trim()
    Exigir ($r -eq 'OK') "$v/view.js pisca: $r"
}

# 4. Os checkpoints da ficha, num cofre de teste com o Obsidian falso (teste/obsidian-falso.js): os artefatos do registro,
#    o que o registro antigo cita (nome de conjunto, nota com links, pasta do disco com subpasta, arquivo que sumiu),
#    o nome solto, a nota com "projeto:", a pasta velha demais, a pasta larga, o disco de outra maquina, a subpasta
#    historico (copia antiga) e o mesmo nome no disco e no cofre (sai uma vez so).
$t = Join-Path ([IO.Path]::GetTempPath()) ('kit-painel-' + [guid]::NewGuid().ToString('N'))
$utf8 = [Text.UTF8Encoding]::new($false)
function Gravar([string] $rel, [string] $texto) { $p = Join-Path $t $rel; New-Item -ItemType Directory -Force -Path (Split-Path $p) | Out-Null; [IO.File]::WriteAllText($p, $texto, $utf8); $p }
function Bytes([string] $rel, [int] $n) { $p = Join-Path $t $rel; New-Item -ItemType Directory -Force -Path (Split-Path $p) | Out-Null; [IO.File]::WriteAllBytes($p, [byte[]]::new($n)); $p }
try {
    $cp = 'cofre\Central\Checkpoints'; $dt = 'cofre\Central\Diário de trabalho'; $disco = Join-Path $t 'disco'
    Gravar 'cofre\Central\Quadros\Area.md' "---`nkanban-plugin: board`n---`n`n## Esperando você`n`n- [ ] **Projeto A** · resumo A [[2026-11-25 1000 TESTE Projeto A]]`n`n## Em andamento`n`n- [ ] **Projeto B** · resumo B [[2026-11-28 1000 TESTE Projeto B]]`n`n## A fazer`n`n- [ ] **Projeto C** · resumo C [[2026-11-28 1000 OUTRA Projeto C]]`n`n## Feito`n" | Out-Null
    foreach ($e in 'pdf', 'm4a', 'md') { Bytes "$cp\Antigo A - resumo para decidir.$e" 2000 | Out-Null }
    foreach ($e in 'pdf', 'm4a', 'md') { Bytes "$cp\Revisão de novembro do projeto.$e" 2000 | Out-Null }
    Bytes "$cp\Novo A - resumo para decidir.mp4" 1500000 | Out-Null
    foreach ($e in 'pdf', 'm4a', 'md') { Bytes "$cp\Novo A - resumo para decidir.$e" 3000 | Out-Null }
    Bytes "$cp\Deck A.pdf" 5000 | Out-Null; Bytes "$cp\Voz A.m4a" 250000 | Out-Null
    Gravar "$cp\Nota com links A.md" "# Nota com links A`n`n[[Deck A.pdf|o deck]] e ![[Voz A.m4a]]`n" | Out-Null
    Gravar "$cp\Ficha C.md" "---`nprojeto: Projeto C`n---`n# Ficha C`n" | Out-Null
    Bytes 'disco\saida A\x\Deck disco A.pdf' 4000 | Out-Null; Bytes 'disco\saida A\x\Deck disco A.mp4' 2500000 | Out-Null
    Bytes 'disco\saida A\x\audio\Deck disco A.m4a' 9000 | Out-Null   # sozinho na pasta: nao e conjunto
    Bytes 'disco\saida A\historico\Deck velho A.pdf' 1000 | Out-Null; Bytes 'disco\saida A\historico\Deck velho A.m4a' 1000 | Out-Null   # copia antiga: nao entra
    Bytes 'disco\saida A\Deck dobrado A.pdf' 1000 | Out-Null; Bytes 'disco\saida A\Deck dobrado A.mp4' 1000 | Out-Null
    Bytes "$cp\Deck dobrado A.pdf" 1000 | Out-Null; Bytes "$cp\Deck dobrado A.mp4" 1000 | Out-Null   # o mesmo nome no cofre: sai uma vez so
    foreach ($d in '2026-11-21', '2026-11-22') { Bytes "disco\saida A\$d\Resumo do dia.pdf" ([int]$d.Substring(8) * 100) | Out-Null; Bytes "disco\saida A\$d\Resumo do dia.m4a" 1000 | Out-Null }   # nome igual, decks diferentes: os dois
    Bytes 'disco\pasta B\Velho B.pdf' 1000 | Out-Null; Bytes 'disco\pasta B\Velho B.m4a' 1000 | Out-Null
    Get-ChildItem (Join-Path $disco 'pasta B') | ForEach-Object { $_.LastWriteTime = [datetime]'2026-10-01' }
    $reg = { param($nome, $maq, $proj, $extra, $corpo) Gravar "$dt\$nome.md" "---`ntype: registro`nmaquina: $maq`narea: Area`nprojeto: `"$proj`"`n$extra---`n`n# $nome`n`n$corpo`n" | Out-Null }
    & $reg '2026-11-20 1000 TESTE Projeto A' TESTE 'Projeto A' '' "- **Onde está:** Central/Checkpoints/Antigo A - resumo para decidir (PDF, áudio, nota); [[Nota com links A]]; $disco\saida A; $disco\saida A\sumiu.mp4; Central/Checkpoints/Apagado A.pdf"
    & $reg '2026-11-25 1000 TESTE Projeto A' TESTE 'Projeto A' "artefatos:`n  - 'Vídeo | Central/Checkpoints/Novo A - resumo para decidir.mp4'`n  - 'PDF | Central/Checkpoints/Novo A - resumo para decidir.pdf'`n  - 'Nota | Central/Checkpoints/Novo A - resumo para decidir.md'`n" "- **Feito:** Conferido com a Revisão de novembro do projeto.`n- **Onde está:** a cópia em Central/Checkpoints/Deck dobrado A.pdf"
    & $reg '2026-11-28 1000 TESTE Projeto B' TESTE 'Projeto B' '' "- **Onde está:** $disco\pasta B; e o resto em Central/Checkpoints"
    & $reg '2026-11-28 1000 OUTRA Projeto C' OUTRA 'Projeto C' '' "- **Onde está:** $disco\saida A"
    # o mesmo projeto registrado em outro quadro, por outra maquina, com a lista grudada por virgula: um historico so, um item cada
    Gravar "$dt\2026-11-29 1000 OUTRA Projeto B.md" "---`ntype: registro`nmaquina: OUTRA`narea: Outra`nprojeto: `"Projeto B`"`n---`n`n# Seguiu no outro quadro`n`n- **Feito:** Primeiro item feito,Segundo item feito, com vírgula comum`n" | Out-Null

    $saida = node (Join-Path $PSScriptRoot 'teste\obsidian-falso.js') (Join-Path $t 'cofre') TESTE | Out-String
    Exigir ($LASTEXITCODE -eq 0) "o Obsidian falso falhou: $saida"
    $cards = $saida | ConvertFrom-Json
    $A = $cards | Where-Object projeto -EQ 'Projeto A'; $B = $cards | Where-Object projeto -EQ 'Projeto B'; $C = $cards | Where-Object projeto -EQ 'Projeto C'
    $tit = @($A.checkpoints | ForEach-Object titulo)
    foreach ($x in 'Novo A - resumo para decidir', 'Antigo A - resumo para decidir', 'Nota com links A', 'Deck disco A', 'Revisão de novembro do projeto', 'sumiu', 'Apagado A', 'Deck dobrado A') {
        Exigir ($tit -contains $x) "A: faltou o checkpoint '$x' (veio: $($tit -join ' | '))"
    }
    Exigir ($tit.Count -eq 10) "A: deveriam ser 10 checkpoints, vieram $($tit.Count): $($tit -join ' | ')"
    Exigir (@($tit | Where-Object { $_ -eq 'Resumo do dia' }).Count -eq 2) 'A: dois decks diferentes com o mesmo nome (PDF de outro tamanho) aparecem os dois'
    Exigir (-not ($tit -contains 'Deck velho A')) 'A: a pasta historico guarda copia antiga e nao entra'
    $dobrado = @($A.checkpoints | Where-Object titulo -EQ 'Deck dobrado A')
    Exigir ($dobrado.Count -eq 1 -and $dobrado[0].arquivos[0].onde -eq 'v') 'A: o mesmo nome no disco e no cofre sai uma vez so, a copia citada do cofre'
    $novo = $A.checkpoints | Where-Object titulo -EQ 'Novo A - resumo para decidir'
    Exigir (@($novo.arquivos).Count -eq 4) 'A: o checkpoint do registro deveria juntar os artefatos e o audio de mesmo nome'
    $links = $A.checkpoints | Where-Object titulo -EQ 'Nota com links A'
    Exigir ((@($links.arquivos.nome) -join ',') -match 'Deck A\.pdf' -and (@($links.arquivos.nome) -join ',') -match 'Voz A\.m4a') 'A: a nota de checkpoint deveria trazer o PDF e o audio que cita'
    Exigir (-not ($tit -contains 'Deck A') -and -not ($tit -contains 'Voz A')) 'A: o que a nota ja traz nao se repete'
    $disco_ = $A.checkpoints | Where-Object titulo -EQ 'Deck disco A'
    Exigir (@($disco_.arquivos).Count -eq 2 -and -not $disco_.porNome) 'A: o conjunto da pasta do disco e o PDF com o MP4 da subpasta (o M4A sozinho em audio/ nao entra)'
    Exigir (($A.checkpoints | Where-Object titulo -EQ 'sumiu').arquivos[0].falta -and ($A.checkpoints | Where-Object titulo -EQ 'Apagado A').arquivos[0].falta) 'A: o arquivo citado que sumiu deveria vir como falta'
    Exigir ($A.ficha -match 'Checkpoints' -and $A.ficha -match 'ver todos \(10\)') "A: a ficha deveria mostrar tres checkpoints e o ver todos: $($A.ficha)"
    Exigir ($A.fichaToda -match 'não existe mais' -and $A.fichaToda -match '1,5 MB' -and $A.fichaToda -match '2,5 MB') "A: a ficha toda deveria trazer o aviso e o tamanho de cada video: $($A.fichaToda)"
    # a data: o conjunto citado pelo nome leva a do primeiro registro que o cita (o arquivo de teste e de hoje)
    $q = @{}; foreach ($x in $A.checkpoints) { $q[$x.titulo] = $x.quando }
    Exigir ($q['Antigo A - resumo para decidir'] -eq '2026-11-20 10:00' -and $q['Revisão de novembro do projeto'] -eq '2026-11-25 10:00' -and $q['Novo A - resumo para decidir'] -eq '2026-11-25 10:00') "A: datas erradas: $(($q.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join '; ')"
    $ord = @($A.checkpoints.quando); Exigir ((($ord | Sort-Object -Descending) -join '|') -eq ($ord -join '|')) 'A: os checkpoints vem do mais novo ao mais velho'
    Exigir ($A.marca) 'A: o 🎬 vem dos artefatos'
    Exigir (@($B.checkpoints).Count -eq 0 -and -not $B.marca) "B: a pasta mais velha que o projeto e a pasta larga nao dao checkpoint (veio: $(@($B.checkpoints.titulo) -join ' | '))"
    Exigir ($B.registros -eq 2 -and $B.ficha -match 'segue no quadro Outra' -and $B.ficha -match "Primeiro item feito\nSegundo item feito, com vírgula comum\n") "B: o registro do mesmo projeto em outro quadro entra na ficha, com a lista grudada separada: $($B.ficha)"
    Exigir ((@($C.checkpoints.titulo) -join '|') -eq 'Ficha C' -and $C.marca) "C: so a nota com projeto: (o disco de outra maquina nao se le); veio: $(@($C.checkpoints.titulo) -join ' | ')"
    Exigir ($A.ficha -notmatch 'não abriu' -and $B.ficha -notmatch 'não abriu' -and $C.ficha -notmatch 'não abriu') 'uma ficha nao abriu'

    # a origem fecha o cartao depois do primeiro registro do destino: os dois cartoes seguem com o registro do destino
    $hoje = Get-Date -Format 'yyyy-MM-dd'   # o "Feito" so mostra o cartao dos ultimos dias
    Gravar 'cofre\Central\Quadros\Area.md' "---`nkanban-plugin: board`n---`n`n## Feito`n`n- [x] **Projeto B** · passou [[$hoje 1000 TESTE Projeto B]]`n" | Out-Null
    Gravar 'cofre\Central\Quadros\Outra.md' "---`nkanban-plugin: board`n---`n`n## Em andamento`n`n- [ ] **Projeto B** · seguiu [[2026-11-29 1000 OUTRA Projeto B]]`n" | Out-Null
    & $reg "$hoje 1000 TESTE Projeto B" TESTE 'Projeto B' '' '- **Feito:** Passou para o quadro Outra'
    $dois = @(node (Join-Path $PSScriptRoot 'teste\obsidian-falso.js') (Join-Path $t 'cofre') TESTE --todos | Out-String | ConvertFrom-Json | Where-Object projeto -EQ 'Projeto B')
    $orig = $dois | Where-Object area -EQ 'Area'; $dest = $dois | Where-Object area -EQ 'Outra'
    Exigir ($orig.ficha -match "segue no quadro Outra, no OUTRA\nProjeto B\nSeguiu no outro quadro\n" -and $dest.ficha -match "Projeto B\nSeguiu no outro quadro\n" -and $dest.ficha -notmatch 'segue no quadro') "B: a origem fechou depois, e os dois cartoes seguem com o registro do destino. Origem: $($orig.ficha) Destino: $($dest.ficha)"

    # o clique na etiqueta da area: so os cartoes dela; o segundo clique volta a todas
    $filtro = { param([string[]] $cliques) node (Join-Path $PSScriptRoot 'teste\obsidian-falso.js') (Join-Path $t 'cofre') TESTE --todos @($cliques | ForEach-Object { '--clicar', $_ }) | Out-String | ConvertFrom-Json | Where-Object visivel | ForEach-Object area | Sort-Object -Unique }
    Exigir ((@(& $filtro 'Outra') -join ',') -eq 'Outra') 'o clique na etiqueta Outra deveria deixar so os cartoes dela'
    Exigir ((@(& $filtro 'Outra', 'Outra') -join ',') -eq 'Area,Outra') 'o segundo clique na mesma etiqueta deveria voltar a todas as areas'
    Exigir ((@(& $filtro 'Outra', 'Area') -join ',') -eq 'Area') 'o clique em outra etiqueta deveria trocar o filtro'

    # o 💬 de cada pendente: a conversa que o escreveu primeiro (o registro mais velho da sequencia com o mesmo texto), a
    # escrita ao lado (pendente_de:) e nenhuma quando quem escreveu foi outra maquina
    Gravar 'cofre\Central\Quadros\Area.md' "---`nkanban-plugin: board`n---`n`n## Esperando você`n`n- [ ] **Projeto D** · resumo D [[2026-12-04 1000 OUTRA Projeto D]]`n" | Out-Null
    $pd = "- **Pendente:**`n    - [ ] Decidir a cor`n    - [ ] Testar no celular`n"
    & $reg '2026-12-01 1000 TESTE Projeto D' TESTE 'Projeto D' "conversa: local_dona`n" $pd
    & $reg '2026-12-02 1000 TESTE Projeto D' TESTE 'Projeto D' "conversa: local_filha`ndona: local_dona`npendente_de:`n  - 'local_outra | Testar no celular'`n" ($pd + "    - [ ] Revisar o texto")
    & $reg '2026-12-03 1000 TESTE Projeto D' TESTE 'Projeto D' "conversa: local_dona`n" ($pd + "    - [ ] Revisar o texto`n    - [x] Ja feito")
    & $reg '2026-12-04 1000 OUTRA Projeto D' OUTRA 'Projeto D' "conversa: local_longe`n" ($pd + "    - [ ] Revisar o texto`n    - [ ] So de la")
    $D = node (Join-Path $PSScriptRoot 'teste\obsidian-falso.js') (Join-Path $t 'cofre') TESTE --todos | Out-String | ConvertFrom-Json | Where-Object projeto -EQ 'Projeto D'
    $pc = @{}; foreach ($x in $D.pendentes) { $pc[$x.texto] = "$($x.conversa)" }
    Exigir ($pc['Decidir a cor'] -like '*local_dona' -and $pc['Testar no celular'] -like '*local_outra' -and $pc['Revisar o texto'] -like '*local_filha' -and $pc.ContainsKey('So de la') -and -not $pc['So de la']) "D: cada pendente deveria abrir a conversa dele: $($D.pendentes | ConvertTo-Json -Compress)"
    Exigir ($D.ficha -match 'Decidir a cor\s*💬' -and $D.ficha -notmatch 'So de la\s*💬') "D: a ficha deveria trazer o 💬 ao lado do pendente que tem conversa nesta maquina: $($D.ficha)"

    # o painel se redesenha com o mouse parado no cartao (a Home troca o desenho de uma vez, a cada nota que muda): a ficha
    # segue no cartao igual do desenho novo; se debaixo do mouse ficou outro cartao, ela nao abre. Em 10/12/2026 ela
    # desistia: ficava o texto do cartao anterior com a cor do novo, ou nao abria.
    $rd = { param([string] $como) node (Join-Path $PSScriptRoot 'teste\obsidian-falso.js') (Join-Path $t 'cofre') TESTE --todos --redesenho "Projeto D$como" | Out-String | ConvertFrom-Json | Where-Object projeto -EQ 'Projeto D' }
    $r1 = & $rd ''; $r2 = & $rd '|outro'
    Exigir ($r1.redesenho -eq 'segue' -and $r1.ficha -match 'Decidir a cor') "D: com o painel redesenhado por baixo do mouse, a ficha deveria abrir no cartao igual do desenho novo (veio: $($r1.redesenho))"
    Exigir ($r2.redesenho -eq 'desistiu') "D: se debaixo do mouse ficou outro cartao, a ficha nao deveria abrir (veio: $($r2.redesenho))"

    # aguardando terceiros (kit 0.51.0): nao vira cartao, e sim uma linha com quem e ha quantos dias desde o aguarda_desde;
    # com 5 dias ou mais, "cobrar?". Sem aguarda_desde, conta da data do registro do cartao
    $d6 = (Get-Date).AddDays(-6).ToString('yyyy-MM-dd'); $d1 = (Get-Date).AddDays(-1).ToString('yyyy-MM-dd')
    Gravar 'cofre\Central\Quadros\Area.md' "---`nkanban-plugin: board`n---`n`n## Aguardando terceiros`n`n- [ ] **Projeto E** · resumo E [[$d1 1000 TESTE Projeto E]]`n- [ ] **Projeto F** · resumo F [[$d1 1100 TESTE Projeto F]]`n" | Out-Null
    & $reg "$d1 1000 TESTE Projeto E" TESTE 'Projeto E' "estado: aguardando`naguarda: 'a revisora (revisão da PR)'`naguarda_desde: $d6`n" '- **Feito:** cobrei'
    & $reg "$d1 1100 TESTE Projeto F" TESTE 'Projeto F' "estado: aguardando`naguarda: 'o cliente'`n" '- **Feito:** mandei a planilha'
    $esp = @(node (Join-Path $PSScriptRoot 'teste\obsidian-falso.js') (Join-Path $t 'cofre') TESTE | Out-String | ConvertFrom-Json)
    $E = $esp | Where-Object projeto -EQ 'Projeto E'; $F = $esp | Where-Object projeto -EQ 'Projeto F'
    Exigir (-not $E.visivel -and $E.espera -eq 'Area | Projeto E | aguarda a revisora (revisão da PR) | há 6 dias · cobrar?' -and $E.cobrar) "E: a espera de 6 dias deveria ser uma linha, com quem e o cobrar (veio: '$($E.espera)')"
    Exigir ($F.espera -eq 'Area | Projeto F | aguarda o cliente | há 1 dia' -and -not $F.cobrar) "F: sem aguarda_desde, a espera conta da data do registro (veio: '$($F.espera)')"
} finally { Remove-Item -LiteralPath $t -Recurse -Force -ErrorAction SilentlyContinue }

# 5. Esta pasta e copiada para um repositorio publico: nada de nome da empresa nem das maquinas do dono, no texto ou no
#    nome dos arquivos. As palavras vem do nome desta maquina e, dentro do kit, do nomes-privados.txt de uma pasta da raiz
#    do kit (fora daqui, porque aqui a propria lista vazaria os nomes).
$palavras = @($env:COMPUTERNAME)
$kit = Split-Path (Split-Path $PSScriptRoot)
if (Test-Path (Join-Path $kit '.claude-plugin\plugin.json')) {
    $listas = @(Get-ChildItem -LiteralPath $kit -Directory | ForEach-Object { Join-Path $_.FullName 'nomes-privados.txt' } | Where-Object { Test-Path -LiteralPath $_ })
    Exigir ($listas.Count -gt 0) 'dentro do kit, falta o nomes-privados.txt (numa pasta da raiz do kit) com as palavras que nao podem sair aqui'
    $palavras += $listas | ForEach-Object { Get-Content -LiteralPath $_ -Encoding utf8 } | ForEach-Object { ($_ -replace '#.*$', '').Trim() }
}
$palavras = @($palavras | Where-Object { $_ } | Sort-Object -Unique)
$achou = foreach ($f in Get-ChildItem -LiteralPath $PSScriptRoot -Recurse -File) {
    $rel = [IO.Path]::GetRelativePath($PSScriptRoot, $f.FullName)
    foreach ($p in $palavras) { if ($rel -match [regex]::Escape($p)) { "${rel}: o nome do arquivo cita '$p'" } }
    $n = 0
    foreach ($linha in [IO.File]::ReadAllLines($f.FullName)) {
        $n++
        foreach ($p in $palavras) { if ($linha -match [regex]::Escape($p)) { "${rel}:${n}: cita '$p'" } }
    }
}
Exigir (-not $achou) "a pasta da skill e publica e cita nome privado:`n$($achou -join "`n")"

Write-Output 'OK: as views compilam, o quadro/ nao tem await no topo, as notas chamam as views na ultima linha, a Home e o dia nao piscam, a ficha acha os checkpoints, a etiqueta da area filtra, cada pendente abre a conversa dele, o aguardando terceiros vira linha com quem e os dias, a ficha segue depois de um redesenho e a pasta nao cita nome privado.'
