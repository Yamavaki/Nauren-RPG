// Motor de regras — cálculo da ficha (Atributos, Meta-atributos, recursos, Defesa, Movimento, Facilidade/Dificuldade...).
// Só contas: nada do Foundry aqui. Quem lê os itens do Ator e decide a ORDEM das fontes é o
// NaurenActor#prepareDerivedData (nauren.mjs); este arquivo soma, trava ("=") e fecha os totais.

/** Os campos que tanto o Bônus Manual quanto Efeito/Condição/Pigmento podem preencher. */
export const NAUREN_CAMPOS_TOTAIS = Object.freeze([
  "ataque", "defesa", "bloqueio", "esquiva", "pontosSubclasse", "movimento",
  "forca", "agilidade", "estamina", "inteligencia", "destino",
  "espirito", "poderAtaque", "poderMagia", "vitalidade",
  "vida", "mana", "estaminaCombate", "dadosDestino", "estresse", "critMin", "critFailMax", "limiarDeflexao", "reducaoDano", "reducaoDanoAtaque", "reducaoDanoPercentual", "alcanceBonus",
  "perjurioLimiar", "gracaLimiar", "vidaBonusPorNivel", "danoRecebido", "curaRecebidaPercentual", "limiteOfensivo", "categoria"
]);
export const NAUREN_ATRIBUTOS_BASE = Object.freeze(["forca", "agilidade", "estamina", "inteligencia", "destino"]);

/** Um acumulador zerado (todos os campos em 0). */
export function naurenTotaisVazios() {
  return Object.fromEntries(NAUREN_CAMPOS_TOTAIS.map(c => [c, 0]));
}

/** "vantagem" soma 1, "desvantagem" tira 1; outro texto não conta. */
export function naurenDeltaVantagem(valor) {
  const v = String(valor ?? "").trim().toLowerCase();
  return v === "vantagem" ? 1 : v === "desvantagem" ? -1 : 0;
}
/** Contador → modo da rolagem: positivo = Facilidade, negativo = Dificuldade, zero = normal (as duas se anulam). */
export function naurenModoVantagem(n) {
  return n > 0 ? "vantagem" : n < 0 ? "desvantagem" : "normal";
}
/** A fórmula já usa @acumulos? Então ela mesma conta os acúmulos e o fator da Condição não multiplica de novo. */
export function naurenFormulaUsaAcumulos(valor) {
  return /@acumulos\b/i.test(String(valor ?? ""));
}

/**
 * Acumulador de bônus da ficha. "interpretar(valorBruto, itemFonte)" devolve { tipo: "somar"|"fixar", valor } ou null
 * (é o naurenInterpretarModificador, que resolve os @tokens do Ator). "resolverPorRank(lista, rank, campo)" escolhe
 * o valor da tabela "Por Rank".
 *
 * - total: bônus temporários (Efeito, Opções, Armadura, Condição) — aparecem como "+X = Y" na ficha.
 * - totalPigmento: mesma forma, só Pigmento — permanente, entra "dentro" do número principal.
 * - fixados / fixadosOrigem: campos travados com "=" (o último que fixar vence; a ordem das fontes decide).
 *   Uma trava de Condição não é sobrescrita por uma trava da ficha.
 * - somaCondicoes: o que as Condições somam vale POR CIMA da trava "=" (ex.: Estatísticas Originais trava a
 *   Defesa, Fragmentado ainda tira 1).
 * - detalhes: por campo, a lista { origem, valor } do tooltip.
 * - dano/cura: bônus e dados extras (não são "stat" da ficha; usados na hora de rolar).
 * - vantagens / fontesVantagem: contadores de Facilidade/Dificuldade por tipo de rolagem e de onde vieram.
 * - porTipoItem: buckets paralelos para modificadores "só com Magia/Arma/Habilidade" (Terra Mágica).
 */
export function naurenCriarAcumulador({ interpretar, resolverPorRank }) {
  const porTipoVazio = () => ({ danoBonus: 0, danoDados: [], curaBonus: 0, curaDados: [], vantagemAtaque: 0 });
  const acc = {
    total: naurenTotaisVazios(),
    totalPigmento: naurenTotaisVazios(),
    fixados: {}, fixadosOrigem: {}, somaCondicoes: {}, fixadoPorCondicao: {}, detalhes: {},
    danoBonusTotal: 0, danoDados: [], curaBonusTotal: 0, curaDados: [], ataqueDados: [],
    vantagens: {}, fontesVantagem: {},
    porTipoItem: { magia: porTipoVazio(), arma: porTipoVazio(), habilidade: porTipoVazio() }
  };

  acc.registrarDetalhe = (campo, origem, valor) => {
    if (!valor) return;
    acc.detalhes[campo] = acc.detalhes[campo] ?? [];
    acc.detalhes[campo].push({ origem, valor });
  };

  /**
   * Aplica UM campo: soma em "alvoTotal" (× multiplicador, o "por acúmulo" da Condição) e anota no tooltip, ou trava
   * com "=". "itemFonte" é de onde @rank/@acumulos resolvem; "origem" é o nome no tooltip; "restringirTipo"
   * ("magia"/"arma"/"habilidade") desvia para o bucket daquele tipo de item.
   */
  acc.aplicarCampo = (alvoTotal, campo, valorBruto, multiplicador, itemFonte, origem, restringirTipo = "") => {
    const bucketTipo = restringirTipo ? acc.porTipoItem[restringirTipo] : null;
    // Facilidade/Dificuldade: o valor é texto. Só "vantagemAtaque" tem versão por tipo de item.
    if (campo.startsWith("vantagem")) {
      const delta = naurenDeltaVantagem(valorBruto);
      if (!delta) return;
      if (bucketTipo && campo === "vantagemAtaque") bucketTipo.vantagemAtaque += delta;
      else acc.vantagens[campo] = (acc.vantagens[campo] ?? 0) + delta;
      const chaveFonte = bucketTipo && campo === "vantagemAtaque" ? `vantagemAtaque:${restringirTipo}` : campo;
      (acc.fontesVantagem[chaveFonte] ??= []).push({ origem: origem || "?", delta });
      return;
    }
    // Dados extras são texto de fórmula ("1d10"), concatenados na rolagem.
    if (campo === "danoDado") {
      const texto = String(valorBruto ?? "").trim();
      if (texto) (bucketTipo ? bucketTipo.danoDados : acc.danoDados).push(texto);
      return;
    }
    if (campo === "curaDado") {
      const texto = String(valorBruto ?? "").trim();
      if (texto) (bucketTipo ? bucketTipo.curaDados : acc.curaDados).push(texto);
      return;
    }
    // Rolado na hora do Contra-Ataque, não é um stat da ficha.
    if (campo === "contraAtaque") return;
    if (campo === "ataqueDado") { // sem versão por tipo de item
      const texto = String(valorBruto ?? "").trim();
      if (texto) acc.ataqueDados.push(texto);
      return;
    }
    const mod = interpretar(valorBruto, itemFonte);
    if (!mod) return;
    // Bônus de Dano/Cura: sempre somam (não travam).
    if (campo === "danoBonus" || campo === "curaBonus") {
      const valorFinal = mod.valor * multiplicador;
      if (campo === "danoBonus") { if (bucketTipo) bucketTipo.danoBonus += valorFinal; else acc.danoBonusTotal += valorFinal; }
      else { if (bucketTipo) bucketTipo.curaBonus += valorFinal; else acc.curaBonusTotal += valorFinal; }
      acc.registrarDetalhe(campo, origem, valorFinal);
      return;
    }
    if (!(campo in alvoTotal)) return; // campo desconhecido - ignora
    const deCondicao = itemFonte?.type === "condicao";
    if (mod.tipo === "fixar") {
      if (acc.fixadoPorCondicao[campo] && !deCondicao) return; // trava da ficha não sobrescreve a de uma Condição
      acc.fixados[campo] = mod.valor;
      acc.fixadosOrigem[campo] = origem;
      if (deCondicao) acc.fixadoPorCondicao[campo] = true;
    } else {
      const valorFinal = mod.valor * multiplicador;
      alvoTotal[campo] += valorFinal;
      acc.registrarDetalhe(campo, origem, valorFinal);
      if (deCondicao) acc.somaCondicoes[campo] = (acc.somaCondicoes[campo] ?? 0) + valorFinal;
    }
  };

  /** Lista de modificadores (cada linha com campo, valor e tabela "Por Rank" própria). */
  acc.somarModificadores = (lista, alvoTotal, multiplicador, itemFonte, origem) => {
    if (!lista) return;
    for (const mod of lista) {
      const valorPorRank = resolverPorRank(mod.porRank, itemFonte?.system?.rankAtual, "valor");
      const valorFinal = valorPorRank ?? mod.valor;
      // "-@acumulos" já conta os acúmulos; "-1" sozinho é que multiplica pelo fator (3 acúmulos = -3).
      const multiplicadorReal = naurenFormulaUsaAcumulos(valorFinal) ? 1 : multiplicador;
      acc.aplicarCampo(alvoTotal, mod.campo, valorFinal, multiplicadorReal, itemFonte, origem, mod.restringirTipoItem || "");
    }
  };

  /** "campos": a lista de modificadores (Efeito/Condição) ou a grade fixa antiga (Bônus Manual, Pigmento). */
  acc.somar = (campos, alvoTotal = acc.total, multiplicador = 1, itemFonte = null, origem = "") => {
    if (!campos) return;
    if (campos.modificadores) {
      acc.somarModificadores(campos.modificadores, alvoTotal, multiplicador, itemFonte, origem);
    } else {
      for (const chave in alvoTotal) acc.aplicarCampo(alvoTotal, chave, campos[chave], multiplicador, itemFonte, origem);
    }
    // Nas Opções estes dois são TEXTO ("2", "+2", "@destino"): passam pelo interpretar como os outros campos
    // (0.126.2: somados crus, viravam texto colado). Sem multiplicador: o campo fixo do item nunca contou acúmulos.
    acc.aplicarCampo(alvoTotal, "danoBonus", campos.danoBonus, 1, itemFonte, origem);
    acc.aplicarCampo(alvoTotal, "curaBonus", campos.curaBonus, 1, itemFonte, origem);
    if (campos.danoDado) acc.danoDados.push(campos.danoDado);
    if (campos.curaDado) acc.curaDados.push(campos.curaDado);
    if (campos.ataqueDado) acc.ataqueDados.push(campos.ataqueDado);
  };

  return acc;
}

/** Fator de acúmulo de um Efeito/Condição: acumulável conta os acúmulos (mínimo 1). */
export function naurenFatorAcumulos(system) {
  return system?.acumulativel ? Math.max(1, system.acumulos || 1) : 1;
}

/** Estilo das Marés: as Guardas perdem as penalidades (modificadores que começam com "-"). */
export function naurenSemPenalidades(modificadores) {
  return (modificadores ?? []).filter(m => !/^\s*-/.test(String(m.valor ?? "")));
}

/**
 * Itens do mesmo projeto (duas Armas de Inventor) ou Itens Pigmentados (Torre, "magico") não somam a mesma passiva:
 * por campo vale só a maior. Recebe os grupos de itens (cada grupo = mesmo projeto) e a lista de pigmentados, e
 * devolve Map(itemId → Set de campos que aquele item PODE somar). Item fora do Map soma tudo.
 * Nos pigmentados, os 5 atributos continuam somando, e o critMin vale o MENOR (crítico mais cedo).
 */
export function naurenCamposQueAcumulam(gruposDoMesmoProjeto, pigmentados) {
  const permitido = new Map();
  if (pigmentados.length > 1) {
    const ATRS_SOMAM = new Set(NAUREN_ATRIBUTOS_BASE);
    const melhor = new Map();
    for (const it of pigmentados) for (const v of it.system.efeitosVinculados) for (const mod of v.modificadores ?? []) {
      if (ATRS_SOMAM.has(mod.campo)) continue;
      const n = Number(String(mod.valor).replace(/^\+/, ""));
      const atual = melhor.get(mod.campo);
      const melhorQue = (x, y) => mod.campo === "critMin" ? x < y : x > y;
      if (!atual || (Number.isFinite(n) && melhorQue(n, atual.n))) melhor.set(mod.campo, { id: it.id, n: Number.isFinite(n) ? n : (mod.campo === "critMin" ? Infinity : -Infinity) });
    }
    for (const it of pigmentados) permitido.set(it.id, new Set([...ATRS_SOMAM, ...[...melhor].filter(([, m]) => m.id === it.id).map(([c]) => c)]));
  }
  for (const lista of gruposDoMesmoProjeto) {
    if (lista.length < 2) continue;
    const melhor = new Map();
    for (const it of lista) for (const v of it.system.efeitosVinculados) for (const mod of v.modificadores ?? []) {
      const n = Number(String(mod.valor).replace(/^\+/, ""));
      const atual = melhor.get(mod.campo);
      if (!atual || (Number.isFinite(n) && n > atual.n)) melhor.set(mod.campo, { id: it.id, n: Number.isFinite(n) ? n : -Infinity });
    }
    for (const it of lista) permitido.set(it.id, new Set([...melhor].filter(([, m]) => m.id === it.id).map(([c]) => c)));
  }
  return permitido;
}

/** Valor de um atributo antes da trava de Condição: fixado, ou base + temporário + Pigmento. */
function valorAtributo(atributos, acc, nome) {
  return acc.fixados[nome] ?? (atributos[nome].value + acc.total[nome] + acc.totalPigmento[nome]);
}

/**
 * Pigmento Roxo ("+N no menor atributo"): soma no menor atributo (desempate na ordem do manual: Força, Agilidade,
 * Estamina, Inteligência, Destino). Se o menor estiver travado com "=", não soma nada.
 */
export function naurenAplicarBonusMenorAtributo(acc, atributos, bonus) {
  if (bonus === 0) return;
  const candidatos = NAUREN_ATRIBUTOS_BASE.map(n => [n, valorAtributo(atributos, acc, n)]);
  let menor = candidatos[0];
  for (const c of candidatos) if (c[1] < menor[1]) menor = c;
  if (acc.fixados[menor[0]] === undefined) {
    acc.totalPigmento[menor[0]] += bonus;
    acc.registrarDetalhe(menor[0], "Pigmento Roxo (menor atributo)", bonus);
  }
}

/**
 * Condição com "não vale contra quem aplicou" (Provocado): o que ela muda em Facilidade, Ataque e Dano, para a
 * rolagem desfazer quando o alvo é o conjurador. Devolve null se não muda nada.
 */
export function naurenCompensacaoExcetoOrigem({ nome, conjuradorUuid, modificadores, rankAtual, fator }, { interpretar, resolverPorRank }) {
  const comp = { nome, conjuradorUuid, vantagemAtaque: 0, ataque: 0, danoBonus: 0 };
  for (const mod of modificadores ?? []) {
    const v = resolverPorRank(mod.porRank, rankAtual, "valor") ?? mod.valor;
    if (mod.campo === "vantagemAtaque") {
      comp.vantagemAtaque += naurenDeltaVantagem(v);
    } else if (mod.campo === "ataque" || mod.campo === "danoBonus") {
      const m = interpretar(v);
      if (m && m.tipo !== "fixar") comp[mod.campo] += m.valor * (naurenFormulaUsaAcumulos(v) ? 1 : fator);
    }
  }
  return (comp.vantagemAtaque || comp.ataque || comp.danoBonus) ? comp : null;
}

/** Estresse: cada ponto ATUAL tira 1 de Ataque, Defesa, Dano e Movimento (e fura a trava "=", como uma Condição). */
export function naurenAplicarPenalidadeEstresse(acc, estresseAtual) {
  if (!(estresseAtual > 0)) return;
  acc.total.ataque -= estresseAtual;
  acc.total.defesa -= estresseAtual;
  acc.total.movimento -= estresseAtual;
  acc.danoBonusTotal -= estresseAtual;
  acc.registrarDetalhe("danoBonus", "Penalidade de Estresse", -estresseAtual);
  acc.registrarDetalhe("ataque", "Penalidade de Estresse", -estresseAtual);
  acc.registrarDetalhe("defesa", "Penalidade de Estresse", -estresseAtual);
  acc.registrarDetalhe("movimento", "Penalidade de Estresse", -estresseAtual);
  for (const c of ["ataque", "defesa", "movimento"]) acc.somaCondicoes[c] = (acc.somaCondicoes[c] ?? 0) - estresseAtual;
}

/**
 * Bônus Manual (aba Opções) é a palavra final do Mestre (0.125.12). Ele já soma no começo, mas uma trava "=" de um
 * item (ex.: "Estatísticas Originais (Codex)" travando o Poder de Ataque) passava por cima e o ajuste manual "não
 * fazia nada". Agora, no fim:
 *  - "=N" no Bônus Manual trava o campo em N, vencendo qualquer item ou Condição;
 *  - "+N"/"-N" num campo travado por item soma por cima da trava (como as Condições).
 */
export function naurenAplicarBonusManualPorCima(acc, bonus, interpretar) {
  if (!bonus) return;
  for (const campo of Object.keys(acc.total)) {
    const mod = interpretar(bonus[campo]);
    if (!mod) continue;
    if (mod.tipo === "fixar") {
      acc.fixados[campo] = mod.valor;
      acc.fixadosOrigem[campo] = "Bônus Manual (Opções)";
      acc.fixadoPorCondicao[campo] = false;
    } else if (acc.fixados[campo] !== undefined && acc.fixadosOrigem[campo] !== "Bônus Manual (Opções)") {
      acc.somaManual = acc.somaManual ?? {};
      acc.somaManual[campo] = (acc.somaManual[campo] ?? 0) + mod.valor;
    }
  }
}

/** Condições (e Estresse) — e o Bônus Manual — por cima das travas "=": soma no valor travado e explica no tooltip. */
export function naurenSomarCondicoesNasTravas(acc) {
  for (const campo of Object.keys(acc.fixados)) {
    const extra = acc.somaCondicoes[campo] ?? 0;
    if (extra) { acc.fixados[campo] += extra; acc.fixadosOrigem[campo] = `${acc.fixadosOrigem[campo] || "?"} (com Condições ${extra > 0 ? "+" : ""}${extra})`; }
    const manual = acc.somaManual?.[campo] ?? 0;
    if (manual) { acc.fixados[campo] += manual; acc.fixadosOrigem[campo] = `${acc.fixadosOrigem[campo] || "?"} (Bônus Manual ${manual > 0 ? "+" : ""}${manual})`; }
  }
}

/** Os 5 atributos TOTAIS (base + bônus + Pigmento, ou o valor travado). */
export function naurenAtributosTotais(atributos, acc) {
  return Object.fromEntries(NAUREN_ATRIBUTOS_BASE.map(n => [n, valorAtributo(atributos, acc, n)]));
}

/** Meta-atributos a partir dos atributos totais (livro): Espírito, Vitalidade, Poder de Magia e de Ataque. */
export function naurenMetaAtributos(t, acc) {
  const { fixados: f, total, totalPigmento: p } = acc;
  return {
    espirito: f.espirito ?? (t.inteligencia + t.destino + total.espirito + p.espirito),
    vitalidade: f.vitalidade ?? (Math.floor((t.forca + t.estamina) / 2) + total.vitalidade + p.vitalidade),
    poderMagia: f.poderMagia ?? (Math.floor((t.inteligencia + t.estamina) / 2) + total.poderMagia + p.poderMagia),
    poderAtaque: f.poderAtaque ?? (Math.floor((Math.max(t.forca, t.agilidade) + t.estamina) / 2) + total.poderAtaque + p.poderAtaque)
  };
}

/** Máximo de um recurso: o travado, ou a base + bônus + Pigmento. */
export function naurenMaximoDoRecurso(acc, campo, base) {
  return acc.fixados[campo] ?? (base + acc.total[campo] + acc.totalPigmento[campo]);
}

/**
 * Vida base pelo modo da ficha: só Vitalidade, Vitalidade × Nível (padrão), Vitalidade × Categoria × Nível, ou
 * fórmula própria. A Vitalidade já recebe o "+N de Vida por nível" e nunca fica abaixo de 1.
 * "resolverToken" troca os @tokens que sobrarem; "avaliar" faz a conta (e lança erro se não entender).
 */
export function naurenVidaBase(sys, { resolverToken = () => 0, avaliar, aoFalhar = () => {} } = {}) {
  const bonusPorNivel = Number.isFinite(sys.vidaBonusPorNivelTotal) ? sys.vidaBonusPorNivelTotal : 0;
  const vitalidadeBase = Number.isFinite(sys.vitalidade?.max) ? sys.vitalidade.max : 0;
  const vitalidade = Math.max(1, vitalidadeBase + bonusPorNivel);
  const nivel = sys.nivel || 1;
  const categoria = sys.categoriaMonstro || 1;
  switch (sys.calculoVida) {
    case "vitalidade": return vitalidade;
    case "categoria": return vitalidade * categoria * nivel;
    case "customizado": {
      let formula = (sys.vidaFormula || "@vitalidade * @nivel")
        .replace(/@vitalidade\b/gi, vitalidade)
        .replace(/@categoria\b/gi, categoria)
        .replace(/@nivel\b/gi, nivel);
      if (/@\w/.test(formula)) formula = formula.replace(/@(\w+)/g, (m, n) => { try { return String(resolverToken(n) ?? 0); } catch (err) { return "0"; } });
      try {
        return Math.max(0, Math.floor(avaliar(formula)));
      } catch (err) {
        aoFalhar(formula, err);
        return vitalidade * nivel;
      }
    }
    case "vitalidadeNivel":
    default:
      return vitalidade * nivel;
  }
}

/**
 * Mana / Estamina de Combate / Dados de Destino: o valor padrão do sistema ("base") ou a fórmula própria da ficha.
 * Fórmula inválida volta para o padrão.
 */
export function naurenRecursoBase(sys, modoCampo, formulaCampo, baseValor, { avaliar, aoFalhar = () => {} } = {}) {
  const nivel = sys.nivel || 1;
  const categoria = sys.categoriaMonstro || 1;
  if (sys[modoCampo] !== "customizado") return baseValor;
  const formula = (sys[formulaCampo] || String(baseValor))
    .replace(/@vitalidade/gi, sys.vitalidade.max)
    .replace(/@espirito/gi, sys.espirito.max)
    .replace(/@estamina/gi, sys.atributosTotais?.estamina ?? sys.atributos?.estamina?.value ?? 0)
    .replace(/@destino/gi, sys.atributosTotais?.destino ?? sys.atributos?.destino?.value ?? 0)
    .replace(/@categoria/gi, categoria)
    .replace(/@nivel/gi, nivel);
  try {
    return Math.max(0, Math.floor(avaliar(formula)));
  } catch (err) {
    aoFalhar(formula, err);
    return baseValor;
  }
}

/**
 * Totais de combate e limites. "base" traz os campos editáveis da ficha (defesa, movimento, nivel, critMin,
 * critFailMax, limiarDeflexao, reducaoDano) e "limiteOfensivoBase" (configuração do mundo).
 * Inclui Facilidade/Dificuldade (modo e contador), crítico (2-20) e falha (1-19), reduções e limites.
 */
export function naurenTotaisDeCombate(base, acc, { limiteOfensivoBase = 0 } = {}) {
  const { fixados: f, total, totalPigmento: p, vantagens, porTipoItem } = acc;
  const nivel = base.nivel || 1;
  const reducaoDanoAtaqueTotal = Math.max(0, f.reducaoDanoAtaque ?? (total.reducaoDanoAtaque + p.reducaoDanoAtaque));
  return {
    defesaTotal: f.defesa ?? (base.defesa + total.defesa + p.defesa),
    movimentoTotal: Math.max(0, f.movimento ?? (base.movimento + total.movimento + p.movimento)),
    estresseMax: f.estresse ?? (2 + total.estresse + p.estresse),
    bonusAtaqueTotal: f.ataque ?? (total.ataque + p.ataque),
    // Bônus de Alcance (metros): somado ao alcance de qualquer Ação com alvo (Fervor, Olhar de Rapina).
    alcanceBonusTotal: f.alcanceBonus ?? (total.alcanceBonus + p.alcanceBonus),
    vantagemAtaqueModo: naurenModoVantagem(vantagens.vantagemAtaque ?? 0),
    vantagemAtaqueRecebidoModo: naurenModoVantagem(vantagens.vantagemAtaqueRecebido ?? 0),
    vantagemAtaqueRecebidoPrioridadeModo: naurenModoVantagem(vantagens.vantagemAtaqueRecebidoPrioridade ?? 0),
    vantagemEsquivaModo: naurenModoVantagem(vantagens.vantagemEsquiva ?? 0),
    vantagemTesteModo: naurenModoVantagem(vantagens.vantagemTeste ?? 0),
    fontesVantagem: acc.fontesVantagem,
    // Livro, Cap. I: cada Facilidade além da primeira dá +2; cada Dificuldade além da primeira, −2 (a rolagem usa o contador).
    vantagemContagem: {
      ataque: vantagens.vantagemAtaque ?? 0, ataqueRecebido: vantagens.vantagemAtaqueRecebido ?? 0,
      ataqueRecebidoPrioridade: vantagens.vantagemAtaqueRecebidoPrioridade ?? 0, esquiva: vantagens.vantagemEsquiva ?? 0, teste: vantagens.vantagemTeste ?? 0,
      porTipoItem: { magia: porTipoItem.magia.vantagemAtaque ?? 0, arma: porTipoItem.arma.vantagemAtaque ?? 0, habilidade: porTipoItem.habilidade.vantagemAtaque ?? 0 }
    },
    vantagemAtaqueModoPorTipoItem: {
      magia: naurenModoVantagem(porTipoItem.magia.vantagemAtaque),
      arma: naurenModoVantagem(porTipoItem.arma.vantagemAtaque),
      habilidade: naurenModoVantagem(porTipoItem.habilidade.vantagemAtaque)
    },
    // Bloqueio/Esquiva: bônus direto (a penalidade de Estresse já vem pela Defesa/Agilidade).
    bloqueioBonusTotal: f.bloqueio ?? (total.bloqueio + p.bloqueio),
    esquivaBonusTotal: f.esquiva ?? (total.esquiva + p.esquiva),
    // Pontos de Subclasse: 1 por nível, trancados até o nível 5 (no 5 destrava o total: 5 pontos).
    pontosSubclasseMax: nivel >= 5 ? (f.pontosSubclasse ?? (nivel + total.pontosSubclasse + p.pontosSubclasse)) : 0,
    critMinTotal: Math.max(2, Math.min(20, f.critMin ?? ((base.critMin ?? 20) + total.critMin + p.critMin))),
    critFailMaxTotal: Math.max(1, Math.min(19, f.critFailMax ?? ((base.critFailMax ?? 1) + total.critFailMax + p.critFailMax))),
    limiarDeflexaoTotal: Math.max(0, f.limiarDeflexao ?? ((base.limiarDeflexao ?? 0) + total.limiarDeflexao + p.limiarDeflexao)),
    perjurioLimiarTotal: Math.max(0, total.perjurioLimiar + p.perjurioLimiar),
    gracaLimiarTotal: Math.max(0, total.gracaLimiar + p.gracaLimiar),
    reducaoDanoAtaqueTotal,
    reducaoDanoTotal: Math.max(0, f.reducaoDano ?? ((base.reducaoDano ?? 0) + total.reducaoDano + p.reducaoDano)) + reducaoDanoAtaqueTotal,
    reducaoDanoPercentualTotal: Math.max(0, Math.min(100, total.reducaoDanoPercentual + p.reducaoDanoPercentual)),
    limiteOfensivoTotal: limiteOfensivoBase + (total.limiteOfensivo || 0) + (p.limiteOfensivo || 0),
    danoRecebidoTotal: total.danoRecebido + p.danoRecebido,
    curaRecebidaPercentualTotal: Math.max(0, Math.min(100, total.curaRecebidaPercentual + p.curaRecebidaPercentual)),
    categoriaBonus: (total.categoria ?? 0) + (p.categoria ?? 0)
  };
}

/** O "+X" da ficha (temporário + Pigmento) e só a parte do Pigmento, por campo. Campo travado mostra 0. */
export function naurenPartesDaFicha(acc) {
  const { fixados: f, total, totalPigmento: p } = acc;
  const extra = c => f[c] !== undefined ? 0 : (total[c] + p[c]);
  const pig = c => f[c] !== undefined ? 0 : p[c];
  return {
    defesaExtra: extra("defesa"), defesaPigmento: pig("defesa"),
    movimentoExtra: extra("movimento"), movimentoPigmento: pig("movimento"),
    stressExtra: extra("estresse"), stressPigmento: pig("estresse"),
    atributosExtra: Object.fromEntries(NAUREN_ATRIBUTOS_BASE.map(n => [n, extra(n)])),
    atributosPigmento: Object.fromEntries(NAUREN_ATRIBUTOS_BASE.map(n => [n, pig(n)]))
  };
}

/** Texto do tooltip de cada campo: quem travou, ou a lista "Fonte: +N". */
export function naurenTooltipsDaFicha(acc) {
  const montar = campo => {
    if (acc.fixados[campo] !== undefined) return `Travado em ${acc.fixados[campo]} por: ${acc.fixadosOrigem[campo] || "?"}`;
    const linhas = acc.detalhes[campo] ?? [];
    if (!linhas.length) return "Nenhum bônus ativo no momento.";
    return linhas.map(d => `${d.origem}: ${d.valor > 0 ? "+" : ""}${d.valor}`).join("\n");
  };
  return Object.fromEntries(Object.keys(acc.total).map(campo => [campo, montar(campo)]));
}

/** Bônus e dados extras de dano/cura/ataque para a hora de rolar, com as fontes para o card. */
export function naurenExtrasDeRolagem(acc) {
  const fonte = d => `${d.origem} ${d.valor > 0 ? "+" : "−"}${Math.abs(d.valor)}`;
  return {
    efeitoDanoBonus: acc.danoBonusTotal,
    efeitoDanoDados: acc.danoDados,
    efeitoCuraBonus: acc.curaBonusTotal,
    efeitoCuraDados: acc.curaDados,
    efeitoDanoBonusFontes: (acc.detalhes.danoBonus ?? []).map(fonte),
    efeitoCuraBonusFontes: (acc.detalhes.curaBonus ?? []).map(fonte),
    bonusAtaqueDados: acc.ataqueDados,
    efeitoPorTipoItem: acc.porTipoItem
  };
}
