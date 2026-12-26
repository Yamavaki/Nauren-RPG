/* Nauren RPG — MOTOR DE REGRAS: fórmulas, tokens (@...) e escala de monstro.
 *
 * Só contas: nada de game, canvas, foundry, Roll, ui ou Hooks (um teste confere).
 * Quem lê a ficha de verdade (Foundry) monta uma "visão" simples e chama estas funções.
 *
 * Regras de fórmula do sistema:
 *  - Modificador (Efeito, Condição, Pigmento, Bônus Manual): aritmética simples, SEM dado.
 *    "+2" / "2" / "@destino" somam; "=N" trava o campo em N; vazio não faz nada.
 *  - Dano, cura, Gatilhos, áreas: aceitam dado (rolados pelo Foundry com Roll).
 *  - @rank (do item) e @acumulos (da Condição) são trocados antes dos atributos.
 */

/**
 * Avaliador de expressão aritmética simples (+ - * / e parênteses, com sinal
 * unário, min/max/floor/ceil/round/abs e comparações >= <= == > <) SEM eval.
 * Só matemática, nunca dados (isso é pra MODIFICAR um atributo, não rolar).
 */
export function naurenAvaliarExpressaoSimples(texto) {
  const s = String(texto).replace(/\s+/g, "");
  if (!s) return 0;
  let i = 0;
  function parseNumero() {
    const inicio = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (i === inicio) throw new Error(`número esperado em "${s}" (posição ${i})`);
    return parseFloat(s.slice(inicio, i));
  }
  // "min(a,b)" / "max(a,b)" - só estas duas, e só com exatamente 2
  // argumentos (o suficiente pra travar um valor num teto/piso, ex:
  // Vinhas Sagradas, Druida: "min(3,max(0,@rodadaCombate-1))"). Cada
  // argumento é uma expressão aritmética completa. Checado ANTES de
  // "parseNumero" em parseFator, porque "min"/"max" não começam com
  // dígito nem com os símbolos já tratados ali.
  function tentarParseFuncao() {
    // floor(x) / ceil(x) / round(x) / abs(x): 1 argumento ("metade do Espírito, para cima" etc.).
    for (const [fn, f] of [["floor", Math.floor], ["ceil", Math.ceil], ["round", Math.round], ["abs", Math.abs]]) {
      if (s.slice(i, i + fn.length + 1) !== fn + "(") continue;
      i += fn.length + 1;
      const v = parseExpressao();
      if (s[i] !== ")") throw new Error(`parêntese não fechado em "${fn}()" em "${s}"`);
      i++;
      return f(v);
    }
    const nome = s.slice(i, i + 3);
    if ((nome !== "min" && nome !== "max") || s[i + 3] !== "(") return null;
    i += 4; // pula "min(" ou "max("
    const a = parseExpressao();
    if (s[i] !== ",") throw new Error(`"${nome}()" precisa de 2 argumentos separados por vírgula em "${s}"`);
    i++;
    const b = parseExpressao();
    if (s[i] !== ")") throw new Error(`parêntese não fechado em "${nome}()" em "${s}"`);
    i++;
    return nome === "min" ? Math.min(a, b) : Math.max(a, b);
  }
  function parseFator() {
    if (s[i] === "(") {
      i++;
      const v = parseComparacao(); // 0.94.2: "(@nivel>=19)" dentro de uma soma vale 1 ou 0
      if (s[i] !== ")") throw new Error(`parêntese não fechado em "${s}"`);
      i++;
      return v;
    }
    if (s[i] === "-") { i++; return -parseFator(); }
    if (s[i] === "+") { i++; return parseFator(); }
    const viaFuncao = tentarParseFuncao();
    if (viaFuncao !== null) return viaFuncao;
    return parseNumero();
  }
  function parseTermo() {
    let v = parseFator();
    while (s[i] === "*" || s[i] === "/") {
      const op = s[i]; i++;
      v = op === "*" ? v * parseFator() : v / parseFator();
    }
    return v;
  }
  function parseExpressao() {
    let v = parseTermo();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i]; i++;
      v = op === "+" ? v + parseTermo() : v - parseTermo();
    }
    return v;
  }
  // Comparação (>=, <=, ==, >, <) - um NÍVEL ACIMA da aritmética normal,
  // pensado pra fórmulas booleanas tipo "Dano Máximo Condicional" (ex:
  // "@alvoAcumulos>=3" -> 1 se o alvo tiver 3+ acúmulos, senão 0). Cada
  // lado da comparação ainda é uma expressão aritmética completa (pode
  // ter +/-/*//, parênteses, etc.) - só o OPERADOR de comparação em si é
  // novo. Checa ">="/"<=" ANTES de ">"/"<" isolados, senão cortaria o "="
  // sobrando sem interpretar.
  function parseComparacao() {
    const v = parseExpressao();
    const doisChar = s.slice(i, i + 2);
    if (doisChar === ">=" || doisChar === "<=" || doisChar === "==") {
      i += 2;
      const v2 = parseExpressao();
      if (doisChar === ">=") return v >= v2 ? 1 : 0;
      if (doisChar === "<=") return v <= v2 ? 1 : 0;
      return v === v2 ? 1 : 0;
    }
    if (s[i] === ">" || s[i] === "<") {
      const op = s[i]; i++;
      const v2 = parseExpressao();
      return op === ">" ? (v > v2 ? 1 : 0) : (v < v2 ? 1 : 0);
    }
    return v;
  }
  const resultado = parseComparacao();
  if (i !== s.length) throw new Error(`sobrou "${s.slice(i)}" sem interpretar em "${s}"`);
  return resultado;
}

/** Valor Base por faixa de nível (guia de criação, Passo 1). */
export function naurenValorBasePorNivel(nivel) {
  const n = Number(nivel) || 1;
  if (n <= 5) return 3; if (n <= 10) return 4; if (n <= 15) return 5; if (n <= 18) return 6;
  if (n <= 20) return 10;
  // 21-30 (0.87): extrapolação SUAVE, +1 por faixa. Antes saltava 12/15/18/22 e a Vida dos monstros
  // explodia (os jogadores param de crescer no 20 - só ganham Vida). Ver guia, seção 4.9.
  if (n <= 23) return 11; if (n <= 26) return 12; if (n <= 29) return 13;
  return 14;
}

/**
 * Dado de dano, metade do dado (arredondando para cima) e Estamina extra por ataque, pela Categoria.
 * 0.108: o dado cresce +1 a cada 5 níveis a partir do 6; o meio dado ganha a metade disso (para cima).
 */
export function naurenEscalaPorCategoria(categoria, nivel = 0) {
  const c = Math.max(1, Math.min(4, Number(categoria) || 1));
  const n = Math.max(0, Number(nivel) || 0);
  const extra = n >= 6 ? Math.floor((n - 1) / 5) : 0, extraMeio = Math.ceil(extra / 2);
  const faces = [6, 8, 10, 12][c - 1], base = c, baseMeio = [1, 1, 2, 2][c - 1];
  return { categoria: c, danoCat: `${base + extra}d${faces}`, meioCat: `${baseMeio + extraMeio}d${faces}`, estCat: c - 1, dadosExtraNivel: extra };
}

/* ------------------------------------------------------------------ */
/* Tokens (@forca, @vb, @danoCat, @recurso_x...)                        */
/* ------------------------------------------------------------------ */

/** Normaliza um nome para comparar: minúsculas, sem acentos, espaços simples. */
export function naurenNormalizarNome(t) {
  return String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Troca cada @nome pelo valor do resolvedor (desconhecido = 0). Sem @, devolve igual. */
export function naurenSubstituirTokens(formula, resolver) {
  const f = String(formula ?? "");
  if (!resolver || !/@\w/.test(f)) return f;
  return f.replace(/@(\w+)/g, (m, nome) => String(resolver(nome) ?? 0));
}

/** Categoria da criatura: o campo da ficha; para NPC no padrão (1), o item "Categoria N" se houver. */
export function naurenCategoriaPorDados(categoriaMonstro, tipoAtor, nomesItens = []) {
  const campo = Number(categoriaMonstro) || 1;
  if (campo > 1 || tipoAtor !== "npc") return Math.max(1, Math.min(4, campo));
  for (const nome of nomesItens) {
    const m = /^Categoria\s+([1-4])$/i.exec(String(nome ?? "").trim());
    if (m) return Number(m[1]);
  }
  return campo;
}

/** "Armadura Completa" (Cap. VII): corpo (Tecido/Couro/Malha/Placa) + Capa + Bota equipadas. */
export function naurenTemArmaduraCompleta(tiposEquipados) {
  const t = [...(tiposEquipados ?? [])];
  return (t.some(x => ["Tecido", "Couro", "Malha", "Placa"].includes(x)) && t.includes("Capa") && t.includes("Bota")) ? 1 : 0;
}

/**
 * Valor de um token de fórmula a partir de uma "visão" da ficha (sem Foundry):
 *   { ator: bool, sys, itens (lista com filter/some), tipoAtor, rodadaCombate,
 *     contarAliados(metros), preparando, metaPrep, recursosNoInicio, contextoGatilho, contarCondicoesNegativas() }
 * Desconhecido = 0. É a lista oficial de tokens do sistema (a aba "Consultar Fórmulas" documenta).
 */
export function naurenValorDoToken(nome, v) {
  // "@rodadaCombate" é global (não depende de nenhum Ator): 0 fora de combate.
  if (nome === "rodadaCombate") return v?.rodadaCombate ?? 0;
  if (!v?.ator) return 0;
  const sys = v.sys ?? {};
  const itens = v.itens ?? [];
  // "@aliados_<N>m": aliados a até N m (Muralha de Escudos...).
  { const mA = /^aliados_(\d+(?:\.\d+)?)m$/.exec(nome); if (mA) { try { return v.contarAliados ? v.contarAliados(Number(mA[1])) : 0; } catch (err) { return 0; } } }
  // "@equipados_Capa": quantas armaduras deste tipo estão equipadas (Alcançar os Céus).
  { const mE = /^equipados_(.+)$/.exec(nome); if (mE) { const tipo = naurenNormalizarNome(mE[1].replace(/_/g, " ")); return itens.filter(i => i.type === "armadura" && i.system.equipado && naurenNormalizarNome(i.system.tipo ?? "") === tipo).length; } }
  // "@meu_crescimento": acúmulos de uma Condição minha pelo nome (0.127; sem acento, espaço vira _). Não acumulável = 1; sem ela = 0.
  { const mC = /^meu_(.+)$/.exec(nome); if (mC) { const alvo = naurenNormalizarNome(mC[1].replace(/_/g, " ")); let t = 0;
    for (const i of itens) if (i.type === "condicao" && i.system?.ativo !== false && !i.flags?.nauren?.modelo && naurenNormalizarNome(i.name) === alvo) t += i.system.acumulativel ? Math.max(1, Number(i.system.acumulos) || 1) : 1;
    return t; } }
  // Enquanto o Ator prepara os dados, os derivados ainda não estão prontos: usa os da preparação anterior.
  if (v.preparando && v.metaPrep && nome in v.metaPrep) return v.metaPrep[nome];
  // "PdA ou PdM" do livro: o maior dos dois.
  if (nome === "maiorPoder") return Math.max(Number(naurenValorDoToken("poderAtaque", v)) || 0, Number(naurenValorDoToken("poderMagia", v)) || 0);
  switch (nome) {
    // Atributos base: sempre o TOTAL já com bônus (o número da ficha).
    case "forca": case "agilidade": case "estamina": case "inteligencia": case "destino":
      return sys.atributosTotais?.[nome] ?? sys.atributos?.[nome]?.value ?? 0;
    // Itens de "Como o destino te tratou até agora?" (Cap. II): 1-2 → 1, 3-4 → 2...
    case "destinoItensIniciais": {
      const destinoBruto = sys.atributosTotais?.destino ?? sys.atributos?.destino?.value ?? 0;
      return Math.max(0, Math.ceil(destinoBruto / 2));
    }
    case "espirito": return sys.espirito?.max ?? 0;
    case "poderAtaque": return sys.poderAtaque?.value ?? 0;
    case "poderMagia": return sys.poderMagia?.value ?? 0;
    case "vitalidade": return sys.vitalidade?.max ?? 0;
    // Recursos: atual e máximo são tokens separados.
    case "vida": return sys.vida?.value ?? 0;
    case "vidaMax": return sys.vida?.max ?? 0;
    case "mana": return sys.mana?.value ?? 0;
    case "manaMax": return sys.mana?.max ?? 0;
    case "estaminaCombate": return sys.estaminaCombate?.value ?? 0;
    case "estaminaCombateMax": return sys.estaminaCombate?.max ?? 0;
    case "dadosDestino": return sys.dadosDestino?.value ?? 0;
    case "dadosDestinoMax": return sys.dadosDestino?.max ?? 0;
    case "defesa": return sys.defesaTotal ?? sys.defesa ?? 0;
    case "movimento": return sys.movimentoTotal ?? sys.movimento ?? 0;
    case "estresse": return sys.stress?.value ?? 0;
    case "estresseMax": return sys.stress?.max ?? 0;
    case "limiarDeflexao": return sys.limiarDeflexaoTotal ?? 0;
    case "reducaoDano": return sys.reducaoDanoTotal ?? 0;
    case "reducaoDanoPercentual": return sys.reducaoDanoPercentualTotal ?? 0;
    case "danoRecebido": return sys.danoRecebidoTotal ?? 0;
    case "curaRecebidaPercentual": return sys.curaRecebidaPercentualTotal ?? 0;
    // Nível do PERSONAGEM (não confundir com @rank, do ITEM).
    case "nivel": return sys.nivel ?? 1;
    // Escala de monstro. @danoCat/@meioCat são DADOS ("2d8"): num modificador viram 0.
    case "vb": case "valorBase": return sys.valorBase ?? naurenValorBasePorNivel(sys.nivel ?? 1);
    case "categoria": return sys.categoriaTotal ?? naurenCategoriaPorDados(sys.categoriaMonstro, v.tipoAtor, itens.map ? itens.map(i => i.name) : []);
    case "danoCat": return (sys.escalaMonstro ?? naurenEscalaPorCategoria(sys.categoriaTotal ?? 1)).danoCat;
    case "meioCat": return (sys.escalaMonstro ?? naurenEscalaPorCategoria(sys.categoriaTotal ?? 1)).meioCat;
    case "estCat": return (sys.escalaMonstro ?? naurenEscalaPorCategoria(sys.categoriaTotal ?? 1)).estCat;
    case "herancasDeCor": return itens.filter(i => i.type === "cor").length;
    case "magiasNoGrimorio": return itens.filter(i => i.type === "magia" && i.system.ehMagiaDeMago).length;
    // Dano que a penitência acabou de causar (Halo).
    case "danoPenitencia": return Number(v.contextoGatilho?.danoPenitencia) || 0;
    // 0.126.0: dano que acabou de entrar ("eu sofri dano"), para a quantidade de um gatilho ou a Ação oferecida por ele.
    case "danoSofrido": return Number(v.contextoGatilho?.danoSofrido) || 0;
    // 0.126.0: quantas Condições negativas diferentes eu tenho agora (monstro que fica mais perigoso preso, cego, caído...).
    case "condicoesEmMim": return v.contarCondicoesNegativas ? v.contarCondicoesNegativas() : 0;
    case "armaduraCompleta": return naurenTemArmaduraCompleta(itens.filter(i => i.type === "armadura" && i.system.equipado).map(i => i.system.tipo));
    default:
      // "@recurso_<id>" (atual) e "@recurso_<id>Max" (teto) dos Recursos Customizados.
      if (nome.startsWith("recurso_")) {
        const ehMax = nome.endsWith("Max");
        const id = ehMax ? nome.slice(8, -3) : nome.slice(8);
        const recurso = (sys.recursosCustom ?? []).find(r => r.id === id);
        if (!recurso) return 0;
        if (!ehMax && v.recursosNoInicio && id in v.recursosNoInicio) return v.recursosNoInicio[id];
        return ehMax ? (recurso.max ?? 0) : (recurso.valor ?? 0);
      }
      return 0;
  }
}

/* ------------------------------------------------------------------ */
/* Modificadores ("+2", "=0", "@destino", "-@acumulos", "@rank*2")      */
/* ------------------------------------------------------------------ */

/**
 * Prepara o texto de um modificador: tira o "=" (fixar) e troca @rank, @acumulos e os @tokens.
 * Devolve null (vazio) ou { ehFixar, bruto } pronto para avaliar.
 */
export function naurenPrepararTextoModificador(texto, { rank = 0, acumulos = 0, resolver = null } = {}) {
  if (texto === undefined || texto === null) return null;
  let bruto = String(texto).trim();
  if (!bruto) return null;
  const ehFixar = bruto[0] === "=";
  if (ehFixar) bruto = bruto.slice(1).trim();
  if (!bruto) return null; // só um "=" sozinho
  if (/@rank\b/i.test(bruto)) bruto = bruto.replace(/@rank\b/gi, String(rank ?? 0));
  if (/@acumulos\b/i.test(bruto)) bruto = bruto.replace(/@acumulos\b/gi, String(acumulos ?? 0));
  if (resolver && /@\w+/.test(bruto)) bruto = bruto.replace(/@(\w+)/g, (m, nome) => String(resolver(nome)));
  return { ehFixar, bruto };
}

/** Avalia um modificador já preparado (sem dado). Inválido = 0 com { erro }. */
export function naurenAvaliarModificadorPreparado(preparado) {
  if (!preparado) return null;
  let valor, erro = null;
  try { valor = naurenAvaliarExpressaoSimples(preparado.bruto); } catch (err) { valor = 0; erro = err; }
  if (!Number.isFinite(valor)) valor = 0;
  return { tipo: preparado.ehFixar ? "fixar" : "somar", valor: Math.round(valor), erro };
}

/**
 * Limpa uma fórmula de dados já com os números no lugar dos @tokens, antes de rolar e de mostrar no card:
 *  - "(1+2)d10" vira "3d10" (o número de dados sai certo sem depender do motor de dados);
 *  - funções só com números ("2*max(0,3-1)") viram o resultado;
 *  - "+0d8" (Crescimento não usado) some;
 *  - "+(0*4)" some e "+(1*4)" vira "+4".
 */
export function naurenSimplificarFormulaDeDados(formula) {
  let resolvida = String(formula ?? "");
  // Resolve qualquer "(expressão)dX" pra um número de dados JÁ PRONTO
  // (ex: "(1+2)d10" -> "3d10") antes de rolar - garante certeza absoluta
  // de que o número de dados sai certo, sem depender de interpretação
  // de matemática dentro do "N" de "NdX" pelo motor de dados do Foundry.
  resolvida = resolvida.replace(/\(([^()]+)\)\s*d(\d+)/gi, (match, expressao, faces) => {
    try {
      const n = Math.max(0, Math.round(naurenAvaliarExpressaoSimples(expressao)));
      return `${n}d${faces}`;
    } catch (err) {
      return match; // não consegui entender essa parte - deixa como estava
    }
  });
  // Funções só com números (ex.: Raízes Afiadas "2*max(0,@rodadaCombate-1)") viram o resultado - o card mostrava "2 * 0 3 - 1".
  const soNumeros = /^[\d\s.+\-*/()]+$/;
  for (let volta = 0; volta < 5; volta++) {
    const antes = resolvida;
    resolvida = resolvida.replace(/\b(max|min|floor|ceil|round|abs)\(([^()]*)\)/gi, (m, fn, args) => {
      const partes = args.split(",").map(a => a.trim());
      if (!partes.length || !partes.every(a => a && soNumeros.test(a))) return m;
      const vals = partes.map(a => { try { return naurenAvaliarExpressaoSimples(a); } catch (err) { return NaN; } });
      if (vals.some(v => !Number.isFinite(v))) return m;
      const r = Math[fn.toLowerCase()](...vals);
      return Number.isFinite(r) ? String(r) : m;
    });
    if (resolvida === antes) break;
  }
  // "+0d8" (Crescimento não usado) some da fórmula.
  resolvida = resolvida.replace(/\+\s*0d\d+\b/gi, "");
  // Contas só com números viram o resultado ("+(0*4)" some, "+(1*4)" vira "+4"): o card mostrava "1d10+6 + 0 * 4".
  resolvida = resolvida.replace(/([+\-])\s*\(\s*(\d+(?:\.\d+)?)\s*([*/])\s*(\d+(?:\.\d+)?)\s*\)(?!\s*d)/g, (m, sinal, a, op, b) => {
    const v = op === "*" ? Number(a) * Number(b) : (Number(b) ? Number(a) / Number(b) : 0);
    if (!Number.isFinite(v)) return m;
    const r = Math.floor(v);
    return r === 0 ? "" : `${sinal}${r}`;
  });
  return resolvida;
}

/** Tabela "Por Rank": o valor da maior entrada com rank ≤ rank atual (null se nenhuma vale). */
export function naurenResolverPorRank(lista, rankAtual, campo = "formula") {
  if (!lista?.length || !rankAtual) return null;
  const validas = lista.filter(e => (e.rank ?? 0) <= rankAtual && (e[campo] || e[campo] === 0));
  if (!validas.length) return null;
  return validas.reduce((maior, atual) => (atual.rank > maior.rank ? atual : maior))[campo];
}

/** Tabela "Por Nível" (nível do PERSONAGEM, não rank do item - Usos/Custo por Nível, ex.: Comungar): o valor da maior entrada com nível ≤ nível atual (null se nenhuma vale). */
export function naurenResolverPorNivel(lista, nivelAtual, campo = "valor") {
  if (!lista?.length || !nivelAtual) return null;
  const validas = lista.filter(e => (e.nivel ?? 0) <= nivelAtual && (e[campo] || e[campo] === 0));
  if (!validas.length) return null;
  return validas.reduce((maior, atual) => (atual.nivel > maior.nivel ? atual : maior))[campo];
}
