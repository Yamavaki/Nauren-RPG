// Gera a foto do cálculo da ficha (usada pelo teste 36). Rodar só quando o cálculo mudar DE PROPÓSITO:
//   node tools/testes/antigo/gerar-foto-ficha.mjs
import "../foundry-falso.mjs";
import { writeFileSync } from "node:fs";
import { fichasFalsas, fotoDaFicha } from "../fichas-falsas.mjs";
globalThis.Actor.prototype.prepareDerivedData = function () {};
const { NaurenActor } = await import("../../../nauren.mjs");
const foto = {};
for (const a of fichasFalsas()) { NaurenActor.prototype.prepareDerivedData.call(a); foto[a.name] = fotoDaFicha(a); }
writeFileSync(new URL("./ficha-0.125.1.json", import.meta.url), JSON.stringify(foto, null, 1));
console.log(`foto de ${Object.keys(foto).length} fichas gravada`);
