# 0.126.2 — Bônus de Dano e de Cura das Opções somam certo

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

**Testado:** verificações automáticas, com 6 novas. A foto do cálculo da ficha (teste 36) mudou só nas fontes do bônus, que agora incluem o Bônus Manual.

**Não testado no Foundry de verdade:** uma rolagem de dano e uma de cura com o bônus preenchido.
