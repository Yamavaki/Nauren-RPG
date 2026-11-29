// Motor de regras — custos de Ações (Estamina/Mana) e Prioridade (Cap. III).
// Só contas e decisões: diálogos, flags e o pagamento em si ficam no código do Foundry
// (modulos/ficha-ator.mjs, modulos/prioridades.mjs, nauren.mjs).
import { naurenAvaliarExpressaoSimples } from "./formulas.mjs";

/* ---------------- Custos ---------------- */

/** Fonte ativa para ajustes de custo? Habilidade/Condição: ativas salvo desligadas; Efeito: só ligado. */
function fonteAtiva(fonte) {
  return fonte.type === "habilidade" ? fonte.system.ativo !== false
    : fonte.type === "condicao" ? fonte.system.ativo !== false
    : fonte.type === "efeito" ? !!fonte.system.ativo : false;
}

/**
 * Ajuste do custo de Mana de uma Magia pelas fontes ativas (Habilidades, Condições, Efeitos com "ajusteCustoMana"):
 * soma dos ajustes (× rank se pedido; × 2 na Conjuração Poderosa), o maior mínimo e as linhas do card.
 * Filtros por ajuste: só magia com dano; só item com tal nome.
 */
export function naurenAjusteCustoMana(fontes, { itemNome = "", acaoTemDano = false, poderosa = false } = {}) {
  const fator = poderosa ? 2 : 1;
  let delta = 0, minimo = 0;
  const linhas = [];
  for (const fonte of fontes ?? []) {
    if (!fonteAtiva(fonte)) continue;
    for (const aj of fonte.system.ajusteCustoMana ?? []) {
      if (aj.soMagiaComDano && !acaoTemDano) continue;
      if (aj.soItemNome && !String(itemNome ?? "").toLowerCase().includes(String(aj.soItemNome).toLowerCase())) continue;
      const v = (Number(aj.valor) || 0) * (aj.multiplicarPeloRank ? Math.max(1, fonte.system.rankAtual || 1) : 1) * fator;
      if (!v) continue;
      delta += v;
      minimo = Math.max(minimo, (Number(aj.minimo) || 0) * fator);
      linhas.push(`${fonte.name} ${v > 0 ? "+" : ""}${v}${poderosa ? " (×2, Poderosa)" : ""}`);
    }
  }
  return { delta, minimo, linhas };
}

/** Custo depois de um ajuste { delta, minimo }: nunca abaixo do mínimo. */
export function naurenCustoComAjuste(custo, { delta = 0, minimo = 0 } = {}) {
  return Math.max(minimo, custo + delta);
}

/** Redução de custo de Estamina ("reduzCustoEstamina"): tira "quantidade" (aceita @rank), sem passar do mínimo. */
export function naurenQuantidadeDaReducao(quantidade, rank = 0) {
  return Math.max(0, Math.round(naurenAvaliarExpressaoSimples(String(quantidade || "0").replace(/@rank\b/gi, String(rank ?? 0))) || 0));
}
export function naurenCustoReduzido(custo, quantidade, minimo = 0) {
  return Math.max(Math.max(0, Math.round(Number(minimo) || 0)), custo - quantidade);
}

/** "Pagar o custo com outro recurso" ("pagarCustoCom"): base × multiplicador, arredondado para cima. */
export function naurenQuantidadePagaComOutroRecurso(base, multiplicador = "1") {
  const mult = Number(naurenAvaliarExpressaoSimples(String(multiplicador || "1"))) || 1;
  return Math.ceil(base * mult);
}

/** Estágios do mesmo medo (Amedrontado/Pânico/Pavor: +1/+2/+3): vale o MAIOR, não a soma. */
export function naurenMaiorAcrescimo(valores) {
  return (valores ?? []).reduce((t, v) => Math.max(t, v || 0), 0);
}

/** Preparação: Ações grátis na 1ª rodada = soma de (quantidade × rank) das Habilidades ativas. */
export function naurenAcoesGratisPrimeiraRodada(habilidades) {
  return (habilidades ?? []).reduce((soma, h) => soma + Number(h.quantidade) * Math.max(1, h.rank || 1), 0);
}

/** Tem Estamina e Mana para pagar? */
export function naurenRecursosSuficientes({ estamina = 0, mana = 0 }, { custoEstamina = 0, custoMana = 0 }) {
  return estamina >= custoEstamina && mana >= custoMana;
}

/* ---------------- Prioridade ---------------- */

// Indicador do livro (Cap. III, Habilidades Ativas).
export const NAUREN_PRIORIDADE_INDICADORES = {
  "": "Não informado",
  PI: "P/I — gera Prioridade para inimigo",
  PA: "P/A — gera Prioridade para aliado",
  NP: "N/P — não gera Prioridade"
};
export const NAUREN_PRIORIDADE_INDICADORES_ACAO = {
  "": "Igual ao item",
  PI: "P/I — gera Prioridade para inimigo",
  PA: "P/A — gera Prioridade para aliado",
  NP: "N/P — não gera Prioridade"
};
export const NAUREN_PRIORIDADE_SIGLA = { PI: "P/I", PA: "P/A", NP: "N/P" };
export const NAUREN_PRIORIDADE_QUEM_RECEBE = {
  "": "Padrão (P/I: alvos afetados • P/A: 1 à escolha)",
  alvosAfetados: "Alvos afetados (já marcados, confirmar no card)",
  escolha: "À escolha (botões no card)",
  noRaio: "Todos no raio (já marcados, confirmar no card)"
};
export const NAUREN_PRIORIDADE_DISPOSICAO = {
  "": "Padrão (P/A: aliados • P/I: inimigos)",
  aliados: "Aliados",
  inimigos: "Inimigos",
  todos: "Aliados e inimigos"
};
// Valores antigos (0.8.1 em teste) continuam válidos.
export const NAUREN_PRIORIDADE_QUEM_RECEBE_LEGADO = { aliadosEscolha: "escolha", aliadosNoRaio: "noRaio" };
export const NAUREN_PRIORIDADE_NOME_LADO = {
  aliados: ["aliado", "aliados"], inimigos: ["inimigo", "inimigos"], todos: ["personagem", "personagens"]
};

/**
 * Prioridade de uma Ação: indicador (Ação > item; sem indicador, ataque e arma geram P/I - livro), quem recebe
 * (padrão pelo indicador), lado, quantidade (fórmula com @rank) e raio. null quando o indicador não foi informado.
 */
export function naurenResolverPrioridade(item, acao, rank = 0) {
  const indicador = acao?.prioridadeIndicador || item?.system?.prioridadeIndicador || ((acao?.ehAtaque || item?.type === "arma") ? "PI" : "");
  if (!NAUREN_PRIORIDADE_SIGLA[indicador]) return null;
  const padrao = indicador === "PA" ? "escolha" : indicador === "PI" ? "alvosAfetados" : "";
  const bruto = (indicador !== "NP" && acao?.prioridadeQuemRecebe) || padrao;
  const quemRecebe = NAUREN_PRIORIDADE_QUEM_RECEBE_LEGADO[bruto] ?? bruto;
  const disposicao = acao?.prioridadeDisposicao || (indicador === "PI" ? "inimigos" : "aliados");
  const avaliar = texto => {
    const b = String(texto ?? "").replace(/@rank\b/gi, String(rank ?? 0)).trim();
    if (!b) return null;
    const n = naurenAvaliarExpressaoSimples(b);
    return Number.isFinite(n) ? n : Number(b);
  };
  return {
    indicador,
    sigla: NAUREN_PRIORIDADE_SIGLA[indicador],
    rotulo: NAUREN_PRIORIDADE_INDICADORES[indicador],
    quemRecebe,
    disposicao,
    nomeLado: NAUREN_PRIORIDADE_NOME_LADO[disposicao] ?? NAUREN_PRIORIDADE_NOME_LADO.aliados,
    quantidade: Math.max(1, Math.round(avaliar(acao?.prioridadeQuantidade) || 1)),
    raio: avaliar(acao?.prioridadeRaio)
  };
}

/**
 * Quantas Prioridades "de" já deu para "para" neste turno (limite do livro). Só contam as de apoio: não as tomadas,
 * não as P/I (geradas por ataque/efeito contra o personagem) e nunca a de um inimigo.
 */
export function naurenContarPrioridadesNoTurno(registro, deUuid, paraUuid, { rodada, turno }) {
  return (registro ?? []).filter(e => !e.tomadaDe && e.indicador !== "PI" && e.deUuid === deUuid && e.paraUuid === paraUuid
    && e.rodada === rodada && e.turno === turno
    && (e.deLado === undefined || e.paraLado === undefined || e.deLado === e.paraLado)).length;
}

/**
 * Operações do registro de Prioridades do combate. Recebe a lista (já copiada), devolve { lista, gravar, resultado }:
 *  - "registrar": acrescenta as entradas (com id, rodada e turno), guardando só as 300 últimas;
 *  - "tomar": a mais recente ainda não usada do turno, recebida por "paraUuid", passa para o ladrão;
 *  - "consumir" com "somenteRoubadaNoTurno": gasta uma tomada neste turno;
 *  - "consumir": gasta a mais antiga não usada de "paraUuid" (Bando: de qualquer lacaio do grupo).
 * "novoId()" gera ids. "gravar" diz se a lista mudou.
 */
export function naurenOperacaoRegistroPrioridade(lista, operacao, dados, { rodada, turno, novoId }) {
  if (operacao === "registrar") {
    for (const e of dados.entradas ?? []) lista.push({ ...e, id: novoId(), rodada, turno, usada: false });
    return { lista: lista.slice(-300), gravar: true, resultado: true };
  }
  if (operacao === "tomar") {
    const entrada = [...lista].reverse().find(e => e.paraUuid === dados.paraUuid && !e.usada && e.rodada === rodada && e.turno === turno);
    if (!entrada) return { lista, gravar: false, resultado: null };
    entrada.usada = true;
    entrada.usadaEm = `tomada por ${dados.ladraoNome}`;
    lista.push({ ...entrada, id: novoId(), paraUuid: dados.ladraoUuid, paraNome: dados.ladraoNome, usada: false, usadaEm: "", tomadaDe: entrada.paraNome });
    return { lista, gravar: true, resultado: { deNome: entrada.deNome, paraNome: entrada.paraNome } };
  }
  if (operacao === "consumir" && dados.somenteRoubadaNoTurno) {
    const entrada = lista.find(e => e.paraUuid === dados.paraUuid && !e.usada && e.tomadaDe && e.rodada === rodada && e.turno === turno);
    if (!entrada) return { lista, gravar: false, resultado: null };
    entrada.usada = true;
    entrada.usadaEm = dados.acaoNome ?? "";
    return { lista, gravar: true, resultado: { deNome: entrada.deNome, motivo: entrada.motivo, item: entrada.item, tomadaDe: entrada.tomadaDe } };
  }
  if (operacao === "consumir") {
    const entrada = lista.find(e => (e.paraUuid === dados.paraUuid || (dados.paraBando && e.paraBando === dados.paraBando)) && !e.usada);
    if (!entrada) return { lista, gravar: false, resultado: null };
    entrada.usada = true;
    entrada.usadaEm = dados.acaoNome ?? "";
    return { lista, gravar: true, resultado: { deNome: entrada.deNome, deUuid: entrada.deUuid ?? "", motivo: entrada.motivo, item: entrada.item, tomadaDe: entrada.tomadaDe ?? "" } };
  }
  return { lista, gravar: false, resultado: null };
}
