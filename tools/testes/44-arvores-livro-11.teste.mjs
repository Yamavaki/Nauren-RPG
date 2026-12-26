// Livro 1.0/1.1 (0.127): árvores do Ladino e do Druida e o Místico. Confere o conteúdo sem Foundry (texto dos arquivos).
export default async function (t) {
  const fs = await import("node:fs");
  const ler = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  const icones = new Set(ler("docs/criacao-ia/icones-foundry.txt").split("\n"));
  for (const [arq, nome] of [["modulos/arvore-ladino.mjs", "Ladino"], ["modulos/arvore-druida.mjs", "Druida"]]) {
    const src = ler(arq);
    const nos = [...src.matchAll(/\bno\("([a-z-]+)", (\d), ([\d.]+)/g)];
    t(nos.length === 27, `${nome}: 27 nós (${nos.length})`);
    t(new Set(nos.map(n => n[1])).size === 27 && new Set(nos.map(n => `${n[2]}-${n[3]}`)).size === 27, `${nome}: nós e posições sem repetir`);
    const faltam = [...new Set(src.match(/icons\/[\w/-]+\.webp/g))].filter(i => !icones.has(i));
    t(!faltam.length, `${nome}: ícones existem no Foundry ${faltam.join(", ")}`);
  }
  const c = ler("modulos/compendios.mjs");
  t(/rankMax: 2, apenasUpgrade: true, itemUuid: uuidCaligrafiaEterea/.test(c), "Místico: Apoteose até 2");
  t(/nome: "Conto Antigo, Shirintou"[\s\S]{0,260}exigeCondicaoEmMimMinimo: 5/.test(c) && !/Conto Antigo, Shirintou"[\s\S]{0,700}consumirAcumulosExigidos/.test(c), "Shirintou: exige 5 Palavras em você e não gasta");
  t(/nivel: 1, itensConcedidos: \[\{ uuid: h\.crescimento \}, \{ uuid: h\.florescerDeEspinhos \}, \{ uuid: h\.comungar \}/.test(c), "Druida: Comungar no nível 1");
  t(/nivel: 6, itensConcedidos: \[\{ uuid: h\.bencaoDaLuaPrata \}\]/.test(c) && /nivel: 4, itensConcedidos: \[\{ uuid: h\.jardimDasFloresSilvestres \}\]/.test(c), "Druida: Jardim no 4 e Benção no 6");
  t(/usosMaxPorNivel: \[\{ nivel: 7, valor: 2 \}, \{ nivel: 10, valor: 3 \}, \{ nivel: 17, valor: 4 \}, \{ nivel: 19, valor: 5 \}\]/.test(c), "Comungar: 2/3/4/5 usos por cena");
  const { naurenAvaliarExpressaoSimples: av, naurenValorDoToken: tok } = await import("../../regras/formulas.mjs");
  t(av("(4>=4)*2") === 2 && av("2*(3>=4)") === 0 && av("min(1,0)*min(1,5)==0") === 1 && av("min(1,2)*min(1,5)==0") === 0, "comparações dentro das fórmulas novas");
  const v = { ator: true, sys: {}, itens: [{ type: "condicao", name: "Crescimento", system: { acumulativel: true, acumulos: 6 } }, { type: "condicao", name: "Molhado", system: {} }] };
  t(tok("meu_crescimento", v) === 6 && tok("meu_molhado", v) === 1 && tok("meu_queimando", v) === 0, "@meu_<condição> conta os acúmulos");
}
