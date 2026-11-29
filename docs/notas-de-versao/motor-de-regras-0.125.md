# 0.125 — Motor de regras (organização do código)

Objetivo: manutenção mais fácil. As regras do livro passam a morar na pasta `regras/`, em arquivos só de contas (sem nada do Foundry), testados em Node. O código do Foundry vira "cola": lê a ficha, chama a regra, grava o resultado e posta o card. **Nada muda na mesa**: cada fase compara a conta nova com a antiga em milhares de casos.

Novo também: `tools/eslint.config.mjs`. O empacotamento barra o zip se houver variável não definida (sobra de refatoração).

## 0.125.0 — Fase 1: dano e cura (`regras/dano.mjs`)
- Extra (Exposto), redução %, redução fixa, Escudo e dano verdadeiro numa conta só.
- O dano direto (sem teste) estava copiado em 7 lugares: Atropelador, Deflexão, Emanação, área persistente, revide ("dano no atacante"), botão manual do card e scripts dos itens. Agora todos usam `NaurenAlvoHelper.aplicarDanoDireto`.
- Os cortes % de Condição no dano periódico usam as mesmas contas.
- Testes: `33-regras-dano` (5.000 casos comparados com a conta antiga + casos do livro) e `34-regras-puras` (a pasta `regras/` não usa nada do Foundry).

**Testar no Foundry:** Atropelador; Deflexão (Contra-Ataque que deflete: dano + −1 Estamina); Emanação de dano; área persistente de dano; revide (Defesa Espinhosa); botão "aplicar dano" do card; dano por script; tudo com e sem Escudo e Redução de Dano.
