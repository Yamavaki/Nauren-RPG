/* Nauren RPG — MOTOR DE REGRAS: dano e cura recebidos.
 *
 * Só contas: nada de game, canvas, foundry, Roll, ui ou Hooks (um teste confere).
 * Quem conversa com o Foundry (ler a ficha, gravar a Vida, postar o card) é o NaurenAlvoHelper.
 *
 * Ordem do livro para um dano recebido:
 *   1. Dano Sofrido Extra (modificador "danoRecebido", ex.: Exposto) soma no dano bruto
 *   2. Redução % (reducaoDanoPercentual, ex.: Santuário Selvagem), arredonda para baixo
 *   3. Redução fixa (reducaoDano), nunca deixa negativo
 *   4. O Escudo absorve antes da Vida
 * Dano verdadeiro pula 1 a 4 (vai direto na Vida, sem Escudo).
 */

const n = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

/** Passos 1 e 2: extra + redução %. Dano <= 0 volta igual. */
export function naurenDanoAposPercentual(bruto, { extra = 0, percentual = 0 } = {}) {
  bruto = n(bruto);
  if (bruto <= 0) return bruto;
  const dano = n(extra) ? Math.max(0, bruto + n(extra)) : bruto;
  const pct = n(percentual);
  if (!pct || dano <= 0) return dano;
  return Math.max(0, Math.floor(dano * (1 - pct / 100)));
}

/** Passos 1 a 3: o dano que sobra depois de todas as reduções. */
export function naurenDanoAposReducoes(bruto, { extra = 0, percentual = 0, reducaoFixa = 0 } = {}) {
  return Math.max(0, naurenDanoAposPercentual(bruto, { extra, percentual }) - n(reducaoFixa));
}

/** Passo 4: quanto o Escudo absorve e quanto vai para a Vida. */
export function naurenDividirComEscudo(escudo, dano) {
  const escudoAtual = n(escudo);
  dano = n(dano);
  if (escudoAtual <= 0 || dano <= 0) return { escudoConsumido: 0, danoNaVida: Math.max(0, dano), escudoRestante: escudoAtual };
  const escudoConsumido = Math.min(escudoAtual, dano);
  return { escudoConsumido, danoNaVida: dano - escudoConsumido, escudoRestante: escudoAtual - escudoConsumido };
}

/** Soma de vários cortes em % (Condições), travada em 100. */
export function naurenSomaPercentuais(lista) {
  return Math.min(100, (lista ?? []).reduce((t, v) => t + Math.max(0, n(v)), 0));
}

/** Corta um valor em % (arredonda para baixo). */
export function naurenCortarPercentual(valor, pct) {
  valor = n(valor); pct = n(pct);
  if (!pct || valor <= 0) return valor;
  return Math.max(0, Math.floor(valor * (1 - pct / 100)));
}

/** Cura Recebida cortada em % (ex.: Putrefato = 100). */
export function naurenCuraRecebida(cura, pct) {
  cura = n(cura);
  if (!n(pct) || !(cura > 0)) return { cura, cortada: 0 };
  const final = naurenCortarPercentual(cura, pct);
  return { cura: final, cortada: cura - final };
}

/** A Vida depois de uma cura (nunca passa do máximo). */
export function naurenVidaAposCura(vida, cura, max) {
  return Math.min(n(max), n(vida) + Math.max(0, n(cura)));
}

/**
 * Dano direto completo (sem teste: áreas, auras, periódicos, Atropelador, revides, scripts, botão manual).
 * @param {object} p { bruto, extra, percentual, reducaoFixa, escudo, vida, verdadeiro }
 * @returns {{ bruto, final, reducaoFixa, escudoConsumido, danoNaVida, escudoRestante, vidaAntes, vidaNova }}
 */
export function naurenDanoDireto({ bruto = 0, extra = 0, percentual = 0, reducaoFixa = 0, escudo = 0, vida = 0, verdadeiro = false } = {}) {
  bruto = Math.max(0, n(bruto));
  const final = verdadeiro ? bruto : naurenDanoAposReducoes(bruto, { extra, percentual, reducaoFixa });
  const esc = verdadeiro ? { escudoConsumido: 0, danoNaVida: final, escudoRestante: n(escudo) } : naurenDividirComEscudo(escudo, final);
  const vidaAntes = n(vida);
  return { bruto, final, reducaoFixa: verdadeiro ? 0 : n(reducaoFixa), ...esc, vidaAntes, vidaNova: Math.max(0, vidaAntes - esc.danoNaVida) };
}

/** Texto curto dos ajustes para o card ("10 antes das reduções • Redução 2 • Escudo absorveu 3"). */
export function naurenAjustesDoDano(r, { verdadeiro = false } = {}) {
  const aj = [];
  if (r.final !== r.bruto) aj.push(`${r.bruto} antes das reduções`);
  if (r.reducaoFixa > 0) aj.push(`Redução ${r.reducaoFixa}`);
  if (r.escudoConsumido > 0) aj.push(`Escudo absorveu ${r.escudoConsumido}`);
  if (verdadeiro) aj.push("dano verdadeiro");
  return aj;
}
