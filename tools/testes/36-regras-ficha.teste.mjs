// Motor de regras (fase 3): cálculo da ficha. Roda o NaurenActor#prepareDerivedData em 13 fichas de mentira
// (tools/testes/fichas-falsas.mjs) e compara campo a campo com a foto tirada na 0.125.1, antes da mudança
// (tools/testes/antigo/ficha-0.125.1.json). Depois testa as contas puras do motor com casos do livro.
import "./foundry-falso.mjs";
import { fichasFalsas, fotoDaFicha } from "./fichas-falsas.mjs";
export default async function (t) {
  const fs = await import("node:fs");
  const foto = JSON.parse(fs.readFileSync(new URL("./antigo/ficha-0.125.1.json", import.meta.url), "utf8"));
  globalThis.Actor.prototype.prepareDerivedData ??= function () {};
  const { NaurenActor } = await import("../../nauren.mjs");
  const m = await import("../../regras/ficha.mjs");

  // diferença campo a campo (a ordem das chaves não importa)
  const diferencas = (a, b, caminho = "", out = []) => {
    if (out.length > 8) return out;
    if (a && b && typeof a === "object" && typeof b === "object") {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diferencas(a[k], b[k], caminho ? `${caminho}.${k}` : k, out);
    } else if (!Object.is(a, b)) out.push(`${caminho}: antes ${JSON.stringify(b)}, agora ${JSON.stringify(a)}`);
    return out;
  };
  for (const a of fichasFalsas()) {
    let erro = null;
    try { NaurenActor.prototype.prepareDerivedData.call(a); } catch (err) { erro = err; }
    const d = erro ? [`erro: ${erro.message}`] : diferencas(fotoDaFicha(a), foto[a.name]);
    t(d.length === 0, `ficha "${a.name}": igual a antes${d.length ? ` (${d.join("; ")})` : ""}`);
  }

  // ---- contas puras, com casos do livro ----
  const interpretar = v => { const s = String(v ?? "").trim(); if (!s) return null; const fixar = s[0] === "="; return { tipo: fixar ? "fixar" : "somar", valor: Number(fixar ? s.slice(1) : s) || 0 }; };
  const resolverPorRank = () => null;
  const novo = () => m.naurenCriarAcumulador({ interpretar, resolverPorRank });
  const atr = (f, a, e, i, d) => ({ forca: { value: f }, agilidade: { value: a }, estamina: { value: e }, inteligencia: { value: i }, destino: { value: d } });

  let acc = novo();
  let tt = m.naurenAtributosTotais(atr(4, 2, 3, 1, 2), acc);
  let meta = m.naurenMetaAtributos(tt, acc);
  t(meta.espirito === 3 && meta.vitalidade === 3 && meta.poderMagia === 2 && meta.poderAtaque === 3,
    "meta-atributos do livro: Espírito = Int + Des; Vitalidade = (For + Est)/2; PdM = (Int + Est)/2; PdA = (maior de For/Agi + Est)/2, para baixo");

  acc = novo();
  acc.aplicarCampo(acc.total, "defesa", "=12", 1, { type: "efeito" }, "Estatísticas Originais");
  acc.aplicarCampo(acc.total, "defesa", "-1", 1, { type: "condicao" }, "Fragmentado");
  acc.aplicarCampo(acc.total, "defesa", "=30", 1, { type: "efeito" }, "Outra trava");
  m.naurenSomarCondicoesNasTravas(acc);
  t(acc.fixados.defesa === 29 && /com Condições -1/.test(acc.fixadosOrigem.defesa), "trava \"=\" da ficha: a última vence, e a Condição ainda tira 1 por cima");
  acc = novo();
  acc.aplicarCampo(acc.total, "movimento", "=0", 1, { type: "condicao" }, "Preso");
  acc.aplicarCampo(acc.total, "movimento", "=10", 1, { type: "efeito" }, "Pé Firme");
  t(acc.fixados.movimento === 0 && acc.fixadosOrigem.movimento === "Preso", "trava de Condição (Preso =0) não é sobrescrita por trava da ficha");

  acc = novo();
  acc.somarModificadores([{ campo: "defesa", valor: "-1" }, { campo: "ataque", valor: "-@acumulos" }], acc.total, 3, { type: "condicao" }, "Veneno");
  t(acc.total.defesa === -3 && acc.total.ataque === 0, "por acúmulo: \"-1\" com 3 acúmulos vira -3; \"-@acumulos\" não multiplica de novo");

  acc = novo();
  for (const v of ["vantagem", "vantagem", "desvantagem", "nada"]) acc.aplicarCampo(acc.total, "vantagemAtaque", v, 1, null, "x");
  acc.aplicarCampo(acc.total, "vantagemAtaque", "vantagem", 1, null, "Terra Mágica", "magia");
  let c = m.naurenTotaisDeCombate({ defesa: 10, movimento: 6, nivel: 4 }, acc);
  t(c.vantagemAtaqueModo === "vantagem" && c.vantagemContagem.ataque === 1 && c.vantagemAtaqueModoPorTipoItem.magia === "vantagem" && c.vantagemAtaqueModoPorTipoItem.arma === "normal",
    "Facilidade e Dificuldade se anulam (2 − 1 = 1); \"só com Magia\" vai no bucket da Magia");
  t(c.pontosSubclasseMax === 0 && m.naurenTotaisDeCombate({ defesa: 10, movimento: 6, nivel: 5 }, novo()).pontosSubclasseMax === 5, "Pontos de Subclasse: trancados até o nível 5, que já dá 5");

  acc = novo();
  m.naurenAplicarPenalidadeEstresse(acc, 2);
  c = m.naurenTotaisDeCombate({ defesa: 10, movimento: 1 }, acc);
  t(c.defesaTotal === 8 && c.movimentoTotal === 0 && c.bonusAtaqueTotal === -2 && acc.danoBonusTotal === -2, "Estresse 2: −2 em Ataque, Defesa, Dano e Movimento (Movimento nunca abaixo de 0)");

  acc = novo();
  acc.aplicarCampo(acc.total, "critMin", "-30", 1, null, "x");
  acc.aplicarCampo(acc.total, "critFailMax", "+40", 1, null, "x");
  acc.aplicarCampo(acc.total, "reducaoDanoPercentual", "+130", 1, null, "x");
  c = m.naurenTotaisDeCombate({ defesa: 10, movimento: 6 }, acc);
  t(c.critMinTotal === 2 && c.critFailMaxTotal === 19 && c.reducaoDanoPercentualTotal === 100, "limites: crítico 2–20, falha 1–19, redução % até 100");

  acc = novo();
  acc.aplicarCampo(acc.totalPigmento, "forca", "+1", 1, null, "x");
  m.naurenAplicarBonusMenorAtributo(acc, atr(2, 3, 2, 3, 2), 1);
  t(acc.totalPigmento.estamina === 1 && acc.totalPigmento.forca === 1, "Pigmento Roxo vai no menor atributo (empate: ordem do manual, Força já subiu → Estamina)");

  t(m.naurenVidaBase({ calculoVida: "vitalidadeNivel", vitalidade: { max: 3 }, nivel: 4 }) === 12 && m.naurenVidaBase({ calculoVida: "categoria", vitalidade: { max: 2 }, nivel: 3, categoriaMonstro: 4 }) === 24
    && m.naurenVidaBase({ calculoVida: "vitalidade", vitalidade: { max: 0 }, vidaBonusPorNivelTotal: -3 }) === 1, "Vida base: Vitalidade × Nível; × Categoria; Vitalidade nunca abaixo de 1");
  t(m.naurenVidaBase({ calculoVida: "customizado", vidaFormula: "@vitalidade*x", vitalidade: { max: 2 }, nivel: 5 }, { avaliar: () => { throw new Error("x"); } }) === 10, "fórmula de Vida inválida volta para Vitalidade × Nível");
  t(m.naurenRecursoBase({ calculoMana: "customizado", manaFormula: "@espirito*2", espirito: { max: 3 }, vitalidade: { max: 1 } }, "calculoMana", "manaFormula", 3, { avaliar: f => Function(`return ${f}`)() }) === 6, "Mana por fórmula própria (@espirito*2)");

  // 0.125.12: o Bônus Manual (Opções) é a palavra final do Mestre
  acc = novo();
  acc.aplicarCampo(acc.total, "poderAtaque", "=6", 1, { type: "habilidade" }, "Estatísticas Originais (Codex)");
  m.naurenAplicarBonusManualPorCima(acc, { poderAtaque: "+3" }, interpretar);
  m.naurenSomarCondicoesNasTravas(acc);
  t(acc.fixados.poderAtaque === 9 && /Bônus Manual \+3/.test(acc.fixadosOrigem.poderAtaque), "Bônus Manual +3 soma por cima de uma trava de item (=6 → 9)");
  acc = novo();
  acc.aplicarCampo(acc.total, "poderAtaque", "=6", 1, { type: "habilidade" }, "Estatísticas Originais (Codex)");
  acc.aplicarCampo(acc.total, "poderAtaque", "-1", 1, { type: "condicao" }, "Enfraquecido");
  m.naurenAplicarBonusManualPorCima(acc, { poderAtaque: "=10" }, interpretar);
  m.naurenSomarCondicoesNasTravas(acc);
  t(acc.fixados.poderAtaque === 9 && /^Bônus Manual/.test(acc.fixadosOrigem.poderAtaque), "Bônus Manual =10 vence a trava do item (e a Condição −1 ainda vale: 9)");
  acc = novo();
  m.naurenAplicarBonusManualPorCima(acc, { poderAtaque: "+3" }, interpretar);
  t(acc.fixados.poderAtaque === undefined && !acc.somaManual, "sem trava, o +3 do Bônus Manual não conta duas vezes (já entrou no começo)");

  // 0.126.2: Bônus de Dano/Cura das Opções é TEXTO na ficha e precisa virar número antes de somar ("2" + 1 dava "21")
  const { ator, item } = await import("./fichas-falsas.mjs");
  const { NaurenActorSheet } = await import("../../modulos/ficha-ator.mjs");
  const extras = (bonus, opcoes = {}) => {
    const a = ator("Bônus das Opções", { ...opcoes, system: { bonus, ...(opcoes.system ?? {}) } });
    NaurenActor.prototype.prepareDerivedData.call(a);
    const r = NaurenActorSheet.prototype._getBonusDanoCuraDeEfeitos.call({ actor: a }, "arma");
    return { dano: r.efeitoDanoBonus, cura: r.efeitoCuraBonus, fontes: a.system.efeitoDanoBonusFontes };
  };
  const furia = () => [item("efeito", "Fúria", { ativo: true, modificadores: [{ campo: "danoBonus", valor: "+1", porRank: [] }, { campo: "curaBonus", valor: "+1", porRank: [] }] })];
  let e = extras({ danoBonus: "2", curaBonus: "2" });
  t(e.dano === 2 && e.cura === 2, `Bônus de Dano/Cura "2" nas Opções soma 2 (deu ${JSON.stringify([e.dano, e.cura])})`);
  t(e.fontes.join() === "Bônus Manual (Opções) +2", "o card mostra de onde veio o Bônus de Dano das Opções");
  e = extras({ danoBonus: "2", curaBonus: "+2" }, { items: furia() });
  t(e.dano === 3 && e.cura === 3, `Bônus das Opções 2 + Efeito +1 = 3, não 21 (deu ${JSON.stringify([e.dano, e.cura])})`);
  e = extras({ danoBonus: "+2" }, { system: { stress: { value: 1, max: 2 } } });
  t(e.dano === 1, `Bônus de Dano "+2" com 1 de Estresse = 1, não NaN (deu ${JSON.stringify(e.dano)})`);
  e = extras({ danoBonus: "-3", curaBonus: "@destino+1" });
  t(e.dano === -3 && e.cura === 3, `Bônus das Opções aceita "-3" e "@destino+1", como os outros campos (deu ${JSON.stringify([e.dano, e.cura])})`);
  e = extras({ danoBonus: "", curaBonus: "0" });
  t(e.dano === 0 && e.cura === 0 && e.fontes.length === 0, "Bônus de Dano/Cura vazio ou \"0\" não muda nada");

  // a ficha não ficou com cópia das contas
  const principal = fs.readFileSync(new URL("../../nauren.mjs", import.meta.url), "utf8");
  t(!/const aplicarCampo = \(/.test(principal) && !/const paraModo = /.test(principal) && !/function naurenResolverPorRank/.test(principal), "as contas da ficha só existem em regras/ficha.mjs");
}
