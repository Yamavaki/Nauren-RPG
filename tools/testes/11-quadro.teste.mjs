// Quadro de avisos: categorias, posições, ocultas, filtro e "NOVA" (0.115).
export default async function (t) {
  const E = await import("../../modulos/escritos.mjs");
  const Q = await import("../../modulos/quadro-avisos.mjs");
  const itens = [{ nome: "P", formato: "cartaz", cartaz: { tipo: "procurado" } }, { nome: "M", formato: "cartaz", cartaz: { tipo: "missao" } }, { nome: "N", formato: "nota" }]
    .map((o, i) => ({ ...E.naurenEscritosLerJson(JSON.stringify(o))[0], id: `n${i}`, flags: i === 2 ? { nauren: { armazem: { oculto: true } } } : {} }));
  const mapa = new Map(itens.map(i => [i.id, i]));
  const armazem = { id: "q", items: Object.assign([...itens], { get: id => mapa.get(id) }), system: { modo: "quadro", quadro: { estilo: "medieval", placa: "AVISOS", categorias: ["Rumores"] } } };
  const notas = Q.naurenQuadroNotas(armazem, { mestre: true });
  t(notas[0].cat === "procurados" && notas[1].cat === "missoes" && notas[2].cat === "avisos", "categoria pelo tipo do cartaz");
  t(new Set(notas.map(n => `${Math.round(n.x)},${Math.round(n.y)}`)).size === 3, "posições automáticas sem empilhar");
  t(Q.naurenQuadroNotas(armazem).length === 2, "nota escondida não aparece para jogador");
  game.user = { isGM: false, id: "j", flags: {} };
  const h = Q.naurenQuadroHtml(armazem, { cat: "missoes" });
  t(h.includes("2 novas para você") && !h.includes("data-nq-acao") && h.includes("nq-fora"), "jogador: novas, sem ferramentas, filtro");
  game.user = { isGM: true, id: "mestre", flags: {} };
  t(Q.naurenQuadroHtml(armazem, {}, { mestre: true }).includes('<option value="Rumores"'), "categoria criada pelo Mestre");
  // 0.125.8: nome grande num detalhe do cartaz não é mais cortado em 24 letras
  const F = await import("../../modulos/escritos-formatos.mjs");
  t(F.naurenCartazNormalizar({ tipo: "recompensa", detalhes: [{ rot: "Ferrões de Abelhas Gigantes", val: "25 ƒ" }] }).detalhes[0].rot === "Ferrões de Abelhas Gigantes", "detalhe do cartaz aceita nome grande (Ferrões de Abelhas Gigantes)");
  // 0.125.8: a barrinha do Mestre não some no vão entre a nota e ela (ponte invisível + espera antes de sumir)
  const css = (await import("node:fs")).readFileSync(new URL("../../styles/nauren.css", import.meta.url), "utf8");
  t(/\.nq-ferr::before \{[^}]*bottom: 100%/.test(css) && /\.nq-ferr \{[^}]*visibility 0s linear \.6s/.test(css) && !/\.nq-ferr \{[^}]*display: none/.test(css), "barrinha do Mestre: ponte sobre o vão e 0,6 s antes de sumir");
}
