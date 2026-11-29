// Motor de regras (fase 6): custos e Prioridade. Compara com o código antigo (copiado abaixo, como estava até a
// 0.125.4) e confere casos do livro.
export default async function (t) {
  const m = await import("../../regras/custos.mjs");
  const { naurenAvaliarExpressaoSimples } = await import("../../regras/formulas.mjs");
  const fs = await import("node:fs");
  let seed = 5; const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % (b - a + 1)); };
  const pick = l => l[r(0, l.length - 1)];

  // ---- registro de Prioridades: antigo (com "combate" de mentira) x motor ----
  const velhoRegistro = (lista, operacao, dados, combate, novoId) => {
    let gravado = null;
    const setFlag = l => { gravado = l; };
    const run = () => {
      if (operacao === "registrar") { for (const e of dados.entradas ?? []) lista.push({ ...e, id: novoId(), rodada: combate.round, turno: combate.turn, usada: false }); setFlag(lista.slice(-300)); return true; }
      if (operacao === "tomar") {
        const entrada = [...lista].reverse().find(e => e.paraUuid === dados.paraUuid && !e.usada && e.rodada === combate.round && e.turno === combate.turn);
        if (!entrada) return null;
        entrada.usada = true; entrada.usadaEm = `tomada por ${dados.ladraoNome}`;
        lista.push({ ...entrada, id: novoId(), paraUuid: dados.ladraoUuid, paraNome: dados.ladraoNome, usada: false, usadaEm: "", tomadaDe: entrada.paraNome });
        setFlag(lista); return { deNome: entrada.deNome, paraNome: entrada.paraNome };
      }
      if (operacao === "consumir" && dados.somenteRoubadaNoTurno) {
        const entrada = lista.find(e => e.paraUuid === dados.paraUuid && !e.usada && e.tomadaDe && e.rodada === combate.round && e.turno === combate.turn);
        if (!entrada) return null;
        entrada.usada = true; entrada.usadaEm = dados.acaoNome ?? "";
        setFlag(lista); return { deNome: entrada.deNome, motivo: entrada.motivo, item: entrada.item, tomadaDe: entrada.tomadaDe };
      }
      if (operacao === "consumir") {
        const entrada = lista.find(e => (e.paraUuid === dados.paraUuid || (dados.paraBando && e.paraBando === dados.paraBando)) && !e.usada);
        if (!entrada) return null;
        entrada.usada = true; entrada.usadaEm = dados.acaoNome ?? "";
        setFlag(lista); return { deNome: entrada.deNome, deUuid: entrada.deUuid ?? "", motivo: entrada.motivo, item: entrada.item, tomadaDe: entrada.tomadaDe ?? "" };
      }
      return null;
    };
    const resultado = run();
    return { resultado, gravado };
  };
  const velhoContar = (lista, deUuid, paraUuid, combate) => lista.filter(e => !e.tomadaDe && e.indicador !== "PI" && e.deUuid === deUuid && e.paraUuid === paraUuid
    && e.rodada === combate.round && e.turno === combate.turn && (e.deLado === undefined || e.paraLado === undefined || e.deLado === e.paraLado)).length;
  const uu = ["A", "B", "C"];
  const entrada = () => ({ deUuid: pick(uu), paraUuid: pick(uu), deNome: "de", paraNome: pick(["pa", "pb"]), indicador: pick(["PA", "PI", undefined]), motivo: "m", item: "i",
    rodada: r(1, 2), turno: r(0, 1), usada: !!r(0, 2) && !r(0, 1), tomadaDe: pick(["", "", "X"]), paraBando: pick(["", "b1"]), deLado: pick([1, -1, undefined]), paraLado: pick([1, -1, undefined]) });
  let dif = 0;
  for (let i = 0; i < 3000; i++) {
    const base = Array.from({ length: r(0, 8) }, entrada);
    const combate = { round: r(1, 2), turn: r(0, 1) };
    const operacao = pick(["registrar", "tomar", "consumir", "consumir", "outra"]);
    const dados = { entradas: Array.from({ length: r(0, 2) }, entrada), paraUuid: pick(uu), ladraoUuid: "L", ladraoNome: "Ladino", acaoNome: "Golpe", somenteRoubadaNoTurno: !r(0, 3), paraBando: pick(["", "b1"]) };
    let n1 = 0, n2 = 0;
    const a = velhoRegistro(JSON.parse(JSON.stringify(base)), operacao, dados, combate, () => `id${++n1}`);
    const b = m.naurenOperacaoRegistroPrioridade(JSON.parse(JSON.stringify(base)), operacao, dados, { rodada: combate.round, turno: combate.turn, novoId: () => `id${++n2}` });
    if (JSON.stringify(a.resultado) !== JSON.stringify(b.resultado) || JSON.stringify(a.gravado) !== JSON.stringify(b.gravar ? b.lista : null)) dif++;
    const de = pick(uu), para = pick(uu);
    if (velhoContar(base, de, para, combate) !== m.naurenContarPrioridadesNoTurno(base, de, para, { rodada: combate.round, turno: combate.turn })) dif++;
  }
  t(dif === 0, `registro de Prioridades (registrar, tomar, consumir) e limite por turno: iguais a antes em 3000 casos${dif ? ` (${dif} diferentes)` : ""}`);

  // ---- ajuste de custo de Mana: antigo x motor ----
  const velhoAjuste = (itens, item, acao, poderosa) => {
    const fator = poderosa ? 2 : 1; let delta = 0, minimo = 0; const linhas = [];
    for (const fonte of itens) {
      const ativa = fonte.type === "habilidade" ? fonte.system.ativo !== false : fonte.type === "condicao" ? fonte.system.ativo !== false : fonte.type === "efeito" ? !!fonte.system.ativo : false;
      if (!ativa) continue;
      for (const aj of fonte.system.ajusteCustoMana ?? []) {
        if (aj.soMagiaComDano && !(acao?.danos ?? []).length) continue;
        if (aj.soItemNome && !String(item?.name ?? "").toLowerCase().includes(String(aj.soItemNome).toLowerCase())) continue;
        const v = (Number(aj.valor) || 0) * (aj.multiplicarPeloRank ? Math.max(1, fonte.system.rankAtual || 1) : 1) * fator;
        if (!v) continue;
        delta += v; minimo = Math.max(minimo, (Number(aj.minimo) || 0) * fator);
        linhas.push(`${fonte.name} ${v > 0 ? "+" : ""}${v}${poderosa ? " (×2, Poderosa)" : ""}`);
      }
    }
    return { delta, minimo, linhas };
  };
  let difA = 0;
  for (let i = 0; i < 2000; i++) {
    const itens = Array.from({ length: r(0, 4) }, (x, k) => ({ name: `F${k}`, type: pick(["habilidade", "condicao", "efeito", "arma"]), system: { ativo: pick([true, false, undefined]), rankAtual: r(0, 3),
      ajusteCustoMana: Array.from({ length: r(0, 2) }, () => ({ valor: pick([-1, -2, 1, "x", 0]), minimo: pick([0, 1, 2, undefined]), multiplicarPeloRank: !!r(0, 1), soMagiaComDano: !r(0, 2), soItemNome: pick(["", "", "bola"]) })) } }));
    const item = { name: pick(["Bola de Fogo", "Cura"]) }, acao = { danos: r(0, 1) ? [{}] : [] }, poderosa = !!r(0, 1);
    const a = velhoAjuste(itens, item, acao, poderosa), b = m.naurenAjusteCustoMana(itens, { itemNome: item.name, acaoTemDano: !!acao.danos.length, poderosa });
    if (JSON.stringify(a) !== JSON.stringify(b)) difA++;
  }
  t(difA === 0, `ajuste do custo de Mana das Magias: igual a antes em 2000 casos${difA ? ` (${difA} diferentes)` : ""}`);

  // ---- Prioridade de uma Ação: antigo x motor ----
  const SIGLA = { PI: "P/I", PA: "P/A", NP: "N/P" }, LEG = { aliadosEscolha: "escolha", aliadosNoRaio: "noRaio" };
  const LADO = { aliados: ["aliado", "aliados"], inimigos: ["inimigo", "inimigos"], todos: ["personagem", "personagens"] };
  const velhoPrio = (item, acao, rank = 0) => {
    const indicador = acao?.prioridadeIndicador || item?.system?.prioridadeIndicador || ((acao?.ehAtaque || item?.type === "arma") ? "PI" : "");
    if (!SIGLA[indicador]) return null;
    const padrao = indicador === "PA" ? "escolha" : indicador === "PI" ? "alvosAfetados" : "";
    const bruto = (indicador !== "NP" && acao?.prioridadeQuemRecebe) || padrao;
    const disposicao = acao?.prioridadeDisposicao || (indicador === "PI" ? "inimigos" : "aliados");
    const avaliar = texto => { const b = String(texto ?? "").replace(/@rank\b/gi, String(rank ?? 0)).trim(); if (!b) return null; const n = naurenAvaliarExpressaoSimples(b); return Number.isFinite(n) ? n : Number(b); };
    return { indicador, sigla: SIGLA[indicador], quemRecebe: LEG[bruto] ?? bruto, disposicao, nomeLado: LADO[disposicao] ?? LADO.aliados, quantidade: Math.max(1, Math.round(avaliar(acao?.prioridadeQuantidade) || 1)), raio: avaliar(acao?.prioridadeRaio) };
  };
  let difP = 0;
  for (let i = 0; i < 2000; i++) {
    const item = { type: pick(["arma", "habilidade", "magia"]), system: { prioridadeIndicador: pick(["", "PA", "NP", "PI", "XX"]) } };
    const acao = { prioridadeIndicador: pick(["", "", "PA", "PI", "NP"]), ehAtaque: !!r(0, 1), prioridadeQuemRecebe: pick(["", "escolha", "noRaio", "aliadosEscolha", "aliadosNoRaio"]),
      prioridadeDisposicao: pick(["", "aliados", "todos", "x"]), prioridadeQuantidade: pick(["", "2", "@rank", "1+@rank", "abc"]), prioridadeRaio: pick(["", "6", "@rank*3"]) };
    const rank = r(0, 3);
    let a, b;
    try { a = velhoPrio(item, acao, rank); } catch (err) { a = "ERRO"; }
    try { b = m.naurenResolverPrioridade(item, acao, rank); if (b) { delete b.rotulo; } } catch (err) { b = "ERRO"; }
    if (JSON.stringify(a) !== JSON.stringify(b)) difP++;
  }
  t(difP === 0, `Prioridade de uma Ação (indicador, quem recebe, lado, quantidade, raio): igual a antes em 2000 casos${difP ? ` (${difP} diferentes)` : ""}`);

  // ---- casos ----
  t(m.naurenResolverPrioridade({ type: "arma", system: {} }, {}).sigla === "P/I" && m.naurenResolverPrioridade({ type: "habilidade", system: {} }, {}) === null, "livro: arma/ataque sem indicador gera P/I; habilidade sem indicador não mostra");
  t(m.naurenCustoReduzido(3, 2, 1) === 1 && m.naurenCustoReduzido(3, 5) === 0 && m.naurenQuantidadeDaReducao("@rank", 2) === 2, "redução de custo: nunca abaixo do mínimo (nem de 0); aceita @rank");
  t(m.naurenQuantidadePagaComOutroRecurso(3, "0.5") === 2 && m.naurenQuantidadePagaComOutroRecurso(3) === 3, "pagar com outro recurso: base × multiplicador, para cima");
  t(m.naurenMaiorAcrescimo([1, 3, 2]) === 3 && m.naurenMaiorAcrescimo([]) === 0, "Amedrontado/Pânico/Pavor: vale o maior acréscimo, não a soma");
  t(m.naurenAcoesGratisPrimeiraRodada([{ quantidade: 1, rank: 2 }, { quantidade: "1", rank: 0 }]) === 3, "Preparação: Ações grátis = quantidade × rank (mínimo 1)");
  t(m.naurenRecursosSuficientes({ estamina: 2, mana: 0 }, { custoEstamina: 2 }) && !m.naurenRecursosSuficientes({ estamina: 1, mana: 5 }, { custoEstamina: 2 }), "recursos suficientes");
  t(m.naurenCustoComAjuste(2, { delta: -3, minimo: 1 }) === 1, "custo de Mana ajustado nunca abaixo do mínimo");

  const prio = fs.readFileSync(new URL("../../modulos/prioridades.mjs", import.meta.url), "utf8");
  const principal = fs.readFileSync(new URL("../../nauren.mjs", import.meta.url), "utf8");
  t(!/entrada\.usadaEm = `tomada por/.test(prio) && !/const NAUREN_PRIORIDADE_SIGLA = /.test(principal), "registro e indicadores de Prioridade só existem no motor");
}
