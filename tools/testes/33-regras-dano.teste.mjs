// Motor de regras (fase 1): dano e cura. Compara com a conta antiga (copiada abaixo) em milhares de casos.
export default async function (t) {
  const d = await import("../../regras/dano.mjs");
  const fs = await import("node:fs");

  // Conta ANTIGA (como estava no NaurenAlvoHelper até a 0.124.4), para garantir que nada mudou.
  const antigaPct = (extra, percentual, danoBruto) => {
    if (danoBruto <= 0) return danoBruto;
    let dano = extra ? Math.max(0, danoBruto + extra) : danoBruto;
    if (!percentual || dano <= 0) return dano;
    return Math.max(0, Math.floor(dano * (1 - percentual / 100)));
  };
  const antigaEscudo = (escudoAtual, dano) => {
    if (escudoAtual <= 0 || dano <= 0) return { escudoConsumido: 0, danoNaVida: Math.max(0, dano), escudoRestante: escudoAtual };
    const escudoConsumido = Math.min(escudoAtual, dano);
    return { escudoConsumido, danoNaVida: dano - escudoConsumido, escudoRestante: escudoAtual - escudoConsumido };
  };
  let seed = 42; const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % (b - a + 1)); };
  let difPct = 0, difEsc = 0, difDireto = 0;
  for (let i = 0; i < 5000; i++) {
    const bruto = r(-3, 60), extra = r(-4, 6), pct = [0, 0, 10, 25, 33, 50, 75, 100][r(0, 7)], red = r(0, 8), esc = r(0, 20), vida = r(0, 80);
    if (d.naurenDanoAposPercentual(bruto, { extra, percentual: pct }) !== antigaPct(extra, pct, bruto)) difPct++;
    const e1 = d.naurenDividirComEscudo(esc, bruto), e2 = antigaEscudo(esc, bruto);
    if (JSON.stringify(e1) !== JSON.stringify(e2)) difEsc++;
    // dano direto antigo: max(0, pct - red) → escudo → vida
    const finalAntigo = Math.max(0, antigaPct(extra, pct, Math.max(0, bruto)) - red);
    const escAntigo = antigaEscudo(esc, finalAntigo);
    const novo = d.naurenDanoDireto({ bruto, extra, percentual: pct, reducaoFixa: red, escudo: esc, vida });
    if (novo.final !== finalAntigo || novo.danoNaVida !== escAntigo.danoNaVida || novo.escudoRestante !== escAntigo.escudoRestante || novo.vidaNova !== Math.max(0, vida - escAntigo.danoNaVida)) difDireto++;
  }
  t(difPct === 0, `redução %: igual à conta antiga em 5000 casos${difPct ? ` (${difPct} diferentes)` : ""}`);
  t(difEsc === 0, `Escudo: igual à conta antiga em 5000 casos${difEsc ? ` (${difEsc} diferentes)` : ""}`);
  t(difDireto === 0, `dano direto completo: igual à conta antiga em 5000 casos${difDireto ? ` (${difDireto} diferentes)` : ""}`);

  // Casos do livro
  t(d.naurenDanoAposReducoes(10, { percentual: 50, reducaoFixa: 2 }) === 3, "10 de dano, metade (50%) e Redução 2 → 3 (o % vem antes)");
  t(d.naurenDanoAposReducoes(10, { extra: 2, percentual: 50 }) === 6, "Exposto +2 entra antes do %: (10+2)/2 = 6");
  t(d.naurenDanoAposReducoes(3, { reducaoFixa: 5 }) === 0, "Redução maior que o dano: 0, nunca negativo");
  t(d.naurenDanoAposPercentual(7, { percentual: 50 }) === 3, "arredonda para baixo (7 / 2 = 3)");
  let x = d.naurenDanoDireto({ bruto: 12, reducaoFixa: 2, escudo: 4, vida: 30 });
  t(x.final === 10 && x.escudoConsumido === 4 && x.danoNaVida === 6 && x.vidaNova === 24 && x.escudoRestante === 0, "Escudo absorve antes da Vida");
  x = d.naurenDanoDireto({ bruto: 12, reducaoFixa: 2, percentual: 50, escudo: 4, vida: 30, verdadeiro: true });
  t(x.final === 12 && x.escudoConsumido === 0 && x.vidaNova === 18 && x.reducaoFixa === 0, "dano verdadeiro ignora reduções e Escudo");
  t(d.naurenAjustesDoDano(d.naurenDanoDireto({ bruto: 10, reducaoFixa: 2, escudo: 3, vida: 9 })).join(" • ") === "10 antes das reduções • Redução 2 • Escudo absorveu 3", "texto dos ajustes do card");
  t(d.naurenCuraRecebida(9, 100).cura === 0 && d.naurenCuraRecebida(9, 50).cura === 4 && d.naurenCuraRecebida(9, 0).cura === 9, "cura cortada (Putrefato 100%, metade, nada)");
  t(d.naurenSomaPercentuais([50, 30, 40]) === 100 && d.naurenSomaPercentuais([25, -5]) === 25, "cortes de Condição somam e travam em 100");
  t(d.naurenVidaAposCura(18, 10, 20) === 20, "cura não passa do máximo");

  // As cópias antigas sumiram: o dano direto passa pelo helper único
  const ler = f => fs.readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
  const copia = /aplicarReducaoPercentual\([^)]*\)\s*-\s*reducao\w*\)/;
  for (const f of ["nauren.mjs", "modulos/icone-condicao-token.mjs", "modulos/itens-scripts.mjs"]) t(!copia.test(ler(f)), `${f}: sem cópia da conta de dano direto`);
  const fa = ler("modulos/ficha-ator.mjs");
  t((fa.match(/aplicarDanoDireto\(/g) ?? []).length >= 3 && !/aplicarReducaoPercentual\(token\.actor/.test(fa), "ficha-ator: Atropelador e Deflexão usam o dano direto único");
  t((ler("modulos/icone-condicao-token.mjs").match(/aplicarDanoDireto\(/g) ?? []).length === 3, "Emanação, área persistente e revide usam o dano direto único");
}
