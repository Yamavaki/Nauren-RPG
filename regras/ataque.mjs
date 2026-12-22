// Motor de regras — teste de d20 (ataque, esquiva, teste): Facilidade/Dificuldade, crítico, falha crítica,
// Graça do Destinado / Perjúrio do Acaso e Deflexão. Só contas: quem rola os dados e posta o card é a ficha
// (modulos/ficha-ator.mjs).

/** Número de Facilidades (+) / Dificuldades (−) de um modo ("vantagem"/"desvantagem"/"normal") ou de um contador. */
export function naurenNumeroModo(m) {
  return typeof m === "number" && Number.isFinite(m) ? m : (m === "vantagem" ? 1 : m === "desvantagem" ? -1 : 0);
}

/** Contador → modo da rolagem (as duas se anulam: +1 e −1 = normal). */
export function naurenModoDaSoma(soma) {
  return soma > 0 ? "vantagem" : soma < 0 ? "desvantagem" : "normal";
}

/** Livro, Cap. I: cada Facilidade além da primeira dá +2 no teste; cada Dificuldade além da primeira, −2. 0 com uma só. */
export function naurenBonusModoExtra(soma) {
  const n = Math.abs(Math.trunc(Number(soma) || 0));
  if (n < 2) return 0;
  return Math.sign(soma) * 2 * (n - 1);
}

/** Linha do card/janela para o bônus acima (ex.: "Facilidade ×3 (2 a mais)": "+4"). */
export function naurenLinhaModoExtra(soma) {
  const b = naurenBonusModoExtra(soma);
  if (!b) return null;
  const n = Math.abs(Math.trunc(soma));
  return { label: `${soma > 0 ? "Facilidade" : "Dificuldade"} ×${n} (${n - 1} a mais)`, value: `${b > 0 ? "+" : "−"}${Math.abs(b)}` };
}

/**
 * Quantas Facilidades/Dificuldades a rolagem tem, pela ficha já calculada: a opção da ficha (modo de rolagem),
 * as de Condições/Efeitos para o tipo de rolagem ("ataque"/"esquiva"/"teste"), as "só com Magia/Arma/Habilidade"
 * (só em ataque) e o que vier de fora ("modoExtra": o alvo, a área de conjuração...).
 */
export function naurenSomaModo(sys, tipoRolagem = null, modoExtra = "normal", tipoItem = null) {
  const cont = sys?.vantagemContagem ?? {};
  const porTipo = {
    ataque: cont.ataque ?? naurenNumeroModo(sys?.vantagemAtaqueModo),
    esquiva: cont.esquiva ?? naurenNumeroModo(sys?.vantagemEsquivaModo),
    teste: cont.teste ?? naurenNumeroModo(sys?.vantagemTesteModo)
  }[tipoRolagem] ?? 0;
  const porItem = (tipoRolagem === "ataque" && tipoItem) ? (cont.porTipoItem?.[tipoItem] ?? naurenNumeroModo(sys?.vantagemAtaqueModoPorTipoItem?.[tipoItem])) : 0;
  return naurenNumeroModo(sys?.modoRolagem || "normal") + porTipo + porItem + naurenNumeroModo(modoExtra);
}

/**
 * Com o modo escolhido na janela de uso ("travado"), as Facilidades/Dificuldades além da primeira só valem se o
 * jogador manteve o mesmo lado do automático. Sem modo escolhido, vale a soma automática.
 */
export function naurenContagemParaBonus(somaAuto, modoTravado = null) {
  if (!modoTravado) return somaAuto;
  return (modoTravado === "vantagem" && somaAuto > 1) || (modoTravado === "desvantagem" && somaAuto < -1) ? somaAuto : 0;
}

/** Acrescenta o bônus de Facilidade/Dificuldade extra no fim da fórmula ("5" + 2 → "5 + 2"; "" − 2 → "- 2"). */
export function naurenFormulaComBonusModo(extraFormula, bonus) {
  if (!bonus) return extraFormula;
  return `${extraFormula ? `${extraFormula} ` : ""}${bonus > 0 ? `${extraFormula ? "+ " : ""}${bonus}` : `- ${-bonus}`}`;
}

/** "1d20" + o resto da fórmula (sem "+ -"). */
export function naurenFormulaD20(extra) {
  return `1d20${extra ? (/^\s*-/.test(extra) ? ` ${extra.trim()}` : ` + ${extra}`) : ""}`;
}

/** Com Facilidade vale a maior das duas rolagens; com Dificuldade, a menor (empate: a primeira). */
export function naurenIndiceDaRolagemUsada(modo, totalA, totalB) {
  if (modo === "vantagem") return totalA >= totalB ? 0 : 1;
  if (modo === "desvantagem") return totalA <= totalB ? 0 : 1;
  return 0;
}

/** Soma um bônus rolado à parte (ex.: Bônus no Contra-Ataque) só na rolagem que valeu, sem mudar o resultado original. */
export function naurenSomarNaRolagemUsada(d20Result, bonus) {
  const n = Number(bonus) || 0;
  if (!n) return d20Result;
  return { ...d20Result, rolls: d20Result.rolls.map((r, i) => i === d20Result.usedIndex ? { ...r, total: r.total + n } : r) };
}

/** Crítico Mínimo desta rolagem: o da ficha, + o ajuste da Ação, − o que o Grupo concede. */
export function naurenCriticoMinimo(critMinTotal, ajuste = 0, ajusteGrupo = 0) {
  return (critMinTotal ?? 20) + ajuste - ajusteGrupo;
}
/** É crítico? (face natural do d20 ≥ Crítico Mínimo) */
export function naurenEhCritico(face, critMin) {
  return face !== null && face !== undefined && face >= critMin;
}
/** É falha crítica? (não é crítico e a face natural ≤ Falha Máxima) */
export function naurenEhFalhaCritica(face, critFailMax, ehCritico = false) {
  return !ehCritico && face !== null && face !== undefined && face <= critFailMax;
}

/** Dobra a quantidade de cada dado (dano em acerto crítico): "2d6+1d4+3" → "4d6+2d4+3". */
export function naurenDobrarDados(formula) {
  return formula.replace(/(\d+)d(\d+)/gi, (m, n, f) => `${Number(n) * 2}d${f}`);
}

/**
 * Faixas de Perjúrio do Acaso e Graça do Destinado (Cap. III): as do Grupo (padrão 1 e 20) alargadas pelo que a
 * ficha tiver (ex.: Traumatizado: Perjúrio em 1 e 2).
 */
export function naurenLimiaresNaturais({ limiarPerjurioGrupo, limiarGracaGrupo, perjurioLimiarTotal = 0, gracaLimiarTotal = 0 } = {}) {
  const basePerj = Number(limiarPerjurioGrupo) || 1, baseGraca = Number(limiarGracaGrupo) || 20;
  return { perjurioMax: basePerj + (perjurioLimiarTotal ?? 0), gracaMin: baseGraca - (gracaLimiarTotal ?? 0) };
}
/** A face do d20 dá ponto de "perjurio", de "graca", ou nada (null)? */
export function naurenTipoNaturalExtremo(face, { perjurioMax, gracaMin }) {
  if (face > perjurioMax && face < gracaMin) return null;
  return face <= perjurioMax ? "perjurio" : "graca";
}

/**
 * Deflexão (livro): o teste de defesa empata com o ataque, ou fica dentro do Limiar de Deflexão (diferença ≤ limiar).
 * Quem chama confere as exceções (crítico não é defletido; falha crítica; ter um atacante de verdade).
 */
export function naurenDentroDaDeflexao(totalAtaque, totalDefesa, limiar) {
  return Math.abs(totalAtaque - totalDefesa) <= limiar;
}

/** Junta as partes da fórmula de ataque. Sem atributo de ataque (Arma de Fogo do Inventor), some o "0 +". */
export function naurenJuntarPartesAtaque(partes) {
  const p = partes.length > 1 && String(partes[0]) === "0" ? partes.slice(1) : partes;
  return p.join(" + ");
}
