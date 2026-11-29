// CÓPIA CONGELADA do código de fórmulas da 0.125.0 (antes da fase 2 do motor de regras).
// Só serve para o teste 35 comparar: o código novo (regras/formulas.mjs) tem que dar o MESMO resultado.
// Não editar - se uma regra mudar de propósito, o teste é que deve mudar.
/* eslint-disable */
export const ambiente = { game: { combat: null }, canvas: { ready: false }, aliados: () => 0 };
const game = new Proxy({}, { get: (_, k) => ambiente.game[k] });
const canvas = new Proxy({}, { get: (_, k) => ambiente.canvas[k] });
const naurenContarAliadosProximos = (a, m) => ambiente.aliados(a, m);
const naurenModificadoresAvisados = new Set();
const console = { warn() {} };
function naurenNomeNormalizado(t) {
  return String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function naurenAvaliarExpressaoSimples(texto) {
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

function naurenValorBasePorNivel(nivel) {
  const n = Number(nivel) || 1;
  if (n <= 5) return 3; if (n <= 10) return 4; if (n <= 15) return 5; if (n <= 18) return 6;
  if (n <= 20) return 10;
  // 21-30 (0.87): extrapolação SUAVE, +1 por faixa. Antes saltava 12/15/18/22 e a Vida dos monstros
  // explodia (os jogadores param de crescer no 20 - só ganham Vida). Ver guia, seção 4.9.
  if (n <= 23) return 11; if (n <= 26) return 12; if (n <= 29) return 13;
  return 14;
}

function naurenEscalaPorCategoria(categoria, nivel = 0) {
  const c = Math.max(1, Math.min(4, Number(categoria) || 1));
  const n = Math.max(0, Number(nivel) || 0);
  const extra = n >= 6 ? Math.floor((n - 1) / 5) : 0, extraMeio = Math.ceil(extra / 2);
  const faces = [6, 8, 10, 12][c - 1], base = c, baseMeio = [1, 1, 2, 2][c - 1];
  return { categoria: c, danoCat: `${base + extra}d${faces}`, meioCat: `${baseMeio + extraMeio}d${faces}`, estCat: c - 1, dadosExtraNivel: extra };
}

function naurenCategoriaDoAtor(actor) {
  const campo = Number(actor?.system?.categoriaMonstro) || 1;
  if (campo > 1 || actor?.type !== "npc") return Math.max(1, Math.min(4, campo));
  for (const it of actor.items ?? []) {
    const m = /^Categoria\s+([1-4])$/i.exec(String(it.name ?? "").trim());
    if (m) return Number(m[1]);
  }
  return campo;
}

function naurenResolverTokenFormula(nome, actor) {
  // "@rodadaCombate" é global (não depende de nenhum Ator específico) -
  // resolvida ANTES do "if (!actor)" abaixo, que bloquearia qualquer
  // token nesse caso. 0 fora de combate (ex: Vinhas Sagradas, Druida -
  // "aumenta em 1 o custo pra cada rodada do combate").
  if (nome === "rodadaCombate") return game.combat?.round ?? 0;
  if (!actor) return 0;
  const sys = actor.system;
  // "@aliados_<N>m" também em Efeitos/Condições da ficha (ex.: Muralha de Escudos: +1 Defesa por aliado a 6 m).
  { const mA = /^aliados_(\d+(?:\.\d+)?)m$/.exec(nome); if (mA) { try { return canvas?.ready ? naurenContarAliadosProximos(actor, Number(mA[1])) : 0; } catch (err) { return 0; } } }
  // 0.94.3: "@equipados_Capa" = quantas armaduras deste tipo estão equipadas (Alcançar os Céus).
  { const mE = /^equipados_(.+)$/.exec(nome); if (mE) { const tipo = naurenNomeNormalizado(mE[1].replace(/_/g, " ")); return (actor.items ?? []).filter(i => i.type === "armadura" && i.system.equipado && naurenNomeNormalizado(i.system.tipo ?? "") === tipo).length; } }
  // Enquanto o Ator prepara os dados, os derivados ainda não estão prontos: usa os da preparação anterior.
  if (actor._naurenPreparando && actor._naurenMetaPrep && nome in actor._naurenMetaPrep) return actor._naurenMetaPrep[nome];
  // 0.94.24: "PdA ou PdM" do livro - o maior dos dois (ataque de Condição de item sem arma).
  if (nome === "maiorPoder") return Math.max(Number(naurenResolverTokenFormula("poderAtaque", actor)) || 0, Number(naurenResolverTokenFormula("poderMagia", actor)) || 0);
  switch (nome) {
    // Atributos base - sempre o TOTAL já com bônus/efeitos, nunca o valor
    // bruto editável (o mesmo número que aparece na ficha).
    case "forca": case "agilidade": case "estamina": case "inteligencia": case "destino":
      return sys.atributosTotais?.[nome] ?? sys.atributos?.[nome]?.value ?? 0;
    // Quantidade de itens de "Como o destino te tratou até agora?" (Cap.
    // II do manual) - tabela em degraus, NÃO o valor bruto do atributo
    // Destino: 1-2 -> 1 item, 3-4 -> 2, 5-6 -> 3, 7-8 -> 4 (e continua na
    // mesma proporção acima de 8). Token separado de "@destino" de
    // propósito - "@destino" continua sendo o valor bruto do atributo em
    // qualquer outra fórmula do sistema (dano, custo, etc), só este uso
    // específico (equipamento inicial) segue a tabela do manual.
    case "destinoItensIniciais": {
      const destinoBruto = sys.atributosTotais?.destino ?? sys.atributos?.destino?.value ?? 0;
      return Math.max(0, Math.ceil(destinoBruto / 2));
    }
    // Meta-atributos
    case "espirito": return sys.espirito?.max ?? 0;
    case "poderAtaque": return sys.poderAtaque?.value ?? 0;
    case "poderMagia": return sys.poderMagia?.value ?? 0;
    case "vitalidade": return sys.vitalidade?.max ?? 0;
    // Recursos - "atual" (o número que sobe e desce em combate) e "Max"
    // (o teto) são tokens SEPARADOS de propósito, pra nunca confundir.
    case "vida": return sys.vida?.value ?? 0;
    case "vidaMax": return sys.vida?.max ?? 0;
    case "mana": return sys.mana?.value ?? 0;
    case "manaMax": return sys.mana?.max ?? 0;
    case "estaminaCombate": return sys.estaminaCombate?.value ?? 0;
    case "estaminaCombateMax": return sys.estaminaCombate?.max ?? 0;
    case "dadosDestino": return sys.dadosDestino?.value ?? 0;
    case "dadosDestinoMax": return sys.dadosDestino?.max ?? 0;
    // Defesa/Movimento - sempre o TOTAL já com bônus/efeitos.
    case "defesa": return sys.defesaTotal ?? sys.defesa ?? 0;
    case "movimento": return sys.movimentoTotal ?? sys.movimento ?? 0;
    // Estresse
    case "estresse": return sys.stress?.value ?? 0;
    case "estresseMax": return sys.stress?.max ?? 0;
    // Limiar de Deflexão
    case "limiarDeflexao": return sys.limiarDeflexaoTotal ?? 0;
    case "reducaoDano": return sys.reducaoDanoTotal ?? 0;
    case "reducaoDanoPercentual": return sys.reducaoDanoPercentualTotal ?? 0;
    case "danoRecebido": return sys.danoRecebidoTotal ?? 0;
    case "curaRecebidaPercentual": return sys.curaRecebidaPercentualTotal ?? 0;
    // Nível do PERSONAGEM (não confundir com "@rank", que é do ITEM)
    case "nivel": return sys.nivel ?? 1;
    // Escala de monstro (criador de monstros): Valor Base pelo nível e Categoria 1-4
    // (campo da ficha ou item "Categoria N"). @danoCat/@meioCat são DADOS ("2d8"): só
    // servem em fórmulas de dado (dano, cura, gatilhos); num modificador viram 0.
    case "vb": case "valorBase": return sys.valorBase ?? naurenValorBasePorNivel(sys.nivel ?? 1);
    case "categoria": return sys.categoriaTotal ?? naurenCategoriaDoAtor(actor);
    case "danoCat": return (sys.escalaMonstro ?? naurenEscalaPorCategoria(sys.categoriaTotal ?? 1)).danoCat;
    case "meioCat": return (sys.escalaMonstro ?? naurenEscalaPorCategoria(sys.categoriaTotal ?? 1)).meioCat;
    case "estCat": return (sys.escalaMonstro ?? naurenEscalaPorCategoria(sys.categoriaTotal ?? 1)).estCat;
    // Quantas Heranças de Cor (Pigmentos, itens tipo "cor") o personagem
    // possui - ex: Tinta Energética (Místico), "1 Energia por Herança de
    // Cor que possua".
    case "herancasDeCor": return actor.items.filter(i => i.type === "cor").length;
    case "magiasNoGrimorio": return actor.items.filter(i => i.type === "magia" && i.system.ehMagiaDeMago).length;
    // Dano que a penitência acabou de causar (Halo: "cada inimigo sofre o mesmo dano").
    case "danoPenitencia": return Number(actor._naurenContextoGatilho?.danoPenitencia) || 0;
    // 1 (verdadeiro) ou 0 (falso) - "Armadura Completa" (Cap. VII do
    // manual): usando Armadura de corpo (Tecido/Couro/Malha/Placa) +
    // Capa + Bota, todas as 3 EQUIPADAS ao mesmo tempo. Ex: Resiliente
    // (Guerreiro) - "enquanto estiver usando armadura completa, seu
    // limite de Estresse aumenta em 1" - use em qualquer Modificador,
    // ex: "1*@armaduraCompleta" (0 ou o valor, nunca fracionado).
    case "armaduraCompleta": {
      const equipadas = actor.items.filter(i => i.type === "armadura" && i.system.equipado);
      const temCorpo = equipadas.some(i => ["Tecido", "Couro", "Malha", "Placa"].includes(i.system.tipo));
      const temCapa = equipadas.some(i => i.system.tipo === "Capa");
      const temBota = equipadas.some(i => i.system.tipo === "Bota");
      return (temCorpo && temCapa && temBota) ? 1 : 0;
    }
    default:
      // Recursos Customizados - "@recurso_<id>" pro valor ATUAL,
      // "@recurso_<id>Max" pro teto (mesmo padrão de Vida/Mana/etc). "id" é
      // o mesmo definido em NaurenSubclasseData#recursosDeclarados.
      if (nome.startsWith("recurso_")) {
        const ehMax = nome.endsWith("Max");
        const id = ehMax ? nome.slice(8, -3) : nome.slice(8);
        const recurso = (sys.recursosCustom ?? []).find(r => r.id === id);
        if (!recurso) return 0;
        if (!ehMax && actor._naurenRecursosNoInicio && id in actor._naurenRecursosNoInicio) return actor._naurenRecursosNoInicio[id];
        return ehMax ? (recurso.max ?? 0) : (recurso.valor ?? 0);
      }
      return 0;
  }
}

function naurenPrepararModificador(texto, actor, item) {
  if (texto === undefined || texto === null) return null;
  let bruto = String(texto).trim();
  if (!bruto) return null;

  const ehFixar = bruto[0] === "=";
  if (ehFixar) bruto = bruto.slice(1).trim();
  if (!bruto) return null; // só um "=" sozinho, sem nada depois - ignora

  if (/@rank\b/i.test(bruto)) {
    bruto = bruto.replace(/@rank\b/gi, String(item?.system?.rankAtual ?? 0));
  }
  // "@acumulos" - só faz sentido dentro de um item de Condição
  // (o único tipo com esse campo) - resolve pro número de acúmulos ATUAL
  // daquela mesma Condição. Fora de Condição vira 0, igual @rank em item
  // sem rank. Principal uso: venenos e outras Condições que reduzem um
  // atributo (Defesa, Movimento etc) proporcionalmente ao próprio acúmulo,
  // ex: "-@acumulos" na Defesa.
  if (/@acumulos\b/i.test(bruto)) {
    bruto = bruto.replace(/@acumulos\b/gi, String(item?.system?.acumulos ?? 0));
  }
  if (actor && /@\w+/.test(bruto)) {
    bruto = bruto.replace(/@(\w+)/g, (m, nome) => String(naurenResolverTokenFormula(nome, actor)));
  }

  return { ehFixar, bruto };
}

function naurenInterpretarModificador(texto, actor, item = null) {
  const preparado = naurenPrepararModificador(texto, actor, item);
  if (!preparado) return null;

  let valor;
  try {
    valor = naurenAvaliarExpressaoSimples(preparado.bruto);
  } catch (err) {
    // Dados em Modificador (ex.: "1d6" de Esquiva Elegante) são rolados na hora da reação, não na ficha:
    // avisa uma vez só por texto, em vez de a cada atualização da ficha.
    if (!/\d*d\d+/i.test(String(texto)) && !naurenModificadoresAvisados.has(String(texto))) { // dado: esperado (rola na hora), sem aviso
      naurenModificadoresAvisados.add(String(texto));
      console.warn(`Nauren RPG | Não consegui interpretar o modificador "${texto}" - tratando como 0 na ficha (dados são rolados na hora).`, err);
    }
    valor = 0;
  }
  if (!Number.isFinite(valor)) valor = 0;

  return { tipo: preparado.ehFixar ? "fixar" : "somar", valor: Math.round(valor) };
}

function naurenFormulaComTokensDoAtor(formula, actor) {
  const f = String(formula ?? "");
  if (!actor || !/@\w/.test(f)) return f;
  return f.replace(/@(\w+)/g, (m, nome) => String(naurenResolverTokenFormula(nome, actor) ?? 0));
}

export function simplificarAntigo(resolvida) {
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

export { naurenAvaliarExpressaoSimples, naurenValorBasePorNivel, naurenEscalaPorCategoria, naurenCategoriaDoAtor, naurenResolverTokenFormula, naurenPrepararModificador, naurenInterpretarModificador, naurenFormulaComTokensDoAtor, naurenNomeNormalizado };
