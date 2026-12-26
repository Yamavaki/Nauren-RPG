/* Nauren RPG — Livros 1.0 e 1.1: leva as mudanças às fichas que já existem (0.127 em diante).
 * Mesma sequência do "Ressincronizar com o Compêndio": mantém ranks, usos gastos e recursos.
 * Cada lista roda uma vez por mundo, no Mestre. */

/** 0.127: sementes que mudaram de regra (classe do Ladino e Inventor). */
export const NAUREN_LIVRO11_SEEDS_0127 = Object.freeze(["habilidade-ladino-espirito-ardiloso", "habilidade-ladino-invisivel-no-caos", "habilidade-inventor-elixir-verde", "habilidade-inventor-remedio-nao-testado"]);
/** 0.127: Condições já aplicadas que precisam das regras novas (as demais são temporárias e vêm certas na próxima vez). */
export const NAUREN_LIVRO11_CONDICOES_0127 = Object.freeze(["Sangramento", "Hemorragia", "Queimando", "Congelando"]);
const CAMPOS_CONDICAO = ["modificadores", "efeitosPeriodicos", "interacoes", "danoRecebidoExtraFormula", "danoRecebidoExtraSoOrigem", "evolutiva", "limiarAcumulos", "proximaEvolucaoUuid", "descricao"];

/** Todos os atores do mundo, mais os tokens soltos (sem vínculo) das cenas. */
export function naurenTodosOsAtores() {
  const atores = new Set(game.actors);
  for (const cena of game.scenes) for (const t of cena.tokens) if (t.actor && !t.actorLink) atores.add(t.actor);
  return atores;
}

export async function naurenMigrarLivro11BaseV1() {
  if (!game.user.isGM || game.settings.get("nauren", "migracaoLivro11BaseV1")) return;
  const ict = await import("./icone-condicao-token.mjs");
  const pack = game.packs.find(p => p.metadata?.label === "Nauren - Condições e Venenos");
  const refs = {};
  if (pack) for (const e of await pack.getIndex()) if (NAUREN_LIVRO11_CONDICOES_0127.includes(e.name)) refs[e.name] = (await pack.getDocument(e._id)).toObject().system;
  const nomes = [];
  for (const a of naurenTodosOsAtores()) {
    const upd = [];
    for (const it of Array.from(a.items)) {
      if (NAUREN_LIVRO11_SEEDS_0127.includes(it.getFlag("nauren", "seedId"))) {
        if (await ict.naurenReconciliarItemComCompendio(it).catch(() => false)) nomes.push(`${a.name}: ${it.name}`);
      } else if (it.type === "condicao" && refs[it.name] && !it.getFlag("nauren", "modelo")) {
        const mud = { _id: it.id };
        for (const c of CAMPOS_CONDICAO) mud[`system.${c}`] = foundry.utils.deepClone(refs[it.name][c]);
        // Hemorragia antiga guardava 5 acúmulos de 1 de dano; a nova é 1 acúmulo de 5.
        if (it.name === "Hemorragia") mud["system.acumulos"] = Math.max(1, Math.floor((it.system.acumulos ?? 1) / 5) || 1);
        upd.push(mud);
      }
    }
    if (upd.length) await a.updateEmbeddedDocuments("Item", upd).catch(err => console.warn("Nauren RPG | Livro 1.1: Condições", a.name, err));
  }
  await game.settings.set("nauren", "migracaoLivro11BaseV1", true);
  await naurenCardLivro11("Livro 1.1: Condições, Ladino e Inventor", nomes);
}

/** Árvores refeitas: devolve os pontos investidos e troca a árvore pela nova. O que a árvore antiga dava sai da ficha. */
async function trocarArvore(classe, setting, titulo, seedsClasse = []) {
  if (!game.user.isGM || game.settings.get("nauren", setting)) return;
  const ict = await import("./icone-condicao-token.mjs");
  const { NaurenSubclasseHelper } = await import("./relogio-condicoes.mjs");
  const nomes = [];
  for (const a of naurenTodosOsAtores()) {
    for (const it of Array.from(a.items)) {
      if (it.type === "subclasse" && String(it.system.classeIdentifier || "").toLowerCase() === classe) {
        const gastos = (it.system.nos ?? []).reduce((t, n) => t + (n.rankAtual ?? 0), 0);
        try {
          if (gastos) await NaurenSubclasseHelper.resetarSubclasse(a, it);
          await ict.naurenReconciliarItemComCompendio(it);
          nomes.push(`${a.name}: ${gastos ? `${gastos} ponto${gastos > 1 ? "s" : ""} de Subclasse devolvido${gastos > 1 ? "s" : ""}, redistribua na árvore nova` : "árvore nova"}`);
        } catch (err) { console.warn("Nauren RPG | Livro 1.1: árvore", a.name, err); }
      } else if (seedsClasse.includes(it.getFlag("nauren", "seedId"))) await ict.naurenReconciliarItemComCompendio(it).catch(() => false);
    }
  }
  await game.settings.set("nauren", setting, true);
  await naurenCardLivro11(titulo, nomes);
}
export const naurenMigrarLivro11LadinoV1 = () => trocarArvore("ladino", "migracaoLivro11LadinoV1", "Livro 1.1: árvore nova do Ladino");

/** Místico: as mesmas habilidades, com regras novas. Mantém os pontos; Apoteose foi de /3 para /2 (o 3º ponto volta). */
export async function naurenMigrarLivro11MisticoV1() {
  if (!game.user.isGM || game.settings.get("nauren", "migracaoLivro11MisticoV1")) return;
  const ict = await import("./icone-condicao-token.mjs");
  const nomes = [];
  for (const a of naurenTodosOsAtores()) {
    let mexeu = false;
    for (const it of Array.from(a.items)) {
      if (it.type === "subclasse" && String(it.system.classeIdentifier || "").toLowerCase() === "mistico") {
        const apo = (it.system.nos ?? []).find(n => n.id === "apoteose");
        const sobra = Math.max(0, (apo?.rankAtual ?? 0) - 2);
        await ict.naurenReconciliarItemComCompendio(it).catch(() => false);
        if (sobra) {
          const nos = foundry.utils.deepClone(it.system.nos).map(n => n.id === "apoteose" ? { ...n, rankAtual: 2 } : n);
          const historico = (it.system.historico ?? []).filter(h => !/^no:apoteose:rank:([3-9]|\d{2,})$/.test(String(h.origem ?? "")));
          await it.update({ "system.nos": nos, "system.historico": historico });
          await a.update({ "system.pontosSubclasse.value": (a.system.pontosSubclasse?.value ?? 0) + sobra });
          nomes.push(`${a.name}: Apoteose agora vai até 2 (+${sobra} ponto de Subclasse)`);
        }
        mexeu = true;
      } else if (/^habilidade-mistico-/.test(it.getFlag("nauren", "seedId") ?? "")) mexeu = (await ict.naurenReconciliarItemComCompendio(it).catch(() => false)) || mexeu;
    }
    if (mexeu) nomes.push(`${a.name}: Caligrafia e Pintura com as regras novas`);
  }
  await game.settings.set("nauren", "migracaoLivro11MisticoV1", true);
  await naurenCardLivro11("Livro 1.0: Místico", nomes);
}

/** Druida: a classe inteira e a árvore são outras. Devolve os pontos, tira o que saiu do livro e entrega o que mudou de nível. */
export async function naurenMigrarLivro11DruidaV1() {
  if (!game.user.isGM || game.settings.get("nauren", "migracaoLivro11DruidaV1")) return;
  const ict = await import("./icone-condicao-token.mjs");
  const { NaurenConcessaoHelper, NaurenSubclasseHelper } = await import("./relogio-condicoes.mjs");
  const nomes = [];
  const { NAUREN_DRUIDA_APOSENTADAS, NAUREN_DRUIDA_CONDICOES_APOSENTADAS } = await import("./arvore-druida.mjs");
  const packC = game.packs.find(p => p.metadata?.label === "Nauren - Condições e Venenos");
  const nomesCond = new Set(); if (packC) for (const e of await packC.getIndex({ fields: ["flags.nauren.seedId"] })) if (NAUREN_DRUIDA_CONDICOES_APOSENTADAS.includes(e.flags?.nauren?.seedId)) nomesCond.add(e.name.replace(/^\[[^\]]*\]\s*/, ""));
  for (const a of naurenTodosOsAtores()) {
    const classe = a.items.find(i => i.type === "classe" && String(i.system.identifier || "").toLowerCase() === "druida");
    const velhas = a.items.filter(i => (i.type === "magia" && i.getFlag("nauren", "seedId") === "habilidade-druida-sabedoria-das-copas") || NAUREN_DRUIDA_APOSENTADAS.includes(i.getFlag("nauren", "seedId")) || (i.type === "condicao" && !i.getFlag("nauren", "modelo") && nomesCond.has(i.name)));
    if (!classe) { const cs = velhas.filter(i => i.type === "condicao"); if (cs.length) await a.deleteEmbeddedDocuments("Item", cs.map(i => i.id)).catch(() => {}); continue; }
    // Antes de tirar as habilidades antigas, devolve os pontos (o histórico da árvore aponta para elas).
    for (const it of a.items.filter(i => i.type === "subclasse" && String(i.system.classeIdentifier || "").toLowerCase() === "druida")) {
      const gastos = (it.system.nos ?? []).reduce((t, n) => t + (n.rankAtual ?? 0), 0);
      if (gastos) { await NaurenSubclasseHelper.resetarSubclasse(a, it).catch(err => console.warn("Nauren RPG | Druida 1.1: árvore", a.name, err)); nomes.push(`${a.name}: ${gastos} ponto${gastos > 1 ? "s" : ""} de Subclasse devolvido${gastos > 1 ? "s" : ""}, redistribua na árvore nova`); }
      else nomes.push(`${a.name}: Druida do livro 1.1`);
      await ict.naurenReconciliarItemComCompendio(it).catch(() => false);
    }
    const restam = velhas.filter(i => a.items.get(i.id));
    if (restam.length) await a.deleteEmbeddedDocuments("Item", restam.map(i => i.id)).catch(() => {});
    for (const it of Array.from(a.items)) if (it.type === "classe" || /^habilidade-druida-/.test(it.getFlag("nauren", "seedId") ?? "")) await ict.naurenReconciliarItemComCompendio(it).catch(() => false);
    const nivel = a.system.nivel ?? 1;
    const c = a.items.get(classe.id);
    for (const n of c.system.niveis ?? []) for (const x of n.nivel <= nivel ? n.itensConcedidos ?? [] : []) {
      const ref = await fromUuid(x.uuid).catch(() => null); const seed = ref?.getFlag?.("nauren", "seedId");
      if (seed && !a.items.some(i => i.getFlag("nauren", "seedId") === seed)) await NaurenConcessaoHelper.concederItem(a, c, `nivel:${n.nivel}`, x.uuid).catch(err => console.warn("Nauren RPG | Druida 1.1", a.name, err));
    }
  }
  await game.settings.set("nauren", "migracaoLivro11DruidaV1", true);
  await naurenCardLivro11("Livro 1.1: Druida novo", nomes);
}

export async function naurenCardLivro11(titulo, nomes) {
  if (!nomes.length) return;
  const { naurenPostarCard } = await import("../nauren.mjs");
  naurenPostarCard({ titulo, icone: "icons/sundries/books/book-backed-silver-red.webp", fonte: "Fichas ajustadas",
    linhas: nomes.map(n => ({ label: "Atualizado", value: n })) }).catch(() => {});
}
