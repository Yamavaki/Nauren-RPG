// Motor de regras — Condições: momentos do relógio, duração, acúmulos, limiares, evolução e imunidade.
// Só contas e decisões: quem apaga/atualiza o item, posta o card e dispara gatilhos é o código do Foundry
// (modulos/relogio-condicoes.mjs, modulos/relogio-combate.mjs, modulos/ficha-ator.mjs).

/**
 * Vocabulário único de momentos (efeitos periódicos, durações, usos, recursos e gatilhos):
 *   inicioRodada / fimRodada                - exatamente na virada da rodada
 *   inicioTurnoQualquer / fimTurnoQualquer  - em TODO turno, de qualquer um
 *   inicioTurnoPortador / fimTurnoPortador  - só no turno de quem tem o efeito
 */
export const NAUREN_MOMENTOS_PERIODICOS = {
  inicioRodada: "Início da rodada",
  fimRodada: "Fim da rodada",
  inicioTurnoQualquer: "Início de cada turno (de qualquer um)",
  fimTurnoQualquer: "Fim de cada turno (de qualquer um)",
  inicioTurnoPortador: "Início do turno de quem tem a Condição",
  fimTurnoPortador: "Fim do turno de quem tem a Condição"
};
export const NAUREN_MODOS_DURACAO = {
  rodadas: "Rodadas (termina no mesmo ponto do turno em que foi aplicada)",
  turnosPortador: "Turnos de quem tem a Condição",
  turnosQualquer: "Turnos de qualquer um",
  viradaRodada: "Até a virada da rodada (N viradas)",
  cena: "Até o fim do combate (cena)"
};

/** Momento de um efeito periódico ("porTurno" antigo = início de cada turno). "porTurnoNesteAlvo": veneno com Ingrediente Ofídico. */
export function naurenMomentoDoEfeitoPeriodico(ef, porTurnoNesteAlvo = false) {
  if (ef?.quando && NAUREN_MOMENTOS_PERIODICOS[ef.quando]) return ef.quando;
  if (porTurnoNesteAlvo) return "inicioTurnoQualquer";
  return ef?.porTurno ? "inicioTurnoQualquer" : "inicioRodada";
}

/** Modo de duração de uma Condição ("duracaoPorTurno" antigo = turnos de qualquer um). */
export function naurenModoDuracaoCondicao(sys) {
  if (sys?.duracaoModo && NAUREN_MODOS_DURACAO[sys.duracaoModo]) return sys.duracaoModo;
  return sys?.duracaoPorTurno ? "turnosQualquer" : "rodadas";
}

/**
 * A duração desta Condição desconta neste momento?
 * ctx: { haCombate, combateId, rodada, combatenteAtualId, ancoraNoCombate (o combatente-âncora ainda está no combate),
 *        iniciativaAtual (de quem está no turno) }.
 *   "cena": nunca (só termina com o fim do combate).
 *   "turnosQualquer": no início de qualquer turno.  "turnosPortador": no início do turno do portador.
 *   "rodadas": uma vez por rodada, ao passar pelo ponto da âncora (o turno em que foi aplicada):
 *     - âncora no combate: no início do turno dela, se ainda não descontou nesta rodada (aplicada/renovada nesta
 *       rodada antes do turno dela não conta);
 *     - âncora saiu do combate: no primeiro turno depois da posição dela; se ninguém vier depois, na virada;
 *     - sem âncora (aplicada fora de combate): na virada da rodada.
 */
export function naurenDuracaoDesconta(sys, momento, ctx = {}) {
  const modo = naurenModoDuracaoCondicao(sys);
  if (modo === "cena") return false;
  if (modo === "viradaRodada") return momento === "inicioRodada"; // 0.127: "durante esta rodada" (JackPot!)
  if (modo === "turnosQualquer") return momento === "inicioTurnoQualquer";
  if (modo === "turnosPortador") return momento === "inicioTurnoPortador";
  const rodada = ctx.rodada ?? 0;
  const doMesmoCombate = !!sys.duracaoAncoraCombatenteId && !!ctx.haCombate && sys.duracaoAncoraCombateId === ctx.combateId;
  const ultima = sys.duracaoUltimaRodada ?? 0;
  if (doMesmoCombate && ctx.ancoraNoCombate) {
    return momento === "inicioTurnoQualquer" && ctx.combatenteAtualId === sys.duracaoAncoraCombatenteId && ultima < rodada;
  }
  if (doMesmoCombate && Number.isFinite(sys.duracaoAncoraIniciativa)) {
    if (momento === "inicioTurnoQualquer") return ultima < rodada && Number.isFinite(ctx.iniciativaAtual) && ctx.iniciativaAtual < sys.duracaoAncoraIniciativa;
    if (momento === "inicioRodada") return ultima < rodada - 1;
    return false;
  }
  return momento === "inicioRodada";
}

/**
 * Depois de descontar: { expira: true } ou { expira: false, atualizacao } com o que gravar na Condição.
 * Em "rodadas" guarda em que rodada descontou (na virada conta como a rodada anterior).
 */
export function naurenDuracaoAposDesconto(sys, momento, rodada) {
  const restante = (sys.duracaoRestante || sys.duracaoRodadas) - 1;
  if (restante <= 0) return { expira: true };
  const atualizacao = { "system.duracaoRestante": restante };
  if (naurenModoDuracaoCondicao(sys) === "rodadas") atualizacao["system.duracaoUltimaRodada"] = momento === "inicioRodada" ? rodada - 1 : rodada;
  return { expira: false, atualizacao };
}

/** Acúmulos depois de somar (reaplicação, efeito periódico "acúmulo próprio"): nunca passa do máximo (padrão 99). */
export function naurenAcumulosSomados(atual, somar, maximo) {
  return Math.min(atual + somar, maximo || 99);
}
/** Acúmulos depois do +/− na ficha: entre 1 e o máximo. */
export function naurenAcumulosAjustados(atual, delta, maximo) {
  return Math.max(1, Math.min(maximo || 99, atual + delta));
}

/** Passou do limiar AGORA (não tinha alcançado, alcançou)? Limiar 0 = desligado. */
export function naurenCruzouLimiar(antes, depois, limiar) {
  const l = limiar || 0;
  return l > 0 && antes < l && depois >= l;
}

/**
 * Evolução por limiar (0.94.36): cada "limiar" de acúmulos vira 1 acúmulo da próxima etapa (5 Sangramento =
 * 1 Hemorragia; 10 = 2); o resto fica na etapa atual (0 = a etapa atual sai).
 */
export function naurenDivisaoPorLimiar(total, limiarAcumulos) {
  const limiar = Math.max(1, Number(limiarAcumulos) || 1);
  const vezes = Math.floor(total / limiar);
  return { vezes, resto: total - vezes * limiar };
}

/** Uma Condição acumulável e evolutiva já chegou no limiar de evoluir? */
export function naurenAtingiuLimiarDeEvolucao(sys, acumulos = sys?.acumulos || 1) {
  if (!sys?.acumulativel || !sys.evolutiva || !sys.proximaEvolucaoUuid) return false;
  const limiar = sys.limiarAcumulos || 0;
  return limiar > 0 && acumulos >= limiar;
}

/**
 * O que fazer quando o alvo já tem a Condição e ela é aplicada de novo:
 *  - "evoluir": evolutiva e NÃO acumulável (Amedrontado → Pânico → Pavor): troca pela próxima etapa;
 *  - "acumular": acumulável (soma acúmulos; se for evolutiva, evolui pelo limiar);
 *  - "renovar": as demais (renova a duração).
 */
export function naurenReaplicacaoDeCondicao(sysOrigem) {
  if (sysOrigem?.evolutiva && !sysOrigem.acumulativel && sysOrigem.proximaEvolucaoUuid) return "evoluir";
  if (sysOrigem?.acumulativel) return "acumular";
  return "renovar";
}

/**
 * Uma referência de imunidade bate com a Condição? Aceita o UUID exato, "self:Nome", um UUID de documento (o nome
 * dele é comparado - "documentoDoUuid" busca) ou só o nome. Nomes comparados sem acento/maiúscula ("normalizar").
 */
export function naurenImunidadeBate(ref, { alvoNome, alvoUuid, normalizar, documentoDoUuid = () => null }) {
  const r = String(ref ?? "").trim();
  if (!r) return false;
  if (r === alvoUuid) return true;
  if (r.startsWith("self:")) return normalizar(r.slice(5)) === alvoNome;
  if (/^(Compendium|Actor|Item)\./.test(r)) { try { const d = documentoDoUuid(r); return !!d && normalizar(d.name) === alvoNome; } catch (err) { return false; } }
  return normalizar(r) === alvoNome;
}

/**
 * Gatilho com contagem (0.126.0): o evento de número "n" (já contado) dispara?
 *   aPartir > 1: só a partir da aPartir-ésima vez (1ª e 2ª passam em branco se aPartir = 3);
 *   aCada > 1: só nas vezes múltiplas de aCada, contadas a partir de "aPartir" (ou da 1ª).
 * Sem nenhum dos dois (ou com 0/1), sempre dispara.
 */
export function naurenContagemDispara(n, aPartir = 0, aCada = 0) {
  const inicio = aPartir > 1 ? aPartir : 1;
  if (n < inicio) return false;
  if (aCada > 1) return (n - inicio + 1) % aCada === 0;
  return true;
}

/**
 * Quantas Condições negativas DIFERENTES uma ficha tem agora (@condicoesEmMim).
 * "ehNegativa" e "ehModelo" vêm do Foundry (o motor não conhece flags); a Condição precisa estar ativa.
 */
export function naurenContarCondicoesNegativas(itens, ehNegativa, ehModelo = () => false) {
  const nomes = new Set();
  for (const i of itens ?? []) {
    if (i?.type !== "condicao" || i.system?.ativo === false || ehModelo(i) || !ehNegativa(i)) continue;
    nomes.add(String(i.name ?? "").trim().toLowerCase());
  }
  return nomes.size;
}

/**
 * Interações ao receber uma Condição (livro 1.1: Queimando x Congelando, Molhado x Eletrificado...).
 * "interacoes" é a lista da Condição que CHEGA: { com (nome da outra), extra (acúmulos a mais), remover
 * ("" nada | "todos" | "acumulos" = tantos quantos chegaram | número), cancelar (a que chega não entra) }.
 * "acumulosDe(nome)" devolve quantos acúmulos da outra o alvo tem (0 = não tem).
 * Devolve { acumulos, cancelar, remover: [{ nome, quantidade (Infinity = todos) }], usadas: [nomes] }.
 */
export function naurenInteracoesAoReceber(interacoes, acumulosRecebidos, acumulosDe) {
  const base = Math.max(1, Number(acumulosRecebidos) || 1);
  const r = { acumulos: base, cancelar: false, remover: [], usadas: [] };
  // Se alguma anula a que chega (Molhado x Queimando), só ela conta: a que chega nem chega a agir nas outras.
  const temOutra = it => String(it?.com ?? "").trim() && (Number(acumulosDe(String(it.com).trim())) || 0) > 0;
  const anulam = (interacoes ?? []).filter(it => it?.cancelar && temOutra(it));
  for (const it of anulam.length ? anulam : (interacoes ?? [])) {
    const nome = String(it?.com ?? "").trim();
    if (!nome) continue;
    const tem = Number(acumulosDe(nome)) || 0;
    if (tem <= 0) continue;
    r.usadas.push(nome);
    if (it.cancelar) r.cancelar = true;
    r.acumulos += Math.max(0, Math.round(Number(it.extra) || 0));
    const rem = String(it.remover ?? "").trim();
    if (!rem) continue;
    const q = rem === "todos" ? Infinity : rem === "acumulos" ? base : Math.max(0, Math.round(Number(rem) || 0));
    if (q > 0) r.remover.push({ nome, quantidade: q >= tem ? Infinity : q });
  }
  if (r.cancelar) r.acumulos = 0;
  return r;
}

/** Quantos acúmulos dá para tirar de uma vez em Remover Condição (livro 1.0: X de Estamina = X acúmulos iguais). */
export function naurenMaxAcumulosRemoviveis(acumulos, disponivel, custoPorAcumulo) {
  const tem = Math.max(1, Math.floor(Number(acumulos) || 1));
  const custo = Number(custoPorAcumulo) || 0;
  if (custo <= 0) return tem;
  return Math.max(0, Math.min(tem, Math.floor((Number(disponivel) || 0) / custo)));
}
