// Fase 7 do motor de regras: dados grandes (Torre Infinita, ícones, Diários) saíram de modulos/compendios.mjs para
// data/. Confere que os objetos são EXATAMENTE os de antes (hash do conteúdo tirado na 0.125.5) e que o código
// continua vendo os mesmos dados.
import "./foundry-falso.mjs";
export default async function (t) {
  const { createHash } = await import("node:crypto");
  const fs = await import("node:fs");
  await import("../../nauren.mjs");
  const c = await import("../../modulos/compendios.mjs");
  const h = v => createHash("sha256").update(JSON.stringify(v instanceof Set ? [...v] : v)).digest("hex").slice(0, 16);
  const antes = { NAUREN_TORRE: "4a1819d179dabba1", NAUREN_TORRE_RETIRADOS: "6272ff77a33a4f44", NAUREN_ICONES_SEMEADOS: "5253586ea7622029",
    NAUREN_ICONES_AUTOMATICOS: "25760c04aa9961b7", NAUREN_ICONES_INEXISTENTES: "4e32691ca1cc1e49", NAUREN_DIARIOS: "886b2b821e523d7e" /* livro 1.1 (0.127) */ };
  for (const [k, v] of Object.entries(antes)) t(h(c[k]) === v, `${k}: mesmo conteúdo de antes (${h(c[k])})`);
  const torre = await import("../../data/torre.mjs");
  t(c.NAUREN_TORRE === torre.NAUREN_TORRE, "compendios.mjs usa o mesmo objeto de data/torre.mjs");
  const comp = fs.readFileSync(new URL("../../modulos/compendios.mjs", import.meta.url), "utf8");
  t(!comp.split("\n").some(l => l.length > 20000), "compendios.mjs sem linhas gigantes de dados");
  for (const f of ["torre", "icones", "diarios"]) {
    const txt = fs.readFileSync(new URL(`../../data/${f}.mjs`, import.meta.url), "utf8");
    t(!/\bfunction\b|=>|\bimport\b/.test(txt.replace(/"(?:[^"\\]|\\.)*"/g, "")), `data/${f}.mjs só tem dados (sem código)`);
  }
}
