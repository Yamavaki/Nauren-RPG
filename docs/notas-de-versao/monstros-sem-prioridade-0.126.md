# 0.126.0 — Monstros sem Prioridade e Condições

Na mesa, o grupo faz corrente de Prioridade (um dá ao outro, que ataca e passa adiante) e empilha Condições no monstro. O monstro quase nunca recebe Prioridade. Esta versão dá ao Mestre peças automáticas para o monstro agir fora do turno e responder às Condições, **sem imunidade total**.

## Gatilhos: peças novas

- **"A partir da Nª vez"** e **"A cada N vezes"**: o gatilho conta os eventos que passaram nos outros filtros. A contagem zera no período escolhido em **"Contagem zera"** (turno, turno meu, rodada ou combate).
  - Exemplo: a 3ª Condição da rodada escorrega.
  - Exemplo: a cada 3 golpes recebidos, revida.
- **"Só com dano sofrido ≥"** vale no evento "Eu sofri dano". O dano medido é o que entrou depois de Bloqueio e reduções, e o campo aceita fórmula (`@vb*3`).
  - Na quantidade do gatilho, **`@danoSofrido`** é esse dano.
  - O dano chega ao gatilho por todos os caminhos: ataque, Emanação, área, Condição periódica, Atropelador e edição manual da Vida.
- **Efeito novo "Devolver a Condição recebida a quem a aplicou"** (espelho). Ele tira a Condição negativa do monstro e aplica em quem a aplicou, com os mesmos acúmulos.
  - Dois espelhos não ficam jogando a mesma Condição um para o outro.
- **Termo novo `@condicoesEmMim`**: quantas Condições negativas diferentes a ficha tem agora. Funciona em qualquer fórmula, inclusive em modificador.

Os campos ficam na ficha do item, em "Filtros" do Gatilho, e aparecem no resumo da linha.

## Habilidades de Monstros novas (compêndio)

| Habilidade | O que faz |
|---|---|
| Couro Escorregadio | As 2 primeiras Condições da rodada pegam; da 3ª em diante, escorregam. |
| Reflexo Amaldiçoado | A 1ª Condição do combate volta para quem aplicou. |
| Ferida Contagiosa | Recebe uma Condição e passa 1 acúmulo a um inimigo a até 3 m (1×/rodada). |
| Dor que Alimenta | Cada Condição nova dá 1 Estamina (até 2 por rodada). |
| Fúria Acorrentada | +1 Poder de Ataque por Condição negativa diferente. |
| Ira Contida | Golpe com dano ≥ 3 × Valor Base: quem bateu leva @meioCat (1×/rodada). |
| Contragolpe de Casco | A cada 3 golpes corpo a corpo na rodada, quem deu o 3º leva @danoCat. |

O catálogo antigo não muda de versão, então as fichas já feitas não recebem pedido de atualização. As novas habilidades só entram no compêndio.

## Instruções para IA

- Guia, **seção 19**:
  - a situação da mesa;
  - a regra "todo chefe ou elite de nível 5+ tem uma peça fora do turno e uma resposta às Condições, sem imunidade total";
  - os campos novos;
  - as receitas prontas;
  - como montar um chefe para um grupo forte.
- Prompt de criação, **2.3**, em versão curta.
- Item novo no checklist da seção 8.
- Aviso no LEIA-PRIMEIRO.

## Testado

- 590 verificações automáticas:
  - 20 novas, entre elas a contagem, os termos novos e a validação das habilidades (ícones da lista, eventos e efeitos que existem);
  - todas passam.
- No simulador (cenário `t2-sem-prioridade`), as 7 habilidades em combate, todas ✅:
  - a 3ª Condição escorrega, e na rodada nova a contagem zera;
  - o espelho devolve só a 1ª Condição, e sem quem aplicou a Condição fica;
  - o contágio passa 1 acúmulo à Kira;
  - Dor que Alimenta dá +2 de Estamina com 3 Condições;
  - Fúria Acorrentada leva o PdA de 2 para 5 e de volta para 2;
  - Ira Contida não revida com 11 de dano e revida com 14 (o limiar é 12);
  - Contragolpe de Casco revida só no 3º golpe.
- O cenário de dano (r3) continua idêntico ao da 0.124.4.

**Não testado no Foundry de verdade:** a janela do Contágio (escolher o inimigo) com Mestre e jogador em computadores diferentes.
