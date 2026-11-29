// Motor de regras (fase 2): fórmulas, @tokens e modificadores.
// Compara o código novo (regras/formulas.mjs, pela "cola" do nauren.mjs) com a cópia congelada da 0.125.0
// (tools/testes/antigo/formulas-0.125.0.mjs) em várias fichas falsas e em todos os @tokens conhecidos.
import "./foundry-falso.mjs";
export default async function (t) {
  const antigo = await import("./antigo/formulas-0.125.0.mjs");
  const novo = await import("../../nauren.mjs");
  const motor = await import("../../regras/formulas.mjs");
  const fs = await import("node:fs");

  // ---------- fichas falsas ----------
  const item = (type, name, system = {}) => ({ type, name, system });
  const armadura = (tipo, equipado = true) => item("armadura", `Armadura ${tipo}`, { tipo, equipado });
  const atores = [
    null,
    { type: "personagem", items: [], system: {} },
    {
      type: "personagem",
      items: [armadura("Placa"), armadura("Capa"), armadura("Bota"), armadura("Capa", false), item("cor", "Vermelho"), item("cor", "Azul"),
        item("magia", "Bola de Fogo", { ehMagiaDeMago: true }), item("magia", "Cura", {})],
      system: {
        atributos: { forca: { value: 2 }, agilidade: { value: 3 }, estamina: { value: 1 }, inteligencia: { value: 4 }, destino: { value: 5 } },
        atributosTotais: { forca: 3, agilidade: 3, estamina: 2, inteligencia: 4, destino: 7 },
        espirito: { max: 6 }, poderAtaque: { value: 5 }, poderMagia: { value: 8 }, vitalidade: { max: 3 },
        vida: { value: 17, max: 30 }, mana: { value: 4, max: 10 }, estaminaCombate: { value: 2, max: 5 }, dadosDestino: { value: 1, max: 3 },
        defesaTotal: 14, defesa: 12, movimentoTotal: 9, movimento: 6, stress: { value: 2, max: 6 },
        limiarDeflexaoTotal: 3, reducaoDanoTotal: 2, reducaoDanoPercentualTotal: 25, danoRecebidoTotal: 1, curaRecebidaPercentualTotal: -50,
        nivel: 7, recursosCustom: [{ id: "furia", valor: 3, max: 5 }, { id: "foco", valor: 0, max: 2 }]
      }
    },
    {
      // monstro sem os derivados prontos (cai nas contas de reserva) e com item "Categoria 3"
      type: "npc", items: [item("habilidade", "Categoria 3"), armadura("Couro"), armadura("Bota")],
      system: { atributos: { forca: { value: 4 }, destino: { value: 2 } }, nivel: 12, categoriaMonstro: 1, vida: { value: 40, max: 80 } }
    },
    {
      type: "npc", items: [], _naurenContextoGatilho: { danoPenitencia: 9 },
      system: { nivel: 22, categoriaMonstro: 2, categoriaTotal: 4, valorBase: 11, escalaMonstro: { danoCat: "5d12", meioCat: "3d12", estCat: 3 }, poderAtaque: { value: 9 }, poderMagia: { value: 2 } }
    },
    {
      // no meio do prepareDerivedData: usa os valores da preparação anterior, e recursos "no início"
      type: "personagem", items: [], _naurenPreparando: true, _naurenMetaPrep: { poderAtaque: 11, defesa: 3 }, _naurenRecursosNoInicio: { furia: 1 },
      system: { poderAtaque: { value: 2 }, poderMagia: { value: 4 }, recursosCustom: [{ id: "furia", valor: 5, max: 6 }] }
    }
  ];

  const texto = fs.readFileSync(new URL("./antigo/formulas-0.125.0.mjs", import.meta.url), "utf8");
  const casos = [...texto.matchAll(/case "(\w+)"/g)].map(m => m[1]);
  const tokens = [...new Set([...casos, "rodadaCombate", "maiorPoder", "aliados_6m", "aliados_1.5m", "equipados_Capa", "equipados_Bota", "equipados_Placa",
    "recurso_furia", "recurso_furiaMax", "recurso_foco", "recurso_fooMax", "recurso_nada", "inexistente", "rank", "acumulos"])];
  t(tokens.length > 50, `lista de @tokens para comparar (${tokens.length})`);

  // Mesmo "mundo" para os dois lados: rodada de combate e aliados próximos.
  const mundos = [{ combate: null, canvas: false }, { combate: { round: 4 }, canvas: true }];
  let difTokens = 0; const exemplos = [];
  for (const m of mundos) {
    globalThis.game.combat = m.combate; antigo.ambiente.game.combat = m.combate;
    globalThis.canvas = globalThis.canvas ?? {}; const canvasAntes = globalThis.canvas.ready;
    globalThis.canvas.ready = m.canvas; antigo.ambiente.canvas.ready = m.canvas;
    for (const ator of atores) {
      for (const nome of tokens) {
        // aliados: só compara fora do mapa (dentro do mapa depende de tokens reais, coberto por outros testes)
        if (nome.startsWith("aliados_") && m.canvas) continue;
        let a, b;
        try { a = antigo.naurenResolverTokenFormula(nome, ator); } catch (err) { a = `ERRO ${err.message}`; }
        try { b = novo.naurenResolverTokenFormula(nome, ator); } catch (err) { b = `ERRO ${err.message}`; }
        if (JSON.stringify(a) !== JSON.stringify(b)) { difTokens++; if (exemplos.length < 5) exemplos.push(`@${nome}: antes ${JSON.stringify(a)}, agora ${JSON.stringify(b)}`); }
      }
    }
    globalThis.canvas.ready = canvasAntes;
  }
  globalThis.game.combat = null; antigo.ambiente.game.combat = null;
  t(difTokens === 0, `@tokens: mesmo valor que antes em ${atores.length} fichas × ${tokens.length} tokens${difTokens ? ` (${difTokens} diferentes: ${exemplos.join("; ")})` : ""}`);

  // ---------- modificadores (Efeito/Condição/Pigmento/Bônus Manual) ----------
  const itensMod = [null, { system: { rankAtual: 3 } }, { system: { acumulos: 4 } }, { system: { rankAtual: 2, acumulos: 1 } }];
  const textos = ["", "   ", "=", "0", "2", "+2", "-3", "=0", "=10", "= @inteligencia", "@destino", "-@acumulos", "@rank*2", "+@rank*2", "=@forca+1",
    "@poderAtaque/2", "(@vida+1)/3", "1d6", "2d6*@rank", "-@acumulos*2", "@maiorPoder", "@nivel-@rank", "abc", "+-2", "@recurso_furia*2", "2.6", "-2.5",
    "@categoria", "@vb*2", "@armaduraCompleta*1", undefined, null, 5];
  let difMods = 0; const exMods = [];
  for (const ator of atores) {
    for (const it of itensMod) {
      for (const tx of textos) {
        const a = JSON.stringify(antigo.naurenInterpretarModificador(tx, ator, it));
        const b = JSON.stringify(novo.naurenInterpretarModificador(tx, ator, it));
        const pa = JSON.stringify(antigo.naurenPrepararModificador(tx, ator, it));
        const pb = JSON.stringify(novo.naurenPrepararModificador(tx, ator, it));
        if (a !== b || pa !== pb) { difMods++; if (exMods.length < 5) exMods.push(`"${tx}": antes ${a}/${pa}, agora ${b}/${pb}`); }
      }
    }
  }
  t(difMods === 0, `modificadores: mesmo resultado que antes em ${atores.length * itensMod.length * textos.length} combinações${difMods ? ` (${exMods.join("; ")})` : ""}`);

  // ---------- categoria, fórmula com tokens, Valor Base, escala ----------
  let difOutros = 0;
  for (const ator of atores) {
    if (ator && antigo.naurenCategoriaDoAtor(ator) !== novo.naurenCategoriaDoAtor(ator)) difOutros++;
    for (const f of ["1d8+@forca", "@danoCat+@poderAtaque", "(@nivel/2)d6", "", null, "2*max(0,@rodadaCombate-1)"]) {
      if (antigo.naurenFormulaComTokensDoAtor(f, ator) !== novo.naurenFormulaComTokensDoAtor(f, ator)) difOutros++;
    }
  }
  for (let n = -2; n <= 35; n++) {
    if (antigo.naurenValorBasePorNivel(n) !== novo.naurenValorBasePorNivel(n)) difOutros++;
    for (const c of [0, 1, 2, 3, 4, 5, "x"]) if (JSON.stringify(antigo.naurenEscalaPorCategoria(c, n)) !== JSON.stringify(novo.naurenEscalaPorCategoria(c, n))) difOutros++;
  }
  t(difOutros === 0, `Categoria, fórmula com @tokens, Valor Base e escala de monstro iguais a antes${difOutros ? ` (${difOutros} diferentes)` : ""}`);

  // ---------- contas simples ----------
  const exprs = ["1+2*3", "(1+2)*3", "-4/3", "10/0", "2.5*2", "--3", "+-2", "", "abc", "3)", "((2))", "7 - 2 - 1", "2*-3", "1e3", "Infinity"];
  let difExpr = 0;
  for (const e of exprs) {
    let a, b;
    try { a = antigo.naurenAvaliarExpressaoSimples(e); } catch (err) { a = "ERRO"; }
    try { b = motor.naurenAvaliarExpressaoSimples(e); } catch (err) { b = "ERRO"; }
    if (!Object.is(a, b)) difExpr++;
  }
  t(difExpr === 0, `contas simples (${exprs.length} casos, inclusive os inválidos) iguais a antes`);

  // ---------- limpeza da fórmula de dados antes de rolar ----------
  const formulas = ["(1+2)d10", "(0)d6+3", "( 2 * 2 )d8", "(abc)d6", "2*max(0,3-1)", "1d6+max(2,min(5,9))", "floor(7/2)d4", "1d10+6+(0*4)", "1d10+6+(1*4)",
    "1d10-(3/2)", "1d8+0d8", "1d8 + 0d12+2", "(2*3)d6+(1*2)", "abs(-3)+1d4", "max(@x,2)", "1d6+(2*3)d4", "round(2.5)+ceil(0.1)", "", "1d20", "+(0/0)"];
  let difSimp = 0; const exSimp = [];
  for (const f of formulas) {
    const a = antigo.simplificarAntigo(f), b = motor.naurenSimplificarFormulaDeDados(f);
    if (a !== b) { difSimp++; if (exSimp.length < 5) exSimp.push(`"${f}": antes "${a}", agora "${b}"`); }
  }
  t(difSimp === 0, `limpeza da fórmula de dados igual a antes em ${formulas.length} casos${difSimp ? ` (${exSimp.join("; ")})` : ""}`);
  t(motor.naurenSimplificarFormulaDeDados("(1+2)d10+(0*4)+0d8") === "3d10", "exemplo do livro: (1+2)d10 + (0*4) + 0d8 → 3d10");
  t(motor.naurenSimplificarFormulaDeDados("2*max(0,4-1)") === "2*3", "Raízes Afiadas na rodada 4: 2*max(0,4-1) → 2*3");

  // ---------- o código antigo não ficou duplicado ----------
  const ficha = fs.readFileSync(new URL("../../modulos/ficha-ator.mjs", import.meta.url), "utf8");
  const principal = fs.readFileSync(new URL("../../nauren.mjs", import.meta.url), "utf8");
  t(!/function naurenAvaliarExpressaoSimples/.test(principal) && !/function naurenValorBasePorNivel/.test(principal), "contas de fórmula só existem em regras/formulas.mjs");
  t(!/\\b\(max\|min\|floor/.test(ficha) && /naurenSimplificarFormulaDeDados\(resolvida\)/.test(ficha), "a ficha usa a limpeza do motor (sem cópia própria)");
}
