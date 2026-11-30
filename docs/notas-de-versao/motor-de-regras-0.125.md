# 0.125 — Motor de regras (organização do código)

Objetivo: manutenção mais fácil. As regras do livro passam a morar na pasta `regras/`, em arquivos só de contas (sem nada do Foundry), testados em Node. O código do Foundry vira "cola": lê a ficha, chama a regra, grava o resultado e posta o card. **Nada muda na mesa**: cada fase compara a conta nova com a antiga em milhares de casos.

Novo também: `tools/eslint.config.mjs`. O empacotamento barra o zip se houver variável não definida (sobra de refatoração).

## 0.125.0 — Fase 1: dano e cura (`regras/dano.mjs`)
- Extra (Exposto), redução %, redução fixa, Escudo e dano verdadeiro numa conta só.
- O dano direto (sem teste) estava copiado em 7 lugares: Atropelador, Deflexão, Emanação, área persistente, revide ("dano no atacante"), botão manual do card e scripts dos itens. Agora todos usam `NaurenAlvoHelper.aplicarDanoDireto`.
- Os cortes % de Condição no dano periódico usam as mesmas contas.
- Testes: `33-regras-dano` (5.000 casos comparados com a conta antiga + casos do livro) e `34-regras-puras` (a pasta `regras/` não usa nada do Foundry).

**Testar no Foundry:** Atropelador; Deflexão (Contra-Ataque que deflete: dano + −1 Estamina); Emanação de dano; área persistente de dano; revide (Defesa Espinhosa); botão "aplicar dano" do card; dano por script; tudo com e sem Escudo e Redução de Dano.

## 0.125.1 — Fase 2: fórmulas e @tokens (`regras/formulas.mjs`)
- O valor de cada `@token` (atributos, recursos, Defesa, Categoria, `@danoCat`, `@armaduraCompleta`, `@recurso_…`, `@equipados_…`, `@maiorPoder`…) sai de uma função só, `naurenValorDoToken`, que recebe uma "visão" da ficha (`naurenVisaoDoAtor`) em vez do Ator do Foundry.
- Modificadores ("+2", "=0", "-@acumulos", "@rank*2"): a troca dos tokens e a conta final estão no motor; a ficha só chama.
- A limpeza da fórmula de dados antes de rolar (`(1+2)d10` → `3d10`, `max(…)` com números, `+0d8` e `+(0*4)` somem) saiu da ficha para `naurenSimplificarFormulaDeDados`.
- Categoria do monstro, Valor Base por nível, escala por Categoria e normalização de nomes também foram para lá.
- Teste `35-regras-formulas`: compara com uma cópia congelada do código da 0.125.0 (`tools/testes/antigo/`) — 6 fichas × todos os tokens, 792 combinações de modificador, 20 fórmulas de dados.

**Testar no Foundry:** ficha de personagem e de monstro abrem com os mesmos números de antes (Defesa, Vida, Mana, Poder); um Efeito com `+@rank*2` e uma Condição com `-@acumulos`; Raízes Afiadas (`2*max(0,@rodadaCombate-1)`) em combate; uma habilidade de monstro com `@danoCat`; uma fórmula com `(…)d6`.

## 0.125.2 — Fase 3: cálculo da ficha (`regras/ficha.mjs`)
- O `prepareDerivedData` do Ator (734 linhas) ficou só com a **ordem das fontes** (Bônus Manual → Efeitos → Habilidades → Efeitos Vinculados → Armaduras → Pigmentos → Condições → Estresse). As contas foram para o motor:
  - acumulador de bônus (somar, travar com "=", Condição por cima da trava, por acúmulo, Facilidade/Dificuldade, bônus "só com Magia/Arma/Habilidade");
  - armas do mesmo projeto / itens mágicos que não acumulam; Pigmento Roxo no menor atributo; Provocado ("exceto contra quem aplicou");
  - penalidade de Estresse; atributos e meta-atributos; Vida/Mana/Estamina/Destino base e por fórmula; Defesa, Movimento, crítico, reduções, limites; tooltips e extras de rolagem.
- Tabelas "Por Rank"/"Por Nível" foram para `regras/formulas.mjs`.
- Teste `36-regras-ficha`: 13 fichas de mentira (personagens, monstros, Bando, Condições, Pigmentos, Inventor, Estilo das Marés, Sem Mana...) dão **exatamente** o mesmo resultado de antes em todos os campos; mais casos do livro.

**Testar no Foundry:** abrir 2–3 fichas de personagem e de monstro já prontas e conferir que os números não mudaram (Atributos, Espírito, Vitalidade, PdA/PdM, Vida/Mana/Estamina, Defesa, Movimento, crítico); passar o mouse nos tooltips de bônus; ligar/desligar um Efeito; uma Condição acumulável (Veneno/Fragmentado); Estresse 1+; equipar/desequipar armadura.

## 0.125.3 — Fase 4: teste de d20 (`regras/ataque.mjs`)
- Facilidade/Dificuldade (soma, anulação, ±2 por extra, modo escolhido na janela), qual das duas rolagens vale, Crítico Mínimo (ficha + Ação − Grupo), crítico e falha crítica, dobrar dados no crítico, faixas de Graça do Destinado/Perjúrio do Acaso e Deflexão (Bloqueio, Contra-Ataque e a janela de reação) saíram da ficha para o motor.
- Teste `37-regras-ataque`: 4.000 casos comparados com as contas antigas + casos do livro.

**Testar no Foundry:** ataque normal, com Facilidade, com Dificuldade e com Facilidade ×2 (+2 no card); um crítico (dano dobrado) e uma falha crítica; Bloquear com empate (Deflexão) e Contra-Atacar dentro do Limiar; um 1 natural e um 20 natural com Grupo de Jogadores (ponto de Perjúrio/Graça).

## 0.125.4 — Fase 5: Condições (`regras/condicoes.mjs`)
- Momentos do relógio e modos de duração; a decisão "desconta agora?" (rodadas com âncora, âncora que saiu do combate, turnos do portador, de qualquer um, cena) e o que gravar depois.
- Acúmulos (somar na reaplicação e no efeito "acúmulo próprio", +/− da ficha), passagem de limiar (Efeito Direto, remoção, gatilho "Condição atingiu limiar"), evolução por limiar (12 Sangramento = 2 Hemorragia, sobram 2), o que fazer na reaplicação (evoluir / acumular / renovar) e a comparação de imunidade.
- Teste `38-regras-condicoes`: 6.000 situações de combate com a mesma decisão de duração de antes + casos do livro.

**Testar no Foundry:** uma Condição de 2 rodadas aplicada no meio da rodada (some no mesmo ponto 2 rodadas depois); uma de "turnos de quem tem"; uma "até o fim do combate"; Sangramento até virar Hemorragia; Amedrontado reaplicado (vira Pânico); +/− de acúmulos na ficha; Bomba Cronometrada chegando no limiar; um personagem imune a uma Condição.

## 0.125.5 — Fase 6: custos e Prioridade (`regras/custos.mjs`)
- Custos: ajuste de Mana das Magias (por rank, mínimo, ×2 na Poderosa), redução de Estamina (com @rank e mínimo), pagar com outro recurso (× multiplicador, para cima), o maior acréscimo do medo (Amedrontado/Pânico/Pavor), Ações grátis da Preparação e "recursos suficientes".
- Prioridade: indicadores P/I, P/A, N/P, quem recebe, lado, quantidade e raio de uma Ação; o registro do combate (registrar, tomar — Ladino —, consumir, Bando) e o limite por turno.
- Teste `39-regras-custos`: 3.000 operações de registro, 2.000 ajustes de Mana e 2.000 Prioridades de Ação comparados com o código antigo.

**Testar no Foundry:** uma Magia com custo ajustado por Habilidade; uma Ação com redução de Estamina; Amedrontado (+1 Estamina); dar Prioridade a um aliado (P/A), receber P/I de um ataque, usar a Prioridade; o Ladino tomando uma Prioridade; o limite de Prioridades por turno.

## 0.125.6 — Fase 7: dados fora do código (`data/`)
- Os dados grandes que estavam escritos dentro de `modulos/compendios.mjs` foram para arquivos só de dados: `data/torre.mjs` (itens e Condições da Torre Infinita + itens retirados), `data/icones.mjs` (ícone de cada item semeado) e `data/diarios.mjs` (textos dos Diários; o "Regras do Livro" continua vindo de `data/livro-regras.mjs`). O `compendios.mjs` caiu de 1,15 MB para 0,86 MB e ficou só com a lógica.
- Os seeds que têm lógica junto (classes, magias, monstros) ficaram onde estavam: separar daria trabalho sem ganho real e mudaria a ordem de criação.
- Teste `40-dados-fora-do-codigo`: o conteúdo de cada objeto é idêntico ao de antes (hash), e os arquivos de `data/` não têm código.

**Testar no Foundry:** abrir o mundo e conferir que não aparece aviso de ressemear a Torre (a versão não mudou); a loja da Torre Infinita mostra os mesmos itens; os Diários "Guia do Jogador"/"Guia do Mestre" abrem iguais.

## 0.125.7 — Fase 8: "usar uma Ação" em etapas
- O `_executarAcaoInterno` (a função que roda quando alguém usa uma Ação; 3.232 linhas) começou a ser quebrado em etapas com nome, cada uma num método próprio e documentado. Caiu para ~2.660 linhas:
  - `_etapaConjuracaoPoderosa` (Mago) e `_etapaPenitencia` (Sacerdote) — podem cancelar a Ação e devolvem a Ação ajustada;
  - `_etapaCustosDaAcao` — o custo final de Estamina/Mana (ajustes, reduções, Preparação, duas armas, medo, cargas de área);
  - `_etapaEscudoEImobilizacao`, `_etapaMultiplosAtaques` (Mísseis Arcanos), `_etapaDepoisDaPrioridade` (Mímica de Libélula, Traço Celestial), `_etapaPermanenteECuraAliados`.
- Foi feito com cuidado mecânico: o código de cada etapa é o mesmo de antes, só mudou de lugar; o lint barra qualquer variável que tenha ficado para trás, e o teste `41-acao-em-etapas` confere que as etapas que cancelam devolvem `null` e que a função principal para nesse caso.
- O resto da função (alvos, área no mapa, card) fica para depois: depende de muito estado compartilhado e só vale mexer com teste no Foundry.

**Testar no Foundry (importante nesta versão):** Conjuração Poderosa (armar um efeito, depois conjurar uma magia; e cancelar a janela de escolha); uma Magia de Sacerdote com Penitência (Aceitar, Evitar com sucesso, Evitar falhando — a magia não sai e não gasta nada; fechar a janela); uma Ação que custa Estamina com Preparação na 1ª rodada; dois ataques básicos com duas armas leves; Mísseis Arcanos (vários projéteis); uma Ação com Escudo; Nova Sagrada com penitência (cura aliados); agir numa Prioridade com Mímica de Libélula/Traço Celestial.

## 0.125.8 — Quadro de avisos
- Cartaz: o nome de cada detalhe (ex.: "Ferrões de Abelhas Gigantes") podia ter só 24 letras e era cortado; agora vai até 80 e quebra a linha no cartaz em vez de empurrar o valor.
- Barrinha do Mestre em cima da nota (girar, alfinete, categoria, esconder, editar, lixeira): sumia no vão entre a nota e ela ao descer o mouse. Agora fica logo abaixo da nota, com uma "ponte" invisível cobrindo o vão, e espera 0,6 s antes de sumir.

**Testar no Foundry:** num cartaz de Recompensa, escrever um detalhe com nome grande e ver no quadro; passar o mouse numa nota, descer até a lixeira e apagar.

## 0.125.9 — Ficha não volta para cima ao editar
- Ao mudar um campo dentro de uma seção que abre e fecha (ex.: "Bônus manuais" na aba Opções), a ficha se redesenhava com a seção fechada, encolhia e a rolagem caía para cima. Agora as seções abertas continuam abertas e a rolagem fica onde estava.

**Testar no Foundry:** aba Opções → abrir "Bônus manuais" → rolar até "Vida máxima (extra)" → mudar o valor e sair do campo: a seção continua aberta e a ficha não sobe.

## 0.125.10 — Tabelas nos Escritos
- No editor dos Escritos, a tabela ficava espremida (uma letra por linha) porque o editor de tabelas cria a tabela sem largura. Agora ela ocupa a largura da folha, com bordas, cabeçalho e células que quebram linha normalmente — no editor e na leitura.

**Testar no Foundry:** num Escrito, inserir uma tabela (ou abrir o "Placar do Átrio"), digitar nas células e ver como fica em "Ver como fica".

## 0.125.11 — Recursos próprios acompanham a ficha
- O máximo dos recursos próprios das classes que dependem da ficha (Energia do Místico, Espírito da Batalha, Espírito Ardiloso, Espírito do Caçador, Pontos de Invenção = @espirito) só era recalculado ao subir de nível ou mexer na Classe. Um Pigmento Azul, Efeito, Condição ou mudança de atributo deixava o máximo velho. Agora recalcula sempre que a ficha ou um item dela muda.

**Testar no Foundry:** num Místico, adicionar/remover um Pigmento Azul (ou mudar Inteligência/Destino) e ver o máximo da Energia acompanhar o Espírito.

## 0.125.12 — Bônus Manual vence travas de itens
- Fichas com um item que trava valores ("Estatísticas Originais (Codex)" etc., com "=") ignoravam o Bônus Manual da aba Opções naquele campo. Agora o Bônus Manual é a palavra final do Mestre: "=N" trava no N (vence o item), e "+N"/"-N" soma por cima da trava. Condições continuam valendo por cima. A caixinha do campo explica de onde veio ("Travado em 6 por: Estatísticas Originais (Bônus Manual +2)").

**Testar no Foundry:** numa criatura com "Estatísticas Originais", pôr "+2" e depois "=9" no Poder de Ataque do Bônus Manual.

## 0.125.13 — Martelo e Prótese do Inventor com Ataque Pesado
- Martelo e Prótese de Inventor ganham a Ação "Ataque Pesado" (livro: +1 Estamina, 1 dado extra e o dobro do Poder de Ataque), feita a partir da Marretada/Golpe já com as melhorias da Bancada (ex.: Martelo com Dano ×2 e Mira: Pesado = 3 Estamina, 3d6 + 2×PdA, +2 no ataque). A Arma de Fogo continua sem.
- Armas já criadas ganham o Ataque Pesado sozinhas ao abrir o mundo (no Mestre); um Martelo antigo que tenha ficado sem o "+2 de Destino equipado" também recebe.

**Testar no Foundry:** abrir o mundo como Mestre; o Martelo do Inventor deve ter "Ataque Pesado"; usar e ver 1 Estamina a mais e o dano maior; equipar o Martelo e ver Destino +2.
