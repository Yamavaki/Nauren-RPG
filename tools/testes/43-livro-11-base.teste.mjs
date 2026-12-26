// Livro 1.0/1.1 (0.127): Condições, Remover Condição por X, Ladino (classe) e Inventor.
export default async function (t) {
  const { naurenInteracoesAoReceber: inter, naurenMaxAcumulosRemoviveis: maxRem } = await import("../../regras/condicoes.mjs");
  const tem = o => n => o[n] ?? 0;
  const Q = [{ com: "Molhado", extra: 0, remover: "todos", cancelar: true }, { com: "Congelando", extra: 0, remover: "acumulos", cancelar: false }];
  const C = [{ com: "Queimando", extra: 0, remover: "acumulos", cancelar: false }, { com: "Molhado", extra: 1, remover: "todos", cancelar: false }];
  let r = inter(Q, 2, tem({ Congelando: 5 }));
  t(r.acumulos === 2 && !r.cancelar && r.remover[0].nome === "Congelando" && r.remover[0].quantidade === 2, "2 de Queimando tiram 2 de Congelando");
  r = inter(Q, 3, tem({ Congelando: 2 }));
  t(r.remover[0].quantidade === Infinity, "tirar mais do que tem apaga a outra");
  r = inter(Q, 1, tem({ Molhado: 1, Congelando: 4 }));
  t(r.cancelar && r.acumulos === 0 && r.remover.length === 1 && r.remover[0].nome === "Molhado", "Molhado anula Queimando e o Congelando não muda");
  r = inter(C, 1, tem({ Molhado: 1 }));
  t(r.acumulos === 2 && !r.cancelar && r.remover[0].quantidade === Infinity, "Congelando em quem está Molhado: +1 e seca");
  r = inter(C, 1, tem({}));
  t(r.acumulos === 1 && !r.usadas.length, "sem a outra Condição, nada muda");
  t(maxRem(5, 3, 1) === 3 && maxRem(2, 9, 1) === 2 && maxRem(4, 5, 2) === 2 && maxRem(4, 0, 0) === 4, "Remover Condição: X de Estamina = X acúmulos, até o que tem");

  const fs = await import("node:fs");
  const ler = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  const src = ler("modulos/compendios.mjs");
  const bloco = seed => { const i = src.indexOf(`"${seed}", {`); return src.slice(i, i + 1800); };
  t(/formula: "1", aumentaPorAcumulo: true, porTurno: true/.test(bloco("condicao-sangramento")), "Sangramento por turno");
  t(/formula: "5"/.test(bloco("condicao-hemorragia")), "Hemorragia: 5 por acúmulo");
  t(/limiarAcumulos: 10, proximaEvolucaoUuid: hipotermia\.uuid/.test(bloco("condicao-congelando")) && !/estaminaCombate/.test(bloco("condicao-congelando").slice(0, 900)), "Congelando vira Hipotermia no 10 e não mexe mais na Estamina máxima");
  t(/vantagemAtaqueRecebido/.test(bloco("condicao-caido")) && /vantagemEsquiva/.test(bloco("condicao-cego")), "Caído e Cego continuam como estavam (decisão da mesa)");
  t(/limiarDanoFormula: "10", limiarCondicaoUuid: atordoado\.uuid/.test(bloco("condicao-eletrificado")), "Eletrificado: 10 de dano e Atordoado");
  const fa = ler("modulos/ficha-ator.mjs");
  t(!/action: "condicao-sangramento"/.test(fa), "Espírito Ardiloso sem Sangramento");
  const inv = ler("modulos/inventor.mjs");
  t((inv.match(/vezesMax: 2/g) ?? []).length === 2, "Elixir Verde e Remédio Não Testado: até 2 vezes");
}
