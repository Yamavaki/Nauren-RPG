// Códex Inventariun e Juramentum (0.128): confere o conteúdo sem Foundry (texto dos arquivos).
export default async function (t) {
  const fs = await import("node:fs");
  const ler = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  const icones = new Set(ler("docs/criacao-ia/icones-foundry.txt").split("\n"));
  const jb2a = new Set(ler("docs/animacoes-ia/jb2a-caminhos.txt").split("\n").map(l => l.trim()));
  const inv = ler("modulos/codex-inventariun.mjs"), jur = ler("modulos/codex-juramentum.mjs");
  for (const [nome, src] of [["Inventariun", inv], ["Juramentum", jur]]) {
    const faltam = [...new Set(src.match(/icons\/[\w/-]+\.webp/g))].filter(i => !icones.has(i));
    t(!faltam.length, `${nome}: ícones existem no Foundry ${faltam.join(", ")}`);
  }
  const itens = [...inv.matchAll(/await (?:amuleto|item)\("([a-z-]+)", "(bronze|prata|ouro)"/g)];
  const conta = x => itens.filter(i => i[2] === x).length;
  t(itens.length === 15 && conta("bronze") === 5 && conta("prata") === 9 && conta("ouro") === 1, `15 itens: 5 de bronze, 9 de prata, 1 de ouro (${itens.length})`);
  const LIVRO = { "Cavaleiro Gigante": [120, 26, 7, 3], "Cavaleiro do Vale": [54, 28, 7, 2], "Cavaleiro Maldito": [154, 26, 8, 4], "Cavaleiro do Relicário": [121, 26, 8, 2], "Comandante Guyle": [176, 30, 8, 3], "Cavaleiro Bestial": [320, 24, 9, 4], "Cavaleiro Santo": [320, 30, 8, 3] };
  for (const [nome, [v, d, m, e]] of Object.entries(LIVRO)) t(new RegExp(`"${nome}", "icons[^\\n]*vida: ${v}, defesa: ${d}, movimento: ${m}, estresse: ${e},`).test(jur), `${nome}: Vida, Defesa, Movimento e Estresse do livro`);
  const maus = [...new Set(jur.match(/"jb2a\.[\w.]+"/g))].map(x => x.slice(1, -1)).filter(x => !jb2a.has(x));
  t(!maus.length, `animações existem no JB2A ${maus.join(", ")}`);
  const sons = new Set(ler("docs/animacoes/sons-forge.txt").split("\n").map(l => l.split("|")[0].trim().replace(/\.ogg$/, "")));
  const usados = [...jur.matchAll(/"jb2a\.[\w.]+", "([^"]+)"/g)].map(x => x[1]);
  t(usados.length > 15 && usados.every(x => sons.has(x)), `sons existem na lista ${usados.filter(x => !sons.has(x)).join(", ")}`);
  const nauren = ler("nauren.mjs");
  for (const campo of ["pagarReduzirDano", "atributoDosAtaques", "minhasCondicoesCustamMais", "emanacaoEvitarCom", "curaRecebidaAMenos", "empurrarColisaoCondicaoUuid", "recursoNoSucesso", "soSeValeu"])
    t(new RegExp(`${campo}: new `).test(nauren), `campo no esquema: ${campo}`);
}
