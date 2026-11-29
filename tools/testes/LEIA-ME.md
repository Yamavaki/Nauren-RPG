# Testes automáticos do Nauren RPG

Rodar tudo: `node tools/testes/rodar.mjs` (ou só um grupo: `node tools/testes/rodar.mjs movimento`).

- Rodam no Node, com um Foundry "de mentira" (`foundry-falso.mjs`): conferem as contas e o HTML gerado, não a tela do Foundry.
- Cada arquivo `NN-nome.teste.mjs` exporta `default async function (t)` e chama `t(condição, "o que devia acontecer")`.
- `tools/empacotar.sh` e a GitHub Action rodam os testes antes de montar o zip: **se algum falhar, a versão não é publicada**.

## Motor de regras (`regras/`) e a pasta `antigo/`
- As regras do livro moram em `regras/*.mjs`, só com contas (o teste `34-regras-puras` barra qualquer coisa do Foundry lá dentro).
- Para mexer na organização do código sem mudar o jogo, cada fase compara o código novo com o de antes:
  - `antigo/formulas-0.125.0.mjs`: cópia congelada das fórmulas/@tokens antigos (teste 35).
  - `antigo/ficha-0.125.1.json`: "foto" do cálculo da ficha em 13 fichas de mentira (`fichas-falsas.mjs`, teste 36).
- Se uma regra mudar **de propósito**, atualize a foto: `node tools/testes/antigo/gerar-foto-ficha.mjs` (e diga na nota de versão o que mudou).
