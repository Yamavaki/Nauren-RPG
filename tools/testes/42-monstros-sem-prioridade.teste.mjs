// 0.126.0: monstros que lidam com Condições e agem sem Prioridade.
// Contagem de gatilho (a partir da Nª vez / a cada N), @condicoesEmMim, @danoSofrido, "Devolver a Condição recebida"
// e as habilidades novas do compêndio de monstros.
export default async function (t) {
  const fs = await import("node:fs");
  const ler = r => fs.readFileSync(new URL(`../../${r}`, import.meta.url), "utf8");
  const c = await import("../../regras/condicoes.mjs");
  const f = await import("../../regras/formulas.mjs");

  // ---- contagem ----
  const seq = (aPartir, aCada, n = 9) => Array.from({ length: n }, (_, i) => c.naurenContagemDispara(i + 1, aPartir, aCada) ? 1 : 0).join("");
  t(seq(0, 0) === "111111111" && seq(1, 1) === "111111111", "sem contagem: sempre dispara");
  t(seq(3, 0) === "001111111", "a partir da 3ª vez: a 1ª e a 2ª passam em branco (a 3ª Condição da rodada escorrega)");
  t(seq(0, 3) === "001001001", "a cada 3 vezes: dispara na 3ª, 6ª, 9ª");
  t(seq(2, 3) === "000100100", "a partir da 2ª, a cada 3: conta a partir da 2ª (4ª, 7ª)");

  // ---- @condicoesEmMim ----
  const cond = (name, extra = {}) => ({ type: "condicao", name, system: { ativo: true, ...extra } });
  const itens = [cond("Caído"), cond("Cego"), cond("Sangramento", { acumulos: 4 }), cond("Sangramento"), cond("Facilidade", { negativa: "nao" }), cond("Preso", { ativo: false }), cond("Modelo"), { type: "habilidade", name: "Morder", system: {} }];
  const neg = i => i.system.negativa !== "nao";
  const modelo = i => i.name === "Modelo";
  t(c.naurenContarCondicoesNegativas(itens, neg, modelo) === 3, "@condicoesEmMim conta Condições negativas DIFERENTES e ativas (Caído, Cego, Sangramento): não conta acúmulos, buffs, inativas nem modelos");
  const visao = { ator: true, sys: {}, itens, contarCondicoesNegativas: () => c.naurenContarCondicoesNegativas(itens, neg, modelo), contextoGatilho: { danoSofrido: 27 } };
  t(f.naurenValorDoToken("condicoesEmMim", visao) === 3 && f.naurenValorDoToken("danoSofrido", visao) === 27, "tokens @condicoesEmMim e @danoSofrido no motor de fórmulas");
  t(f.naurenValorDoToken("danoSofrido", { ator: true, sys: {} }) === 0 && f.naurenValorDoToken("condicoesEmMim", { ator: true, sys: {} }) === 0, "fora de gatilho / sem a função: 0");

  // ---- código ligado ----
  const nauren = ler("nauren.mjs"), gat = ler("modulos/icone-condicao-token.mjs"), item = ler("modulos/ficha-item.mjs"), html = ler("templates/item-sheet.html");
  t(["aPartirDaVez", "aCadaVezes", "contagemEscopo", "danoMinimo"].every(k => new RegExp(`${k}: new StringField`).test(nauren)), "campos novos do Gatilho no schema");
  t(["aPartirDaVez", "aCadaVezes", "contagemEscopo", "danoMinimo"].every(k => html.includes(`gatilhos.{{index}}.${k}`)), "campos novos na ficha do item (filtros do Gatilho)");
  t(/devolverCondicaoRecebida: "/.test(item) && /g\.recurso === "devolverCondicaoRecebida"/.test(gat), "efeito \"Devolver a Condição recebida\" na lista e no motor dos gatilhos");
  t(/naurenContagemDispara\(n, aPartir, aCada\)/.test(gat) && /gatilhoContagem/.test(gat), "a contagem usa a regra do motor e fica guardada no item");
  t(/_apenasCandidatoUuid \?\? ""\}`/.test(gat), "0.126.1: o disjuntor de laço conta cada fatia do evento (encaminhada a outro jogador ou assumida pelo Mestre) separada");
  t(/if \(!naurenCandidatoReageAoEvento\(candidato, tipoEvento, contexto\)\) continue;/.test(gat) && gat.indexOf("naurenCandidatoReageAoEvento(candidato") < gat.indexOf("responsavel.query(NAUREN_QUERY_DISPARAR_EVENTO"), "0.126.1: quem não tem gatilho/script do evento não é processado nem recebe mensagem");
  t(/naurenDevolucoesRecentes/.test(gat), "dois espelhos não ficam devolvendo a mesma Condição um para o outro");
  const ctxDano = [ler("modulos/ficha-ator.mjs"), ler("modulos/relogio-combate.mjs"), gat, ler("modulos/descer-nivel.mjs")].join("\n").match(/naurenProcessarGatilhos\("euSofriDano", [^)]*\)/g) ?? [];
  t(ctxDano.length >= 6 && ctxDano.every(x => /danoSofrido/.test(x)), `todo "eu sofri dano" leva o dano que entrou (${ctxDano.filter(x => /danoSofrido/.test(x)).length}/${ctxDano.length})`);

  // ---- habilidades novas ----
  const { NAUREN_HAB_MONSTROS_EXTRA: extra } = await import("../../data/habilidades-monstros-extra.mjs");
  const { NAUREN_HAB_MONSTROS: gerado } = await import("../../data/habilidades-monstros.mjs");
  const icones = new Set(ler("docs/criacao-ia/icones-foundry.txt").split(/\r?\n/));
  const efeitos = new Set([...item.matchAll(/(\w+): "/g)].map(m => m[1]));
  const chavesGeradas = new Set(gerado.habilidades.map(h => h.chave));
  t(extra.length >= 7, `${extra.length} habilidades novas`);
  t(extra.every(h => gerado.pastas.includes(h.pasta)), "cada uma numa pasta que já existe no compêndio");
  t(extra.every(h => !chavesGeradas.has(h.chave)) && new Set(extra.map(h => h.chave)).size === extra.length, "chaves únicas (não colidem com o catálogo gerado)");
  t(extra.every(h => icones.has(h.img)), `ícones existem na lista do Foundry${extra.filter(h => !icones.has(h.img)).map(h => `: ${h.img}`).join("")}`);
  t(extra.every(h => (h.system.gatilhos ?? []).every(g => efeitos.has(g.recurso) && efeitos.has(g.evento))), "eventos e efeitos dos gatilhos existem");
  t(extra.every(h => h.meta?.id === h.chave && ["Atacante", "Suporte", "Defensor"].includes(h.meta.funcao[0])), "meta no formato do Criador de Monstros");
  t(/NAUREN_HAB_MONSTROS_EXTRA\]/.test(ler("modulos/criador-monstros.mjs")), "o compêndio semeia as habilidades novas junto com as geradas");
}
