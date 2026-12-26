/* Nauren RPG — Árvore de Subclasse do Ladino (livro 1.0/1.1, "rework total"). Conteúdo só: a mecânica é toda genérica.
 * 27 nós em 3 vias de 3 fileiras. As posições seguem a página do Canva (assets/subclasses/ladino.webp, 2819 × 4000). */
import { naurenAposentarSeeds, naurenCaminhoImagemSubclasse, naurenGarantirHabilidadeDeSubclasse, naurenGarantirItemNoPack } from "./compendios.mjs";
import { naurenMontarDescricao, naurenUuidPorSeed } from "../nauren.mjs";

const EA = "recursoCustom:espiritoardiloso";
const custoEA = q => [{ recurso: EA, quantidade: String(q), ativo: true, quantidadePorRank: [], condicaoParaAtivar: "" }];
const D = (regra, automatico, manual = "") => naurenMontarDescricao({ regra, automatico, manual });
/** Efeito em ataques com os campos comuns já preenchidos. */
const EM_ATAQUES = extra => ({ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", ...extra });

/** Habilidades das vias antigas que não existem mais no livro (ficam no compêndio, marcadas). */
export const NAUREN_LADINO_APOSENTADAS = Object.freeze(["habilidade-ladino-tecnica-suja", "habilidade-ladino-esquiva-galante", "habilidade-ladino-esquiva-elegante",
  "habilidade-ladino-flor-cintilante", "habilidade-ladino-avaliar", "habilidade-ladino-fazer-em-silencio", "habilidade-ladino-tecnica-sinistra", "habilidade-ladino-impiedoso",
  "habilidade-ladino-oportunista-ao-extremo", "habilidade-ladino-roubar-vontade", "habilidade-ladino-tudo-e-meu", "habilidade-ladino-a-isca-perfeita"]);

export async function naurenSemearSubclasseLadino(pack, packHabilidades, packCondicoes, h) {
  const cond = seed => naurenUuidPorSeed(packCondicoes, seed);
  const novaCond = async (seed, name, img, system) => (await naurenGarantirItemNoPack(packCondicoes, seed, { name, type: "condicao", img, system })).uuid;
  const hab = async (seed, name, img, system) => (await naurenGarantirHabilidadeDeSubclasse(packHabilidades, seed, { name, type: "habilidade", img,
    // Zera o que as versões antigas destas habilidades usavam (o compêndio mantém campo ausente).
    system: { acoes: [], gatilhos: [], usaGatilhos: false, efeitosEmAtaques: [], usosExtrasEm: [], efeitosVinculados: [], modificadores: [], bonusTesteEstudo: "", acoesGratisPrimeiraRodada: "",
      usaUsosPassiva: false, usaUsos: false, rankMax: 1, prioridadeIndicador: "", regrasExtras: {}, ...system } })).uuid;
  const uSangramento = await cond("condicao-sangramento"), uHemorragia = await cond("condicao-hemorragia"), uMedo = await cond("condicao-amedrontado"), uFacilidade = await cond("condicao-vantagem-proximo-ataque");

  // ---- Condições desta árvore ----
  const cPreparado = await novaCond("condicao-preparado", "Preparado", "icons/skills/targeting/crosshair-pointed-orange.webp", {
    duracaoModo: "cena", negativa: "nao", usaProximaAcao: true, proximaAcaoReducaoEstamina: "3", proximaAcaoConsumir: 1,
    descricao: D("Origem: Preparação (Ladino). Sua próxima ação custa 3 PdE a menos.", "a próxima Ação com custo de Estamina sai 3 mais barata (mínimo 0) e gasta isto.") });
  const cConspirado = await novaCond("condicao-conspirado", "Conspirado", "icons/magic/control/fear-fright-shadow-monster-purple.webp", {
    duracaoModo: "cena", duracaoRodadas: 0, negativa: "nao", modificadores: [{ campo: "defesa", valor: "-2" }, { campo: "poderAtaque", valor: "2" }],
    descricao: D("Origem: Conspirar (Ladino). +2 de Poder de Ataque e −2 de Defesa até o fim da cena.", "os dois valores entram na ficha; sai no fim do combate.") });
  const cManipular = await novaCond("condicao-manipular-a-verdade", "Manipular a Verdade", "icons/magic/perception/hand-eye-pink.webp", {
    duracaoModo: "cena", negativa: "nao", ataqueRecebidoFormula: "-5", ataqueRecebidoPerguntar: true,
    descricao: D("Origem: Manipular a Verdade (Ladino). +5 de Defesa contra um ataque à sua escolha, uma vez, até o fim da cena.", "a cada ataque recebido aparece \"Usar agora?\"; usando, o ataque conta 5 a menos contra a sua Defesa e isto sai.") });
  const cJackpot = await novaCond("condicao-jackpot", "JackPot!", "icons/sundries/gaming/gaming-set-dice.webp", {
    duracaoModo: "viradaRodada", duracaoRodadas: 1, negativa: "nao", multiplicaDano: 2,
    descricao: D("Origem: JackPot! (Ladino). Você causa o dobro de dano durante esta rodada.", "todo dano seu sai dobrado (linha no card); sai na virada da rodada.") });
  const cAcovardado = await novaCond("condicao-ridicularizado", "Ridicularizado", "icons/magic/fire/dagger-rune-enchant-teal.webp", {
    duracaoRodadas: 0, duracaoModo: "cena", negativa: "sim", modificadores: [{ campo: "vantagemAtaque", valor: "desvantagem" }], usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoConsumir: 1,
    descricao: D("Origem: Acovardar (Ladino). O próximo teste de ataque é feito com Dificuldade.", "Dificuldade no próximo ataque; sai depois dele.") });

  // ---- Via 1: a lâmina ----
  const laminaCorrupta = await hab("habilidade-ladino-lamina-corrupta", "Lâmina Corrupta", "icons/skills/melee/weapons-crossed-daggers-orange.webp", {
    efeitosEmAtaques: [EM_ATAQUES({ tipoAtaque: "basico", tipoArma: "Leve", condicaoUuid: uSangramento })],
    descricao: D("Passiva. Seus ataques básicos com armas leves causam 1 acúmulo de Sangramento em um acerto.", "entra sozinho no Ataque Básico com arma Leve que acertar.") });
  const estocadaProfunda = await hab("habilidade-ladino-estocada-profunda", "Estocada Profunda", "icons/skills/melee/strike-dagger-blood-red.webp", { prioridadeIndicador: "PI",
    acoes: [{ nome: "Estocada Profunda", categoria: "Subclasse", custoEstamina: 3, custosRecursoProprio: custoEA(2), alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
      usaArmaEscolhida: true, armaEscolhidaQualAtaque: "basico", danos: [],
      condicoesAplicadas: [{ uuid: uHemorragia, acumulos: 1, acumulosFormula: "1d4", ativo: true, soSeAcertar: true, perguntarParaEvitar: false }] }],
    descricao: D("Ataque Especial (P/I). Alcance 1 m. Custo: 3 PdE + 2 Espírito Ardiloso. Ataque com 1d20 + PdA. Em um acerto, causa o dano da sua arma + PdA e 1d4 acúmulos de Hemorragia.", "escolha a arma equipada; no acerto, rola 1d4 e aplica a Hemorragia.") });
  const vitimaDaNoite = await hab("habilidade-ladino-vitima-da-noite", "Vítima da Noite", "icons/commodities/currency/coin-engraved-skull-gold.webp", {
    usaGatilhos: true, gatilhos: [
      { evento: "inimigoCaiu", recurso: EA, quantidade: "1", alvoComMinhaCondicaoNome: "Analisado" },
      { evento: "inimigoCaiu", recurso: "recuperarUsoEscolhido", quantidade: "1", alvoComMinhaCondicaoNome: "Analisado", recuperarSoDaClasse: true }],
    descricao: D("Passiva. Quando um inimigo com pelo menos 1 acúmulo de Analisado morre, você recupera 1 ponto de Espírito Ardiloso e 1 uso de uma das suas habilidades de Ladino.", "quando a Vida dele chega a 0 (não importa quem matou), o ponto volta e aparece a escolha da habilidade.") });
  const preparacao = await hab("habilidade-ladino-preparacao", "Preparação", "icons/skills/targeting/crosshair-pointed-orange.webp", { rankMax: 3, prioridadeIndicador: "PA",
    usosExtrasEm: [{ itemNome: "Preparação", valor: "@rank-1", alvo: "" }],
    acoes: [{ nome: "Preparação", categoria: "Subclasse", custoEstamina: 0, custosRecursoProprio: custoEA(2), alcance: "pessoal", modoAlvo: "nenhum", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena", condicaoEmMimUuid: cPreparado, condicaoEmMimAcumulos: "1" }],
    descricao: D("Ativa (P/A). Custo: 2 Espírito Ardiloso. 1 vez por cena. Reduz o custo da sua próxima ação em 3 PdE. Para cada ponto além do 1º, +1 uso.", "você recebe \"Preparado\"; a próxima Ação que custa Estamina sai 3 mais barata.") });
  const passoGatuno = await hab("habilidade-ladino-passo-gatuno", "Passo Gatuno", "icons/skills/movement/figure-running-gray.webp", { rankMax: 3,
    efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "movimento", valor: "@rank+1" }] }],
    descricao: D("Passiva. +2 m de Movimento. Para cada ponto além do 1º, +1 m.", "entra no Movimento da ficha.") });
  const modusOperandi = await hab("habilidade-ladino-modus-operandi", "Modus Operandi", "icons/skills/melee/sword-engraved-glow-purple.webp", { prioridadeIndicador: "PI",
    acoes: [{ nome: "Modus Operandi", categoria: "Subclasse", custoEstamina: 5, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true, usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena",
      usaArmaEscolhida: true, armaEscolhidaQualAtaque: "basico", usaArmaEscolhidaHerdarAlcance: true, danos: [], usaMultiplosAtaques: true, quantidadeAtaques: "@analisadoAlvo", exigeAnalisadoMinimo: 1 }],
    descricao: D("Ativa (P/I). Alcance da sua arma. Custo: 5 PdE. 1 vez por cena. Realize um ataque básico com arma contra um alvo para cada acúmulo de Analisado que ele possua.", "escolha a arma; sai um ataque completo (teste e dano) por acúmulo de Analisado seu no alvo. Sem Analisado no alvo, avisa e não gasta nada.") });
  const jogoRapido = await hab("habilidade-ladino-jogo-rapido", "Jogo Rápido", "icons/skills/melee/maneuver-daggers-paired-orange.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "euEsquivei", recurso: "atacarComArmaNoAtacante", quantidade: "1" }],
    descricao: D("Passiva. Quando você é bem-sucedido em um teste de Esquiva, pode imediatamente realizar um Ataque com arma contra um alvo, sem custo de PdE.", "ao esquivar aparece \"Atacar agora com a sua arma, sem custo?\", já mirando quem atacou.", "para atacar outro alvo, mude a mira antes de confirmar.") });
  const jogoDePernas = await hab("habilidade-ladino-jogo-de-pernas", "Jogo de Pernas", "icons/skills/movement/feet-winged-boots-brown.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [{ evento: "euEsquivei", recurso: "moverEscolhendo", quantidade: "@rank" }],
    descricao: D("Passiva. Quando você é bem-sucedido em um teste de Esquiva, pode se mover 1 m em qualquer direção, sem custo. Para cada ponto além do 1º, +1 m.", "ao esquivar aparece a prévia no mapa para se mover (Esc = ficar).") });
  const virarOJogo = await hab("habilidade-ladino-virar-o-jogo", "Virar o Jogo", "icons/sundries/gaming/dice-pair-white-green.webp", { prioridadeIndicador: "NP",
    efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "agilidade", valor: "1" }] }],
    acoes: [{ nome: "Esquivar na Prioridade", categoria: "Subclasse", custoEstamina: 0, custosRecursoProprio: custoEA(1), alcance: "pessoal", modoAlvo: "nenhum", naoGeraPrioridade: true, lembreteNoCard: "pode fazer um teste de Esquiva contra este ataque, mesmo feito em Prioridade" }],
    descricao: D("Passiva. +1 de Agilidade. Além disso, você pode gastar 1 Espírito Ardiloso para fazer testes de Esquiva contra ataques, mesmo que sejam feitos durante uma Prioridade contra você.", "a Agilidade entra na ficha; a Ação \"Esquivar na Prioridade\" cobra o ponto e registra no card.", "use a Ação antes de escolher Esquivar num ataque feito em Prioridade (a janela de reação mostra a Esquiva para todos).") });

  // ---- Via 2: a aranha ----
  const conspirar = await hab("habilidade-ladino-conspirar", "Conspirar", "icons/skills/social/theft-pickpocket-bribery-brown.webp", { prioridadeIndicador: "PA",
    acoes: [{ nome: "Conspirar", categoria: "Subclasse", custoEstamina: 1, custosRecursoProprio: custoEA(1), alcance: "campo de visão", modoAlvo: "selecionado", modoAlvoTravado: true, alvoSoAliadosMenosEu: true,
      condicoesAplicadas: [{ uuid: cConspirado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }],
    descricao: D("Ativa (P/A). Custo: 1 PdE + 1 Espírito Ardiloso. Duração: 1 cena. Provoca um aliado que possa te ouvir: +2 de PdA, mas −2 de Defesa.", "o aliado marcado recebe \"Conspirado\" até o fim do combate.") });
  const verdadeAtordoante = await hab("habilidade-ladino-verdade-atordoante", "Verdade Atordoante", "icons/magic/perception/eye-winged-pink.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [{ evento: "euRoubeiPrioridade", recurso: "darEstaminaAoAlvo", quantidade: "@rank", soDeAliado: true }],
    descricao: D("Passiva. Quando você rouba a Prioridade de um aliado com Oportunismo, ele restaura 1 PdE. Para cada ponto além do 1º, +1 PdE.", "ao tomar a Prioridade pelo card, o aliado recebe a Estamina.") });
  const manipular = await hab("habilidade-ladino-manipular-a-verdade", "Manipular a Verdade", "icons/magic/perception/hand-eye-pink.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "euRoubeiPrioridade", recurso: "condicaoEmQuemRecebeu", efeitoUuid: cManipular, quantidade: "1", soDeAliado: true }],
    descricao: D("Passiva. Duração: 1 cena ou até ser usado. Quando você rouba a Prioridade de um aliado com Oportunismo, ele recebe +5 de Defesa, que pode usar 1 vez contra um ataque à escolha dele.", "o aliado recebe \"Manipular a Verdade\"; a cada ataque contra ele aparece \"Usar agora?\".") });
  const olharDaMorte = await hab("habilidade-ladino-olhar-da-morte", "Olhar da Morte", "icons/magic/perception/eye-slit-pink.webp", { rankMax: 3,
    usosExtrasEm: [{ itemNome: "Análise Paciente", valor: "@rank" }],
    descricao: D("Passiva. +1 uso de Análise Paciente. Para cada ponto além do 1º, +1 uso.", "o máximo de usos da Ação \"Analisar\" sobe na hora.") });
  const marcarOAlvo = await hab("habilidade-ladino-marcar-o-alvo", "Marcar o Alvo", "icons/skills/targeting/crosshair-hex-red.webp", { rankMax: 3,
    efeitosEmAtaques: [EM_ATAQUES({ criticoPorAnalisadoMax: "@rank+2" })],
    descricao: D("Passiva. Seu limiar de Acerto Crítico contra um alvo aumenta em 1 para cada acúmulo de Analisado que ele possua, até o máximo de 3. Para cada ponto além do 1º, o máximo sobe 1.", "entra em todo ataque contra um alvo que você analisou; o card mostra quanto. Não gasta o Analisado.") });
  const oportunidade = await hab("habilidade-ladino-oportunidade-das-sombras", "Oportunidade das Sombras", "icons/magic/perception/silhouette-stealth-shadow.webp", {
    efeitosEmAtaques: [EM_ATAQUES({ soEmPrioridadeRoubada: true, danoMaximo: true })],
    descricao: D("Passiva. Quando você acerta um ataque durante uma Prioridade roubada com Oportunismo, causa o dano máximo do ataque.", "ataques feitos na Prioridade que você roubou saem com o dano no máximo.") });
  const inquisidor = await hab("habilidade-ladino-olhar-do-inquisidor", "Olhar do Inquisidor", "icons/equipment/neck/amulet-carved-stone-eye.webp", { rankMax: 3, bonusTesteEstudo: "1",
    descricao: D("Passiva. +1 nos testes de Análise Paciente. Para cada ponto além do 1º, +1.", "o teste do \"Analisar\" soma o rank.") });
  const quebraCabeca = await hab("habilidade-ladino-quebra-cabeca", "Quebra-Cabeça", "icons/sundries/gaming/rune-card.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "alguemErrouAtaque", soDeAliado: true, alvoComMinhaCondicaoNome: "Analisado", recurso: "recuperarUsoEscolhido", recuperarSoItens: "Análise Paciente", pagarRecurso: EA, pagarQuantidade: "1", limiteUsos: "1", limiteEscopo: "rodada", quantidade: "1" }],
    descricao: D("Passiva. 1 vez por rodada. Quando um aliado erra um ataque em um inimigo com pelo menos 1 acúmulo de Analisado, você pode gastar 1 Espírito Ardiloso para recuperar 1 uso de Análise Paciente.", "quando acontece (e a Análise tem uso gasto), aparece a pergunta com o custo.") });
  const caminho = await hab("habilidade-ladino-caminho-para-a-vitoria", "Caminho para a Vitória", "icons/skills/wounds/anatomy-organ-heart-red.webp", {
    regrasExtras: { facilidadeAnaliseComAnalisado: 3, facilidadeEsquivaComAnalisado: 6 },
    descricao: D("Passiva. Contra inimigos com acúmulos de Analisado: 3 ou mais, Facilidade nos seus testes de Análise Paciente contra ele; 6 ou mais, também Facilidade nos seus testes de Esquiva contra ele.", "as duas Facilidades entram sozinhas (a chance na janela de reação já conta).") });

  // ---- Via 3: a caveira ----
  const roubarDestino = await hab("habilidade-ladino-roubar-destino", "Roubar Destino", "icons/skills/social/orb-gold-claw-yellow.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "euAcerteiAtaque", recurso: "roubarDestino", quantidade: "1" }],
    descricao: D("Passiva. Quando você causa dano a um inimigo com um ataque bem-sucedido, pode roubar 1 Dado de Destino dele: você restaura 1 e ele perde 1.", "ao acertar, sai 1 dele e entra 1 para você (até o seu máximo). Sem Dados no alvo, o card avisa.") });
  const ouroNaMorte = await hab("habilidade-ladino-ouro-na-morte", "Ouro na Morte", "icons/commodities/currency/coins-plain-pouch-gold.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "euMateiAlguem", recurso: "roubarDestino", quantidade: "99" }],
    descricao: D("Passiva. Ao derrotar um inimigo, você recupera Dados de Destino iguais aos que ele ainda possuía e não havia gasto.", "ao derrotar alguém, os Dados que sobraram nele vêm para você (até o seu máximo).") });
  const jackpot = await hab("habilidade-ladino-jackpot", "JackPot!", "icons/sundries/gaming/gaming-set-dice.webp", { prioridadeIndicador: "NP", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "rodada",
    acoes: [{ nome: "JackPot! (2 PdE)", categoria: "Subclasse", custoEstamina: 2, alcance: "pessoal", modoAlvo: "nenhum", jackpotCondicaoUuid: cJackpot },
      { nome: "JackPot! (2 Espírito Ardiloso)", categoria: "Subclasse", custoEstamina: 0, custosRecursoProprio: custoEA(2), alcance: "pessoal", modoAlvo: "nenhum", jackpotCondicaoUuid: cJackpot }],
    descricao: D("Ativa. Alcance pessoal. Custo: 2 PdE ou 2 Espírito Ardiloso. 1 vez por rodada. Role 2d6: se os resultados forem iguais, você causa o dobro de dano durante essa rodada. Você pode gastar 2 Dados de Destino para rerolar uma vez.", "rola os 2d6, oferece rolar de novo e, saindo iguais, deixa \"JackPot!\" em você até a virada da rodada.") });
  const baderna = await hab("habilidade-ladino-baderna", "Baderna", "icons/magic/fire/explosion-fireball-medium-orange.webp", { rankMax: 3,
    descricao: D("Passiva. Invisível no Caos dura 2 rodadas. Para cada ponto além do 1º, +1 rodada.", "as duas Condições da Invisível no Caos ficam (rank + 1) rodadas.") });
  const tesouroNaBatalha = await hab("habilidade-ladino-tesouro-na-batalha", "Tesouro na Batalha", "icons/sundries/documents/document-torn-diagram-tan.webp", { rankMax: 3,
    usaGatilhos: true, gatilhos: [{ evento: "aliadoSofreuDano", recurso: "estaminaCombate", quantidade: "@rank", limiteUsos: "1", limiteEscopo: "rodada" }],
    descricao: D("Passiva. 1 vez por rodada. Quando um aliado sofre dano, você recupera 1 PdE. Para cada ponto além do 1º, +1 PdE.", "entra sozinho no primeiro dano de um aliado em cada rodada.") });
  const tesouroDoLadino = await hab("habilidade-ladino-tesouro-do-ladino", "Tesouro do Ladino", "icons/containers/chest/chest-reinforced-steel-red.webp", {
    usaGatilhos: true, gatilhos: [{ evento: "euRoubeiPrioridade", recurso: "recuperarUsoEscolhido", recuperarSoDaClasse: true, recuperarSoItens: "!Oportunismo", quantidade: "1" }],
    descricao: D("Passiva. Quando você rouba a Prioridade de um alvo com Oportunismo, pode recuperar um uso de uma habilidade de Ladino que não seja Oportunismo.", "ao tomar a Prioridade aparece a escolha da habilidade.") });
  const aterrorizar = await hab("habilidade-ladino-aterrorizar-provocador", "Aterrorizar", "icons/weapons/daggers/dagger-ritual-black.webp", {
    efeitosEmAtaques: [EM_ATAQUES({ condicaoUuid: uMedo, soEmPrioridadeRoubada: true })],
    descricao: D("Passiva. Quando você causa dano a um inimigo com um ataque feito durante uma Prioridade roubada com Oportunismo, ele também recebe Medo (Amedrontado).", "entra sozinho no acerto.") });
  const acovardar = await hab("habilidade-ladino-acovardar", "Acovardar", "icons/skills/social/thumbs-down.webp", { prioridadeIndicador: "NP",
    acoes: [{ nome: "Acovardar", categoria: "Subclasse", custoEstamina: 1, alcance: "campo de visão", modoAlvo: "selecionado", modoAlvoTravado: true, naoGeraPrioridade: true,
      condicoesAplicadas: [{ uuid: cAcovardado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }],
      efeitosEmMim: [{ nome: "Facilidade", tipo: "condicaoEscolherAliado", uuid: uFacilidade, excetoAlvo: true }] }],
    descricao: D("Ação Especial. Custo: 1 PdE. Quando um personagem erra um ataque, você pode ridicularizá-lo: ele recebe Dificuldade no próximo teste de ataque, e você ou um aliado diferente dele recebe Facilidade no próximo teste de ataque.", "quando alguém erra um ataque aparece \"Acovardar?\"; aceitando, ele fica \"Ridicularizado\" e você escolhe quem recebe a Facilidade.") });
  const chequeMate = await hab("habilidade-ladino-cheque-mate", "Cheque Mate", "icons/sundries/gaming/chess-king-gray.webp", { rankMax: 3,
    regrasExtras: { roubaDeInimigo: true, resistirRouboMais: 1 },
    descricao: D("Passiva. Oportunismo também pode ser usado contra inimigos. Eles podem gastar 2 PdE para resistir. Para cada ponto além do 1º, +1 PdE para resistir.", "o botão \"tomar\" aparece também nas Prioridades de inimigos; o Mestre decide se ele paga (rank + 1) para impedir.") });

  const X = [5.38, 37.58, 69.9], L = 7.2, A = 5.1;
  const no = (id, col, y, nome, tipo, itemUuid, rankMax = 1, req = [], extra = {}) => ({ id, x: X[col], y, largura: L, altura: A, nome, tipo, rankMax, itemUuid, prerequisitos: req.map(r => ({ id: r, linhaVisivel: false })), ...extra });
  const P = "Habilidade Passiva", AT = "Habilidade Ativa";
  const mudaDuracao = i => ({ itemAlvoUuid: h.invisivelNoCaos, campo: `acoes.0.${i}`, modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "2" }, { rank: 3, valor: "3" }] });
  const nos = [
    no("lamina-corrupta", 0, 1.0, "Lâmina Corrupta", P, laminaCorrupta), no("estocada-profunda", 1, 1.05, "Estocada Profunda", "Ataque Especial", estocadaProfunda, 1, ["lamina-corrupta"]), no("vitima-da-noite", 2, 1.0, "Vítima da Noite", P, vitimaDaNoite, 1, ["estocada-profunda", "modus-operandi"]),
    no("preparacao", 0, 12.7, "Preparação", AT, preparacao, 3), no("passo-gatuno", 1, 12.6, "Passo Gatuno", P, passoGatuno, 3, ["preparacao"]), no("modus-operandi", 2, 12.65, "Modus Operandi", AT, modusOperandi, 1, ["passo-gatuno"]),
    no("jogo-rapido", 0, 23.1, "Jogo Rápido", P, jogoRapido), no("jogo-de-pernas", 1, 23.1, "Jogo de Pernas", P, jogoDePernas, 3, ["jogo-rapido", "passo-gatuno"]), no("virar-o-jogo", 2, 23.4, "Virar o Jogo", P, virarOJogo, 1, ["jogo-de-pernas"]),
    no("conspirar", 0, 34.55, "Conspirar", AT, conspirar), no("verdade-atordoante", 1, 34.45, "Verdade Atordoante", P, verdadeAtordoante, 3, ["conspirar"]), no("manipular-a-verdade", 2, 34.55, "Manipular a Verdade", P, manipular, 1, ["verdade-atordoante"]),
    no("olhar-da-morte", 0, 45.55, "Olhar da Morte", P, olharDaMorte, 3), no("marcar-o-alvo", 1, 45.55, "Marcar o Alvo", P, marcarOAlvo, 3, ["olhar-da-morte"]), no("oportunidade-das-sombras", 2, 45.55, "Oportunidade das Sombras", P, oportunidade, 1, ["marcar-o-alvo", "manipular-a-verdade"]),
    no("olhar-do-inquisidor", 0, 56.8, "Olhar do Inquisidor", P, inquisidor, 3), no("quebra-cabeca", 1, 56.8, "Quebra-Cabeça", P, quebraCabeca, 1, ["olhar-do-inquisidor", "marcar-o-alvo"]), no("caminho-para-a-vitoria", 2, 56.8, "Caminho para a Vitória", P, caminho, 1, ["quebra-cabeca"]),
    no("roubar-destino", 0, 68.75, "Roubar Destino", P, roubarDestino), no("ouro-na-morte", 1, 68.75, "Ouro na Morte", P, ouroNaMorte, 1, ["roubar-destino"]), no("jackpot", 2, 68.75, "JackPot!", AT, jackpot, 1, ["ouro-na-morte"]),
    no("baderna", 0, 79.65, "Baderna", P, baderna, 3, [], { modificadores: [mudaDuracao("condicoesAplicadas.0.duracaoExtraPorCrescimento"), mudaDuracao("efeitosEmMim.0.duracaoExtra")] }), no("tesouro-na-batalha", 1, 79.6, "Tesouro na Batalha", P, tesouroNaBatalha, 3, ["baderna"]), no("tesouro-do-ladino", 2, 79.6, "Tesouro do Ladino", P, tesouroDoLadino, 1, ["tesouro-na-batalha", "jackpot"]),
    no("aterrorizar", 0, 91.0, "Aterrorizar", P, aterrorizar), no("acovardar", 1, 91.0, "Acovardar", "Ação Especial", acovardar, 1, ["aterrorizar"]), no("cheque-mate", 2, 91.05, "Cheque Mate", P, chequeMate, 3, ["acovardar", "tesouro-do-ladino"])
  ];
  await naurenGarantirItemNoPack(pack, "subclasse-ladino", {
    name: "Ladino — Subclasses", type: "subclasse", img: "icons/skills/melee/strike-dagger-skull-white.webp",
    system: { identifier: "ladino-subclasses", classeIdentifier: "ladino",
      descricao: "<p>As 3 vias do Ladino, sobre a mesma árvore (livro 1.1): <b>a lâmina</b> (topo), com Sangramento, movimento e esquiva; <b>a aranha</b> (meio), que vive de Análise Paciente e de Prioridades roubadas; <b>a caveira</b> (base), com Destino, sorte e provocação.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("ladino"), zoomFundo: 100, nos }
  });
  await naurenAposentarSeeds(packHabilidades, NAUREN_LADINO_APOSENTADAS);
}
