/* Nauren RPG — Códex Inventariun, vol. 1: os 15 itens do Grande Inventário (0.128). Conteúdo só: a mecânica é genérica.
 * Bônus de atributo ficam no próprio item (valem equipado); as passivas são Efeitos colocados ao equipar (efeitosAoEquipar). */
import { naurenGarantirItemNoPack } from "./compendios.mjs";
import { naurenMontarDescricao, naurenUuidPorSeed } from "../nauren.mjs";

const D = (regra, automatico, manual = "") => naurenMontarDescricao({ regra, automatico, manual });
const EM_ATAQUES = extra => ({ ativo: true, tipoAtaque: "comArma", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", ...extra });

export async function naurenSemearCodexInventariun(pack, packCondicoes) {
  if (!pack || !packCondicoes) return;
  const PASTA = "Códex Inventariun";
  let pasta = pack.folders?.find?.(f => f.name === PASTA) ?? null;
  if (!pasta) pasta = await getDocumentClass("Folder").create({ name: PASTA, type: "Item", sorting: "a" }, { pack: pack.collection }).catch(() => null);
  const folder = pasta?.id ?? null;
  const cond = seed => naurenUuidPorSeed(packCondicoes, seed);
  const novaCond = async (seed, name, img, system) => (await naurenGarantirItemNoPack(packCondicoes, seed, { name, type: "condicao", img, system })).uuid;
  const passiva = async (seed, name, img, system, descricao) => (await naurenGarantirItemNoPack(packCondicoes, `efeito-codex-${seed}`, { name, type: "efeito", img, system: { ativo: true, ...system, descricao } })).uuid;
  const mods = (...m) => (m.length ? [{ id: "", ativo: true, modificadores: m.map(([campo, valor, restringirTipoItem = ""]) => ({ campo, valor: String(valor), restringirTipoItem })) }] : []);
  const item = (seed, tier, name, type, img, system, extra = {}) => naurenGarantirItemNoPack(pack, `codex-inventariun-${seed}`, { name, type, img, ...(folder ? { folder } : {}),
    flags: { nauren: { catalogo: { tier }, ...extra } }, system: { equipado: false, ...system } });
  const amuleto = (seed, tier, name, img, bonus, passivas, descricao, resto = {}, extra = {}) => item(seed, tier, name, "armadura", img, { tipo: "Amuleto", defesaBonus: 0, efeitosVinculados: mods(...bonus), efeitosAoEquipar: passivas, acoes: [], descricao, ...resto }, extra);
  const ataques = (dado, custo, { basico = {}, pesado = {}, danoPesado = null } = {}) => [
    { nome: "Ataque Básico", custoEstamina: custo, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: `1${dado}+@poderAtaque`, aplicarNoAlvo: true }], ...basico },
    { nome: "Ataque Pesado", custoEstamina: custo + 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: danoPesado ?? `2${dado}+2*@poderAtaque`, aplicarNoAlvo: true }], ...pesado }];
  const aplicar = (uuid, formula = "") => ({ condicoesAplicadas: [{ uuid, acumulos: 1, acumulosFormula: formula, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }] });
  const uLoucura = await cond("condicao-loucura"), uEncantado = await cond("condicao-encantado");

  /* ---- Bronze ---- */
  // Remover Condição só aciona Condições: esta passiva é uma Condição discreta (sem ícone no token).
  const pAgua = await novaCond("condicao-codex-virtude-da-agua", "Virtude da Água", "icons/equipment/finger/ring-band-engraved-lines-bronze.webp", { duracaoRodadas: 0, duracaoModo: "", negativa: "nao", iconeVisivel: "ficha",
    usaGatilhos: true, gatilhos: [{ evento: "euUseiAcao", nomeAcaoContem: "Remover Condição", recurso: "vida", quantidade: "5" }, { evento: "euUseiAcao", nomeAcaoContem: "Remover Condição", recurso: "poolEspirito", quantidade: "1" }],
    descricao: D("Origem: Amuleto de Bronze. Ao usar a ação Remover Condição, restaura 5 de Vida e 1 ponto de Espírito (ou sua conversão).", "entra sozinho ao pagar para remover uma Condição; some ao desequipar o amuleto.") });
  await amuleto("amuleto-de-bronze", "bronze", "Amuleto de Bronze", "icons/equipment/finger/ring-band-engraved-lines-bronze.webp", [], [pAgua],
    D("Amuleto (Bronze). <b>Virtude da Água:</b> quando o portador usa a ação Remover Condição, ele restaura 5 de Vida e 1 ponto de Espírito, ou sua conversão.", "equipe: a passiva entra na ficha e funciona sozinha."));
  const pEsgrima = await passiva("esgrima-arcana", "Esgrima Arcana", "icons/equipment/neck/pendant-faceted-red.webp", { atributoDosAtaques: "poderMagia" }, D("Origem: Amuleto da Esgrima Arcana. Seus testes de ataque e o dano usam Poder de Magia no lugar de Poder de Ataque.", "a troca é automática em todo ataque (linha no card)."));
  await amuleto("amuleto-da-esgrima-arcana", "bronze", "Amuleto da Esgrima Arcana", "icons/equipment/neck/pendant-faceted-red.webp", [], [pEsgrima],
    D("Amuleto (Bronze). O portador usa Poder de Magia (PdM) no lugar de Poder de Ataque (PdA) para testes de ataque e dano.", "equipe: todo ataque passa a usar o PdM."));
  const pLobo = await passiva("macula-do-lobo", "Mácula da Loucura do Lobo Uivante", "icons/weapons/swords/greatsword-crossguard-barbed.webp", { usaGatilhos: true, gatilhos: [{ evento: "euAcerteiAtaque", soSeValeu: true, itemNomeContem: "Presa do Lobo", nomeAcaoContem: "Pesado", recurso: `condicaoEmMim:${uLoucura}`, quantidade: "1" }] },
    D("Origem: Presa do Lobo. Ao acertar um ataque pesado com ela, você recebe 1 acúmulo de Loucura.", "o acúmulo entra no acerto."));
  await item("presa-do-lobo", "bronze", "Presa do Lobo", "arma", "icons/weapons/swords/greatsword-crossguard-barbed.webp", { categoria: "Pesada", efeitosVinculados: mods(["forca", 2]), efeitosAoEquipar: [pLobo],
    acoes: ataques("d12", 2, { pesado: aplicar(uLoucura, "1d4") }),
    descricao: D("Espada pesada (Bronze). 1d12 + PdA. +2 de Força. <b>Mácula da loucura do lobo uivante:</b> ao acertar um ataque pesado com esta arma, você recebe 1 acúmulo de Loucura, e o alvo recebe 1d4.", "o dano, a Força e a Loucura dos dois.") });
  const pBadalar = await passiva("vislumbre-do-fim", "Vislumbre do Fim", "icons/equipment/neck/necklace-eye-orange.webp", { efeitosEmAtaques: [EM_ATAQUES({ dadosExtrasDaArma: "1", soSeFormula: "@meu_loucura>=3" })] },
    D("Origem: Badalar Eminente. Com 3 ou mais acúmulos de Loucura, 1 dado de dano a mais nos ataques com arma.", "o dado entra sozinho com 3 ou mais de Loucura."));
  await amuleto("badalar-eminente", "bronze", "Badalar Eminente", "icons/equipment/neck/necklace-eye-orange.webp", [["estamina", 2]], [pBadalar],
    D("Amuleto (Bronze). +2 de Estamina. <b>Vislumbre do Fim:</b> com 3 ou mais acúmulos de Loucura, causa 1 dado extra de dano nos ataques com arma.", "a Estamina e o dado extra."));
  await amuleto("amuleto-do-performante-delicado", "bronze", "Amuleto do Performante Delicado", "icons/equipment/finger/ring-eye-gold-red.webp", [["agilidade", 2], ["danoBonus", 5, "arma"], ["danoRecebido", 2]], [],
    D("Amuleto (Bronze). +2 de Agilidade. <b>Performance Fatal:</b> seus ataques com arma causam 5 de dano a mais. Em contrapartida, você recebe 2 de dano a mais de todas as fontes.", "os três valores entram ao equipar."));

  /* ---- Prata ---- */
  const cInflamada = await novaCond("condicao-codex-carne-inflamada", "Carne Inflamada", "icons/magic/death/hand-withered-gray.webp", { duracaoRodadas: 0, duracaoModo: "cena", negativa: "sim", acumulativel: false, curaRecebidaAMenos: "5",
    descricao: D("Origem: veneno da Lâmina do Cavaleiro Bestial. A próxima cura recebida é reduzida em 5.", "a próxima cura perde 5 e isto sai.") });
  const cVeneno = await novaCond("condicao-codex-veneno-bestial", "Veneno Bestial", "icons/magic/acid/dissolve-bone-white.webp", { acumulativel: true, acumulosMax: 99, negativa: "sim", ehVeneno: true,
    efeitosPeriodicos: [{ recurso: "dano", formula: "1", aumentaPorAcumulo: true, porTurno: false, quando: "inicioRodada" }],
    usaGatilhos: true, gatilhos: [{ evento: "inicioRodada", recurso: `condicaoEmMim:${cInflamada}`, quantidade: "1" }],
    descricao: D("Origem: Lâmina do Cavaleiro Bestial. 1 de dano por acúmulo no início da rodada. Sempre que sofre esse dano, a próxima cura recebida é reduzida em 5.", "o dano e a \"Carne Inflamada\" entram no início de cada rodada.") });
  await item("lamina-do-cavaleiro-bestial", "prata", "Lâmina do Cavaleiro Bestial", "arma", "icons/weapons/swords/greatsword-evil-green.webp", { categoria: "Pesada", efeitosVinculados: mods(["forca", 2]), efeitosAoEquipar: [],
    acoes: ataques("d10", 2, { basico: aplicar(cVeneno), pesado: aplicar(cVeneno) }),
    descricao: D("Espada pesada venenosa (Prata). 1d10 + PdA. +2 de Força. <b>Terrível:</b> ao atingir um inimigo, aplica 1 acúmulo de Veneno (1 de dano por acúmulo no início da rodada). Sempre que o alvo sofrer esse dano, a próxima cura recebida por ele é reduzida em 5.", "o veneno, o dano por rodada e a cura reduzida.") });
  await item("ravedria", "prata", "Ravedria", "arma", "icons/weapons/daggers/dagger-curved-guard-black.webp", { categoria: "Leve", efeitosVinculados: mods(["agilidade", 1]), efeitosAoEquipar: [],
    acoes: [...ataques("d4", 1, { basico: aplicar(uEncantado), pesado: aplicar(uEncantado) }),
      { nome: "Graça do Assassino", custoEstamina: 2, alcance: "campo de visão", modoAlvo: "nenhum", naoGeraPrioridade: true, lembreteNoCard: "Você reduziu alguém a 0 de Vida: ele realiza uma última ação que você escolher, sem gastar PdE nem outro recurso." }],
    descricao: D("Adaga leve encantada (Prata). 1d4 + PdA. +1 de Agilidade. Ao atingir um inimigo, causa 1 acúmulo de Encantado. <b>Graça do Assassino:</b> quando você reduz um personagem a 0 de Vida, pode gastar 2 de Estamina para obrigá-lo a realizar uma última ação, sem gastar PdE ou qualquer outro recurso.", "os ataques, o Encantado e o custo da Graça do Assassino.", "a última ação do derrotado é conduzida na mesa.") });
  const pOceano = await passiva("virtude-do-oceano", "Virtude da Água (Espada do Oceano)", "icons/weapons/swords/greatsword-guard-gem-blue.webp", { usaGatilhos: true, gatilhos: [{ evento: "euAcerteiCritico", itemNomeContem: "Espada do Oceano", recurso: "vida", quantidade: "1d6" }] },
    D("Origem: Espada do Oceano. Em um acerto crítico com ela, recupera 1d6 de Vida (o dobro se estiver submerso).", "o 1d6 entra no crítico.", "submerso, some o mesmo valor de novo."));
  await item("espada-do-oceano", "prata", "Espada do Oceano", "arma", "icons/weapons/swords/greatsword-guard-gem-blue.webp", { categoria: "Média", efeitosVinculados: mods(["espirito", 2]), efeitosAoEquipar: [pOceano], acoes: ataques("d6", 1),
    descricao: D("Espada média (Prata). 1d6 + PdA. +2 de Espírito. <b>Virtude da Água:</b> sempre que realiza um acerto crítico com ela, você recupera 1d6 de Vida. O efeito é dobrado caso esteja submerso.", "o Espírito e a cura no crítico.", "dobrar a cura se estiver submerso.") });
  const cCorrente = await novaCond("condicao-codex-contra-corrente", "Contra-corrente", "icons/equipment/neck/amulet-carved-stone-spiral-blue.webp", { acumulativel: true, acumulosMax: 5, duracaoModo: "cena", negativa: "nao",
    descricao: D("Origem: Amuleto Mono. Com 5 acúmulos, você pode gastá-los antes de um ataque para garantir um acerto crítico (Ação do amuleto).", "sobe 1 a cada acerto com arma.") });
  const cCritico = await novaCond("condicao-codex-golpe-da-corrente", "Golpe da Corrente", "icons/magic/water/wave-water-blue.webp", { duracaoModo: "cena", duracaoRodadas: 0, negativa: "nao", modificadores: [{ campo: "critMin", valor: "-19" }], usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoConsumir: 1,
    descricao: D("Origem: Amuleto Mono. Seu próximo ataque é um acerto crítico.", "o próximo teste de ataque conta como crítico; depois disso, sai.") });
  const pMono = await passiva("contra-corrente", "Contra-corrente (Amuleto Mono)", "icons/equipment/neck/amulet-carved-stone-spiral-blue.webp", { usaGatilhos: true, gatilhos: [{ evento: "euAcerteiAtaque", soSeValeu: true, tipoItemUsado: "arma", recurso: `condicaoEmMim:${cCorrente}`, quantidade: "1" }] },
    D("Origem: Amuleto Mono. Cada acerto com arma dá 1 acúmulo de Contra-corrente (até 5).", "o acúmulo entra no acerto."));
  await amuleto("amuleto-mono", "prata", "Amuleto Mono", "icons/equipment/neck/amulet-carved-stone-spiral-blue.webp", [["espirito", 1]], [pMono],
    D("Amuleto (Prata). +1 de Espírito. <b>Contra-corrente:</b> sempre que você atinge um alvo com um ataque com arma, ganha 1 acúmulo de Contra-corrente. Com 5, pode gastá-los antes de um de seus ataques para garantir um acerto crítico.", "os acúmulos e a Ação que gasta os 5 e deixa o próximo ataque crítico."),
    { acoes: [{ nome: "Contra-corrente: garantir o crítico", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", naoGeraPrioridade: true, exigeCondicaoEmMimNome: "Contra-corrente", exigeCondicaoEmMimMinimo: 5, consumirAcumulosExigidos: 5, condicaoEmMimUuid: cCritico, condicaoEmMimAcumulos: "1" }] });
  const pJade = await passiva("seiva-forte", "Seiva Forte", "icons/equipment/neck/amulet-carved-stone-cross.webp", { efeitosEmAtaques: [EM_ATAQUES({ tipoAtaque: "pesado", danoExtraDado: "5", dificuldadeNoAtaque: true })] },
    D("Origem: Amuleto de Jade. Ataques pesados causam +5 de dano, mas sempre com Dificuldade.", "o dano e a Dificuldade entram em todo Ataque Pesado."));
  await amuleto("amuleto-de-jade", "prata", "Amuleto de Jade", "icons/equipment/neck/amulet-carved-stone-cross.webp", [["vitalidade", 1]], [pJade],
    D("Amuleto (Prata). +1 de Vitalidade. <b>Seiva Forte:</b> ataques pesados causam +5 de dano, porém sempre são feitos com Dificuldade.", "a Vitalidade, o dano e a Dificuldade."));
  await amuleto("amuleto-do-vizir", "prata", "Amuleto do Vizir", "icons/equipment/neck/necklace-eye-purple-green.webp", [["inteligencia", 1], ["dadosDestino", "=0"], ["poderMagia", "@destino"]], [],
    D("Amuleto (Prata). +1 de Inteligência. <b>Segredo das Estrelas:</b> você não pode usar Dados de Destino, porém soma seu atributo Destino ao seu Poder de Magia.", "a Inteligência, o Poder de Magia e os Dados de Destino em 0 enquanto equipado."));
  await item("capelo-de-fantine", "prata", "Capelo de Fantine", "armadura", "icons/equipment/head/hat-belted-purple.webp", { tipo: "Adicional", defesaBonus: 1, efeitosVinculados: mods(["inteligencia", 1], ["danoBonus", 5, "magia"]), efeitosAoEquipar: [], acoes: [],
    descricao: D("Armadura adicional (Prata). +1 de Defesa. +1 de Inteligência. <b>Estudioso Incomum:</b> aumenta o dano causado por magias em 5. Equipamentos adicionais passam do limite de itens defensivos (armadura, capa e bota); cada personagem só pode usar 1.", "a Defesa, a Inteligência e o dano das magias.", "respeitar o limite de 1 equipamento adicional.") });
  const pPerformante = await passiva("desempenho", "Desempenho", "icons/equipment/feet/boots-armored-steel-gold-purple.webp", { minhasCondicoesCustamMais: 1, minhasCondicoesSoPrimeira: true },
    D("Origem: Sapatos do Performante. Em cada combate, a primeira Condição causada por você que for removida por um inimigo custa 1 de Estamina a mais.", "o custo sobe na janela de remover; vale uma vez por combate."));
  await item("sapatos-do-performante", "prata", "Sapatos do Performante", "armadura", "icons/equipment/feet/boots-armored-steel-gold-purple.webp", { tipo: "Bota", defesaBonus: 2, efeitosVinculados: mods(["agilidade", 1], ["espirito", 1]), efeitosAoEquipar: [pPerformante], acoes: [],
    descricao: D("Botas reforçadas (Prata). +2 de Defesa. +1 de Agilidade. +1 de Espírito. <b>Desempenho:</b> as Condições que você causa são mais difíceis de remover: a primeira removida por um inimigo custa 1 de Estamina extra.", "os bônus e o custo a mais, uma vez por combate.") });
  const cTrovao = await novaCond("condicao-codex-trovao-do-abismo", "Trovão do Abismo", "icons/magic/lightning/bolt-strike-purple.webp", { duracaoRodadas: 1, negativa: "nao", efeitosEmAtaques: [EM_ATAQUES({ escalarDadoCasas: "1", soAcaoNomeContem: "Indestrutível" })],
    descricao: D("Origem: Indestrutível. As runas brilham: o dano da arma sobe de d10 para d12 por 1 rodada.", "o dado sobe nos ataques com a Indestrutível.") });
  await item("indestrutivel", "prata", "Indestrutível (espada)", "arma", "icons/weapons/swords/greatsword-blue.webp", { categoria: "Pesada", efeitosVinculados: mods(["defesa", 1], ["forca", 2]), efeitosAoEquipar: [],
    acoes: [...ataques("d10", 2, { danoPesado: "3d10+2*@poderAtaque", basico: { exigeFormula: "@forca>=8", exigeFormulaTexto: "precisa de 8 de Força" }, pesado: { exigeFormula: "@forca>=8", exigeFormulaTexto: "precisa de 8 de Força" } }),
      { nome: "Trovão do Abismo", custoEstamina: 2, alcance: "pessoal", modoAlvo: "nenhum", prioridadeIndicador: "PA", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena", condicaoEmMimUuid: cTrovao, condicaoEmMimAcumulos: "1" }],
    descricao: D("Espada pesada (Prata). 1d10 + PdA. +1 de Defesa. +2 de Força. <b>Robusta:</b> requisito de 8 de Força; ataques pesados causam 1 dado de dano extra. <b>Trovão do Abismo</b> (P/A, 2 PdE, 1 por cena, 1 rodada): o dano causado por ela sobe de d10 para d12.", "o requisito (conta o bônus da própria espada), o dado extra e o Trovão do Abismo.") });

  /* ---- Ouro ---- */
  const pTinta = await passiva("tinta-dourada", "Tinta Dourada", "icons/equipment/neck/amulet-round-engraved-gold.webp", { usaGatilhos: true, gatilhos: [{ evento: "inicioCombate", recurso: "gracaDoDestino", quantidade: "1" }] },
    D("Origem: Amuleto de Ouro Puro. No início de cada cena de combate, seu time recebe 1 ponto de Graça do Destino.", "o ponto entra no Grupo de Jogadores ao começar o combate."));
  const ATR = [["forca", "Força"], ["agilidade", "Agilidade"], ["estamina", "Estamina"], ["inteligencia", "Inteligência"], ["destino", "Destino"]];
  await amuleto("amuleto-de-ouro-puro", "ouro", "Amuleto de Ouro Puro", "icons/equipment/neck/amulet-round-engraved-gold.webp", [["destino", 3]], [pTinta],
    D("Amuleto (Ouro). +3 de Destino. +1 em um atributo à sua escolha. <b>Tinta Dourada:</b> no início de cada cena de combate, seu time recebe 1 ponto de Graça do Destino.", "a janela pergunta o atributo ao receber o item; o ponto de Graça entra no Grupo ao começar o combate."),
    { efeitosVinculados: [...mods(["destino", 3]), ...ATR.map(([campo]) => ({ id: "", ativo: false, modificadores: [{ campo, valor: "1", restringirTipoItem: "" }] }))] },
    { escolhaAoReceber: { rotulos: ATR.map(([, n]) => `+1 de ${n}`), inicio: 1 } });
}
