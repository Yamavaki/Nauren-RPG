/* Nauren RPG — Árvore de Subclasse do Druida (livro 1.1). Conteúdo só: a mecânica é toda genérica.
 * 27 nós em 3 vias de 3 fileiras. As posições seguem a página do Canva (assets/subclasses/druida.webp, 2819 × 4000). */
import { naurenAposentarSeeds, naurenCaminhoImagemSubclasse, naurenGarantirEfeitoDeSubclasse, naurenGarantirHabilidadeDeSubclasse, naurenGarantirItemNoPack } from "./compendios.mjs";
import { naurenMontarDescricao, naurenUuidPorSeed } from "../nauren.mjs";

const D = (regra, automatico, manual = "") => naurenMontarDescricao({ regra, automatico, manual });
/** Seeds das vias antigas que não existem mais no livro (ficam no compêndio, marcadas). */
export const NAUREN_DRUIDA_APOSENTADAS = Object.freeze(["abundancia-de-vida", "rastro-esmeralda", "florescer-de-flores", "oasis-verdejante", "bencao-dos-cristais", "forma-arauto-lunar", "bencao-solar",
  "cometa-lunar", "garras-do-senhor-da-floresta", "forma-senhor-da-floresta", "matilha", "peles-de-espinhos", "forma-sabio-dos-matos", "fortificar-as-bencaos", "circuito-de-crescimento", "lotus-astral",
  "cristal-genesis", "cultivar-a-utopia", "renascimento-verdejante"].map(s => `habilidade-druida-${s}`));
export const NAUREN_DRUIDA_CONDICOES_APOSENTADAS = Object.freeze(["condicao-jardim-das-flores-silvestres", "condicao-forma-arauto-lunar", "condicao-forma-senhor-da-floresta", "condicao-forma-sabio-dos-matos",
  "condicao-temporada-de-crescimento", "condicao-senhor-da-floresta-defesa", "condicao-senhor-da-floresta-ataque", "condicao-comunhao-do-sabio-pendente", "condicao-bencao-solar-reconjurar"]);

const GRUPO_FORMA = "forma-druida";

export async function naurenSemearSubclasseDruida(pack, packHabilidades, packCondicoes) {
  const cond = seed => naurenUuidPorSeed(packCondicoes, seed);
  const classe = seed => naurenUuidPorSeed(packHabilidades, seed);
  const novaCond = async (seed, name, img, system) => (await naurenGarantirItemNoPack(packCondicoes, seed, { name, type: "condicao", img, system })).uuid;
  const LIMPO = { acoes: [], gatilhos: [], usaGatilhos: false, efeitosEmAtaques: [], efeitosVinculados: [], modificadores: [], usaUsosPassiva: false, usaUsos: false, rankMax: 1, prioridadeIndicador: "" };
  const hab = async (seed, name, img, system, type = "habilidade") => (await naurenGarantirHabilidadeDeSubclasse(packHabilidades, seed, { name, type, img, system: Object.fromEntries(Object.entries({ ...LIMPO, ...system }).filter(([k]) => type !== "magia" || k !== "efeitosEmAtaques")) })).uuid;
  const uCresc = await cond("condicao-crescimento"), uCongelando = await cond("condicao-congelando"), uQueimando = await cond("condicao-queimando"), uMolhado = await cond("condicao-molhado"),
    uCaido = await cond("condicao-caido"), uMedo = await cond("condicao-amedrontado");
  const hInfusao = await classe("habilidade-druida-infusao-floral"), hJardim = await classe("habilidade-druida-jardim-das-flores-silvestres");
  const GANHA_CRESC = `condicaoEmMim:${uCresc}`;

  /* ---- Via 1: a semente (verde) ---- */
  const chuvaDePolen = await hab("habilidade-druida-chuva-de-polen", "Chuva de Pólen", "icons/commodities/flowers/lotus-pink.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "euCurei", itemNomeContem: "Infusão Floral", soEmOutro: true, recurso: GANHA_CRESC, quantidade: "1", limiteUsos: "1", limiteEscopo: "rodada" }],
    descricao: D("Passiva. 1 vez por rodada. A primeira vez que você restaurar Vida de um aliado com a magia Infusão Floral, ganha 1 acúmulo de Crescimento.", "o acúmulo entra sozinho na primeira cura da rodada em outra pessoa.") });
  const topiario = (await naurenGarantirEfeitoDeSubclasse(packHabilidades, "habilidade-druida-topiario", { name: "Topiário", type: "efeito", img: "icons/magic/nature/leaf-oak-wreath-glow-green.webp",
    system: { ativo: true, rankMax: 1, usaGatilhoTemplatePersistente: true, gatilhosTemplatePersistente: [{ itemAlvoUuid: hJardim, evento: "inicioTurno", disposicao: "aliados", efeito: "reduzEstresse", quantidade: "1", condicaoUuid: "", condicaoAcumulos: "1", pessoal: true }],
      descricao: D("Passiva. Aliados que iniciarem o turno dentro do seu Jardim das Flores Silvestres podem remover 1 Ponto de Estresse.", "quem começa o turno dentro do Jardim perde 1 de Estresse (se tiver).") } })).uuid;
  const cCascata = await novaCond("condicao-cascata-de-flores", "Cascata de Flores", "icons/commodities/flowers/blooms-purple.webp", { negativa: "nao", modificadores: [{ campo: "reducaoDano", valor: "10" }],
    descricao: D("Origem: Cascata de Flores (Druida). 10 de dano a menos enquanto estiver dentro do Jardim.", "entra ao pisar no Jardim e sai ao deixar a área.") });
  const soloFertil = await hab("habilidade-druida-solo-fertil", "Solo Fértil", "icons/consumables/plants/sprout-glowing-roots-green.webp", { rankMax: 2, prioridadeIndicador: "PA",
    acoes: [{ nome: "Solo Fértil", categoria: "Subclasse", custoEstamina: 2, custoMana: 3, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uCresc, condicaoEmMimAcumulos: "@rank" }],
    descricao: D("Magia (P/A). Custo: 2 PdE + 3 Mana. Duração: cena de combate. Você ganha 1 acúmulo de Crescimento. Para cada ponto além do 1º, +1 acúmulo.", "os acúmulos entram em você pelo rank.") }, "magia");
  const temporada = await hab("habilidade-druida-temporada-de-crescimento", "Temporada de Crescimento", "icons/consumables/vegetable/root-carrot-glowing-orange.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [{ evento: "condicaoAtingiuLimiar", condicaoDoContextoUuid: uCresc, recurso: "mana", quantidade: "5+5*max(1,@rank)", limiteUsos: "1", limiteEscopo: "cena" }],
    descricao: D("Passiva. 1 vez por cena. Quando você atinge 10 acúmulos de Crescimento, restaura 10 pontos de Mana. Para cada ponto além do 1º, +5.", "a Mana entra ao chegar no 10º acúmulo.") });
  const cSantuario = await novaCond("condicao-santuario-selvagem", "Santuário Selvagem", "icons/magic/unholy/hand-claw-fire-blue.webp", { duracaoRodadas: 0, negativa: "nao",
    modificadores: [{ campo: "defesa", valor: "4" }, { campo: "poderAtaque", valor: "@dono_meu_crescimento" }, { campo: "poderMagia", valor: "@dono_meu_crescimento" }],
    descricao: D("Origem: Santuário Selvagem (Druida). +4 de Defesa e +1 de Poder de Ataque e de Magia para cada acúmulo de Crescimento de quem conjurou, enquanto estiver na área.", "entra e sai com a área; o valor acompanha o Crescimento do Druida a cada turno.") });
  const santuario = await hab("habilidade-druida-santuario-selvagem", "Santuário Selvagem", "icons/magic/nature/tree-spirit-green.webp", {
    acoes: [{ nome: "Santuário Selvagem", categoria: "Subclasse", custoEstamina: 5, custoMana: 30, alcance: "pessoal", usaTemplate: true, templateTipo: "emanacao", templateTamanho: 9, modoAlvo: "nenhum",
      usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0", templatePersistenteDisposicao: "aliados", templatePersistenteCondicaoPresencaUuid: cSantuario,
      templatePersistenteSustentadoRecurso: "mana", templatePersistenteSustentadoQuantidade: "5", templatePersistenteSustentarPorRodada: true }],
    descricao: D("Magia. Alcance pessoal, raio de 9 m. Custo: 5 PdE + 30 Mana. Duração: 1 rodada; sustentação: 5 de Mana por rodada. Você e seus aliados na área têm +4 de Defesa e +1 de PdA/PdM para cada acúmulo seu de Crescimento.", "a área anda com você; quem entra recebe os bônus e quem sai perde; no início de cada rodada aparece a pergunta de sustentar.") }, "magia");

  /* ---- Via 2: as formas (marrom) ---- */
  const forma = (nome, img, mods, extra, regra, automatico) => novaCond(`condicao-${nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-")}`, nome, img, {
    grupoExclusivo: GRUPO_FORMA, grupoMaximo: 1, duracaoRodadas: 0, duracaoModo: "cena", negativa: "nao", usaTransformacao: true, transformacaoImagem: "", transformacaoTamanho: "", modificadores: mods,
    usaGatilhos: true, gatilhos: [{ evento: "vidaZerou", recurso: `removerCondicaoEmMim:self:${nome}`, quantidade: "1" }], ...extra, descricao: D(regra, automatico) });
  const arma = async (seed, name, img, alcance, basico) => (await naurenGarantirItemNoPack(packHabilidades, seed, { name, type: "arma", img, system: { equipado: true, categoria: "", acoes: [
    { nome: "Ataque Básico", custoEstamina: basico, alcance, ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: "1d8+@poderAtaque", aplicarNoAlvo: true }] },
    { nome: "Ataque Pesado", custoEstamina: basico + 1, alcance, ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: "2d8+2*@poderAtaque", aplicarNoAlvo: true }] }],
    descricao: D(`Ataque da forma (Druida): 1d20 + PdA; em um acerto, 1d8 + PdA. Pode ser feito como ataque básico ou pesado. Alcance ${alcance}.`, "a arma aparece na ficha com a forma e some com ela.") } })).uuid;
  const patada = await arma("arma-druida-patada", "Patada (Guardião)", "icons/commodities/claws/claws-bear-brown-white.webp", "1m", 1);
  const rajada = await arma("arma-druida-rajada-luminosa", "Rajada Luminosa (Espírito)", "icons/creatures/mammals/spirit-deer-herd-blue.webp", "4m", 2);
  const cGuardiao = await forma("Forma do Guardião", "icons/magic/nature/wolf-paw-glow-large-green.webp", [{ campo: "defesa", valor: "3" }], { usaConcederItem: true, concederItemUuid: patada },
    "Pele dura: +3 de Defesa. Ataque: Patada (1d8 + PdA). Dura a cena; só uma forma por vez; termina se você ficar Inconsciente.", "o bônus, a arma \"Patada\" e o fim ao chegar a 0 de Vida.");
  const cPredador = await forma("Forma do Predador", "icons/magic/nature/wolf-paw-glow-orange.webp", [{ campo: "poderAtaque", valor: "3" }], {},
    "Garras afiadas: +3 de Poder de Ataque. Libera Rasgar e Bote. Dura a cena; só uma forma por vez; termina se você ficar Inconsciente.", "o bônus e o fim ao chegar a 0 de Vida.");
  const cEspirito = await forma("Forma do Espírito", "icons/magic/nature/wolf-paw-glow-large-purple-teal.webp", [{ campo: "movimento", valor: "4" }], { usaConcederItem: true, concederItemUuid: rajada },
    "Passo leve: +4 de Movimento. Ataque: Rajada Luminosa (4 m, 1d8 + PdA). Libera Incorpóreo. Dura a cena; só uma forma por vez; termina se você ficar Inconsciente.", "o bônus, a arma \"Rajada Luminosa\" e o fim ao chegar a 0 de Vida.");
  const cLunar = await forma("Forma Lunar", "icons/creatures/mammals/deer-antlers-glowing-blue.webp", [{ campo: "poderMagia", valor: "3" }], {},
    "Runas Mágicas: +3 de Poder de Magia. Libera Raio Lunar e Revelação de Prata Pura. Dura a cena; só uma forma por vez; termina se você ficar Inconsciente.", "o bônus e o fim ao chegar a 0 de Vida.");
  const cRugido = await novaCond("condicao-rugido-soberano", "Rugido Soberano", "icons/magic/sonic/projectile-sound-rings-wave.webp", { duracaoRodadas: 1, negativa: "nao", modificadores: [{ campo: "defesa", valor: "@aliados_6m" }],
    descricao: D("Origem: Rugido Soberano (Forma do Guardião). +1 de Defesa para cada aliado a até 6 m, por 1 rodada.", "a conta acompanha os aliados que entram e saem dos 6 m.") });
  const cOculto = await novaCond("condicao-invisivel-predador", "Invisível (Predador)", "icons/magic/perception/shadow-stealth-eyes-purple.webp", { duracaoRodadas: 0, duracaoModo: "cena", negativa: "nao", removerAoAtacar: true, removerAoSofrerDano: true, removerAoConjurarMagia: true,
    usaGatilhos: true, gatilhos: [{ evento: "euUseiAcao", nomeAcaoContem: "!Assumir Forma", recurso: "removerCondicaoEmMim:self:Invisível (Predador)", quantidade: "1" }],
    descricao: D("Origem: Forma do Predador (Druida). Invisível até realizar uma ação ou sofrer dano. Não pode ser alvo de ataques, habilidades e magias que precisem de alvo.", "sai sozinha ao usar qualquer Ação ou ao sofrer dano.", "não deixar escolher você como alvo enquanto durar.") });
  const cIncorporeo = await novaCond("condicao-incorporeo", "Incorpóreo", "icons/creatures/magical/spirit-undead-ghost-blue.webp", { duracaoRodadas: 1, duracaoPorTurno: true, duracaoModo: "turnosQualquer", negativa: "nao", ataqueRecebidoFormula: "-99",
    descricao: D("Origem: Incorpóreo (Forma do Espírito). Por 1 turno, desvia automaticamente de ataques e tem movimento etéreo (atravessa paredes e estruturas sólidas).", "testes de ataque contra você falham; sai no fim do turno.", "para atravessar uma parede andando, o Mestre move o token.") });

  const EXIGE = nome => ({ exigeCondicaoEmMimNome: nome });
  const assumir = (nome, uuid) => ({ nome: `Assumir ${nome}`, categoria: "Subclasse", custoEstamina: 1, custoMana: 1, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuid, condicaoEmMimAcumulos: "1",
    efeitosEmMim: [{ tipo: "recurso", recurso: "estresse", formula: "-1", nome: "Estresse" }] });
  const encerrar = nome => ({ nome: "Encerrar a forma", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum", encerraGrupoEmMim: GRUPO_FORMA, naoGeraPrioridade: true, ...EXIGE(nome) });
  const REGRA_FORMA = "Ativa (P/A). Custo: 1 PdE + 1 Mana. Duração: cena de combate. Você se transforma e remove 1 Ponto de Estresse que possua. Somente uma forma pode estar ativa por vez; trocar de forma custa só a nova. Encerrar custa 2 PdE + 2 Mana; também termina se você ficar Inconsciente.";
  const aoAssumir = (nome, g) => ({ evento: "euUseiAcao", nomeAcaoContem: `Assumir ${nome}`, limiteUsos: "1", limiteEscopo: "turno", quantidade: "1", ...g });

  const formaGuardiao = await hab("habilidade-druida-forma-do-guardiao", "Forma do Guardião", "icons/magic/nature/wolf-paw-glow-large-green.webp", { prioridadeIndicador: "PA",
    usaGatilhos: true, gatilhos: [aoAssumir("Forma do Guardião", { recurso: `condicaoEmMim:${uCaido}`, emAreaMetros: "4", emAreaLado: "inimigos" })],
    acoes: [assumir("Forma do Guardião", cGuardiao),
      { nome: "Rugido Soberano", categoria: "Subclasse", custoEstamina: 2, alcance: "pessoal", modoAlvo: "nenhum", soEmPrioridade: true, condicaoEmMimUuid: cRugido, condicaoEmMimAcumulos: "1", ...EXIGE("Forma do Guardião") },
      { nome: "Deslumbre da Majestade", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "12m", modoAlvo: "selecionado", modoAlvoTravado: true, soEmPrioridade: true, usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno",
        numeroAlvos: 1, numeroAlvosExtraPorCrescimento: "@meu_crescimento", usaEmpurrar: true, empurrarMetros: "12", empurrarDirecao: "puxar", empurrarPeloMovimentoDoAlvo: true, movimentoEvitar: "custo", movimentoEvitarRecurso: "estamina", movimentoEvitarQuantidade: "1", ...EXIGE("Forma do Guardião") },
      encerrar("Forma do Guardião")],
    descricao: D(`${REGRA_FORMA} <b>Transformação</b> (1 vez por turno): cada inimigo a até 4 m fica Caído. <b>Pele dura:</b> +3 de Defesa. <b>Patada:</b> ataque básico e pesado, 1d8 + PdA. <b>Rugido Soberano</b> (pessoal, 6 m, 2 PdE, só em Prioridade, 1 rodada): +1 de Defesa para cada aliado no alcance. <b>Deslumbre da Majestade</b> (12 m, 2 PdE + 2 Mana, só em Prioridade, 1 vez por turno): 1 inimigo é obrigado a se mover na sua direção, sem gastar PdE, a menos que pague 1 PdE; +1 alvo por acúmulo de Crescimento.`,
      "a forma, o Estresse, o Caído em volta, a Patada na lista de armas, a Defesa do Rugido e o puxão do Deslumbre (até o Movimento do alvo, com a pergunta de pagar 1 PdE).") });
  const coroa = await hab("habilidade-druida-coroa-da-selva", "Coroa da Selva", "icons/creatures/mammals/deer-antlers-green.webp", {
    usaGatilhos: true, gatilhos: [aoAssumir("Forma do Guardião", { recurso: `condicaoEmMim:${uMedo}`, emAreaMetros: "4", emAreaLado: "inimigos" })],
    descricao: D("Passiva. 1 vez por turno. Ao ativar a Forma do Guardião, você causa Medo (Amedrontado) em todos os inimigos a até 4 m.", "entra sozinho em quem está a até 4 m.") });
  const soberania = await hab("habilidade-druida-soberania-ancestral", "Soberania Ancestral", "icons/magic/nature/vines-thorned-curled-glow-green.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [{ evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "(@rank)d8", condicaoNecessariaUuid: cGuardiao, alcance: "2" }],
    descricao: D("Passiva. Na Forma do Guardião, quando você sofre dano de um ataque de um inimigo a até 2 m, ele sofre 1d8 de dano. Para cada ponto além do 1º, +1d8.", "o dano volta sozinho para o atacante, com card.") });

  const formaPredador = await hab("habilidade-druida-forma-do-predador", "Forma do Predador", "icons/magic/nature/wolf-paw-glow-orange.webp", { prioridadeIndicador: "PA",
    usaGatilhos: true, gatilhos: [aoAssumir("Forma do Predador", { recurso: `condicaoEmMim:${cOculto}` })],
    acoes: [assumir("Forma do Predador", cPredador),
      { nome: "Rasgar", categoria: "Subclasse", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true, prioridadeIndicador: "PI", danos: [{ formula: "(max(1,@meu_crescimento))d10+@poderAtaque", aplicarNoAlvo: true }], ...EXIGE("Forma do Predador") },
      { nome: "Bote", categoria: "Subclasse", custoEstamina: 1, alcance: "18m", modoAlvo: "nenhum", soEmPrioridade: true, usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno", usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "18", moverTeleporte: true, moverMomento: "depois", ataqueNosAdjacentesDepois: "Rasgar", ...EXIGE("Forma do Predador") },
      encerrar("Forma do Predador")],
    descricao: D(`${REGRA_FORMA} <b>Transformação</b> (1 vez por turno): você fica invisível até realizar uma ação ou sofrer dano. <b>Garras afiadas:</b> +3 de PdA. <b>Rasgar</b> (Ataque Especial, 1 m, 2 PdE): 1d10 + PdA de dano, com 1d10 para cada acúmulo de Crescimento. <b>Bote</b> (18 m, 1 PdE, só em Prioridade, 1 vez por turno): salta para um espaço desocupado; se cair ao lado de inimigos, pode Rasgar cada um deles sem custo de PdE.`,
      "a forma, o Estresse e a invisibilidade; no Bote, clique na casa e responda para cada inimigo adjacente. Rasgar rola 1d10 por acúmulo de Crescimento (no mínimo 1) e soma o PdA uma vez.") });
  const chamas = await hab("habilidade-druida-coracao-de-chamas", "Coração de Chamas", "icons/magic/nature/wolf-paw-glow-small-orange.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [aoAssumir("Forma do Predador", { recurso: `condicaoEmMim:${uQueimando}`, quantidade: "@rank", emAreaMetros: "4", emAreaLado: "inimigos" })],
    descricao: D("Passiva. 1 vez por turno. Ao ativar a Forma do Predador, você causa 1 acúmulo de Queimando em todos os inimigos a até 4 m. Para cada ponto além do 1º, +1 acúmulo.", "entra sozinho em quem está a até 4 m.") });
  const selvageria = await hab("habilidade-druida-selvageria", "Selvageria", "icons/creatures/abilities/paw-print-yellow.webp", {
    efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "critMin", valor: "-min(5,@meu_crescimento)" }] }],
    descricao: D("Passiva. Seu limiar de acerto crítico aumenta em 1 para cada acúmulo de Crescimento, até no máximo 5. Seu Rasgar causa dano máximo.", "o crítico fica mais fácil conforme o Crescimento; os dados do Rasgar saem no máximo.") });

  const formaEspirito = await hab("habilidade-druida-forma-do-espirito", "Forma do Espírito", "icons/magic/nature/wolf-paw-glow-large-purple-teal.webp", { prioridadeIndicador: "PA",
    usaGatilhos: true, gatilhos: [aoAssumir("Forma do Espírito", { recurso: "oferecerAcaoDesteItem", acaoOferecidaNome: "Incorpóreo", acaoOferecidaGratis: true, acaoOferecidaDireto: true })],
    acoes: [assumir("Forma do Espírito", cEspirito),
      { nome: "Incorpóreo", categoria: "Subclasse", custoEstamina: 2, alcance: "4m", modoAlvo: "nenhum", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno", removerImobilizacaoEmMim: true, condicaoEmMimUuid: cIncorporeo, condicaoEmMimAcumulos: "1",
        usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "4", moverTeleporte: true, moverMomento: "depois", ...EXIGE("Forma do Espírito") },
      encerrar("Forma do Espírito")],
    descricao: D(`${REGRA_FORMA} <b>Transformação</b> (1 vez por turno): usa Incorpóreo automaticamente, sem custos. <b>Passo leve:</b> +4 de Movimento. <b>Rajada Luminosa:</b> ataque básico e pesado, 4 m, 2 PdE, 1d8 + PdA. <b>Incorpóreo</b> (4 m, 2 PdE, 1 turno, 1 vez por turno): teleporta-se dentro do alcance, desviando automaticamente de ataques, removendo Agarrado ou Preso e ganhando movimento etéreo pela duração.`,
      "a forma, o Estresse, a Rajada na lista de armas e o Incorpóreo ao transformar (clique na casa; Esc para ficar onde está); testes de ataque contra você falham naquele turno.", "atravessar paredes andando.") });
  const coracaoEspiritual = await hab("habilidade-druida-coracao-espiritual", "Coração Espiritual", "icons/magic/nature/wolf-paw-glow-large-teal-blue.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [aoAssumir("Forma do Espírito", { recurso: "estaminaCombate", quantidade: "@rank", emAreaMetros: "4", emAreaLado: "aliados" })],
    descricao: D("Passiva. 1 vez por turno. Ao ativar a Forma do Espírito, cada aliado a até 4 m de você restaura 1 PdE. Para cada ponto além do 1º, +1 PdE.", "a Estamina entra sozinha nos aliados a até 4 m.") });
  const naturalizar = await hab("habilidade-druida-naturalizar-a-mudanca", "Naturalizar a Mudança", "icons/creatures/mammals/deer-movement-leap-green.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [{ evento: "euUseiAcao", nomeAcaoContem: "Assumir Forma", recurso: GANHA_CRESC, quantidade: "@rank", limiteUsos: "1", limiteEscopo: "turno" }],
    descricao: D("Passiva. 1 vez por turno, quando você altera de forma, ganha 1 acúmulo de Crescimento. Para cada ponto além do 1º, +1 acúmulo.", "vale para qualquer forma que você assuma.") });

  /* ---- Via 3: a lua e a água (azul) ---- */
  const eclipse = await hab("habilidade-druida-eclipse", "Eclipse", "icons/magic/fire/orbs-silhouette-sun.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "useiMagia", recurso: "rolarLimiar", rolarDadoFace: 6, rolarLimiarFormula: "4", condicaoSeFalharUuid: uCresc, reconjurarMesmaMagia: true, reconjurarSemCusto: true, umaVezPorAcao: true, limiteUsos: "1", limiteEscopo: "rodada" }],
    descricao: D("Passiva. 1 vez por rodada. Quando você conjura uma magia, role 1d6: de 1 a 3, ganha 1 acúmulo de Crescimento; de 4 a 6, conjura novamente a magia, sem custos e sem gerar Prioridade.", "o 1d6 é rolado na primeira magia da rodada; com 4 ou mais, aparece \"Conjurar de novo\" no fim da magia.") });
  const cZenite = await novaCond("condicao-zenite-lunar", "Zênite Lunar", "icons/environment/cosmos/planet-moon-blue.webp", { acumulativel: true, acumulosMax: 4, duracaoModo: "cena", negativa: "nao", magiasDanoMaximo: true, magiasMetadeDoCusto: true, magiasSoComAcumulos: 1, instanciasSeparadas: true,
    usaGatilhos: true, gatilhos: [{ evento: "inicioRodada", recurso: "consumirAcumuloProprio", quantidade: "1" }],
    descricao: D("Origem: Zênite Lunar (Druida). O número de acúmulos é em quantas rodadas o Zênite acontece, contando a atual. Com 1, é agora: durante toda essa rodada, suas magias causam dano máximo e custam a metade.", "a contagem desce no início de cada rodada; em 1, o dano máximo e a metade do custo (arredondada para baixo) valem; depois sai.") });
  const zenite = await hab("habilidade-druida-zenite-lunar", "Zênite Lunar", "icons/environment/cosmos/planet-moon-blue.webp", { prioridadeIndicador: "PA",
    acoes: [{ nome: "Zênite Lunar", categoria: "Subclasse", custoEstamina: 1, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: cZenite, condicaoEmMimAcumulos: "1d4" }],
    descricao: D("Magia (P/A). Custo: 1 PdE + 2 Mana. Invoca o poder da Lua: role 1d4 para saber em quantas rodadas o Zênite Lunar acontece, contando a atual. Durante toda essa rodada, suas magias causam dano máximo e têm os custos reduzidos pela metade.", "você recebe \"Zênite Lunar\" com o resultado do 1d4 em acúmulos; ele conta sozinho até 1.") }, "magia");
  const cometa = await hab("habilidade-druida-cometa-boreal", "Cometa Boreal", "icons/magic/earth/projectile-moonrock-asteroid.webp", { prioridadeIndicador: "PI",
    acoes: [{ nome: "Cometa Boreal", categoria: "Subclasse", custoEstamina: 2, custoMana: 10, alcance: "12m", ehAtaque: true, atributoAtaque: "poderMagia", modoAlvo: "selecionado", modoAlvoTravado: true,
      danos: [{ formula: "6d10+@poderMagia+@meu_crescimento", aplicarNoAlvo: true }], condicoesAplicadas: [{ uuid: uCongelando, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }] }],
    descricao: D("Magia (P/I). Alcance: 12 m. Custo: 2 PdE + 10 Mana. Manifesta um cometa contra um alvo: ataque com 1d20 + PdM; em um acerto, 6d10 + PdM + 1 por acúmulo de Crescimento, e o alvo sofre 1 acúmulo de Congelando.", "ataque, dano e Congelando.") }, "magia");

  const formaLunar = await hab("habilidade-druida-forma-lunar", "Forma Lunar", "icons/creatures/mammals/deer-antlers-glowing-blue.webp", { prioridadeIndicador: "PA",
    usaGatilhos: true, gatilhos: [aoAssumir("Forma Lunar", { recurso: `condicaoEmMim:${uCongelando}`, emAreaMetros: "3", emAreaLado: "inimigos" }), { evento: "euAcerteiCritico", nomeAcaoContem: "Raio Lunar", recurso: GANHA_CRESC, quantidade: "1" }],
    acoes: [assumir("Forma Lunar", cLunar),
      { nome: "Raio Lunar", categoria: "Subclasse", custoEstamina: 1, custoMana: 2, alcance: "6m", ehAtaque: true, atributoAtaque: "poderMagia", modoAlvo: "selecionado", modoAlvoTravado: true, prioridadeIndicador: "PI", danos: [{ formula: "1d10+@poderMagia", aplicarNoAlvo: true }], ...EXIGE("Forma Lunar") },
      { nome: "Revelação de Prata Pura", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "4m", modoAlvo: "nenhum", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno", dissiparEfeito: true, ...EXIGE("Forma Lunar") },
      encerrar("Forma Lunar")],
    descricao: D(`${REGRA_FORMA} <b>Transformação</b> (1 vez por turno): cada inimigo a até 3 m sofre 1 acúmulo de Congelando. <b>Runas Mágicas:</b> +3 de PdM. <b>Raio Lunar</b> (6 m, 1 PdE + 2 Mana): ataque com 1d20 + PdM; em um acerto, 1d10 + PdM; em um crítico, você recebe 1 acúmulo de Crescimento. <b>Revelação de Prata Pura</b> (4 m, 2 PdE + 2 Mana, 1 vez por turno): dissipa um efeito causado por um inimigo dentro do alcance, encerrando todos os seus efeitos.`,
      "a forma, o Estresse, o Congelando em volta e o Crescimento no crítico; na Revelação, escolha na lista a área ou a Condição a encerrar.") });
  const minguante = await hab("habilidade-druida-presente-minguante", "Presente Minguante", "icons/commodities/currency/coin-engraved-moon-silver.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [aoAssumir("Forma Lunar", { recurso: "mana", quantidade: "1d4+max(1,@rank)-1" })],
    descricao: D("Passiva. 1 vez por turno. Ao ativar a Forma Lunar, você restaura 1d4 pontos de Mana. Para cada ponto além do 1º, +1.", "a Mana entra sozinha ao assumir a forma.") });
  const cerejeira = await hab("habilidade-druida-cerejeira-do-vale-boreal", "Cerejeira do Vale Boreal", "icons/commodities/flowers/flowers-cherry-white.webp", { prioridadeIndicador: "NP",
    acoes: [{ nome: "Cerejeira do Vale Boreal", categoria: "Subclasse", custoEstamina: 1, custoMana: 4, alcance: "3m", usaTemplate: true, templateTipo: "circle", templateTamanho: 2, modoAlvo: "nenhum",
      usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "1", templatePersistenteDisposicao: "inimigos", templatePersistenteCondicaoPorMetro: uCongelando }],
    descricao: D("Magia (N/P). Alcance: 3 m, raio de 2 m. Custo: 1 PdE + 4 Mana. Duração: 1 rodada. Cria uma árvore espectral branca em um espaço desocupado; ela é invulnerável e pode ser atravessada por aliados. Inimigos recebem 1 acúmulo de Congelando para cada 1 m percorrido na área.", "a área some depois de 1 rodada; cada inimigo que anda dentro dela recebe 1 de Congelando por metro, com card.", "a árvore fica no centro da área: inimigos não passam por essa casa.") }, "magia");

  const transbordar = await hab("habilidade-druida-transbordar", "Transbordar", "icons/magic/water/projectile-water-wave-teal.webp", { prioridadeIndicador: "NP",
    acoes: [{ nome: "Transbordar", categoria: "Subclasse", custoEstamina: 1, custoMana: 1, alcance: "3m", usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "todos",
      condicoesAplicadas: [{ uuid: uMolhado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }],
    descricao: D("Magia (N/P). Alcance: pessoal, raio de 3 m. Custo: 1 PdE + 1 Mana. Cada personagem na área, incluindo você, recebe a condição Molhado.", "centralize a área em você; todos dentro ficam Molhados.") }, "magia");
  const mareAlta = await hab("habilidade-druida-mare-alta", "Maré Alta", "icons/magic/air/air-wave-gust-blue.webp", { prioridadeIndicador: "PI",
    acoes: [{ nome: "Maré Alta", categoria: "Subclasse", custoEstamina: 4, custoMana: 10, alcance: "6m", usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "todos",
      danos: [{ formula: "(4+2*min(1,@meu_molhado))d12+@poderMagia", aplicarNoAlvo: true }] }],
    descricao: D("Magia, Ação Anunciada (P/I). Alcance: 6 m. Custo: 4 PdE + 10 Mana. Uma baleia espiritual cai sobre a área: cada personagem a até 3 m do ponto sofre 4d12 + PdM de dano. O dano aumenta em 2d12 caso você esteja com a condição Molhado.", "coloque a área: todos dentro (aliados também) sofrem o dano, com a reação de cada um; os 2d12 entram se você estiver Molhado.") }, "magia");
  const laguna = await hab("habilidade-druida-bencao-de-laguna", "Benção de Laguna", "icons/magic/water/orb-water-bubbles-blue.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "inicioRodada", recurso: "mana", quantidade: "@meu_crescimento+2*min(1,@meu_molhado)" }],
    descricao: D("Passiva. No início de cada rodada, você restaura Mana igual ao seu número de acúmulos de Crescimento. Caso esteja Molhado, restaura 2 adicionais.", "entra sozinha no início da rodada.") });

  await naurenAposentarSeeds(packHabilidades, NAUREN_DRUIDA_APOSENTADAS);
  await naurenAposentarSeeds(packCondicoes, NAUREN_DRUIDA_CONDICOES_APOSENTADAS);

  /* ---- Nós ---- */
  const X = [[5.3, 5.3, 5.3], [39.2, 39.0, 38.9], [69.9, 69.9, 69.9]], Y = [1.05, 12.7, 23.1, 34.55, 45.55, 56.8, 68.75, 79.65, 91.05];
  const no = (id, linha, coluna, nome, tipo, itemUuid, rankMax = 1, antes = [], extra = {}) => ({ id, x: X[coluna][Math.floor(linha / 3)], y: Y[linha], largura: 7.2, altura: 5.1, nome, tipo, rankMax, itemUuid,
    prerequisitos: antes.map(a => ({ id: a, linhaVisivel: false })), modificadores: [], apenasUpgrade: false, ...extra });
  const mod = (itemAlvoUuid, campo, ...valores) => ({ itemAlvoUuid, campo, modo: "substituir", valorPorRank: valores.map((v, i) => ({ rank: i + 1, valor: String(v) })) });
  const P = "Habilidade Passiva", A = "Habilidade Ativa", M = "Magia";
  const nos = [
    no("comunhao-natural", 0, 0, "Comunhão Natural", P, hInfusao, 3, [], { apenasUpgrade: true, modificadores: [
      mod(hInfusao, "acoes.0.curas.0.formula", "1d6+@poderMagia", "1d8+@poderMagia", "1d10+@poderMagia"), mod(hInfusao, "acoes.0.condicoesAplicadas.0.overrideFormulaEfeitoPeriodico", "1d6+@poderMagia", "1d8+@poderMagia", "1d10+@poderMagia")] }),
    no("comunhao-natural-alvos", 0, 1, "Comunhão Natural (alvos)", P, hInfusao, 3, ["comunhao-natural"], { apenasUpgrade: true, modificadores: [mod(hInfusao, "acoes.0.numeroAlvos", 2, 3, 4)] }),
    no("chuva-de-polen", 0, 2, "Chuva de Pólen", P, chuvaDePolen, 1, ["comunhao-natural-alvos"]),
    no("no-centro-da-floresta", 1, 0, "No Centro da Floresta", P, hJardim, 1, [], { apenasUpgrade: true, modificadores: [mod(hJardim, "acoes.0.custoEstamina", 2), mod(hJardim, "acoes.0.templatePersistenteLimiteSimultaneas", 2)] }),
    no("topiario", 1, 1, "Topiário", P, topiario, 1, ["no-centro-da-floresta", "comunhao-natural-alvos"]),
    no("cascata-de-flores", 1, 2, "Cascata de Flores", P, hJardim, 1, ["topiario"], { apenasUpgrade: true, modificadores: [mod(hJardim, "acoes.0.templateTamanhoExtraPorCrescimento", "2*(@meu_crescimento>=4)"),
      mod(hJardim, "acoes.0.templatePersistentePresencaSe", "@meu_crescimento>=4"), mod(hJardim, "acoes.0.templatePersistenteCondicaoPresencaUuid", cCascata)] }),
    no("solo-fertil", 2, 0, "Solo Fértil", M, soloFertil, 2),
    no("temporada-de-crescimento", 2, 1, "Temporada de Crescimento", P, temporada, 3, ["solo-fertil"]),
    no("santuario-selvagem", 2, 2, "Santuário Selvagem", M, santuario, 1, ["temporada-de-crescimento"]),
    no("forma-do-guardiao", 3, 0, "Forma do Guardião", A, formaGuardiao),
    no("coroa-da-selva", 3, 1, "Coroa da Selva", P, coroa, 1, ["forma-do-guardiao"]),
    no("soberania-ancestral", 3, 2, "Soberania Ancestral", P, soberania, 3, ["coroa-da-selva"]),
    no("forma-do-predador", 4, 0, "Forma do Predador", A, formaPredador),
    no("coracao-de-chamas", 4, 1, "Coração de Chamas", P, chamas, 3, ["forma-do-predador"]),
    no("selvageria", 4, 2, "Selvageria", P, selvageria, 1, ["coracao-de-chamas", "soberania-ancestral"], { modificadores: [mod(formaPredador, "acoes.1.usaDanoMaximoCondicional", "true"), mod(formaPredador, "acoes.1.formulaDanoMaximoCondicional", "1")] }),
    no("forma-do-espirito", 5, 0, "Forma do Espírito", A, formaEspirito),
    no("coracao-espiritual", 5, 1, "Coração Espiritual", P, coracaoEspiritual, 3, ["forma-do-espirito"]),
    no("naturalizar-a-mudanca", 5, 2, "Naturalizar a Mudança", P, naturalizar, 3, ["coracao-espiritual", "selvageria"]),
    no("eclipse", 6, 0, "Eclipse", P, eclipse),
    no("zenite-lunar", 6, 1, "Zênite Lunar", M, zenite, 1, ["eclipse"]),
    no("cometa-boreal", 6, 2, "Cometa Boreal", M, cometa, 1, ["zenite-lunar"]),
    no("forma-lunar", 7, 0, "Forma Lunar", A, formaLunar),
    no("presente-minguante", 7, 1, "Presente Minguante", P, minguante, 3, ["forma-lunar"]),
    no("cerejeira-do-vale-boreal", 7, 2, "Cerejeira do Vale Boreal", M, cerejeira, 1, ["presente-minguante"]),
    no("transbordar", 8, 0, "Transbordar", M, transbordar),
    no("mare-alta", 8, 1, "Maré Alta", M, mareAlta, 1, ["transbordar"]),
    no("bencao-de-laguna", 8, 2, "Benção de Laguna", P, laguna, 1, ["mare-alta"])
  ];
  await naurenGarantirItemNoPack(pack, "subclasse-druida", {
    name: "Druida — Subclasses", type: "subclasse", img: "icons/magic/nature/leaf-armor-scale-green.webp",
    system: {
      identifier: "druida-subclasses", classeIdentifier: "druida", imagemFundo: naurenCaminhoImagemSubclasse("druida"), zoomFundo: 100, nos,
      descricao: "<p>As 3 vias do Druida, sobre a mesma árvore: <b>a semente</b> (topo), a Infusão Floral, o Jardim e o Crescimento; <b>as formas</b> (meio), Guardião, Predador e Espírito; <b>a lua e a água</b> (base), magias de luar, a Forma Lunar e a condição Molhado.</p>"
    }
  });
}
