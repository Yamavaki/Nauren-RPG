// O motor de regras (pasta regras/) não pode depender do Foundry: só contas, testáveis em Node.
export default async function (t) {
  const fs = await import("node:fs");
  const pasta = new URL("../../regras/", import.meta.url);
  const arquivos = fs.readdirSync(pasta).filter(f => f.endsWith(".mjs"));
  t(arquivos.length >= 1, `regras/: ${arquivos.length} módulo(s)`);
  const proibidos = /\b(game|canvas|foundry|ui|Hooks|Roll|CONFIG|fromUuid|fromUuidSync|ChatMessage|document|window)\s*[.(]/;
  for (const f of arquivos) {
    const src = fs.readFileSync(new URL(f, pasta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "\"\"");
    const m = src.match(proibidos);
    t(!m, `regras/${f}: sem Foundry${m ? ` (achou "${m[0]}")` : ""}`);
    t(!/import\s[^;]*from\s+["']\.\.\/(modulos|nauren)/.test(fs.readFileSync(new URL(f, pasta), "utf8")), `regras/${f}: não importa código do Foundry`);
    const mod = await import(new URL(f, pasta).href);
    t(Object.keys(mod).length > 0, `regras/${f}: carrega em Node (${Object.keys(mod).length} exportações)`);
  }
}
