# 0.126.2 — Bônus de Dano das Opções e ajuste do Contra-Ataque somam certo

## Bônus de Dano e de Cura das Opções

O "Bônus de Dano" e o "Bônus de Cura" (aba Opções, Bônus manuais) são guardados como texto, e a conta da ficha juntava esse texto em vez de somar:

| Digitado nas Opções | Antes | Agora |
|---|---|---|
| `2` | `020` (20 no dano) | 2 |
| `2`, com um Efeito de +1 | `0210` | 3 |
| `+2`, com 1 de Estresse | nada: o bônus e a penalidade sumiam | 1 |
| `@destino+1` | fórmula quebrada | o valor do Destino + 1 |

**Agora:**
- Os dois campos são lidos como os outros Bônus manuais: aceitam `2`, `+2`, `-3` e `@atributo`.
- O card de dano mostra "Bônus Manual (Opções) +2" entre as fontes do bônus.
- Efeitos, Habilidades, armas e Condições continuam com os mesmos números.
- Dado (`1d4`) nesses dois campos continua sem funcionar: eles são só para valor fixo.

## Ajuste de Ataque no Contra-Ataque

Na janela do Contra-Ataque, o ajuste de Ataque digitado já entrava na rolagem e depois era juntado de novo ao total, como texto: uma rolagem de 15 com ajuste `2` virava `152`. Com isso, o Contra-Ataque quase sempre acertava e a Deflexão quase nunca acontecia.

Agora o ajuste conta uma vez só, na rolagem, e aceita dado (`1d4`) como nos outros ataques. O "Bônus no Contra-Ataque" de Habilidades (ex.: Defesa Atacante) continua somando por cima.

## Testes

**Testado:** verificações automáticas, com 9 novas. A foto do cálculo da ficha (teste 36) mudou só nas fontes do bônus, que agora incluem o Bônus Manual.

**Não testado no Foundry de verdade:** uma rolagem de dano e uma de cura com o bônus preenchido, e um Contra-Ataque com ajuste de Ataque digitado.
