// Motor de regras (fase 4): teste de d20. Compara com as contas antigas (copiadas abaixo, como estavam na
// ficha até a 0.125.2) e confere os casos do livro.
export default async function (t) {
  const m = await import("../../regras/ataque.mjs");
  const fs = await import("node:fs");

  // ---- contas antigas ----
  const velhoNumero = mo => typeof mo === "number" && Number.isFinite(mo) ? mo : (mo === "vantagem" ? 1 : mo === "desvantagem" ? -1 : 0);
  const velhoSoma = (sys, tipoRolagem, modoExtra, tipoItem) => {
    const cont = sys.vantagemContagem ?? {};
    const porTipo = { ataque: cont.ataque ?? velhoNumero(sys.vantagemAtaqueModo), esquiva: cont.esquiva ?? velhoNumero(sys.vantagemEsquivaModo), teste: cont.teste ?? velhoNumero(sys.vantagemTesteModo) }[tipoRolagem] ?? 0;
    const porItem = (tipoRolagem === "ataque" && tipoItem) ? (cont.porTipoItem?.[tipoItem] ?? velhoNumero(sys.vantagemAtaqueModoPorTipoItem?.[tipoItem])) : 0;
    return velhoNumero(sys.modoRolagem || "normal") + porTipo + porItem + velhoNumero(modoExtra);
  };
  const velhoExtra = (extraFormula, bonusExtra) => bonusExtra ? `${extraFormula ? `${extraFormula} ` : ""}${bonusExtra > 0 ? `${extraFormula ? "+ " : ""}${bonusExtra}` : `- ${-bonusExtra}`}` : extraFormula;
  const velhoJuntar = f => `1d20${f ? (/^\s*-/.test(f) ? ` ${f.trim()}` : ` + ${f}`) : ""}`;
  const velhoN = (somaAuto, modoTravado) => !modoTravado ? somaAuto : (modoTravado === "vantagem" && somaAuto > 1) || (modoTravado === "desvantagem" && somaAuto < -1) ? somaAuto : 0;
  const velhoBonus = soma => { const n = Math.abs(Math.trunc(Number(soma) || 0)); if (n < 2) return 0; return Math.sign(soma) * 2 * (n - 1); };

  let seed = 7; const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % (b - a + 1)); };
  const modos = ["vantagem", "desvantagem", "normal", undefined, "", 2, -3, 0];
  const pick = l => l[r(0, l.length - 1)];
  let dif = 0;
  for (let i = 0; i < 4000; i++) {
    const sys = {
      modoRolagem: pick(modos), vantagemAtaqueModo: pick(modos), vantagemEsquivaModo: pick(modos), vantagemTesteModo: pick(modos),
      vantagemAtaqueModoPorTipoItem: r(0, 1) ? { magia: pick(modos), arma: pick(modos) } : undefined,
      vantagemContagem: r(0, 2) ? { ataque: r(0, 1) ? r(-3, 3) : undefined, teste: r(-2, 2), porTipoItem: r(0, 1) ? { magia: r(-2, 2) } : undefined } : undefined
    };
    const tipo = pick(["ataque", "esquiva", "teste", null, "outro"]), extra = pick(modos), item = pick(["magia", "arma", "habilidade", null]);
    const a = velhoSoma(sys, tipo, extra, item), b = m.naurenSomaModo(sys, tipo, extra, item);
    if (a !== b) dif++;
    const trav = pick(["vantagem", "desvantagem", "normal", null]);
    if (velhoN(a, trav) !== m.naurenContagemParaBonus(a, trav)) dif++;
    const bonus = velhoBonus(velhoN(a, trav));
    if (bonus !== m.naurenBonusModoExtra(velhoN(a, trav))) dif++;
    const f = pick(["", "5", "3 + 1d4", "- 2", "@x"]);
    if (velhoExtra(f, bonus) !== m.naurenFormulaComBonusModo(f, bonus) || velhoJuntar(velhoExtra(f, bonus)) !== m.naurenFormulaD20(m.naurenFormulaComBonusModo(f, bonus))) dif++;
    const tA = r(1, 25), tB = r(1, 25);
    const mo = pick(["vantagem", "desvantagem"]);
    const velhoIdx = mo === "vantagem" ? (tA >= tB ? 0 : 1) : (tA <= tB ? 0 : 1);
    if (velhoIdx !== m.naurenIndiceDaRolagemUsada(mo, tA, tB)) dif++;
  }
  t(dif === 0, `Facilidade/Dificuldade, bônus extra, fórmula e rolagem usada: iguais às contas antigas em 4000 casos${dif ? ` (${dif} diferentes)` : ""}`);

  // ---- casos do livro ----
  t(m.naurenBonusModoExtra(1) === 0 && m.naurenBonusModoExtra(2) === 2 && m.naurenBonusModoExtra(3) === 4 && m.naurenBonusModoExtra(-2) === -2, "Facilidade ×2 = +2, ×3 = +4; Dificuldade ×2 = −2; uma só não dá bônus");
  t(m.naurenModoDaSoma(1 - 1) === "normal" && m.naurenModoDaSoma(2) === "vantagem", "Facilidade e Dificuldade se anulam");
  t(m.naurenContagemParaBonus(3, "normal") === 0 && m.naurenContagemParaBonus(3, "vantagem") === 3 && m.naurenContagemParaBonus(-3, "vantagem") === 0, "modo escolhido na janela: os extras só valem do mesmo lado");
  t(m.naurenFormulaD20("- 2") === "1d20 - 2" && m.naurenFormulaD20("5") === "1d20 + 5" && m.naurenFormulaD20("") === "1d20", "fórmula do d20 sem \"+ -\"");
  t(m.naurenIndiceDaRolagemUsada("vantagem", 8, 15) === 1 && m.naurenIndiceDaRolagemUsada("desvantagem", 8, 15) === 0, "Facilidade fica com a maior, Dificuldade com a menor");
  const cm = m.naurenCriticoMinimo(19, 0, 1);
  t(cm === 18 && m.naurenEhCritico(18, cm) && !m.naurenEhCritico(17, cm) && !m.naurenEhCritico(null, cm), "crítico: face natural ≥ Crítico Mínimo (ficha 19, Grupo −1 → 18)");
  t(m.naurenEhFalhaCritica(1, 1) && !m.naurenEhFalhaCritica(2, 1) && !m.naurenEhFalhaCritica(1, 1, true), "falha crítica: face ≤ Falha Máxima, e nunca junto de um crítico");
  t(m.naurenDobrarDados("2d6+1d4+3") === "4d6+2d4+3", "crítico dobra os dados, não o bônus fixo");
  const lim = m.naurenLimiaresNaturais({ perjurioLimiarTotal: 1 });
  t(lim.perjurioMax === 2 && lim.gracaMin === 20 && m.naurenTipoNaturalExtremo(2, lim) === "perjurio" && m.naurenTipoNaturalExtremo(20, lim) === "graca" && m.naurenTipoNaturalExtremo(10, lim) === null,
    "Perjúrio do Acaso em 1 (Traumatizado: 1 e 2), Graça do Destinado em 20");
  t(m.naurenDentroDaDeflexao(12, 12, 0) && m.naurenDentroDaDeflexao(14, 12, 2) && !m.naurenDentroDaDeflexao(15, 12, 2), "Deflexão: empate, ou diferença até o Limiar");
  t(m.naurenJuntarPartesAtaque(["0", "2", "1d4"]) === "2 + 1d4" && m.naurenJuntarPartesAtaque(["0"]) === "0" && m.naurenJuntarPartesAtaque(["3", "2"]) === "3 + 2", "fórmula de ataque sem \"0 +\" quando não há atributo");

  // 0.126.2: Contra-Ataque. O ajuste digitado na janela já entra na fórmula rolada; por fora só soma o Bônus no Contra-Ataque
  const { NaurenActorSheet } = await import("../../modulos/ficha-ator.mjs");
  const folha = new NaurenActorSheet();
  Object.defineProperty(folha, "actor", { value: { system: { atributosTotais: {}, bonusAtaqueTotal: 0 }, items: [] } });
  folha._getAtributoValue = () => 3; folha._resolverPorRank = () => null; folha._labelAtributo = () => "Poder de Ataque";
  const alvosAntes = globalThis.game.user.targets; globalThis.game.user.targets = new Set();
  const formulaCom = ajuste => { folha._definirAjustesPreAcaoManualmente({ bonusAtaqueAdhoc: ajuste }); return folha._montarFormulaAtaque({}, { ataqueDados: [] }).formula; };
  t(formulaCom("2") === "3 + 2" && formulaCom("1d4") === "3 + 1d4" && formulaCom("") === "3", "Contra-Ataque: o ajuste digitado entra uma vez na fórmula do ataque");
  globalThis.game.user.targets = alvosAntes;
  const rolado = { usedIndex: 1, rolls: [{ total: 9 }, { total: 15 }] };
  const somado = m.naurenSomarNaRolagemUsada(rolado, 3);
  t(somado.rolls[1].total === 18 && somado.rolls[0].total === 9 && rolado.rolls[1].total === 15 && m.naurenSomarNaRolagemUsada(rolado, 0) === rolado, "Bônus no Contra-Ataque soma só na rolagem que valeu, sem mudar a original");
  const srcCA = fs.readFileSync(new URL("../../modulos/ficha-ator.mjs", import.meta.url), "utf8");
  t(!/total \+ \(?escolhasContraAtaque\.bonusAtaqueAdhoc/.test(srcCA) && !/bonusAtaqueAdhoc \|\| 0\) \+/.test(srcCA), "Contra-Ataque: o ajuste digitado (texto) não é colado de novo no total (15 e \"2\" davam \"152\")");

  // a ficha não ficou com cópias
  const ficha = fs.readFileSync(new URL("../../modulos/ficha-ator.mjs", import.meta.url), "utf8");
  t(!/function naurenBonusModoExtra/.test(ficha) && !/rollA\.total >= rollB\.total/.test(ficha) && !/Number\(n\) \* 2\}d/.test(ficha), "a ficha usa as contas do motor (sem cópia própria)");
}
