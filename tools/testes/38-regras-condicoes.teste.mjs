// Motor de regras (fase 5): Condições. Compara a decisão de duração com a conta antiga (copiada abaixo, como estava
// em relogio-condicoes.mjs até a 0.125.3) em milhares de situações de combate, e confere acúmulos, limiares,
// evolução e imunidade com casos do livro.
export default async function (t) {
  const m = await import("../../regras/condicoes.mjs");
  const fs = await import("node:fs");

  // ---- conta antiga (desconta? e o que grava) ----
  const MODOS = { rodadas: 1, turnosPortador: 1, turnosQualquer: 1, cena: 1 };
  const velhoModo = sys => (sys?.duracaoModo && MODOS[sys.duracaoModo]) ? sys.duracaoModo : (sys?.duracaoPorTurno ? "turnosQualquer" : "rodadas");
  const velho = (sys, momento, combate, ctx) => {
    const rodada = combate?.round ?? 0;
    const iniciativaAtual = combate?.combatants?.get?.(ctx.combatenteAtualId)?.initiative;
    const modo = velhoModo(sys);
    if (modo === "cena") return "nada";
    let desconta = false;
    if (modo === "turnosQualquer") desconta = momento === "inicioTurnoQualquer";
    else if (modo === "turnosPortador") desconta = momento === "inicioTurnoPortador";
    else {
      const doMesmoCombate = !!sys.duracaoAncoraCombatenteId && !!combate && sys.duracaoAncoraCombateId === combate.id;
      const ultima = sys.duracaoUltimaRodada ?? 0;
      if (doMesmoCombate && combate.combatants.has(sys.duracaoAncoraCombatenteId)) {
        desconta = momento === "inicioTurnoQualquer" && ctx.combatenteAtualId === sys.duracaoAncoraCombatenteId && (sys.duracaoUltimaRodada ?? 0) < rodada;
      } else if (doMesmoCombate && Number.isFinite(sys.duracaoAncoraIniciativa)) {
        if (momento === "inicioTurnoQualquer") desconta = ultima < rodada && Number.isFinite(iniciativaAtual) && iniciativaAtual < sys.duracaoAncoraIniciativa;
        else if (momento === "inicioRodada") desconta = ultima < rodada - 1;
      } else desconta = momento === "inicioRodada";
    }
    if (!desconta) return "nada";
    const restante = (sys.duracaoRestante || sys.duracaoRodadas) - 1;
    if (restante <= 0) return "expira";
    const upd = { "system.duracaoRestante": restante };
    if (modo === "rodadas") upd["system.duracaoUltimaRodada"] = momento === "inicioRodada" ? rodada - 1 : rodada;
    return JSON.stringify(upd);
  };
  // ---- mesma situação pelo motor (do jeito que relogio-condicoes.mjs chama) ----
  const novo = (sys, momento, combate, ctx) => {
    const rodada = combate?.round ?? 0;
    const iniciativaAtual = combate?.combatants?.get?.(ctx.combatenteAtualId)?.initiative;
    const desconta = m.naurenDuracaoDesconta(sys, momento, { haCombate: !!combate, combateId: combate?.id, rodada, combatenteAtualId: ctx.combatenteAtualId, iniciativaAtual,
      ancoraNoCombate: !!combate && !!sys.duracaoAncoraCombatenteId && !!combate.combatants?.has?.(sys.duracaoAncoraCombatenteId) });
    if (!desconta) return "nada";
    const r = m.naurenDuracaoAposDesconto(sys, momento, rodada);
    return r.expira ? "expira" : JSON.stringify(r.atualizacao);
  };

  let seed = 11; const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % (b - a + 1)); };
  const pick = l => l[r(0, l.length - 1)];
  const momentos = ["inicioRodada", "fimRodada", "inicioTurnoQualquer", "fimTurnoQualquer", "inicioTurnoPortador", "fimTurnoPortador"];
  let dif = 0; const ex = [];
  for (let i = 0; i < 6000; i++) {
    const ids = ["A", "B", "C"];
    const mapa = new Map(ids.filter(() => r(0, 3)).map((id, k) => [id, { initiative: pick([20 - k * 5, null, 7.5]) }]));
    const combate = r(0, 5) ? { id: pick(["c1", "c2"]), round: r(0, 6), combatants: { has: id => mapa.has(id), get: id => mapa.get(id) } } : null;
    const sys = {
      duracaoModo: pick(["rodadas", "turnosPortador", "turnosQualquer", "cena", "", undefined, "outro"]), duracaoPorTurno: !!r(0, 1),
      duracaoRodadas: r(0, 4), duracaoRestante: pick([0, 1, 2, 3, undefined]),
      duracaoAncoraCombatenteId: pick(["A", "B", "Z", ""]), duracaoAncoraCombateId: pick(["c1", "c2", ""]),
      duracaoAncoraIniciativa: pick([15, 10, null, undefined]), duracaoUltimaRodada: pick([0, 1, 2, 3, 4, undefined])
    };
    const ctx = { combatenteAtualId: pick(["A", "B", "C", undefined]) };
    const momento = pick(momentos);
    const a = velho(sys, momento, combate, ctx), b = novo(sys, momento, combate, ctx);
    if (a !== b) { dif++; if (ex.length < 3) ex.push(`${JSON.stringify(sys)} ${momento}: antes ${a}, agora ${b}`); }
  }
  t(dif === 0, `duração das Condições: mesma decisão que antes em 6000 situações${dif ? ` (${ex.join(" | ")})` : ""}`);

  // ---- casos ----
  t(m.naurenModoDuracaoCondicao({ duracaoPorTurno: true }) === "turnosQualquer" && m.naurenModoDuracaoCondicao({}) === "rodadas", "fichas antigas: \"por turno\" = turnos de qualquer um; padrão = rodadas");
  t(m.naurenMomentoDoEfeitoPeriodico({ porTurno: true }) === "inicioTurnoQualquer" && m.naurenMomentoDoEfeitoPeriodico({}, true) === "inicioTurnoQualquer" && m.naurenMomentoDoEfeitoPeriodico({ quando: "fimRodada" }) === "fimRodada" && m.naurenMomentoDoEfeitoPeriodico({}) === "inicioRodada",
    "momento do efeito periódico (o escolhido; \"por turno\"; veneno Ofídico por turno; padrão início da rodada)");
  t(!m.naurenDuracaoDesconta({ duracaoModo: "cena" }, "inicioRodada", {}), "\"até o fim do combate\" não desconta");
  const anc = { duracaoModo: "rodadas", duracaoAncoraCombatenteId: "A", duracaoAncoraCombateId: "c1", duracaoUltimaRodada: 2 };
  t(!m.naurenDuracaoDesconta(anc, "inicioTurnoQualquer", { haCombate: true, combateId: "c1", rodada: 2, combatenteAtualId: "A", ancoraNoCombate: true })
    && m.naurenDuracaoDesconta(anc, "inicioTurnoQualquer", { haCombate: true, combateId: "c1", rodada: 3, combatenteAtualId: "A", ancoraNoCombate: true }),
    "rodadas: aplicada na rodada 2, desconta no turno de quem aplicou na rodada 3 (não na mesma rodada)");
  t(m.naurenDuracaoAposDesconto({ duracaoRodadas: 1 }, "inicioRodada", 3).expira && m.naurenDuracaoAposDesconto({ duracaoRodadas: 3, duracaoRestante: 2, duracaoModo: "turnosQualquer" }, "inicioTurnoQualquer", 3).atualizacao["system.duracaoRestante"] === 1,
    "a última rodada expira; senão desconta 1");
  t(m.naurenAcumulosSomados(4, 3, 5) === 5 && m.naurenAcumulosSomados(4, 3, 0) === 7 && m.naurenAcumulosAjustados(1, -1, 5) === 1 && m.naurenAcumulosAjustados(5, 1, 5) === 5,
    "acúmulos: nunca passam do máximo (padrão 99); o −/+ da ficha fica entre 1 e o máximo");
  t(m.naurenCruzouLimiar(9, 10, 10) && !m.naurenCruzouLimiar(10, 11, 10) && !m.naurenCruzouLimiar(3, 9, 0), "limiar só dispara na passagem (Bomba Cronometrada: 9 → 10)");
  const d1 = m.naurenDivisaoPorLimiar(12, 5), d2 = m.naurenDivisaoPorLimiar(10, 5);
  t(d1.vezes === 2 && d1.resto === 2 && d2.vezes === 2 && d2.resto === 0, "evolução por limiar: 12 Sangramento (limiar 5) = 2 Hemorragia e sobram 2; 10 = 2 e a etapa sai");
  t(m.naurenAtingiuLimiarDeEvolucao({ acumulativel: true, evolutiva: true, limiarAcumulos: 5, proximaEvolucaoUuid: "x", acumulos: 5 }) && !m.naurenAtingiuLimiarDeEvolucao({ acumulativel: true, evolutiva: true, limiarAcumulos: 5, proximaEvolucaoUuid: "", acumulos: 9 }),
    "evolui no limiar, se tiver próxima etapa");
  t(m.naurenReaplicacaoDeCondicao({ evolutiva: true, proximaEvolucaoUuid: "x" }) === "evoluir" && m.naurenReaplicacaoDeCondicao({ evolutiva: true, acumulativel: true, proximaEvolucaoUuid: "x" }) === "acumular" && m.naurenReaplicacaoDeCondicao({}) === "renovar",
    "reaplicar: Amedrontado evolui (Pânico); Sangramento acumula; as demais renovam");
  const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const base = { alvoNome: "atordoado", alvoUuid: "Compendium.x.Item.1", normalizar: norm, documentoDoUuid: u => (u === "Item.2" ? { name: "Atordoado" } : null) };
  t(m.naurenImunidadeBate("Atordoado", base) && m.naurenImunidadeBate("self:ATORDOADO", base) && m.naurenImunidadeBate("Compendium.x.Item.1", base) && m.naurenImunidadeBate("Item.2", base)
    && !m.naurenImunidadeBate("Item.3", base) && !m.naurenImunidadeBate("", base) && !m.naurenImunidadeBate("Caído", base), "imunidade: por nome, \"self:\", UUID exato ou UUID de um documento com o mesmo nome");

  const relogio = fs.readFileSync(new URL("../../modulos/relogio-condicoes.mjs", import.meta.url), "utf8");
  t(!/const NAUREN_MODOS_DURACAO = /.test(relogio) && !/doMesmoCombate/.test(relogio), "o relógio usa as decisões do motor (sem cópia própria)");
}
