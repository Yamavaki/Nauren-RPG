// Fase 8 do motor de regras: o _executarAcaoInterno (o "usar uma Ação", 3.232 linhas na 0.125.0) começou a ser
// quebrado em etapas com nome. Confere que cada etapa existe, é chamada uma vez, que quem cancela devolve null e
// que a função principal confere esse null (senão a Ação seguiria depois de o jogador cancelar).
export default async function (t) {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../../modulos/ficha-ator.mjs", import.meta.url), "utf8");
  const ini = src.indexOf("  async _executarAcaoInterno(");
  const fim = src.indexOf("\n  }\n", ini);
  const principal = src.slice(ini, fim);
  const linhas = principal.split("\n").length;
  t(linhas < 2800, `_executarAcaoInterno menor (${linhas} linhas; era 3.232)`);
  const corpo = nome => { const i = src.indexOf(`  async ${nome}(`); return i < 0 ? "" : src.slice(i, src.indexOf("\n  }\n", i)); };
  const etapas = {
    _etapaConjuracaoPoderosa: true, _etapaPenitencia: true, _etapaCustosDaAcao: true,   // podem cancelar a Ação
    _etapaEscudoEImobilizacao: false, _etapaMultiplosAtaques: false, _etapaDepoisDaPrioridade: false, _etapaPermanenteECuraAliados: false
  };
  for (const [nome, cancela] of Object.entries(etapas)) {
    const c = corpo(nome);
    const chamadas = principal.split(`this.${nome}(`).length - 1;
    t(!!c && chamadas === 1, `etapa ${nome}: existe e é chamada uma vez`);
    if (cancela) {
      t(/return null;/.test(c) && !/\breturn;/.test(c), `etapa ${nome}: cancelar devolve null`);
      const m = new RegExp(`const (\\w+) = await this\\.${nome}\\(`).exec(principal);
      t(!!m && principal.includes(`if (!${m[1]}) return;`), `etapa ${nome}: a Ação para quando ela cancela`);
    } else t(!/\breturn;/.test(c), `etapa ${nome}: não tem "return;" solto (não pode cancelar sem a principal saber)`);
  }
  // as etapas que mudam a Ação devolvem a Ação nova (e a principal usa)
  for (const nome of ["_etapaConjuracaoPoderosa", "_etapaPenitencia"]) {
    t(new RegExp(`acao = rEtapa${nome.slice(6)}\\.acao;`).test(principal), `etapa ${nome}: a Ação ajustada volta para a principal`);
  }
}
