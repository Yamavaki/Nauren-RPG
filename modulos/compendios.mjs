/* Nauren RPG — Compêndios oficiais (auto-semeadura, Torre, Bestiário, mascotes). Separado do nauren.mjs na 0.94.22. */
import { NAUREN_LIVRO_PAGINAS } from "../data/livro-regras.mjs";
import { NAUREN_DIARIOS_BASE } from "../data/diarios.mjs";
import { NAUREN_ICONES_AUTOMATICOS, NAUREN_ICONES_SEMEADOS } from "../data/icones.mjs";
import { NAUREN_TORRE, NAUREN_TORRE_RETIRADOS } from "../data/torre.mjs";
import { NAUREN_KIT_JANELA } from "./janelas-kit.mjs";
import { NAUREN_CAPACIDADE_POR_NOME, NAUREN_CORES_PINTURA, NAUREN_EQUIPAMENTO_CLASSE_LIVRO, NAUREN_ATRIBUTOS_CLASSE_LIVRO, NAUREN_ATRIBUTOS_CLASSE_LIVRO_0_101_0, naurenAtributosRecomendadosPreenchido, NaurenAlvoHelper, naurenAtorTemRecurso, naurenClamparRecursosAoMaximo, naurenEhCondicaoModelo, naurenEquipRecomendadoPreenchido, naurenFixarTipoAlcanceSemeado, naurenInterpretarModificador, naurenMontarDescricao, naurenNomeDoRecurso, naurenPostarCard, naurenPreencherRecursosNoMaximo, naurenProcessarGatilhos, naurenUuidPorSeed } from "../nauren.mjs";
import { naurenLog } from "./depuracao.mjs";
import { naurenEscritoDoJson } from "./escritos.mjs";
import { NAUREN_ESCRITOS_MODELOS } from "./escritos-modelos.mjs";
/* =======================================
 * 7. COMPÊNDIOS OFICIAIS DO SISTEMA (auto-semeadura)
 * =======================================
 * Compêndios "de mundo": este ambiente de desenvolvimento não tem acesso
 * a rede pra compilar um pacote binário (LevelDB) de verdade via a
 * ferramenta oficial do Foundry, então em vez disso o PRÓPRIO SISTEMA
 * cria e povoa os compêndios automaticamente na primeira vez que o mundo
 * carrega, usando a API real do Foundry (CompendiumCollection.
 * createCompendium) - o resultado final pro usuário é idêntico a abrir
 * um mundo com compêndios já prontos. Cada fase futura (novas classes,
 * itens, etc.) só adiciona o que ainda não existe (checado por uma flag
 * "flags.nauren.seedId" única por item), nunca duplica nem sobrescreve o
 * que já foi criado - uma vez que um item nasce no compêndio, ele é
 * considerado "propriedade do usuário" e pode ser editado livremente sem
 * risco de ser resetado numa atualização futura do sistema.
 */

// Seed IDs do "Equipamento Inicial" (Cap. II do manual, "itens de categoria
// simples/leves" conforme o Destino) - usados pelo Criador de Personagem
// (que resolve estes UUIDs em tempo de execução, na etapa "4. Equipamento"
// da criação). As Classes NÃO duplicam mais esta escolha no próprio nível
// 1 (bug real corrigido: cada Classe tinha seu próprio "escolhaItens" com
// o mesmo pool, então quem criava a ficha pelo Criador de Personagem via
// a mesma pergunta duas vezes - uma no Criador, outra ao a Classe ser
// concedida). Isto aqui é a única fonte de verdade agora.
/** Padrão do Criador: todas as armas e só as armaduras simples (o Mestre muda item a item na aba Geral). */
const NAUREN_SEED_IDS_INICIAIS_PADRAO = new Set([
  "arma-leve", "arma-media", "arma-alcance", "arma-pesada", "arma-distancia-arco", "arma-distancia-besta", "arma-distancia-arma-de-fogo", "arma-catalisador-gariart",
  "armadura-robe-simples", "armadura-couro-simples", "armadura-cota-simples", "armadura-capa-simples", "armadura-botas-simples", "escudo-simples"
]);
/** O item aparece na escolha de equipamento do Criador? (respeita a escolha do Mestre no item). */
function naurenDisponivelNoInicio(entrada) {
  const escolha = entrada?.system?.disponivelNoInicio ?? "";
  if (escolha === "sim") return true;
  if (escolha === "nao") return false;
  if (game.settings.get("nauren", "criadorTodoEquipamento")) return NAUREN_SEED_IDS_EQUIPAMENTO_INICIAL.armas.includes(entrada?.flags?.nauren?.seedId) || NAUREN_SEED_IDS_EQUIPAMENTO_INICIAL.armaduras.includes(entrada?.flags?.nauren?.seedId);
  return NAUREN_SEED_IDS_INICIAIS_PADRAO.has(entrada?.flags?.nauren?.seedId);
}

const NAUREN_SEED_IDS_EQUIPAMENTO_INICIAL = {
  armas: [
    "arma-leve", "arma-media", "arma-alcance", "arma-pesada",
    "arma-distancia-arco", "arma-distancia-besta", "arma-distancia-arma-de-fogo", "arma-catalisador-gariart"
  ],
  armaduras: [
    "armadura-robe-simples", "armadura-manto-cerimonial", "armadura-couro-simples", "armadura-couro-reforcado",
    "armadura-cota-simples", "armadura-cota-reforcada", "armadura-placa-simples", "armadura-placa-reforcada",
    "armadura-capa-simples", "armadura-capa-reforcada", "armadura-botas-simples", "armadura-grevas-reforcadas",
    "escudo-simples", "escudo-medio", "escudo-grande"
  ]
};

const NAUREN_PACKS_DEFINICAO = {
  armas: { label: "Nauren - Armas", type: "Item" },
  armaduras: { label: "Nauren - Armaduras", type: "Item" },
  condicoes: { label: "Nauren - Condições e Venenos", type: "Item" },
  efeitos: { label: "Nauren - Efeitos", type: "Item" },
  pigmentos: { label: "Nauren - Pigmentos", type: "Item" },
  equipamentos: { label: "Nauren - Equipamentos", type: "Item" }, // 0.99: Tocha, Florins...
  magias: { label: "Nauren - Magias", type: "Item" },
  habilidades: { label: "Nauren - Habilidades de Classe", type: "Item" },
  classes: { label: "Nauren - Classes", type: "Item" },
  subclasses: { label: "Nauren - Subclasses", type: "Item" },
  peculiaridades: { label: "Nauren - Peculiaridades (Benefícios e Fardos)", type: "Item" },
  mascotes: { label: "Nauren - Mascotes", type: "Actor" },
  regras: { label: "Nauren - Regras", type: "JournalEntry" },
  torre: { label: "Itens da Torre Infinita", type: "Item" },
  // "apenasMestre": conteúdo que só faz sentido o Mestre folhear (fichas
  // de monstro prontas pra arrastar pro mundo) - jogadores não precisam
  // navegar isso diretamente. Ver naurenObterOuCriarPacks/
  // naurenGarantirOwnershipApenasMestre pra como isso é aplicado.
  monstros: { label: "Nauren - Bestiário (Codex Bestiariun)", type: "Actor", apenasMestre: true },
  // Habilidades prontas para montar monstros e NPCs (Criador de Monstros): só o Mestre vê.
  habMonstros: { label: "Nauren - Habilidades de Monstros", type: "Item", apenasMestre: true },
};

// Ownership que deixa um compêndio visível SÓ pro Mestre (e Assistente) -
// PLAYER e TRUSTED ficam sem nenhum acesso, nem "ver que existe" na
// barra lateral.
const NAUREN_OWNERSHIP_APENAS_MESTRE = { PLAYER: "NONE", TRUSTED: "NONE", ASSISTANT: "OWNER", GAMEMASTER: "OWNER" };

/**
 * Acha (ou cria, se ainda não existir) cada compêndio de mundo do
 * sistema, devolvendo um mapa {chave: CompendiumCollection}. Pacotes
 * marcados com "apenasMestre" (ver NAUREN_PACKS_DEFINICAO) recebem
 * ownership restrito a Mestre/Assistente - tanto na CRIAÇÃO quanto,
 * pra pacotes que JÁ EXISTEM no mundo (o caso mais comum, já que isso
 * só roda 1x por instalação), tentando reconfigurar via
 * "pack.configure({ownership})" no carregamento.
 *
 * ⚠️ Existe um bug conhecido e ainda aberto no Foundry V13 Stable
 * (build 347+, issue #13283 do repositório oficial): chamadas a
 * "CompendiumCollection#configure({ownership: ...})" podem ser
 * silenciosamente descartadas (o dado nunca persiste no setting do
 * mundo). Por isso este código LOGA um aviso pro Mestre confirmar
 * visualmente se funcionou, em vez de assumir que funcionou. Se não
 * funcionar sozinho, o caminho garantido (sempre funciona, é nativo do
 * Foundry) é manual: clique-direito no compêndio na barra lateral →
 * "Toggle Visibility".
 */
async function naurenObterOuCriarPacks() {
  const packs = {};
  for (const [chave, def] of Object.entries(NAUREN_PACKS_DEFINICAO)) {
    let pack = game.packs.find(p => p.metadata.label === def.label && p.metadata.type === def.type);
    if (!pack) {
      naurenLog(`Nauren RPG | Criando compêndio "${def.label}"...`);
      const dadosCriacao = { type: def.type, label: def.label };
      if (def.apenasMestre) dadosCriacao.ownership = NAUREN_OWNERSHIP_APENAS_MESTRE;
      pack = await (foundry.documents.collections?.CompendiumCollection ?? CompendiumCollection).createCompendium(dadosCriacao);
    } else if (def.apenasMestre && game.user.isGM) {
      try {
        await pack.configure({ ownership: NAUREN_OWNERSHIP_APENAS_MESTRE });
        // "pack.visible" não serve pra confirmar isso - é sempre true
        // pro próprio GM (que vê tudo), independente da ownership
        // configurada pra outros. O que de fato prova que a restrição
        // persistiu é comparar "ownership.PLAYER" (que os jogadores
        // usam) contra o valor esperado.
        if (pack.ownership?.PLAYER !== NAUREN_OWNERSHIP_APENAS_MESTRE.PLAYER) {
          console.warn(`Nauren RPG | "${def.label}" ainda aparece como visível pra não-Mestre depois de tentar restringir automaticamente (bug conhecido do Foundry V13, issue #13283) - restrinja manualmente: clique-direito no compêndio na barra lateral → "Toggle Visibility".`);
        }
      } catch (err) {
        console.warn(`Nauren RPG | Não consegui restringir "${def.label}" automaticamente - restrinja manualmente: clique-direito no compêndio na barra lateral → "Toggle Visibility".`, err);
      }
    }
    packs[chave] = pack;
  }
  return packs;
}

/**
 * Cria um item dentro de um pack SE ainda não existir um com o mesmo
 * "seedId" (gravado em flags.nauren.seedId) - devolve o item (recém-
 * criado ou já existente), permitindo referenciar o UUID dele depois
 * (ex: uma Classe apontando pra uma Habilidade concedida por ela).
 */
/**
 * Caminho da imagem de fundo padrão de uma árvore de Subclasse, seguindo
 * a convenção documentada em "assets/subclasses/README.md" - um arquivo
 * por classe, nome em minúsculo batendo com o "classeIdentifier". Se o
 * arquivo ainda não existir no mundo (ninguém colocou a arte lá ainda), o
 * navegador mostra uma imagem quebrada, mas o CSS tem uma altura mínima
 * de segurança (".nauren-subclasse-imagem-fundo") pra não deixar a árvore
 * pior do que ficaria sem imagem nenhuma - é seguro deixar isso sempre
 * ligado, mesmo antes de qualquer arte existir.
 */
/** O fundo da subclasse foi escolhido pelo Mestre (não é o caminho de fábrica)? */
function naurenFundoPersonalizado(caminho) {
  return !!caminho && !/systems\/nauren\/assets\/subclasses\/[^/]+$/.test(String(caminho));
}

/**
 * Fundo de subclasse que não carregou: tenta variações do nome do arquivo (maiúsculas,
 * acento, extensão). No Windows o nome não diferencia maiúsculas; num servidor (Forge) sim -
 * "Mago.png" enviado não abre como "mago.png". Usa a primeira variação que existir.
 */
document.addEventListener("error", ev => {
  const img = ev.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains("nauren-subclasse-imagem-fundo")) return;
  const original = img.dataset.naurenOriginal || img.getAttribute("src") || "";
  const m = original.match(/^(.*\/)([^/]+?)\.(\w+)$/);
  if (!m) return;
  if (!img.dataset.naurenVariacoes) {
    const [, dir, base, ext] = m;
    const acentos = { mistico: "místico", empireo: "empíreo", cacador: "caçador" };
    const semAcento = base.toLowerCase();
    const comAcento = acentos[semAcento];
    const nomes = [...new Set([base, semAcento, semAcento.charAt(0).toUpperCase() + semAcento.slice(1), base.toUpperCase(),
      ...(comAcento ? [comAcento, comAcento.charAt(0).toUpperCase() + comAcento.slice(1)] : [])])];
    const exts = [...new Set([ext, "png", "webp", "jpg", "jpeg", "PNG", "WEBP", "JPG"])];
    const lista = [];
    for (const n of nomes) for (const e of exts) { const c = `${dir}${n}.${e}`; if (c !== original) lista.push(c); }
    img.dataset.naurenOriginal = original;
    img.dataset.naurenVariacoes = JSON.stringify(lista);
  }
  const resto = JSON.parse(img.dataset.naurenVariacoes);
  if (!resto.length) return;
  img.src = resto.shift();
  img.dataset.naurenVariacoes = JSON.stringify(resto);
}, true);

function naurenCaminhoImagemSubclasse(classeIdentifier) {
  return `systems/nauren/assets/subclasses/${classeIdentifier}.webp`;
}

async function naurenGarantirItemNoPack(pack, seedId, dados) {
  dados = naurenFixarTipoAlcanceSemeado(foundry.utils.deepClone(dados));
  // Classe: equipamento recomendado do livro, se a definição não trouxer outro.
  if (dados?.type === "classe" && dados.system && !naurenEquipRecomendadoPreenchido(dados.system.equipamentoRecomendado)) {
    const padrao = NAUREN_EQUIPAMENTO_CLASSE_LIVRO[dados.system.identifier];
    if (padrao) dados.system.equipamentoRecomendado = foundry.utils.deepClone(padrao);
  }
  if (dados?.type === "classe" && dados.system && !naurenAtributosRecomendadosPreenchido(dados.system.atributosRecomendados)) {
    const padrao = NAUREN_ATRIBUTOS_CLASSE_LIVRO[dados.system.identifier];
    if (padrao) dados.system.atributosRecomendados = foundry.utils.deepClone(padrao);
  }
  const chaveCapSeed = NAUREN_CAPACIDADE_POR_NOME?.[dados?.name];
  if (chaveCapSeed && ["habilidade", "condicao", "efeito"].includes(dados.type)) {
    dados = { ...dados, system: { ...(dados.system ?? {}), capacidades: [...new Set([...(dados.system?.capacidades ?? []), chaveCapSeed])] } };
  }
  await pack.getIndex({ fields: ["flags.nauren.seedId"] });
  const existente = pack.index.find(i => i.flags?.nauren?.seedId === seedId);
  if (existente) {
    // Bug real corrigido (achado num teste ao vivo do usuário): o item já
    // existente no compêndio NUNCA era atualizado - só era retornado como
    // estava, "congelado" pra sempre na versão de quando foi criado pela
    // primeira vez. Qualquer correção feita DEPOIS na definição desta
    // Habilidade/Magia/Efeito/Condição (aqui no código) nunca chegava ao
    // compêndio real de ninguém que já tivesse aberto o mundo antes -
    // "usaPerguntaAtaqueNoTurno" (Canalizar o Espírito, Tinta Celestial,
    // Chute do Nascer do Sol) é um exemplo, mas isso vale pra qualquer
    // campo de qualquer item já semeado antes da correção existir.
    // Agora SEMPRE atualiza com os dados mais recentes - o compêndio é a
    // fonte/molde (sem "rank investido"/"usos gastos" de personagem
    // nenhum), então isso é seguro; cópias já concedidas a atores têm seu
    // próprio botão "Atualizar item" (Ressincronizar com o Compêndio) pra
    // buscar essa versão nova quando o jogador quiser.
    const doc = await pack.getDocument(existente._id);
    if (!dados.type || doc.type === dados.type) {
      const novo = foundry.utils.deepClone(dados);
      // Fundo de subclasse escolhido pelo Mestre: não volta para o de fábrica a cada abertura do mundo.
      if (naurenFundoPersonalizado(doc.system?.imagemFundo) && novo.system) delete novo.system.imagemFundo;
      // Equipamento recomendado já configurado na Classe (pelo Mestre ou numa abertura anterior): não volta ao padrão.
      if (doc.type === "classe" && novo.system && naurenEquipRecomendadoPreenchido(doc.system?.equipamentoRecomendado)) delete novo.system.equipamentoRecomendado;
      if (doc.type === "classe" && novo.system && naurenAtributosRecomendadosPreenchido(doc.system?.atributosRecomendados)) {
        // 0.101.2: ainda com a ordem que a 0.101.0 semeou (o Mestre não mexeu)? Passa para a ordem do livro nova.
        const antiga = NAUREN_ATRIBUTOS_CLASSE_LIVRO_0_101_0[doc.system?.identifier];
        const atual = doc.system?.atributosRecomendados?.atributos ?? [];
        if (antiga && JSON.stringify(atual) === JSON.stringify(antiga) && NAUREN_ATRIBUTOS_CLASSE_LIVRO[doc.system.identifier]) novo.system.atributosRecomendados = foundry.utils.deepClone(NAUREN_ATRIBUTOS_CLASSE_LIVRO[doc.system.identifier]);
        else delete novo.system.atributosRecomendados;
      }
      await doc.update(novo);
      return doc;
    }
    // O item antigo era de outro tipo (ex.: magia -> habilidade): o Foundry não
    // deixa trocar o tipo. Aposenta o antigo (fica no compêndio, sem o seed) e
    // cria um novo no lugar.
    await doc.update({ name: /^\[(Removida|Fora de uso)/.test(String(doc.name)) ? doc.name : `[Fora de uso] ${doc.name}`, "flags.nauren.seedId": `${seedId}--antigo-${doc.type}` });
    naurenLog(`Nauren RPG | Compêndio "${pack.metadata.label}": "${doc.name}" era ${doc.type}; criado um novo como ${dados.type}.`);
  }

  const dadosCompletos = foundry.utils.mergeObject(
    foundry.utils.deepClone(dados),
    { flags: { nauren: { seedId } } }
  );
  const [criado] = await pack.documentClass.createDocuments([dadosCompletos], { pack: pack.collection });
  naurenLog(`Nauren RPG | Compêndio "${pack.metadata.label}": criado "${dados.name}".`);
  return criado;
}

/**
 * Mesma coisa que naurenGarantirItemNoPack, mas pra Habilidades de
 * Subclasse especificamente - marca "system.origem = 'subclasse'"
 * automaticamente, sem precisar lembrar disso em cada uma das ~170
 * chamadas espalhadas pelas funções de Subclasse. Essencial pra
 * "Subclasse" aparecer na ficha em Habilidades 100% passivas (sem
 * nenhuma Ação) - ver campo "origem" no schema e o uso dele no template.
 */
async function naurenGarantirHabilidadeDeSubclasse(pack, seedId, dados) {
  const dadosComOrigem = foundry.utils.mergeObject(
    foundry.utils.deepClone(dados),
    { system: { origem: "subclasse" } }
  );
  return naurenGarantirItemNoPack(pack, seedId, dadosComOrigem);
}

/** Mesma coisa, mas pra Habilidades de CLASSE (base) - marca "system.origem = 'classe'". */
async function naurenGarantirHabilidadeDeClasse(pack, seedId, dados) {
  const dadosComOrigem = foundry.utils.mergeObject(
    foundry.utils.deepClone(dados),
    { system: { origem: "classe" } }
  );
  return naurenGarantirItemNoPack(pack, seedId, dadosComOrigem);
}

/**
 * Mesma coisa que naurenGarantirHabilidadeDeSubclasse/naurenGarantirHabilidadeDeClasse,
 * mas pra itens do tipo Efeito - usado quando um nó de Subclasse/Classe
 * concede um Efeito diretamente (ex: os 5 Efeitos de Guarda do
 * Guerreiro, ou um Efeito-modificador de "modificadoresExternos" de uma
 * Subclasse nova) - marca "system.origem" pra aparecer na aba Efeitos da
 * ficha, mesmo padrão visual da aba Habilidades.
 */
async function naurenGarantirEfeitoDeSubclasse(pack, seedId, dados) {
  const dadosComOrigem = foundry.utils.mergeObject(foundry.utils.deepClone(dados), { system: { origem: "subclasse" } });
  return naurenGarantirItemNoPack(pack, seedId, dadosComOrigem);
}
async function naurenGarantirEfeitoDeClasse(pack, seedId, dados) {
  const dadosComOrigem = foundry.utils.mergeObject(foundry.utils.deepClone(dados), { system: { origem: "classe" } });
  return naurenGarantirItemNoPack(pack, seedId, dadosComOrigem);
}


/** Semeia as 12 Armaduras/Capas/Botas do Capítulo VII do manual, com valores exatos. */
async function naurenSemearArmaduras(pack) {
  const itens = [
    { seedId: "armadura-robe-simples", img: "icons/equipment/chest/robe-collared-blue.webp", name: "Robe Simples", tipo: "Tecido", defesaBonus: 2, preco: 200 },
    { seedId: "armadura-manto-cerimonial", img: "icons/equipment/back/cape-layered-brown-gold.webp", name: "Manto Cerimonial", tipo: "Tecido", defesaBonus: 3, preco: 400 },
    { seedId: "armadura-couro-simples", img: "icons/equipment/chest/breastplate-banded-simple-leather-brown.webp", name: "Couro Simples", tipo: "Couro", defesaBonus: 4, preco: 300 },
    { seedId: "armadura-couro-reforcado", img: "icons/equipment/chest/breastplate-layered-leather-studded-black.webp", name: "Couro Reforçado", tipo: "Couro", defesaBonus: 5, preco: 500 },
    { seedId: "armadura-cota-simples", img: "icons/equipment/chest/breastplate-banded-blue.webp", name: "Cota Simples", tipo: "Malha", defesaBonus: 6, preco: 400 },
    { seedId: "armadura-cota-reforcada", img: "icons/equipment/chest/breastplate-banded-steel-gold.webp", name: "Cota Reforçada", tipo: "Malha", defesaBonus: 7, preco: 600 },
    { seedId: "armadura-placa-simples", img: "icons/equipment/chest/breastplate-banded-steel-grey.webp", name: "Placa Simples", tipo: "Placa", defesaBonus: 8, preco: 600 },
    { seedId: "armadura-placa-reforcada", img: "icons/equipment/chest/breastplate-layered-gold.webp", name: "Placa Reforçada", tipo: "Placa", defesaBonus: 10, preco: 1000 },
    { seedId: "armadura-capa-simples", img: "icons/equipment/back/cape-layered-blue-accent.webp", name: "Capa Simples", tipo: "Capa", defesaBonus: 1, preco: 150 },
    { seedId: "armadura-capa-reforcada", img: "icons/equipment/back/cloak-brown-accent-brown-layered-collared-fur.webp", name: "Capa Reforçada", tipo: "Capa", defesaBonus: 2, preco: 300 },
    { seedId: "armadura-botas-simples", img: "icons/equipment/feet/boots-armored-leather-brown.webp", name: "Botas Simples", tipo: "Bota", defesaBonus: 1, preco: 150 },
    { seedId: "armadura-grevas-reforcadas", img: "icons/equipment/feet/boots-armored-banded-steel.webp", name: "Grevas Reforçadas", tipo: "Bota", defesaBonus: 2, preco: 300 },
    // Escudos (Cap. VII do manual) - faltavam no sistema por completo até
    // agora (só existiam menções soltas em Habilidades específicas tipo
    // "Golpe de Escudo", nunca um item genérico e equipável). O bônus de
    // Defesa (+1/+2/+3) já é automatizado igual qualquer outra Armadura -
    // as regras extras do manual (golpear com o escudo causa 1d4 de dano,
    // e usá-lo no Bloqueio pode gerar Deflexão) não têm gancho automático
    // aqui (Armadura não tem sistema de Ações como Arma tem), documentado
    // na descrição de cada um.
    {
      seedId: "escudo-simples", img: "icons/equipment/shield/heater-wooden-worn.webp", name: "Escudo Simples (Leve)", tipo: "Escudo", defesaBonus: 1, preco: 50, pesoOfensivo: 1,
      descricaoExtra: "Se usado pra golpear, causa 1d4 de dano (pode ser empunhado de maneira pesada) - crie uma Ação de ataque manual se quiser usar isso na prática. Usar este Escudo no Bloqueio (Defesa + Vitalidade) pode gerar Deflexão se o valor bater exatamente com o do ataque - regra do Cap. III, aplique manualmente."
    },
    {
      seedId: "escudo-medio", img: "icons/equipment/shield/buckler-wooden-boss-brown.webp", name: "Escudo Médio", tipo: "Escudo", defesaBonus: 2, preco: 100, pesoOfensivo: 2,
      descricaoExtra: "Se usado pra golpear, causa 1d4 de dano (pode ser empunhado de maneira pesada) - crie uma Ação de ataque manual se quiser usar isso na prática. Usar este Escudo no Bloqueio (Defesa + Vitalidade) pode gerar Deflexão se o valor bater exatamente com o do ataque - regra do Cap. III, aplique manualmente."
    },
    {
      seedId: "escudo-grande", img: "icons/equipment/shield/heater-steel-boss-red.webp", name: "Escudo Grande (Pesado)", tipo: "Escudo", defesaBonus: 3, preco: 200, pesoOfensivo: 3,
      descricaoExtra: "Exige Força 4 pra usar (o sistema não trava isso automaticamente - confira manualmente antes de equipar). Se usado pra golpear, causa 1d4 de dano (pode ser empunhado de maneira pesada) - crie uma Ação de ataque manual se quiser usar isso na prática. Usar este Escudo no Bloqueio (Defesa + Vitalidade) pode gerar Deflexão se o valor bater exatamente com o do ataque - regra do Cap. III, aplique manualmente."
    }
  ];
  for (const it of itens) {
    await naurenGarantirItemNoPack(pack, it.seedId, {
      name: it.name,
      type: "armadura",
      img: it.img,
      system: {
        defesaBonus: it.defesaBonus,
        tipo: it.tipo,
        ...(it.pesoOfensivo ? { pesoOfensivo: it.pesoOfensivo } : {}),
        descricao: `<p>+${it.defesaBonus} de Defesa.${it.pesoOfensivo ? ` Ocupa ${it.pesoOfensivo} ponto${it.pesoOfensivo > 1 ? "s" : ""} no limite de Ataque (5).` : ""} Preço: ${it.preco} florins.${it.descricaoExtra ? ` ${it.descricaoExtra}` : ""}</p>`
      }
    });
  }
}

/**
 * Semeia as categorias de Arma do Capítulo VII, cada uma como UM item só
 * com 2 Ações ("Ataque Básico" e "Ataque Pesado" - Cap. III do manual),
 * priorizando economia de itens em vez de duplicar por variação de golpe.
 * "Ataque Pesado" sempre soma +1 Estamina ao custo padrão da arma, rola
 * 1 dado extra e dobra a contribuição do Poder de Ataque no dano (regra
 * exata do manual). Todas as armas atacam com o Poder de Ataque (0.107.2; antes as de
 * distância usavam a Agilidade, o que não é regra do livro: o Poder de Ataque já pega o maior entre
 * Força e Agilidade).
 */
async function naurenSemearArmas(pack) {
  const definicoes = [
    {
      seedId: "arma-improvisada", img: "icons/weapons/clubs/baton-night-stick-truncheon.webp", categoria: "Leve", name: "Arma Improvisada", dado: "1d4", custoBasico: 1,
      alcance: "1m", preco: 0,
      descricao: "<p>Qualquer objeto usado como arma (cadeira, garrafa, pedra, galho). Dano 1d4 (1d6 com Armas da Natureza, do Caçador).</p>"
    },
    {
      seedId: "arma-leve", img: "icons/weapons/daggers/dagger-black.webp", categoria: "Leve", name: "Arma Leve", dado: "1d4", custoBasico: 1,
      alcance: "1m", preco: 5, arremesso: "4m",
      descricao: "<p>Rápida e precisa. Pode ser arremessada até 4 metros (Ação \"Arremessar\", à distância; pegar a arma de volta fica com a mesa). Causa 0 de dano em ataques bloqueados.</p>"
    },
    {
      seedId: "arma-media", img: "icons/weapons/swords/sword-guard-worn-brown.webp", categoria: "Média", name: "Arma Média", dado: "1d6", custoBasico: 1,
      alcance: "1m", preco: 50,
      descricao: "<p>Equilíbrio entre velocidade e impacto. Sem bônus ou penalidades específicas. Pode ser usada com uma ou duas mãos.</p>"
    },
    {
      seedId: "arma-alcance", img: "icons/weapons/polearms/glaive-hooked-steel.webp", categoria: "Alcance", name: "Arma de Alcance (Lança/Glaive)", dado: "1d6", custoBasico: 1,
      alcance: "2m", preco: 50,
      descricao: "<p>Possui uma haste, ótima para atingir inimigos a uma distância segura. Pode ser empunhada com 1 ou 2 mãos.</p>"
    },
    {
      seedId: "arma-pesada", img: "icons/weapons/axes/axe-hammer-blackened.webp", categoria: "Pesada", name: "Arma Pesada", dado: "1d10", custoBasico: 2,
      alcance: "1m", preco: 100,
      descricao: "<p>Brutal e difícil de manusear - sempre exige duas mãos. Quando um ataque com esta arma é bloqueado, o alvo ainda sofre dano igual ao Poder de Ataque de quem atacou + o mínimo possível nos dados de dano (representando o impacto esmagador que atravessa defesas) - isso não é automático no sistema, aplique manualmente quando acontecer.</p>"
    },
    // Antes era 1 item só cobrindo os 3 (o manual agrupa Arco/Besta/Arma
    // de Fogo com estatísticas idênticas) - agora são 3 itens separados,
    // um pra cada nome, mesmo repetindo o mesmo dano/alcance/custo. O
    // item combinado antigo ("arma-distancia") fica intacto no compêndio
    // (não é apagado nem renomeado) só pra não quebrar nenhum personagem
    // que já o tenha equipado - simplesmente não é mais oferecido no
    // pool de "Escolha de Itens" (ver mais abaixo), que agora usa estes
    // 3 novos no lugar dele.
    ...["Arco", "Besta", "Arma de Fogo"].map(nomeArma => ({
      seedId: `arma-distancia-${nomeArma.toLowerCase().replace(/\s+/g, "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`,
      img: {"Arco": "icons/weapons/bows/shortbow-leather.webp", "Besta": "icons/weapons/crossbows/crossbow-blue.webp", "Arma de Fogo": "icons/weapons/guns/gun-pistol-brass.webp"}[nomeArma],
      name: nomeArma, categoria: "Distância", dado: "1d6", custoBasico: 1, alcance: "9m", preco: 50, municao: nomeArma === "Arma de Fogo" ? "municao" : "flecha",
      semPesado: nomeArma === "Arma de Fogo", // Arma de Fogo não tem Ataque Pesado
      alvejado: nomeArma !== "Arma de Fogo", // 0.94.11: flecha/virote crava no alvo (Cap. V, Alvejado: "projéteis cravados no corpo")
      descricao: nomeArma === "Arma de Fogo" ? "<p>Permite causar dano sem se expor a perigos, mas sofre com obstáculos no caminho.</p>"
        : "<p>Permite causar dano sem se expor a perigos, mas sofre com obstáculos no caminho. Ao acertar, a flecha fica cravada: o alvo recebe 1 acúmulo de Alvejado.</p>",
      atributoAtaque: "poderAtaque" // 0.107.2: o livro usa o Poder de Ataque (que já pega o maior entre Força e Agilidade)
    })),
    {
      seedId: "arma-catalisador-gariart", img: "icons/weapons/wands/wand-carved-pink.webp", categoria: "Catalisador", name: "Catalisador (Gariart)", dado: "1d4", custoBasico: 1,
      alcance: "6m", preco: 0, magica: true,
      descricao: "<p>Varinha, cristal ou joia ritualística. Dispara um feixe de luz que causa dano arcano. Some Poder de Magia, não Poder de Ataque.</p>"
    }
  ];

  for (const def of definicoes) {
    const custoPesado = def.custoBasico + 1;
    const acoes = [
      {
        nome: "Ataque Básico",
        custoEstamina: def.custoBasico,
        alcance: def.alcance,
        ehAtaque: true,
        atributoAtaque: def.magica ? "poderMagia" : (def.atributoAtaque || "poderAtaque"),
        modoAlvo: "selecionado",
        modoAlvoTravado: true,
        danos: [{ formula: `${def.dado}+${def.magica ? "@poderMagia" : "@poderAtaque"}`, aplicarNoAlvo: true }]
      },
      {
        nome: "Ataque Pesado",
        custoEstamina: custoPesado,
        alcance: def.alcance,
        ehAtaque: true,
        atributoAtaque: def.magica ? "poderMagia" : (def.atributoAtaque || "poderAtaque"),
        modoAlvo: "selecionado",
        modoAlvoTravado: true,
        danos: [{ formula: `2${def.dado.slice(1)}+2*${def.magica ? "@poderMagia" : "@poderAtaque"}`, aplicarNoAlvo: true }]
      }
    ];
    if (def.categoria === "Catalisador" || def.semPesado) acoes.splice(1, 1); // Catalisador e Arma de Fogo: só o ataque básico (sem Ataque Pesado)
    if (def.alvejado) for (const a of acoes) a.condicoesAplicadas = [{ ...NAUREN_ALVEJADO_NO_ACERTO }];
    // Armas Leves podem ser arremessadas (livro: até 4 m) - Ação própria, à distância,
    // com o mesmo dano do Ataque Básico. Pegar a arma de volta é narrativo.
    if (def.arremesso) {
      acoes.push({
        nome: "Arremessar", custoEstamina: def.custoBasico, alcance: def.arremesso, tipoAlcance: "distancia",
        ehAtaque: true, atributoAtaque: def.atributoAtaque || "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: `${def.dado}+@poderAtaque`, aplicarNoAlvo: true }]
      });
    }
    // "Excesso de Magia" (Cap. VII) - só existe no Catalisador: ao ficar
    // sem Mana, a varinha revitaliza o portador, recuperando 1d4 - usa
    // Gasto de Recurso NEGATIVO (concede em vez de consumir), mesmo
    // padrão já usado em outras Ações de concessão do sistema.
    if (def.magica) {
      acoes.push({
        nome: "Excesso de Magia", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum",
        gastosRecurso: [{ recurso: "mana", quantidade: "-1d4", ativo: true, soSeAcertar: false }]
      });
    }
    await naurenGarantirItemNoPack(pack, def.seedId, {
      name: def.name,
      type: "arma",
      img: def.img,
      system: {
        descricao: `${def.descricao}<p>Dano base: ${def.dado}. Preço: ${def.preco} florins.</p>`,
        categoria: def.categoria ?? "", usaMunicao: !!def.municao, tipoMunicao: def.municao ?? "",
        acoes
      }
    });
  }
}

/** 0.94.11: acerto de flecha/virote deixa 1 acúmulo de Alvejado (Arco e Besta; Arma de Fogo não crava). */
const NAUREN_ALVEJADO_NO_ACERTO = { uuid: "self:Alvejado", acumulos: 1, ativo: true, soSeAcertar: true };
const NAUREN_ARMAS_COM_ALVEJADO = ["arma-distancia-arco", "arma-distancia-besta"];
/** Leva o Alvejado às cópias de Arco e Besta que já estão nas fichas e no mundo (uma vez). */
async function naurenMigrarAlvejadoArcos() {
  if (game.users.activeGM !== game.user || game.settings.get("nauren", "migracaoAlvejadoArcosV1")) return;
  const donos = [...game.actors];
  for (const cena of game.scenes) for (const t of cena.tokens) if (!t.actorLink && t.actor) donos.push(t.actor);
  const itens = [...game.items, ...donos.flatMap(a => [...a.items])];
  for (const i of itens) {
    if (i.type !== "arma" || !NAUREN_ARMAS_COM_ALVEJADO.includes(i.getFlag("nauren", "seedId"))) continue;
    const acoes = foundry.utils.deepClone(i.system.acoes ?? []);
    let mudou = false;
    for (const a of acoes) {
      if (!a.ehAtaque || (a.condicoesAplicadas ?? []).some(c => /alvejado/i.test(String(c.uuid)))) continue;
      a.condicoesAplicadas = [...(a.condicoesAplicadas ?? []), { ...NAUREN_ALVEJADO_NO_ACERTO }];
      mudou = true;
    }
    if (mudou) await i.update({ "system.acoes": acoes }).catch(err => console.warn("Nauren RPG | Alvejado no arco", i.name, err));
  }
  await game.settings.set("nauren", "migracaoAlvejadoArcosV1", true);
}
// 0.94.22: roda na lista de migrações, depois dos compêndios (ver "naurenPassosDeMigracao").

/**
 * Semeia "Munições" (Cap. VII do manual: "1 (20 unid)") - faltava por
 * completo no sistema, um item CONSUMÍVEL genérico pra servir de fonte de
 * cargas/munição de Armas de disparo (arco, besta, arma de fogo), via o
 * mesmo mecanismo já existente de "Consumível como munição" (ver
 * campoAcao > cargasConsumivelId).
 */
const NAUREN_ICONE_MAGIA = {"magia-pagina-1-misseis-arcanos": "icons/magic/light/projectiles-star-purple.webp", "magia-pagina-2-escudo-de-mana": "icons/magic/defensive/barrier-shield-dome-deflect-blue.webp", "magia-pagina-3-retardo-temporal": "icons/magic/time/hourglass-tilted-glowing-gold.webp", "magia-pagina-4-salto-eterio": "icons/magic/control/buff-flight-wings-runes-blue-white.webp", "magia-pagina-5-anular-magia": "icons/magic/symbols/chevron-elipse-circle-blue.webp", "magia-pagina-6-polimorfia": "icons/creatures/mammals/livestock-sheep-green.webp", "magia-pagina-7-criar-comida-bebida": "icons/consumables/grains/bread-loaf-boule-rustic-brown.webp", "magia-pagina-8-queda-lenta": "icons/magic/air/wind-stream-blue-gray.webp", "magia-pagina-9-chuva-de-estrelas": "icons/magic/fire/projectile-meteor-salvo-heavy-blue.webp", "magia-pagina-10-pressao-gravitacional": "icons/magic/air/wind-vortex-swirl-blue-purple.webp", "magia-pagina-11-mao-dispersora": "icons/magic/light/hand-sparks-glow-yellow.webp", "magia-pagina-12-invisibilidade": "icons/magic/perception/silhouette-stealth-shadow.webp", "magia-pagina-13-bola-de-fogo": "icons/magic/fire/explosion-fireball-large-blue.webp", "magia-pagina-14-consertar": "icons/tools/hand/hammer-and-nail.webp", "magia-pagina-15-portal": "icons/magic/movement/portal-vortex-orange.webp", "magia-pagina-16-implosao-arcana": "icons/magic/air/wind-vortex-swirl-purple.webp", "magia-pagina-17-conjurar-objeto": "icons/magic/symbols/rune-sigil-green-purple.webp", "magia-pagina-18-terra-magica": "icons/magic/earth/barrier-stone-brown-green.webp", "magia-pagina-19-paralisia-mental": "icons/magic/control/hypnosis-mesmerism-eye-tan.webp", "magia-pagina-20-conjurar-pequeno-mundo": "icons/magic/acid/orb-bubble-smoke-drip.webp", "magia-pagina-21-conjurar-espada-lunar": "icons/weapons/swords/sword-runed-glowing.webp", "magia-pagina-22-bomba-cronometrada": "icons/weapons/thrown/bomb-detonator.webp", "magia-pagina-23-estouro-de-magma": "icons/magic/earth/barrier-lava-stone-orange.webp", "magia-pagina-24-espadas-cristal-boreal": "icons/magic/water/barrier-ice-crystal-wall-faceted.webp", "magia-pagina-25-arco-glacial-lazuli": "icons/magic/water/projectile-arrow-water-ice-blue.webp", "magia-pagina-26-raio-dourado-topazio": "icons/magic/light/beam-rays-yellow-blue-large.webp", "magia-pagina-27-levitar": "icons/magic/control/debuff-energy-hold-levitate-blue-yellow.webp"};
const NAUREN_ICONE_FRASCO = {"veneno-serpente-palida": "icons/consumables/potions/potion-bottle-corked-white.webp", "veneno-sangue-negro": "icons/consumables/potions/bottle-bulb-corked-glowing-red.webp", "veneno-lotus-sombrio": "icons/consumables/potions/bottle-bulb-corked-purple.webp", "veneno-icor-acido": "icons/consumables/potions/bottle-bulb-corked-green.webp", "veneno-fel-quimera": "icons/consumables/potions/bottle-conical-corked-yellow.webp", "veneno-tinta-vazio": "icons/consumables/potions/bottle-bulb-corked-labeled-blue.webp"};
/** Consumíveis do Caçador: o Remédio (cura um alvo) e os frascos dos venenos do livro (aplicar em arma ou munição). */
async function naurenSemearRemedioEFrascos(packArmas, packCondicoes) {
  await naurenGarantirItemNoPack(packArmas, "consumivel-remedio-do-cacador", {
    name: "Remédio do Caçador", type: "consumivel", img: "icons/consumables/potions/potion-bottle-labeled-stopped-purple.webp",
    system: { quantidade: 1, quantidadeMax: 99, efeito: "", prioridadeIndicador: "PA",
      acoes: [{ nome: "Aplicar remédio", custoEstamina: 1, alcance: "1m", modoAlvo: "selecionado", modoAlvoTravado: true, curas: [{ formula: "1d6", aplicarNoAlvo: true }] }],
      descricao: naurenMontarDescricao({ regra: "Ungüentos e bandagens com ervas. Quem consumir recupera 1d6 PV (ou o máximo, se preparado com a Receita Antiga).", automatico: "marque você ou um aliado a até 1m e use: cura e gasta 1.", manual: "" }) }
  });
  const venenos = [["veneno-serpente-palida", "Veneno de Serpente Pálida"], ["veneno-sangue-negro", "Sangue-Negro"], ["veneno-lotus-sombrio", "Lótus Sombrio"],
    ["veneno-icor-acido", "Icor Ácido"], ["veneno-fel-quimera", "Fel de Quimera"], ["veneno-tinta-vazio", "Tinta do Vazio"]];
  for (const [seedV, nomeV] of venenos) {
    const uuidV = await naurenUuidPorSeed(packCondicoes, seedV);
    await naurenGarantirItemNoPack(packArmas, `consumivel-frasco-${seedV}`, {
      name: `Frasco: ${nomeV}`, type: "consumivel", img: NAUREN_ICONE_FRASCO[seedV] ?? "icons/consumables/potions/potion-flask-corked-yellow.webp",
      system: { quantidade: 1, quantidadeMax: 99, efeito: "", venenoCondicaoUuid: uuidV ?? "",
        acoes: [{ nome: "Aplicar veneno", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", aplicarVeneno: true }],
        descricao: naurenMontarDescricao({ regra: `Frasco de ${nomeV}. Aplique numa arma ou em munições.`, automatico: "use: escolha a arma (fica com o veneno carregado) ou a munição (quantas envenenar, ou todas); gasta 1 frasco.", manual: "" }) }
    });
  }
}

async function naurenSemearMunicoes(packArmas) {
  const tipos = [
    { seed: "consumivel-flecha", nome: "Flecha", tipo: "flecha", img: "icons/weapons/ammunition/arrows-barbed-white.webp", texto: "Flechas para Arco e Besta." },
    { seed: "consumivel-municao-fogo", nome: "Munição", tipo: "municao", img: "icons/skills/ranged/bullets-triple-ball-orange.webp", texto: "Munição para Arma de Fogo." }
  ];
  for (const t of tipos) {
    await naurenGarantirItemNoPack(packArmas, t.seed, {
      name: t.nome, type: "consumivel", img: t.img,
      system: { quantidade: 20, quantidadeMax: 999, ehMunicao: true, tipoMunicao: t.tipo, efeito: "",
        descricao: naurenMontarDescricao({ regra: `${t.texto} Preço: 1 florim por 20 unidades.`, automatico: `cada ataque de uma arma que usa munição do tipo "${t.tipo}" gasta 1; escolha a munição na lista ao lado da arma, na ficha. Pode ter dano extra e veneno (as N primeiras envenenadas, ou todas).`, manual: "" }) }
    });
  }
  // O pacote genérico antigo sai da lista (continua no compêndio para fichas antigas).
  await packArmas.getIndex({ fields: ["flags.nauren.seedId"] });
  const antigo = packArmas.index.find(x => x.flags?.nauren?.seedId === "consumivel-municoes");
  if (antigo && !String(antigo.name).startsWith("[Removida")) {
    const doc = await packArmas.getDocument(antigo._id);
    await doc.update({ name: "[Removida v0.30] Munições" }).catch(() => {});
  }
}

/**
 * Semeia as 10 Peculiaridades "Benefício" + 10 "Fardo" (Cap. de raças de
 * Nauren, D10 original) - o par completo já vem automatizado onde
 * possível (ver working-notes da sessão): Escalador/Nadador, Audição/
 * Olhar e Desatento ficam só descritivos (o sistema não distingue tipo
 * de movimento nem testes específicos de sentido/prioridade); os outros
 * 7+7 têm mecânica de verdade. Cria primeiro a Arma "Garras/Presas" (o
 * item companheiro do Benefício "Feroz").
 */
async function naurenSemearPeculiaridades(pack) {
  const garras = await naurenGarantirItemNoPack(pack, "peculiaridade-arma-garras", {
    name: "Garras/Presas", type: "arma", img: "icons/weapons/fist/claw-cloth-brown.webp",
    system: {
      categoria: "Média", equipado: true,
      descricao: "<p>Suas próprias garras, chifres ou dentes, considerados uma arma média com 1m de alcance - concedida automaticamente pelo Benefício \"Feroz\".</p>",
      acoes: [{
        nome: "Ataque Básico", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado",
        danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }]
      }]
    }
  });

  const itens = [
    // ===== BENEFÍCIOS (D10 original) =====
    {
      seedId: "peculiaridade-forte", name: "Forte", img: "icons/magic/control/buff-strength-muscle-damage-orange.webp", tipo: "beneficio",
      descricao: "<p>+1 de força.</p>", modificadores: [{ campo: "forca", valor: "+1" }]
    },
    {
      seedId: "peculiaridade-agil", name: "Ágil", img: "icons/skills/movement/feet-winged-boots-brown.webp", tipo: "beneficio",
      descricao: "<p>+1 de Agilidade.</p>", modificadores: [{ campo: "agilidade", valor: "+1" }]
    },
    {
      seedId: "peculiaridade-sabio", name: "Sábio", img: "icons/sundries/books/book-backed-wood-tan.webp", tipo: "beneficio",
      descricao: "<p>+1 de inteligência.</p>", modificadores: [{ campo: "inteligencia", valor: "+1" }]
    },
    {
      seedId: "peculiaridade-resiliente", name: "Resiliente", img: "icons/magic/defensive/barrier-shield-dome-blue-purple.webp", tipo: "beneficio",
      descricao: "<p>+1 de Estamina.</p>", modificadores: [{ campo: "estamina", valor: "+1" }]
    },
    {
      seedId: "peculiaridade-pelo-grosso", name: "Pelo Grosso", img: "icons/commodities/leather/fur-beige.webp", tipo: "beneficio",
      descricao: "<p>+1 de defesa base.</p>", modificadores: [{ campo: "defesa", valor: "+1" }]
    },
    {
      seedId: "peculiaridade-escalador", name: "Escalador", img: "icons/sundries/survival/climbing-anchor-steel-grey.webp", tipo: "beneficio",
      descricao: "<p>Adquire movimento de escalada (6m). O sistema não distingue tipos de movimento (voo, escalada, natação) além do Movimento geral - trate como uma capacidade narrativa/manual: pode escalar superfícies a até 6m por ação de movimento, sem gasto extra de Estamina.</p>",
      modificadores: []
    },
    {
      seedId: "peculiaridade-nadador", name: "Nadador", img: "icons/creatures/fish/crab-blue-purple.webp", tipo: "beneficio",
      descricao: "<p>Adquire movimento de Natação (6m). Mesma observação de \"Escalador\" - trate como capacidade narrativa/manual: pode nadar a até 6m por ação de movimento, sem gasto extra de Estamina.</p>",
      modificadores: []
    },
    {
      seedId: "peculiaridade-feroz", name: "Feroz", img: "icons/creatures/abilities/lion-roar-yellow.webp", tipo: "beneficio",
      descricao: "<p>Você possui garras, chifres ou dentes considerados armas médias (1d6+Pda) com 1m de alcance - concede automaticamente a arma \"Garras/Presas\" (já configurada) na primeira vez que este Benefício é adicionado à ficha.</p>",
      modificadores: [], usaConcederItem: true, concederItemUuid: garras.uuid
    },
    {
      seedId: "peculiaridade-audicao", name: "Audição", img: "icons/commodities/biological/ear-grey-brown.webp", tipo: "beneficio",
      descricao: "<p>Você possui orelhas diferentes e tem +1d4 em testes relacionados à audição. Aplique manualmente (Facilidade, ou +1d4 como bônus pontual no popup de teste) quando o teste envolver audição.</p>",
      modificadores: []
    },
    {
      seedId: "peculiaridade-olhar", name: "Olhar", img: "icons/magic/perception/hand-eye-black.webp", tipo: "beneficio", bonusTesteVisao: "1d4",
      descricao: "<p>Você tem olhos peculiares e possui +1d4 em testes de ataque e testes relacionados à visão. O +1d4 entra sozinho no teste de estudo do Ladino (caixa já marcada na janela). Em testes de ataque e outros testes de visão, aplique como bônus pontual no popup de pré-Ação.</p>",
      modificadores: []
    },
    // ===== FARDOS (D10 original) =====
    {
      seedId: "peculiaridade-traumatizado", name: "Traumatizado", img: "icons/magic/control/fear-fright-jackolantern-yellow.webp", tipo: "fardo",
      descricao: "<p>Seu limiar de perjúrio do acaso aumenta em 1 (1 e 2 no d20 disparam Perjúrio do Acaso, não só o 1 natural).</p>",
      modificadores: [{ campo: "perjurioLimiar", valor: "+1" }]
    },
    {
      seedId: "peculiaridade-desafortunado", name: "Desafortunado", img: "icons/sundries/gaming/dice-pair-white-green.webp", tipo: "fardo",
      descricao: "<p>-1 em atributo à sua escolha - escolha o atributo na própria ficha desta Peculiaridade depois de arrastá-la pra sua ficha (campo \"Escolha de Atributo\" abaixo).</p>",
      modificadores: [], usaEscolhaAtributo: true, escolhaAtributoValor: "-1"
    },
    {
      seedId: "peculiaridade-lesao", name: "Lesão", img: "icons/skills/wounds/injury-body-pain-gray.webp", tipo: "fardo",
      descricao: "<p>-1m de movimentação.</p>", modificadores: [{ campo: "movimento", valor: "-1" }]
    },
    {
      seedId: "peculiaridade-mao-tremula", name: "Mão Trêmula", img: "icons/commodities/biological/hand-clawed-blue.webp", tipo: "fardo",
      descricao: "<p>-1 em testes de ataque (já automatizado abaixo). Além disso tem -1 em testes relacionados às mãos - aplique manualmente (Dificuldade, ou -1 pontual) quando o teste envolver as mãos.</p>",
      modificadores: [{ campo: "ataque", valor: "-1" }]
    },
    {
      seedId: "peculiaridade-fragil", name: "Frágil", img: "icons/commodities/bones/bone-broken-brown.webp", tipo: "fardo",
      descricao: "<p>-1 em defesa base.</p>", modificadores: [{ campo: "defesa", valor: "-1" }]
    },
    {
      seedId: "peculiaridade-doente", name: "Doente", img: "icons/skills/wounds/blood-cells-disease-green.webp", tipo: "fardo",
      descricao: "<p>Sempre que subir de nível você recebe -1 ponto de vida (em vez do valor cheio de Vitalidade que ganharia normalmente).</p>",
      modificadores: [{ campo: "vidaBonusPorNivel", valor: "-1" }]
    },
    {
      seedId: "peculiaridade-ferida-antiga", name: "Ferida Antiga", img: "icons/skills/wounds/blood-cells-red.webp", tipo: "fardo",
      descricao: "<p>Você sempre sofre 1 de dano a mais de todas as fontes - já automatizado via Gatilho Automático (dispara em \"Eu sofri dano\").</p>",
      modificadores: [], usaGatilhos: true,
      gatilhos: [{ evento: "euSofriDano", recurso: "vida", quantidade: "-1" }]
    },
    {
      seedId: "peculiaridade-fraco", name: "Fraco", img: "icons/magic/death/hand-withered-gray.webp", tipo: "fardo",
      descricao: "<p>-1 de poder de ataque.</p>", modificadores: [{ campo: "poderAtaque", valor: "-1" }]
    },
    {
      seedId: "peculiaridade-desatento", name: "Desatento", img: "icons/magic/control/sleep-bubble-purple.webp", tipo: "fardo",
      descricao: "<p>Você não pode realizar sua primeira Prioridade durante uma cena de combate. O sistema não bloqueia isso automaticamente (Prioridade é resolvida caso a caso pelo Mestre) - lembre manualmente na primeira vez que a Prioridade surgir em cada combate.</p>",
      modificadores: []
    },
    {
      seedId: "peculiaridade-folego-curto", name: "Fôlego Curto", img: "icons/magic/air/weather-wind-gust.webp", tipo: "fardo",
      descricao: "<p>-1 de Estamina de Combate.</p>", modificadores: [{ campo: "estaminaCombate", valor: "-1" }]
    }
  ];

  for (const it of itens) {
    await naurenGarantirItemNoPack(pack, it.seedId, {
      name: it.name, type: "peculiaridade", img: it.img ?? "icons/magic/control/silhouette-aura-energy.webp",
      system: {
        tipo: it.tipo, descricao: it.descricao,
        modificadores: it.modificadores ?? [],
        usaEscolhaAtributo: it.usaEscolhaAtributo ?? false,
        escolhaAtributoValor: it.escolhaAtributoValor ?? "-1",
        usaGatilhos: it.usaGatilhos ?? false,
        gatilhos: it.gatilhos ?? [],
        usaConcederItem: it.usaConcederItem ?? false,
        concederItemUuid: it.concederItemUuid ?? "",
        bonusTesteVisao: it.bonusTesteVisao ?? ""
      }
    });
  }
}


/**
 * Semeia as 16 Condições do Capítulo V + os 6 Venenos (Cap. VII, também
 * como Condição acumulável - é o que "venenoCarregado" numa Arma espera).
 * Cria os ESTÁGIOS FINAIS de cada cadeia de evolução primeiro (Desacordado,
 * Hemorragia, Pavor, Pânico), pra poder referenciar o UUID deles nos
 * estágios anteriores (Atordoado, Sangramento, Amedrontado).
 * Regras que dependem de "facilidade/dificuldade" nas rolagens, custo
 * extra de Estamina por ação, ou dano sempre-máximo/crítico não têm um
 * campo automático equivalente no sistema hoje - ficam anotadas na
 * descrição para o narrador aplicar na hora, como combinado.
 */
async function naurenSemearCondicoes(pack) {
  const uuidParalisado = (await naurenGarantirItemNoPack(pack, "condicao-paralisado", {
    name: "Paralisado", type: "condicao", img: "icons/magic/control/debuff-chains-blue.webp",
    system: { duracaoRodadas: 1, negativa: "sim", proibeBloqueio: true, proibeEsquiva: true, modificadores: [{ campo: "movimento", valor: "-99" }],
      descricao: naurenMontarDescricao({ regra: "O alvo não consegue se mover nem reagir por 1 rodada (ex.: Fel de Quimera em 5 acúmulos).", automatico: "sem movimento, sem Bloqueio e sem Esquiva; some em 1 rodada.", manual: "o alvo também não age no turno dele: o Mestre pula as ações." }) }
  })).uuid;
  // ---- Estágios finais das cadeias de evolução ----
  const desacordado = await naurenGarantirItemNoPack(pack, "condicao-desacordado", {
    name: "Desacordado", type: "condicao", img: "icons/magic/control/sleep-bubble-purple.webp",
    system: {
      modificadores: [{ campo: "defesa", valor: "=10" }, { campo: "vantagemAtaqueRecebido", valor: "vantagem" }],
      proibeBloqueio: true, proibeEsquiva: true,
      descricao: "<p>Evolução de Atordoado. Defesa 10, os danos sofridos são máximos e críticos (sem bloquear ou esquivar). Acorda depois de 1 turno, se possível.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> Defesa 10, sem Bloqueio nem Esquiva, ataques recebidos com facilidade.<br><b>Manual:</b> dano máximo e crítico; acordar depois de 1 turno.</p>"
    }
  });
  const hemorragia = await naurenGarantirItemNoPack(pack, "condicao-hemorragia", {
    name: "Hemorragia", type: "condicao", img: "icons/skills/wounds/injury-hand-blood-red.webp",
    system: {
      acumulativel: true, acumulos: 5, acumulosMax: 99,
      efeitosPeriodicos: [{ recurso: "dano", formula: "1", aumentaPorAcumulo: true, porTurno: true }],
      descricao: naurenMontarDescricao({ regra: "Evolução de Sangramento. Sofre 1 de dano por acúmulo no início de cada turno (de qualquer criatura, não só no começo da rodada).", automatico: "o dano sai sozinho no início de cada turno, 1 por acúmulo, com card." })
    }
  });
  const pavor = await naurenGarantirItemNoPack(pack, "condicao-pavor", {
    name: "Pavor", type: "condicao", img: "icons/magic/control/fear-fright-monster-green.webp",
    system: {
      custoEstaminaExtraAcoes: 3, custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "2",
      modificadores: [{ campo: "estresse", valor: "-2" }, { campo: "movimento", valor: "=0" }],
      descricao: "<p>Evolução de Pânico. Ações custam 3 de Estamina a mais, o Estresse máximo cai 2 e o Movimento vai a 0.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> +3 de Estamina em cada ação, Estresse máximo −2, Movimento 0; remover custa 2 de Estamina.</p>"
    }
  });
  const panico = await naurenGarantirItemNoPack(pack, "condicao-panico", {
    name: "Pânico", type: "condicao", img: "icons/magic/control/fear-fright-jackolanter-orange.webp",
    system: {
      custoEstaminaExtraAcoes: 2, custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "2",
      evolutiva: true, proximaEvolucaoUuid: pavor.uuid,
      modificadores: [{ campo: "estresse", valor: "-1" }],
      descricao: "<p>Evolução de Amedrontado. Ações custam 2 de Estamina a mais e o Estresse máximo cai 1. Receber Medo de novo evolui para Pavor.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> +2 de Estamina em cada ação, Estresse máximo −1; remover custa 2 de Estamina; evolui para Pavor.</p>"
    }
  });

  // ---- Estágios intermediários, referenciando os finais acima ----
  const atordoado = await naurenGarantirItemNoPack(pack, "condicao-atordoado", {
    name: "Atordoado", type: "condicao", img: "icons/magic/light/projectile-stars-blue.webp",
    system: {
      evolutiva: true, proximaEvolucaoUuid: desacordado.uuid,
      modificadores: [{ campo: "vantagemAtaqueRecebido", valor: "vantagem" }],
      proibeBloqueio: true, proibeEsquiva: true,
      descricao: "<p>Recebe ataques com facilidade e não possui Prioridades. Sofrer Atordoado de novo evolui para Desacordado.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> ataques recebidos com facilidade; sem Bloqueio nem Esquiva (reações que dependem de Prioridade); evolui para Desacordado.<br><b>Manual:</b> outras ações em Prioridade (contra-ataque, magias) - o Mestre não deixa usar.</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-sangramento", {
    name: "Sangramento", type: "condicao", img: "icons/magic/earth/strike-stone-stalactite-blood-red.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      evolutiva: true, limiarAcumulos: 5, proximaEvolucaoUuid: hemorragia.uuid,
      efeitosPeriodicos: [{ recurso: "dano", formula: "1", aumentaPorAcumulo: true, porTurno: false }],
      descricao: naurenMontarDescricao({ regra: "Sofre 1 de dano por acúmulo no início de cada rodada. Ao chegar a 5 acúmulos, vira Hemorragia.", automatico: "o dano sai sozinho no início da rodada, 1 por acúmulo; no 5º acúmulo a Condição troca para Hemorragia." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-amedrontado", {
    name: "Amedrontado", type: "condicao", img: "icons/magic/control/fear-fright-monster-red.webp",
    system: {
      custoEstaminaExtraAcoes: 1, custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "2",
      evolutiva: true, proximaEvolucaoUuid: panico.uuid,
      descricao: "<p>Ações custam 1 de Estamina a mais. Receber Medo de novo evolui para Pânico.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> +1 de Estamina em cada ação (mostrado na janela e no card); remover custa 2 de Estamina; evolui para Pânico.</p>"
    }
  });

  // ---- Condições sem evolução ----
  await naurenGarantirItemNoPack(pack, "condicao-alvejado", {
    name: "Alvejado", type: "condicao", img: "icons/magic/fire/projectile-arrow-fire-orange.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      usaGatilhos: true, gatilhos: [{ evento: "euUseiAcao", recurso: "vida", quantidade: "-@acumulos" }],
      descricao: "<p>Projéteis cravados no corpo. Causa 1 de dano por acúmulo sempre que o alvo realiza uma ação.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> a cada Ação usada, a cada ação de movimento paga e a cada Remover Condição pago (inclusive o do próprio Alvejado), perde 1 de Vida por acúmulo. Movimento ou remoção sem gastar e movimento forçado não contam.<br><b>Manual:</b> tirar os projéteis (Remover Condição) e ações que não passam pelo sistema.</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-preso", {
    name: "Preso/Agarrado", type: "condicao", img: "icons/commodities/biological/hand-clawed-scale-grey.webp",
    system: {
      modificadores: [
        { campo: "movimento", valor: "=0" },
        { campo: "vantagemAtaque", valor: "desvantagem" }
      ],
      proibeEsquiva: true,
      descricao: "<p>Não pode se mover nem se esquivar. Realiza ataques com dificuldade.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> Movimento 0, sem Esquiva e ataques com dificuldade (2d20, usa o menor).</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-caido", {
    name: "Caído", type: "condicao", img: "icons/magic/control/silhouette-fall-slip-prone.webp",
    system: {
      modificadores: [
        { campo: "vantagemAtaque", valor: "desvantagem" },
        { campo: "vantagemAtaqueRecebido", valor: "vantagem" }
      ],
      descricao: "<p>Move-se apenas metade do Movimento. Realiza ataques com dificuldade e recebe ataques com facilidade.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> metade do Movimento (na janela de movimento), ataques com dificuldade e ataques recebidos com facilidade.</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-cego", {
    name: "Cego", type: "condicao", img: "icons/commodities/biological/eye-tentacle-green-yellow.webp",
    system: {
      modificadores: [
        { campo: "vantagemAtaque", valor: "desvantagem" },
        { campo: "vantagemAtaqueRecebido", valor: "vantagem" },
        { campo: "vantagemEsquiva", valor: "desvantagem" }
      ],
      descricao: naurenMontarDescricao({ regra: "Recebe ataques com Facilidade, ataca com Dificuldade e esquiva com Dificuldade. Não pode fazer ações que precisem de um alvo definido.", automatico: "a Facilidade e as Dificuldades entram sozinhas nos testes.", manual: "impedir as ações que precisem de um alvo definido." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-terra-magica", {
    name: "Terra Mágica", type: "condicao", img: "icons/magic/earth/explosion-lava-stone-red.webp",
    system: {
      // Restrito a "magia" (ver campoModificador > restringirTipoItem) -
      // não afeta ataques com Arma nem Habilidades, só Magias conjuradas
      // enquanto esta Condição estiver ativa (aplicada via Condição de
      // Presença - ver templatePersistenteCondicaoPresencaUuid - enquanto
      // o personagem estiver fisicamente dentro da área de Terra Mágica).
      modificadores: [
        { campo: "danoDado", valor: "auto", restringirTipoItem: "magia" },
        { campo: "curaDado", valor: "auto", restringirTipoItem: "magia" },
        { campo: "vantagemAtaque", valor: "vantagem", restringirTipoItem: "magia" }
      ],
      descricao: naurenMontarDescricao({ regra: "Enquanto estiver dentro da área de Terra Mágica, toda Magia que você conjura ganha +1 dado de dano ou de cura e é feita com Facilidade. Não vale para ataques com arma nem para Habilidades.", automatico: "a Condição entra ao pisar na área e sai ao deixá-la; nas Magias, soma 1 dado igual ao maior dado da fórmula e dá Facilidade no teste." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-fragmentado", {
    name: "Fragmentado", type: "condicao", img: "icons/magic/nature/root-vine-sword-broken.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "defesa", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "−1 de Defesa por acúmulo.", automatico: "a Defesa da ficha cai 1 por acúmulo." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-vantagem-proximo-ataque", {
    name: "Facilidade (Próximo Ataque)", type: "condicao", img: "icons/magic/unholy/strike-beam-blood-red-purple.webp",
    system: {
      modificadores: [{ campo: "vantagemAtaque", valor: "vantagem" }],
      usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({
        regra: "O próximo teste de ataque é feito com Facilidade (2d20, fica com o maior).",
        automatico: "Facilidade no próximo ataque; a Condição é consumida sozinha depois dele (o card mostra \"Consumiu\").", manual: ""
      })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-amaldicoado-chamas-negras", {
    name: "Amaldiçoado (Chamas Negras)", type: "condicao", img: "icons/magic/unholy/hand-weapon-glow-black-green.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "vida", valor: "-5" }],
      descricao: naurenMontarDescricao({ regra: "−5 de Vida máxima por acúmulo. É a marca deixada por uma arma envolta em chamas negras (ex.: Sacerdote Herege) ou por armas amaldiçoadas parecidas.", automatico: "a Vida máxima cai 5 por acúmulo enquanto a Condição estiver na ficha." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-queimando", {
    name: "Queimando", type: "condicao", img: "icons/magic/fire/flame-burning-fence.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      efeitosPeriodicos: [{ recurso: "dano", formula: "1d4", aumentaPorAcumulo: true, porTurno: true }],
      descricao: naurenMontarDescricao({ regra: "Sofre 1d4 de dano por acúmulo no início de cada turno (4 acúmulos = 4d4).", automatico: "o dano é rolado sozinho no início de cada turno, com card." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-congelando", {
    name: "Congelando", type: "condicao", img: "icons/magic/water/projectiles-ice-faceted-shard-salvo-blue.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "movimento", valor: "-1" }, { campo: "estaminaCombate", valor: "-1" }],
      descricao: "<p>Reduz o Movimento em 1 e a Estamina máxima em 1 por acúmulo. Se a Estamina máxima chegar a 0, o alvo morre congelado. Remove Queimando.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> −1 de Movimento e −1 de Estamina máxima por acúmulo.<br><b>Manual:</b> morte ao chegar a 0 de Estamina máxima; remover Queimando ao aplicar.</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-lerdeza", {
    name: "Lerdeza", type: "condicao", img: "icons/magic/time/hourglass-tilted-gray.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "movimento", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "−1 m de Movimento por acúmulo.", automatico: "o Movimento da ficha cai 1 m por acúmulo." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-desarmado", {
    name: "Desarmado", type: "condicao", img: "icons/skills/melee/shield-damaged-broken-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Perde o controle da arma que empunhava: ela cai a uma distância à escolha do Mestre. Ainda pode atacar desarmado ou com outra arma já equipada.", automatico: "nada além de marcar a Condição na ficha.", manual: "impedir o uso da arma que caiu até ela ser recuperada; remova a Condição quando o personagem pegar a arma de volta." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-envenenamento", {
    name: "Envenenamento", type: "condicao", img: "icons/magic/nature/root-vine-thorns-poison-green.webp",
    system: { ehVeneno: true,
      acumulativel: true, acumulosMax: 99,
      efeitosPeriodicos: [{ recurso: "dano", formula: "1", aumentaPorAcumulo: true, porTurno: false, removerCondicaoApos: true }],
      descricao: "<p>Sofre 1 de dano de veneno por acúmulo no início da rodada e, então, os acúmulos são removidos.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> dano por acúmulo no início da rodada; depois a Condição sai.</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-esporos-venenosos", {
    name: "Esporos Venenosos", type: "condicao", img: "icons/magic/nature/mushroom-glow-red.webp",
    system: { ehVeneno: true,
      acumulativel: true, acumulosMax: 99,
      efeitosPeriodicos: [{ recurso: "dano", formula: "1d4", aumentaPorAcumulo: true, porTurno: true, quando: "inicioTurnoQualquer" }],
      descricao: "<p>Origem: Névoa de Esporos (Druida). Envenenamento que acumula: sofre 1d4 de dano por acúmulo no início de cada turno, e os acúmulos ficam enquanto não forem removidos.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> no início de cada turno (de qualquer um), quem está dentro da névoa ganha +1 acúmulo e sofre 1d4 por acúmulo; fora da névoa, o dano continua a cada turno enquanto houver acúmulos.</p>"
    }
  });

  // ---- Condições nascidas de Magias específicas (Cap. VI) - criadas aqui
  // pra "Nauren - Magias" poder referenciá-las via Condições Aplicadas ----
  await naurenGarantirItemNoPack(pack, "condicao-retardado", {
    name: "Retardado", type: "condicao", img: "icons/magic/time/clock-spinning-gold-pink.webp",
    system: {
      duracaoRodadas: 2,
      modificadores: [{ campo: "esquiva", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: magia Retardo Temporal. −1 em Esquiva e o Movimento cai pela metade, por 2 rodadas. O alvo pode gastar 1 Estamina na hora da conjuração para resistir.", automatico: "−1 em Esquiva; sai sozinha depois de 2 rodadas; a magia oferece ao alvo pagar 1 Estamina para resistir.", manual: "cortar o Movimento pela metade (use o Bônus Manual de Movimento enquanto durar)." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-polimorfizado", {
    name: "Polimorfizado", type: "condicao", img: "icons/creatures/amphibians/frog-water-teal.webp",
    system: {
      duracaoRodadas: 2, removerAoSofrerDano: true, travaAtaques: true, travaHabilidades: true,
      modificadores: [{ campo: "defesa", valor: "=10" }],
      usaTransformacao: true, transformacaoImagem: "", transformacaoTamanho: "",
      descricao: "<p>Origem: magia Polimorfia. Transformado num animal pequeno por 2 rodadas: Defesa 10, não pode atacar, usar Habilidades ou Magias, nem falar; mantém a Vida e se move como o animal. Termina ao sofrer qualquer dano.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> Defesa 10; ataques, Habilidades e Magias ficam travados (o HUD apaga os botões e explica); some sozinha ao sofrer dano (card avisa) ou depois de 2 rodadas. A imagem do animal é escolhida nesta Condição (Transformação de Token).</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-invisivel", {
    name: "Invisível", type: "condicao", img: "icons/magic/perception/silhouette-stealth-shadow.webp",
    system: {
      duracaoRodadas: 1, removerAoAtacar: true, removerAoSofrerDano: true, removerAoConjurarMagia: true,
      descricao: "<p>Origem: magia Invisibilidade. Não pode ser alvo de ataques, habilidades e magias que precisem de alvo. Termina se causar dano, conjurar outra magia ou sofrer dano.</p><p class=\"nauren-desc-automacao\"><b>Automático:</b> duração de 1 rodada; some ao fazer um teste de ataque, ao conjurar outra magia ou ao sofrer dano (card avisa).</p>"
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-salto-eterio", {
    name: "Salto Etéreo", type: "condicao", img: "icons/magic/death/undead-ghost-strike-white.webp",
    system: {
      duracaoRodadas: 1,
      modificadores: [{ campo: "defesa", valor: "+2" }],
      descricao: naurenMontarDescricao({ regra: "Origem: magia Salto Etéreo. +2 de Defesa até a próxima rodada.", automatico: "+2 de Defesa na ficha; sai sozinha depois de 1 rodada." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-marca-cronometrada", {
    name: "Marca Cronometrada", type: "condicao", img: "icons/weapons/thrown/bomb-timer.webp",
    system: {
      acumulativel: true, acumulos: 1, acumulosMax: 10,
      // Queimando embutido: 1d4 por acúmulo no início de cada turno do alvo
      // (antes de subir a contagem), depois +1 acúmulo.
      efeitosPeriodicos: [
        { recurso: "dano", formula: "1d4", aumentaPorAcumulo: true, porTurno: true },
        { recurso: "acumuloProprio", formula: "1", aumentaPorAcumulo: false, porTurno: true }
      ],
      limiarParaGatilho: 10, limiarDanoFormula: "10d6+@poderMagia", limiarRemoverAcumulos: 10,
      descricao: naurenMontarDescricao({ regra: "Origem: magia Bomba Cronometrada. Funciona como Queimando e conta até explodir: no início de cada turno, o alvo sofre 1d4 de dano por acúmulo e a marca ganha +1 acúmulo. Com 10 acúmulos, explode: 10d6 + Poder de Magia de quem conjurou, e a marca some.", automatico: "o dano e o acúmulo extra saem sozinhos no início de cada turno; no 10º acúmulo a explosão é rolada com o Poder de Magia de quem conjurou e a marca sai." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-desestabilizado", {
    name: "Desestabilizado", type: "condicao", img: "icons/magic/air/wind-tornado-spiral-blue-gray.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      duracaoRodadas: 1,
      modificadores: [{ campo: "ataque", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Análise Paciente (Ladino), opção Desestabilizar. −1 nos testes de ataque por acúmulo, por 1 rodada. Com a Análise Paciente melhorada, cada estudo dá 2 (nível 6) ou 3 (nível 11) acúmulos.", automatico: "−1 no teste de ataque por acúmulo; sai sozinha depois de 1 rodada." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-estudado", {
    name: "Estudado", type: "condicao", img: "icons/magic/perception/eye-ringed-glow-angry-large-red.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      descricao: naurenMontarDescricao({ regra: "<p><b>Modelo antigo, não é mais usado.</b> A Análise Paciente agora cria no alvo uma marca \"Estudado (por Nome do Ladino)\", uma por Ladino, que guarda os estudos por tipo e o total de informações.</p>", manual: "pode apagar esta Condição das fichas." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-tinta-celestial", {
    name: "Tinta Celestial", type: "condicao", img: "icons/magic/light/beam-explosion-pink-purple.webp",
    system: {
      acumulativel: true, acumulosMax: 99, duracaoRodadas: 1,
      modificadores: [{ campo: "ataque", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Tinta Celestial (Místico). +1 nos testes de ataque por acúmulo, por 1 rodada. O número de acúmulos é a Energia gasta na Habilidade.", automatico: "+1 no teste de ataque por acúmulo; sai sozinha depois de 1 rodada." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-tinta-celestial-dano", {
    name: "Tinta Celestial (Bônus de Dano)", type: "condicao", img: "icons/magic/symbols/star-yellow.webp",
    system: {
      acumulativel: true, acumulosMax: 99, duracaoRodadas: 1,
      modificadores: [{ campo: "danoBonus", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Tinta Celestial (Místico), efeito extra quando o Místico já atacou um inimigo neste turno. +1 de dano por acúmulo, por 1 rodada. O número de acúmulos é a Energia gasta na Habilidade.", automatico: "+1 de dano por acúmulo; sai sozinha depois de 1 rodada." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-postura-eterea", {
    name: "Postura Etérea", type: "condicao", img: "icons/magic/death/undead-ghost-scream-teal.webp",
    system: {
      duracaoModo: "cena",
      modificadores: [{ campo: "defesa", valor: "2" }, { campo: "esquiva", valor: "2" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Caligrafia Etérea (Místico, opção de 1 Energia). +2 de Defesa ou +2 de Esquiva, à escolha, até o fim do combate.", automatico: "+2 de Defesa e +2 de Esquiva juntos; sai sozinha no fim do combate.", manual: "se quiser seguir o livro à risca (só um dos dois), apague o modificador que não escolheu." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-profusao-ousada", {
    name: "Profusão Ousada", type: "condicao", img: "icons/magic/fire/flame-burning-campfire-red.webp",
    system: {
      rankMax: 4,
      modificadores: [
        { campo: "poderAtaque", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] },
        { campo: "defesa", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] }
      ],
      descricao: naurenMontarDescricao({ regra: "Origem: Dualidade (Empíreo), ao chegar a 5 de Determinação. Seus cabelos e corpo tomam cores de alegria e coragem. +1 Poder de Ataque e +1 Defesa (rank 1), até +4 no rank 4 (nível 16). Dura até o fim do combate.", automatico: "entra sozinha com o rank da sua Dualidade e sai no fim do combate.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-profusao-retraida", {
    name: "Profusão Retraída", type: "condicao", img: "icons/magic/control/fear-fright-shadow-monster-red.webp",
    system: {
      rankMax: 4,
      modificadores: [
        { campo: "poderMagia", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] }
      ],
      // Automatiza "pode usar Poder de Magia pra atacar com arma no lugar
      // de Poder de Ataque" (ver Condição > trocaAtributoAtaqueOpcional):
      // o popup de confirmação de qualquer ataque com arma/Habilidade
      // agora mostra um checkbox opcional pra isso, sem precisar trocar
      // manualmente o "Atributo de Ataque" da Ação.
      trocaAtributoAtaqueOpcional: "poderMagia",
      descricao: naurenMontarDescricao({ regra: "Origem: Dualidade (Empíreo), ao chegar a 5 de Ofuscação. +1 Poder de Magia (rank 1), até +4 no rank 4 (nível 16). Pode usar Poder de Magia no lugar de Poder de Ataque nos ataques com arma.", automatico: "entra sozinha com o rank da sua Dualidade; o popup de qualquer ataque com arma oferece \"Usar Poder de Magia no lugar de Poder de Ataque\".", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-profusao-ousada-elevada", {
    name: "Profusão Ousada Elevada", type: "condicao", img: "icons/magic/fire/elemental-fire-humanoid.webp",
    system: {
      rankMax: 4,
      modificadores: [
        { campo: "poderAtaque", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] },
        { campo: "defesa", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] }
      ],
      descricao: naurenMontarDescricao({ regra: "Origem: Elevar a Dualidade (Empíreo - Subclasse), ao juntar 5 Pontos Elevados em Profusão Ousada. Dobra os efeitos da Dualidade: soma de novo o bônus da Profusão Ousada (+1 Poder de Ataque e +1 Defesa por rank da Dualidade, até +4).", automatico: "entra sozinha com o rank da sua Dualidade e fica junto da Profusão Ousada até o fim do combate.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-profusao-retraida-elevada", {
    name: "Profusão Retraída Elevada", type: "condicao", img: "icons/magic/air/air-burst-spiral-large-pink.webp",
    system: {
      rankMax: 4,
      modificadores: [{ campo: "poderMagia", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] }],
      descricao: naurenMontarDescricao({ regra: "Origem: Elevar a Dualidade (Empíreo - Subclasse), ao juntar 5 Pontos Elevados em Profusão Retraída. Dobra os efeitos da Dualidade: soma de novo o bônus da Profusão Retraída (+1 Poder de Magia por rank da Dualidade, até +4).", automatico: "entra sozinha com o rank da sua Dualidade e fica junto da Profusão Retraída até o fim do combate.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-marcado-pelo-cacador", {
    name: "Marcado pelo Caçador", type: "condicao", img: "icons/magic/fire/projectile-arrow-fire-red-yellow.webp",
    system: {
      unicaPorConjurador: true,
      descricao: naurenMontarDescricao({ regra: "Origem: Marca do Caçador. O alvo está marcado por um Caçador (o nome dele aparece na marca). O benefício escolhido por ele vale só contra este alvo e só para ele.", automatico: "uma marca por Caçador; ela sai deste alvo quando o mesmo Caçador marca outro, e no fim do combate.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-ponto-de-pintura", {
    name: "Ponto de Pintura", type: "condicao", img: "icons/tools/hand/brush-paint-brown-white.webp",
    system: {
      acumulativel: true, acumulosMax: 99, limiarParaGatilho: 5, duracaoModo: "cena", negativa: "nao",
      modificadores: [],
      descricao: naurenMontarDescricao({ regra: "Origem: Pintura (Místico). Conta quantos Pontos de Pintura você tem, para Estrela do Arco-Íris (5 pontos) e Arte Divina (3 ou mais). Dura a cena.", automatico: "o efeito de cada ponto vem numa Condição à parte, da cor escolhida na hora (\"Pintura: Vermelho (Poder de Ataque)\" etc.), e cada cor soma os próprios acúmulos; esta conta o total e sai no fim da cena." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-loucura", {
    name: "Loucura", type: "condicao", img: "icons/commodities/biological/organ-brain-pink-purple.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [],
      descricao: naurenMontarDescricao({ regra: "Marca a loucura do alvo e acumula. Não muda nenhum valor da ficha: o efeito é narrado pelo Mestre. Origem: Traço Celestial (Místico, Caligrafia) e algumas criaturas.", automatico: "só conta os acúmulos.", manual: "o Mestre decide e narra o efeito da loucura." })
    }
  });

  await naurenGarantirItemNoPack(pack, "condicao-palavra", {
    name: "Palavra", type: "condicao", img: "icons/magic/symbols/rune-sigil-horned-blue.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      descricao: naurenMontarDescricao({ regra: "Origem: Caligrafia (Místico, Subclasse). Marca o alvo com Palavras místicas; cada Palavra escrita soma 1 acúmulo. Não tem efeito próprio: outras Habilidades da Caligrafia usam as Palavras como requisito (ex.: Conto Antigo, Shirintou exige 5) ou como alvo (Surgir da Palavra, Movimento do Escritor).", automatico: "as Habilidades da Caligrafia conferem e contam as Palavras do alvo sozinhas." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-marcado-pela-epigrafia", {
    name: "Marcado pela Epigrafia da Morte", type: "condicao", img: "icons/magic/death/skull-weapon-staff-glow-pink.webp",
    system: {
      // Acumula: os acúmulos são a Energia gasta (o limiar é 5 × acúmulos).
      acumulativel: true, acumulosMax: 99, duracaoModo: "cena",
      descricao: naurenMontarDescricao({ regra: "Origem: Epigrafia da Morte (Místico, Caligrafia). Se a Vida do alvo cair abaixo de 5 × a Energia gasta na marca, ele morre. Cada acúmulo é 1 Energia gasta.", automatico: "quando a Vida do alvo cai abaixo de 5 × acúmulos (sem chegar a 0), o Mestre recebe a pergunta \"Ele morre?\" e o card registra; a marca sai no fim da cena." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-marcado-pelas-palavras-de-silencio", {
    name: "Marcado pelas Palavras de Silêncio", type: "condicao", img: "icons/sundries/scrolls/scroll-bound-blue-tan.webp",
    system: {
      duracaoRodadas: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Sutra das Palavras de Silêncio (Místico, Sutra das Mil Formas). O alvo não pode usar uma Habilidade específica (uma cujo efeito o Místico já conheça) até o fim da rodada.", automatico: "a marca sai sozinha depois de 1 rodada.", manual: "impedir o uso da Habilidade escolhida enquanto a marca durar." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-fortitudo", {
    name: "Fortitudo", type: "condicao", img: "icons/magic/defensive/armor-shield-barrier-steel.webp",
    system: {
      rankMax: 4,
      duracaoRodadas: 0,
      modificadores: [
        { campo: "vida", valor: "6", porRank: [{ rank: 2, valor: "12" }, { rank: 3, valor: "16" }, { rank: 4, valor: "20" }] },
        { campo: "estresse", valor: "1" }
      ],
      negativa: "nao",
      descricao: naurenMontarDescricao({ regra: "Origem: Palavra de Destino: Fortitudo (Sacerdote). Dura 1 hora. +6 de Vida máxima (+12 no nível 8 do Sacerdote, +16 no 12, +20 no 16) e +1 no limite de Estresse.", automatico: "o valor segue o nível de quem conjurou.", manual: "remover depois de 1 hora." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-vida-maxima-reduzida-redemptio", {
    name: "Vida Máxima Reduzida (Redemptio)", type: "condicao", img: "icons/magic/life/heart-cross-strong-flame-purple-orange.webp",
    system: {
      duracaoRodadas: 0, // permanente até removida manualmente - "reduzir permanentemente" não tem prazo pra expirar sozinha
      modificadores: [{ campo: "vida", valor: "-3" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Palavra de Destino: Redemptio (Sacerdote), o custo de reviver. −3 de Vida máxima, para sempre (−6 se a Penitência foi aceita).", automatico: "−3 de Vida máxima por acúmulo (a Penitência aplica 2 acúmulos); não sai sozinha.", manual: "não remova, a menos que uma regra específica do jogo mande." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-oracao-do-nascimento", {
    name: "Oração do Nascimento (Origo)", type: "condicao", img: "icons/magic/holy/prayer-hands-glowing-yellow-green.webp",
    system: {
      duracaoRodadas: 0,
      modificadores: [{ campo: "destino", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Orações do Ciclo (Sacerdote), ritual escolhido ao amanhecer, dura até o próximo. +1 no máximo de Dados de Destino, em você e nos aliados a até 9 m ao usar a Ação.", automatico: "+1 no máximo de Dados de Destino; fazer outra Oração tira esta (só uma Oração por vez).", manual: "remover ao amanhecer seguinte, se não trocar de Oração." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-oracao-da-vida", {
    name: "Oração da Vida (Vita)", type: "condicao", img: "icons/magic/life/heart-area-circle-red-green.webp",
    system: {
      duracaoRodadas: 0,
      modificadores: [{ campo: "defesa", valor: "1" }, { campo: "esquiva", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Orações do Ciclo (Sacerdote), ritual escolhido ao amanhecer, dura até o próximo. +1 de Defesa e +1 em Esquiva, em você e nos aliados a até 9 m ao usar a Ação.", automatico: "+1 de Defesa e +1 em Esquiva; fazer outra Oração tira esta (só uma Oração por vez).", manual: "remover ao amanhecer seguinte, se não trocar de Oração." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-oracao-do-prisma", {
    name: "Oração do Prisma (Prismats)", type: "condicao", img: "icons/magic/holy/prayer-hands-glowing-yellow-white.webp",
    system: {
      duracaoRodadas: 0,
      descricao: naurenMontarDescricao({ regra: "Origem: Orações do Ciclo (Sacerdote), ritual escolhido ao amanhecer, dura até o próximo. Todos os aliados podem usar Dados de Destino para rolar novamente em caso de Perjúrio do Acaso (tirar 1 no d20).", automatico: "com esta Condição, a janela de rerolagem com Destino também aparece quando sai 1 natural.", manual: "remover no amanhecer seguinte." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-infusao-floral", {
    name: "Infusão Floral", type: "condicao", img: "icons/magic/nature/plant-sprout-hand-flower-pink.webp",
    system: {
      // 0.109.11 (livro: "no início de cada turno, pelos próximos 3 turnos"): todo turno, de qualquer um.
      duracaoRodadas: 3, duracaoPorTurno: true, duracaoModo: "turnosQualquer", rankMax: 3,
      efeitosPeriodicos: [{
        recurso: "cura", formula: "1d4+@poderMagia", aumentaPorAcumulo: false, porTurno: true, quando: "inicioTurnoQualquer",
        porRank: [{ rank: 1, formula: "1d6+@poderMagia" }, { rank: 2, formula: "1d8+@poderMagia" }, { rank: 3, formula: "1d10+@poderMagia" }]
      }],
      descricao: naurenMontarDescricao({ regra: "Origem: Infusão Floral (Druida). Recupera 1d4 + Poder de Magia no início de cada turno (de qualquer um), pelos próximos 3 turnos. Comunhão Natural (Restauradores) melhora o dado: 1d6, 1d8 ou 1d10 nos ranks 1, 2 e 3.", automatico: "a cura sai no início de cada turno (de qualquer um) e a Condição sai depois de 3 turnos; com Comunhão Natural o dado sobe pelo rank, e com Abundância de Vida a cura sai no máximo." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-jardim-das-flores-silvestres", {
    name: "Jardim das Flores Silvestres", type: "condicao", img: "icons/commodities/flowers/flower-green.webp",
    system: {
      duracaoRodadas: 1,
      modificadores: [{ campo: "defesa", valor: "2" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Jardim das Flores Silvestres (Druida). +2 de Defesa enquanto estiver dentro do Jardim.", automatico: "+2 de Defesa; enquanto o Jardim existir no mapa, quem está dentro recebe a Condição de novo no início de cada rodada (cada aplicação dura 1 rodada)." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forca-da-natureza-sabedoria", {
    name: "Força da Natureza: Sabedoria", type: "condicao", img: "icons/magic/nature/leaf-armor-scale-worn-green.webp",
    system: {
      duracaoRodadas: 0, grupoExclusivo: "forca-natureza", grupoMaximo: 1,
      modificadores: [{ campo: "espirito", valor: "@estamina" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Força da Natureza (Druida), escolha diária. Soma o seu atributo Estamina ao Espírito, até a próxima escolha.", automatico: "+Estamina no Espírito; escolher mais do que o rank permite (1 no rank 1, 2 no rank 2, todas no rank 3) tira a mais antiga.", manual: "trocar a escolha no início de cada dia." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forca-da-natureza-furia", {
    name: "Força da Natureza: Fúria", type: "condicao", img: "icons/magic/nature/root-vine-fire-entangled-hand.webp",
    system: {
      duracaoRodadas: 0, grupoExclusivo: "forca-natureza", grupoMaximo: 1,
      modificadores: [{ campo: "poderAtaque", valor: "@estamina" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Força da Natureza (Druida), escolha diária. Soma o seu atributo Estamina ao Poder de Ataque, até a próxima escolha.", automatico: "+Estamina no Poder de Ataque; escolher mais do que o rank permite (1 no rank 1, 2 no rank 2, todas no rank 3) tira a mais antiga.", manual: "trocar a escolha no início de cada dia." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forca-da-natureza-resiliencia", {
    name: "Força da Natureza: Resiliência", type: "condicao", img: "icons/magic/nature/root-vine-thorned-pink.webp",
    system: {
      duracaoRodadas: 0, grupoExclusivo: "forca-natureza", grupoMaximo: 1,
      modificadores: [{ campo: "defesa", valor: "@estamina" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Força da Natureza (Druida), escolha diária. Soma o seu atributo Estamina à Defesa, até a próxima escolha.", automatico: "+Estamina na Defesa; escolher mais do que o rank permite (1 no rank 1, 2 no rank 2, todas no rank 3) tira a mais antiga.", manual: "trocar a escolha no início de cada dia." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forma-de-bestiario", {
    name: "Forma de Bestiário", type: "condicao", img: "icons/creatures/birds/birds-flock-fly-yellow.webp",
    system: {
      duracaoRodadas: 0, removerAoSofrerDano: true, travaAtaques: true, travaHabilidades: true,
      usaTransformacao: true, transformacaoImagem: "", transformacaoTamanho: "",
      descricao: naurenMontarDescricao({ regra: "Origem: Bestiário (Druida). Vira uma ave ou um animal aquático pequeno, com os mesmos atributos, mas sem conjurar Magias, usar Habilidades ou atacar. Dura 1 hora, até sofrer dano ou até dissipar (1 Estamina).", automatico: "trava ataques, Habilidades e Magias; sai sozinha ao sofrer dano; troca a imagem do token (escolha a imagem no campo \"Nova imagem do token\" desta Condição).", manual: "contar a 1 hora; remover a Condição ao dissipar." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forma-arauto-lunar", {
    name: "Forma Arauto Lunar", type: "condicao", img: "icons/magic/nature/moon-crescent.webp",
    system: {
      grupoExclusivo: "forma-druida", grupoMaximo: 1,
      duracaoRodadas: 0, duracaoModo: "cena",
      usaTransformacao: true, transformacaoImagem: "", transformacaoTamanho: "",
      modificadores: [{ campo: "esquiva", valor: "2" }, { campo: "poderMagia", valor: "2" }, { campo: "movimento", valor: "3" }],
      crescimentoMaxNivelExtra: "1",
      descricao: naurenMontarDescricao({ regra: "Origem: Andarilhos das Peles (Druida). A forma de um Druida guiado pela Lua, pela água e pelos espíritos: +2 em testes de Esquiva, +2 de Poder Mágico e +3m de deslocamento; Crescimento pode ser usado 2 vezes por magia. Ao ter Prioridade contra um inimigo, pode virar um servo de luz branca e se teleportar 9m, 1 vez por rodada. Dura 1 cena; só uma forma por vez.", automatico: "os bônus e o Crescimento 2x valem enquanto a forma durar; assumir outra forma encerra esta; a Ação \"Servo de Luz: teleporte\" (Habilidade da forma) deixa clicar no mapa para onde ir; sai no fim do combate. Para trocar a imagem do token, escolha a imagem no campo \"Nova imagem do token\" desta Condição.", manual: "usar o teleporte só com Prioridade contra um inimigo." }),
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forma-senhor-da-floresta", {
    name: "Forma Senhor da Floresta", type: "condicao", img: "icons/magic/nature/tree-twisted-glow-yellow.webp",
    system: {
      grupoExclusivo: "forma-druida", grupoMaximo: 1,
      duracaoRodadas: 0, duracaoModo: "cena",
      usaTransformacao: true, transformacaoImagem: "", transformacaoTamanho: "",
      modificadores: [
        { campo: "defesa", valor: "2" }, { campo: "poderAtaque", valor: "2" }, { campo: "movimento", valor: "3" },
        { campo: "vida", valor: "@manaMax" }
      ],
      descricao: naurenMontarDescricao({ regra: "Origem: Andarilhos das Peles (Druida). Representantes das forças selvagens: +2 de Defesa, +2 de Poder de Ataque, +3m de deslocamento, e toda a sua Mana Máxima vira Vida Máxima adicional. Ataque de garras/presas: 1d8 + Poder de Ataque (2 Estamina, 1m). Ao usar Crescimento, ganha +1 de Defesa ou +1 de Poder de Ataque até o fim do combate. Dura 1 cena; só uma forma por vez.", automatico: "os bônus e a Vida extra valem enquanto a forma durar; a Habilidade \"Garras/Presas\" aparece e some junto com a forma; a cada Crescimento na forma, você escolhe +1 de Defesa ou +1 de Poder de Ataque (Condição que soma até o fim do combate); assumir outra forma encerra esta.", manual: "" }),
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-forma-sabio-dos-matos", {
    name: "Forma Sábio dos Matos", type: "condicao", img: "icons/magic/nature/leaf-flower-wreath-glow-green-blue.webp",
    system: {
      reduzCustoEstamina: [{ quantidade: "1", tipoItem: "magia", soCura: true, minimo: "0" }],
      grupoExclusivo: "forma-druida", grupoMaximo: 1,
      duracaoRodadas: 0, duracaoModo: "cena",
      usaTransformacao: true, transformacaoImagem: "", transformacaoTamanho: "",
      modificadores: [{ campo: "curaBonus", valor: "2" }, { campo: "movimento", valor: "-1" }, { campo: "curaDado", valor: "auto" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Andarilhos das Peles (Druida). Forma de vida e crescimento, ligada à madeira e à cura: +2 em todas as curas e +1 dado extra (do mesmo tamanho) em qualquer cura; −1m de deslocamento; magias de cura custam 1 de Estamina a menos; recupera 1 de Mana no início do seu turno; ao usar Crescimento numa magia de cura, seu próximo Comungar restaura Estamina em vez de Vida ou Mana. Dura 1 cena; só uma forma por vez.", automatico: "tudo acima (o card mostra \"Custo reduzido\" e os bônus de cura); assumir outra forma encerra esta; sai no fim do combate.", manual: "" }),
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-santuario-selvagem", {
    name: "Santuário Selvagem", type: "condicao", img: "icons/magic/unholy/hand-claw-fire-blue.webp",
    system: {
      duracaoRodadas: 2,
      modificadores: [
        { campo: "defesa", valor: "3" }, { campo: "poderAtaque", valor: "3" }, { campo: "poderMagia", valor: "3" },
        { campo: "reducaoDanoPercentual", valor: "50" }
      ],
      descricao: naurenMontarDescricao({ regra: "Origem: Santuário Selvagem (Druida, Crescimento). +3 de Defesa, +3 de Poder de Ataque, +3 de Poder de Magia e metade do dano recebido, por 2 rodadas.", automatico: "os bônus e a redução de 50% entram na ficha; sai sozinha depois de 2 rodadas. A recuperação de 3 de Estamina no início do turno vem da Ação \"Santuário Selvagem — Restauração\"." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-temporada-de-crescimento", {
    name: "Temporada de Crescimento", type: "condicao", img: "icons/magic/nature/plant-sprout-coconut-brown.webp",
    system: {
      duracaoRodadas: 0, duracaoModo: "cena", acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "mana", valor: "1" }],
      // Limiar em 10 acúmulos (= +10 Mana Máxima) - dispara o Gatilho por
      // Evento "condicaoAtingiuLimiar" pra quem tiver esta Condição, sem
      // efeito direto nenhum aqui (ver Solo Fértil, que reage a este
      // limiar especificamente). Compartilhado por TODAS as fontes que
      // dão +Mana Máxima durante o combate (Circuito de Crescimento,
      // Cristal Genesis, a própria Temporada de Crescimento), já que
      // todas reaproveitam esta MESMA Condição - o limiar soma o total
      // de verdade, não só uma fonte isolada.
      limiarParaGatilho: 10,
      descricao: naurenMontarDescricao({ regra: "Origem: Temporada de Crescimento (Druida, Crescimento). +1 de Mana máxima por acúmulo; conjurar de novo soma mais 1. Dura o combate.", automatico: "+1 de Mana máxima por acúmulo; sai sozinha no fim do combate. Outras fontes de Mana máxima em combate (Circuito de Crescimento, Cristal Genesis) somam nesta mesma Condição, e Solo Fértil reage quando ela chega a 10." })
    }
  });

  // ---- Venenos (Cap. VII - carregados numa arma via "venenoCarregado") ----
  const venenos = [
    { seedId: "veneno-serpente-palida", name: "Veneno de Serpente Pálida", dano: 1 },
    { seedId: "veneno-sangue-negro", name: "Sangue-Negro", dano: 1, defesa: -1 },
    { seedId: "veneno-lotus-sombrio", name: "Lótus Sombrio", dano: 1, movimento: -1 },
    { seedId: "veneno-icor-acido", name: "Icor Ácido", dano: 1, perdeMana: 1 },
    { seedId: "veneno-fel-quimera", name: "Fel de Quimera", dano: 1, paralisaEm: 5 },
    { seedId: "veneno-tinta-vazio", name: "Tinta do Vazio", dano: 1 }
  ];
  for (const v of venenos) {
    const modificadores = [];
    if (v.defesa) modificadores.push({ campo: "defesa", valor: String(v.defesa) });
    if (v.movimento) modificadores.push({ campo: "movimento", valor: String(v.movimento) });
    const efeitosPeriodicos = [{ recurso: "dano", formula: String(v.dano), aumentaPorAcumulo: true, porTurno: false }];
    if (v.perdeMana) efeitosPeriodicos.push({ recurso: "mana", formula: `-${v.perdeMana}`, aumentaPorAcumulo: true, porTurno: false });
    const extra = v.paralisaEm ? { limiarAcumulos: v.paralisaEm, limiarCondicaoUuid: uuidParalisado, limiarCondicaoAcumulos: 1, limiarRemoverAcumulos: false } : {};
    const efeitoTexto = [`${v.dano} de dano de veneno por acúmulo`, v.defesa ? `${v.defesa} de Defesa por acúmulo` : "", v.movimento ? `${v.movimento}m de deslocamento por acúmulo` : "",
      v.perdeMana ? `perde ${v.perdeMana} de Mana por acúmulo` : "", v.paralisaEm ? `ao chegar a ${v.paralisaEm} acúmulos, fica Paralisado por 1 rodada` : "",
      v.name === "Tinta do Vazio" ? "perde uma de suas cores" : ""].filter(Boolean).join("; ");
    await naurenGarantirItemNoPack(pack, v.seedId, {
      name: v.name, type: "condicao", img: "icons/magic/death/skull-poison-green.webp",
      system: { acumulativel: true, acumulosMax: 99, negativa: "sim", ehVeneno: true, modificadores, efeitosPeriodicos, ...extra,
        descricao: naurenMontarDescricao({
          regra: `Veneno. Efeito por acúmulo: ${efeitoTexto}. No início da rodada do alvo, ele sofre o efeito do total de acúmulos. Um golpe com arma corpo-a-corpo aplica 1 acúmulo de efeito curto (acontece só uma vez, no início da próxima rodada, e o alvo perde o acúmulo). Em flechas e lanças, o efeito dura enquanto estiverem cravadas no alvo.`,
          automatico: "carregado numa arma (campo \"Veneno carregado\") ou numa munição (\"Veneno da munição\"), é aplicado no acerto; golpe corpo-a-corpo: o acúmulo sai depois do primeiro efeito; lança e arma à distância: fica até ser removido" + (v.perdeMana ? "; a Mana é perdida a cada efeito" : "") + (v.paralisaEm ? `; em ${v.paralisaEm} acúmulos, aplica Paralisado (1 rodada)` : "") + ".",
          manual: v.name === "Tinta do Vazio" ? "a perda de uma cor (herança de cor) é narrativa: o Mestre decide qual e por quanto tempo." : "" }) }
    });

  // ===== Condições do Criador de Monstros (catálogo de habilidades, Fase 1) =====
  // Todas genéricas: qualquer Ação (de monstro ou de classe) pode aplicá-las.
  const uuidDesacordadoM = desacordado.uuid;
  await naurenGarantirItemNoPack(pack, "condicao-esgotado", {
    name: "Esgotado", type: "condicao", img: "icons/magic/control/debuff-energy-hold-levitate-yellow.webp",
    system: {
      acumulativel: true, acumulosMax: 5, negativa: "sim",
      modificadores: [{ campo: "estaminaCombate", valor: "-1" }],
      limiarParaGatilho: 5, limiarCondicaoUuid: uuidDesacordadoM, limiarCondicaoAcumulos: "1", limiarRemoverAcumulos: 5,
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Fôlego roubado: -1 de Estamina de Combate máxima por acúmulo. Ao chegar a 5 acúmulos, o alvo desmaia (Desacordado). Remover 1 acúmulo custa 1 Estamina.", automatico: "Estamina máxima reduzida por acúmulo; em 5 acúmulos aplica Desacordado e some.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-emudecido", {
    name: "Emudecido", type: "condicao", img: "icons/magic/sonic/explosion-shock-sound-wave.webp",
    system: {
      negativa: "sim", duracaoRodadas: 1, custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1", travaAcoesMana: true,
      descricao: naurenMontarDescricao({ regra: "Sem voz: o alvo não consegue usar Ações que custam Mana (magias, cânticos, preces). Dura 1 rodada.", automatico: "Ações com custo de Mana ficam apagadas no HUD e não podem ser usadas (o card diz por quê); some em 1 rodada.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-provocado", {
    name: "Provocado", type: "condicao", img: "icons/magic/control/fear-fright-white.webp",
    system: {
      negativa: "sim", duracaoRodadas: 1,
      modificadores: [{ campo: "vantagemAtaque", valor: "desvantagem" }], modificadoresExcetoOrigem: true,
      descricao: naurenMontarDescricao({ regra: "Atraído pelo provocador: ataques contra qualquer alvo que não seja quem aplicou saem com Dificuldade. Dura 1 rodada.", automatico: "Dificuldade nos ataques contra qualquer um, menos contra quem aplicou (o card explica); some em 1 rodada.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-debilitado", {
    name: "Debilitado", type: "condicao", img: "icons/magic/control/voodoo-doll-pain-damage-red.webp",
    system: {
      acumulativel: true, acumulosMax: 5, negativa: "sim",
      modificadores: [{ campo: "danoBonus", valor: "-1" }],
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Músculos fracos, dor ou maldição: -1 em todo dano causado por acúmulo (até 5). Remover 1 acúmulo custa 1 Estamina.", automatico: "-1 de dano por acúmulo em qualquer rolagem de dano.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-exposto", {
    name: "Exposto", type: "condicao", img: "icons/magic/control/silhouette-hold-beam-blue.webp",
    system: {
      negativa: "sim", removerAoSofrerDano: true,
      modificadores: [{ campo: "vantagemAtaqueRecebido", valor: "vantagem" }, { campo: "danoRecebido", valor: "+2" }],
      descricao: naurenMontarDescricao({ regra: "Guarda aberta: o próximo ataque contra o alvo sai com Facilidade e causa +2 de dano. Some depois do primeiro dano sofrido.", automatico: "Facilidade no ataque recebido, +2 no dano sofrido, consumida no primeiro dano.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-hesitante", {
    name: "Hesitante", type: "condicao", img: "icons/magic/symbols/question-stone-yellow.webp",
    system: {
      negativa: "sim", duracaoRodadas: 1, proibeBloqueio: true, proibeEsquiva: true, proibeContraAtaque: true, naoRecebePrioridade: "todos",
      descricao: naurenMontarDescricao({ regra: "Sem reflexos: o alvo não usa Prioridade (não Bloqueia, não Esquiva, não Contra-Ataca e não recebe Prioridade) por 1 rodada. Diferente de Atordoado, não é atacado com Facilidade.", automatico: "sem Bloqueio, Esquiva e Contra-Ataque na reação; não aparece para receber Prioridade (o card diz por quê); some em 1 rodada.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-engolido", {
    name: "Engolido", type: "condicao", img: "icons/magic/unholy/hand-claw-fog-green.webp",
    system: {
      negativa: "sim", proibeEsquiva: true,
      modificadores: [{ campo: "movimento", valor: "=0" }, { campo: "vantagemAtaqueRecebido", valor: "vantagem" }],
      efeitosPeriodicos: [{ recurso: "dano", formula: "@meioCat", aumentaPorAcumulo: false, quando: "inicioRodada" }],
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "2",
      arrastarComOrigem: true, origemCaiRemove: true,
      descricao: naurenMontarDescricao({ regra: "Dentro da criatura (ou enterrado, envolto): não se move, não esquiva, é atingido com Facilidade e sofre a metade do dado de dano de quem engoliu (pela Categoria dela: 1d6, 1d8, 2d10 ou 2d12) no início de cada rodada. Sai se a criatura for derrotada, soltar ou se o alvo pagar 2 Estamina para se libertar.", automatico: "movimento 0, sem Esquiva, dano por rodada pela Categoria de quem engoliu; o token vai junto quando a criatura se move e a Condição some se ela cair.", manual: "lá dentro, o alvo só ataca a própria criatura." })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-sufocando", {
    name: "Sufocando", type: "condicao", img: "icons/magic/water/bubbles-air-water-blue.webp",
    system: {
      acumulativel: true, acumulosMax: 5, negativa: "sim",
      efeitosPeriodicos: [{ recurso: "acumuloProprio", formula: "1", aumentaPorAcumulo: false, quando: "inicioRodada" }],
      limiarParaGatilho: 5, limiarCondicaoUuid: uuidDesacordadoM, limiarCondicaoAcumulos: "1", limiarRemoverAcumulos: 5,
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Sem ar (água, gás, lodo): ganha 1 acúmulo sozinho no início de cada rodada; com 5, o alvo desmaia (Desacordado). Sair do que sufoca remove a Condição (1 Estamina).", automatico: "acúmulo por rodada; em 5 acúmulos aplica Desacordado e some.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-infestado", {
    name: "Infestado", type: "condicao", img: "icons/creatures/invertebrates/leech-attack-green.webp",
    system: {
      acumulativel: true, acumulosMax: 5, negativa: "sim",
      efeitosPeriodicos: [{ recurso: "dano", formula: "1", aumentaPorAcumulo: true, quando: "inicioRodada" }],
      limiarParaGatilho: 5, limiarCondicaoUuid: atordoado.uuid, limiarCondicaoAcumulos: "1",
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Parasita alojado (como os da Irmã Parasita): 1 de dano por acúmulo no início de cada rodada; com 5 acúmulos o hospedeiro fica Atordoado por um instante. Arrancar o parasita custa 1 Estamina por acúmulo.", automatico: "dano por acúmulo por rodada; em 5 acúmulos aplica Atordoado.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-putrefato", {
    name: "Putrefato", type: "condicao", img: "icons/magic/death/hand-dirt-undead-zombie.webp",
    system: {
      negativa: "sim", duracaoRodadas: 2,
      modificadores: [{ campo: "curaRecebidaPercentual", valor: "100" }],
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "2",
      descricao: naurenMontarDescricao({ regra: "Ferida que não fecha: o alvo não recebe nenhuma cura por 2 rodadas (magia, remédio, regeneração). Limpar a ferida custa 2 Estamina.", automatico: "toda cura recebida vira 0 enquanto durar; some em 2 rodadas.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-fascinado", {
    name: "Fascinado", type: "condicao", img: "icons/magic/control/hypnosis-mesmerism-swirl.webp",
    system: {
      negativa: "sim", duracaoRodadas: 1, removerAoSofrerDano: true,
      descricao: naurenMontarDescricao({ regra: "Encantado por quem aplicou: não consegue escolher essa criatura como alvo de ataques ou magias. Dura 1 rodada e termina na hora se sofrer dano.", automatico: "some em 1 rodada ou ao sofrer dano.", manual: "o Mestre não deixa mirar em quem aplicou (o vínculo com a origem chega numa fase seguinte)." })
    }
  });
  // ---- Sono e Encanto em 10 acúmulos (0.94 - Inventor, também usados por monstros) ----
  await naurenGarantirItemNoPack(pack, "condicao-sonolento", {
    name: "Sonolento", type: "condicao", img: "icons/magic/control/sleep-bubble-purple.webp",
    system: {
      acumulativel: true, acumulosMax: 10, negativa: "sim",
      limiarParaGatilho: 10, limiarCondicaoUuid: uuidDesacordadoM, limiarCondicaoAcumulos: "1", limiarRemoverAcumulos: 10,
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Pesado de sono. Os acúmulos não fazem nada sozinhos; ao chegar a 10, o alvo cai Desacordado. Remover 1 acúmulo custa 1 Estamina.", automatico: "soma acúmulos a cada aplicação (máximo 10); em 10 aplica Desacordado e some, com card no chat. Remover pela ficha cobra 1 Estamina por acúmulo.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-encantado", {
    name: "Encantado", type: "condicao", img: "icons/magic/control/hypnosis-mesmerism-eye.webp",
    system: {
      acumulativel: true, acumulosMax: 10, negativa: "sim",
      limiarParaGatilho: 10,
      limiarAviso: "{quem} deixa de ser inimigo deste alvo: ele não ataca nem atrapalha {quem} enquanto estiver Encantado.",
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Encanto que cresce aos poucos. Nada acontece antes de 10 acúmulos; em 10, quem aplicou deixa de ser inimigo do alvo. Dura até ser removido. Remover 1 acúmulo custa 1 Estamina.", automatico: "soma acúmulos (máximo 10); em 10 posta um card para o Mestre dizendo quem aplicou. Não expira sozinho; remover pela ficha cobra 1 Estamina por acúmulo.", manual: "o Mestre conduz o alvo como não-inimigo de quem aplicou enquanto houver 10 acúmulos." })
    }
  });
  // ---- Condições elementais das Habilidades de Monstros (0.81) ----
  await naurenGarantirItemNoPack(pack, "condicao-eletrizado", {
    name: "Eletrizado", type: "condicao", img: "icons/magic/lightning/bolt-forked-large-blue.webp",
    system: {
      negativa: "sim", acumulativel: true, acumulosMax: 5, duracaoRodadas: 1, proibeContraAtaque: true,
      modificadores: [{ campo: "bloqueio", valor: "-1" }, { campo: "esquiva", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "Músculos tremendo de eletricidade: −1 em Bloqueio e em Esquiva por acúmulo (até 5) e não consegue Contra-Atacar. Passa em 1 rodada.", automatico: "−1 de Bloqueio e Esquiva por acúmulo; a opção Contra-Atacar some do popup de reação; some em 1 rodada.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(pack, "condicao-corroido", {
    name: "Corroído", type: "condicao", img: "icons/magic/acid/dissolve-bone-skull.webp",
    system: {
      negativa: "sim", acumulativel: true, acumulosMax: 5, duracaoRodadas: 2, custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1",
      modificadores: [{ campo: "defesa", valor: "-1" }],
      efeitosPeriodicos: [{ recurso: "dano", formula: "1", aumentaPorAcumulo: true, porTurno: false }],
      descricao: naurenMontarDescricao({ regra: "Ácido que chia na pele e no equipamento: 1 de dano por acúmulo no início de cada rodada e −1 de Defesa por acúmulo (até 5). Passa em 2 rodadas; raspar custa 1 Estamina.", automatico: "dano por acúmulo no início da rodada, −1 de Defesa por acúmulo, some em 2 rodadas.", manual: "" })
    }
  });

  }
}

/**
 * Semeia as 20 páginas do Grimório do Mago (Cap. VI). Onde a regra é uma
 * fórmula de dano/cura/ataque direta, a Ação fica 100% funcional. Onde a
 * regra pede algo que o sistema ainda não automatiza (teto de PV próprio
 * pra um escudo, transformar o alvo, teleporte, cancelar outra magia,
 * ignorar bloqueio/esquiva especificamente, ou buffar QUALQUER magia
 * lançada numa área), a Ação fica configurada com custo/alcance certos e
 * a regra especial some só na descrição, pro narrador aplicar na hora -
 * mesma linha que já vínhamos seguindo com as Condições.
 */
async function naurenSemearMagias(pack, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidPolimorfizado = await buscarCondicaoUuid("condicao-polimorfizado");
  const uuidInvisivel = await buscarCondicaoUuid("condicao-invisivel");
  const uuidAtordoado = await buscarCondicaoUuid("condicao-atordoado");
  const uuidLerdeza = await buscarCondicaoUuid("condicao-lerdeza");
  const uuidQueimando = await buscarCondicaoUuid("condicao-queimando");
  const uuidDesarmado = await buscarCondicaoUuid("condicao-desarmado");
  const uuidSaltoEterio = await buscarCondicaoUuid("condicao-salto-eterio");
  const uuidMarcaCronometrada = await buscarCondicaoUuid("condicao-marca-cronometrada");
  const uuidCaido = await buscarCondicaoUuid("condicao-caido");
  const uuidCongelando = await buscarCondicaoUuid("condicao-congelando");
  const uuidLevitando = (await naurenGarantirItemNoPack(packCondicoes, "condicao-levitando", {
    name: "Levitando", type: "condicao", img: "icons/magic/symbols/elements-air-earth-fire-water.webp",
    system: {
      duracaoModo: "cena", imunidadesCondicoes: ["Caído"],
      modificadores: [{ campo: "movimento", valor: "3" }],
      descricao: naurenMontarDescricao({
        regra: "Origem: magia Levitar. Flutua a poucos centímetros do chão, ignora efeitos de terreno, fica imune à condição Caído e recebe +3 metros de movimento. Não evita dano de queda de grandes alturas. Dura 1 cena.",
        automatico: "+3 metros de movimento; imune a Caído (o card avisa); sai no fim do combate.", manual: "efeitos de terreno."
      })
    }
  })).uuid;
  const uuidEspadasCristalBoreal = (await naurenGarantirItemNoPack(packCondicoes, "condicao-espadas-cristal-boreal", {
    name: "Espadas de Cristal Boreal", type: "condicao", img: "icons/magic/water/barrier-ice-crystal-wall-jagged-blue.webp",
    system: {
      acumulativel: true, acumulosMax: 3, duracaoModo: "cena",
      // Fase 4: reage sozinha a cada teste de ataque recebido.
      usaGatilhos: true,
      gatilhos: [
        { evento: "fuiAlvoDeAtaque", recurso: "danoNoAtacante", quantidade: "1d4+@poderMagia", alcance: "12" },
        { evento: "fuiAlvoDeAtaque", recurso: "condicaoNoAtacante", efeitoUuid: uuidCongelando, quantidade: "1", alcance: "12" },
        { evento: "fuiAlvoDeAtaque", recurso: "consumirAcumuloProprio", quantidade: "1", alcance: "12" }
      ],
      descricao: naurenMontarDescricao({
        regra: "Origem: magia Espadas de Cristal Boreal. Cada acúmulo é uma espada de gelo sobre sua cabeça. Quando um inimigo faz um teste de ataque contra você, uma espada o atinge: 1d4 + Poder de Magia de dano e 1 acúmulo de Congelando. Dura 1 cena de combate ou até todas serem usadas.",
        automatico: "a cada teste de ataque recebido, dano e Congelando no atacante, e 1 espada consumida (encerra ao chegar a 0); as espadas que sobrarem somem no fim do combate.",
        manual: ""
      })
    }
  })).uuid;
  const uuidTerraMagica = await buscarCondicaoUuid("condicao-terra-magica");
  const uuidFragmentado = await buscarCondicaoUuid("condicao-fragmentado");

  const paginas = [
    {
      seedId: "magia-pagina-1-misseis-arcanos", nome: "Mísseis Arcanos", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Mísseis Arcanos", custoMana: 1, alcance: "12m", ehAtaque: true, atributoAtaque: "poderMagia",
        usaMultiplosAtaques: true, quantidadeAtaques: "1",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "1d4+@poderMagia", aplicarNoAlvo: true }], repetirSeDanoMaximo: true,
        // Livro 0.9: com Conjuração Poderosa, o 1º ataque causa dano máximo (e por isso já aciona a repetição).
        danoMaximoEmPoderosa: true
      }],
      regra: "Você dispara um fragmento de pura energia arcana. Faça um teste de ataque (1d20 + Poder de Magia) contra um alvo; em um acerto, ele sofre 1d4 + Poder de Magia de dano. Se o dano for máximo, repita a magia como parte da mesma ação; você pode escolher novos alvos para as repetições. Caso essa magia seja conjurada com Conjuração Poderosa, seu 1º ataque causará dano máximo.",
      automatico: "teste de ataque e dano; acertando com todos os dados no máximo, aparece \"Repetir\": a magia sai de novo na mesma Ação, sem custo (marque o novo alvo antes de confirmar), e o card diz \"Sem custo\". Com Conjuração Poderosa armada, o 1º ataque rola o dano no máximo; se acertar, a repetição é oferecida na hora (as repetições não têm mais a Poderosa).",
      manual: ""
    },
    {
      seedId: "magia-pagina-2-escudo-de-mana", nome: "Escudo de Mana", prioridadeIndicador: "PA",
      acoes: [{
        nome: "Escudo de Mana", custoMana: 1, alcance: "pessoal", modoAlvo: "nenhum",
        usaPerguntarQuantidadeMana: true, usaEscudo: true, escudoFormula: "@custoManaDaAcao*2",
        escudoDuracao: "rodadas", escudoDuracaoRodadas: 1, escudoSustentarRecurso: "mana", escudoSustentarQuantidade: "1", escudoEstresseNaoReduz: true
      }],
      regra: "Você converte seu poder arcano numa barreira ao redor do corpo, que recebe o dano no seu lugar. A barreira tem pontos de vida iguais ao dobro da Mana gasta (X). Dura 1 rodada e pode ser sustentada com 1 Mana no início de cada rodada. Conjurar de novo substitui a barreira anterior. Estresse não reduz o dano sofrido pelo escudo, mas outras reduções de dano se aplicam. O dano que passar do escudo atinge seus Pontos de Vida.",
      automatico: "pergunta quanta Mana gastar e cria a barreira com o dobro; dano excedente vai para a Vida. No início de cada rodada aparece \"Sustentar (1 Mana)?\": sem sustentar (ou sem Mana), a barreira some com card. Tomando Estresse, o escudo absorve o dano cheio e só o que passa dele cai pela metade (o card mostra a conta).",
      manual: ""
    },
    {
      seedId: "magia-pagina-3-retardo-temporal", nome: "Retardo Temporal", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Retardo Temporal", custoMana: 1, alcance: "6m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaPerguntarPrioridade: true, acumulosExtraSePrioridade: 2,
        condensarDobraAcumulos: true,
        condicoesAplicadas: [{
          uuid: uuidLerdeza, acumulos: 1, ativo: true, soSeAcertar: false,
          perguntarParaEvitar: false
        }]
      }],
      regra: "Você distorce o fluxo do tempo, diminuindo a velocidade do alvo, que sofre 1 acúmulo de Lerdeza. Se for conjurada durante uma Prioridade, causa 2 acúmulos adicionais. Em Conjuração Poderosa, dobre todos os acúmulos gerados por esta magia.",
      automatico: "Lerdeza no alvo; pergunta se foi conjurada na Prioridade (+2 acúmulos); Conjuração Poderosa dobra os acúmulos.",
      manual: ""
    },
    {
      seedId: "magia-pagina-4-salto-eterio", nome: "Salto Etéreo", prioridadeIndicador: "NP",
      acoes: [{
        nome: "Salto Etéreo", custoMana: 3, alcance: "6m", ehAtaque: false, modoAlvo: "nenhum",
        condicaoEmMimUuid: uuidSaltoEterio, condicaoEmMimAcumulos: "1",
        usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "6", moverTeleporte: true, removerImobilizacaoEmMim: true
      }],
      regra: "Teleporte instantâneo de até 6 metros em linha reta, sem atravessar obstáculos sólidos, desviando automaticamente de qualquer ataque. Remove efeitos de imobilização e concede +2 de Defesa até a próxima rodada (não acumula).",
      automatico: "+2 de Defesa até a próxima rodada; tira de você as Condições que travam o Movimento (Preso, Enraizar...), com linha no card; depois de conjurar, clique no mapa para onde se teletransporta (até 6m, Esc = ficar).",
      manual: ""
    },
    {
      seedId: "magia-pagina-5-anular-magia", nome: "Anular Magia", prioridadeIndicador: "NP",
      acoes: [{ nome: "Anular Magia", custoMana: 4, alcance: "6m", ehAtaque: false, modoAlvo: "nenhum" }],
      regra: "Cancela a conjuração de uma magia ou habilidade especial que use Mana dentro do alcance (6 metros). Se bem-sucedida, nenhuma Prioridade é gerada. Não pode ser usada contra outro Anular Magia. É uma ação especial: não precisa de Prioridade para ser usada.",
      automatico: "gasto de Mana.",
      manual: "cancelar a conjuração do alvo (decisão da mesa)."
    },
    {
      seedId: "magia-pagina-6-polimorfia", nome: "Polimorfia", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Polimorfia", custoMana: 3, alcance: "6m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{
          uuid: uuidPolimorfizado, acumulos: 1, ativo: true, soSeAcertar: false,
          perguntarParaEvitar: true, custoParaEvitarRecurso: "estamina", custoParaEvitarQuantidade: "2",
          custoParaEvitarRecursoAlternativo: "estresse", custoParaEvitarQuantidadeAlternativo: "2"
        }]
      }],
      regra: "O alvo é transformado num animal pequeno (normalmente coelho, sapo ou ovelha) por 2 rodadas. Transformado, não pode atacar, usar habilidades nem falar, sua Defesa cai para 10, mantém os mesmos Pontos de Vida e assume o comportamento e o deslocamento do animal. O efeito termina se o alvo sofrer qualquer dano. O alvo pode gastar 2 de Estamina ou 2 de Estresse para resistir no momento da conjuração.",
      automatico: "Condição Polimorfizado (Defesa 10, 2 rodadas) com a escolha de resistir.",
      manual: "encerrar ao sofrer dano; restrições de ação e deslocamento."
    },
    {
      seedId: "magia-pagina-7-criar-comida-bebida", nome: "Criar Comida e Bebida", prioridadeIndicador: "NP",
      acoes: [{
        nome: "Criar Comida e Bebida", custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum", lembreteNoCard: "as Refeições são para usar fora de combate",
        usaConjurarConsumivel: true, consumivelCriadoNome: "Refeição Conjurada",
        consumivelCriadoQuantidade: 4,
        consumivelCriadoGastosRecurso: [{ recurso: "vida", quantidade: "-1d4" }, { recurso: "mana", quantidade: "-1" }]
      }],
      regra: "Cria alimento e bebida suficientes para até 4 pessoas. Consumir recupera 1d4 de PV e 1 de Mana fora de combate.",
      automatico: "4 porções de Refeição Conjurada no inventário; cada uma recupera 1d4 PV e 1 Mana ao ser usada.",
      manual: "usar apenas fora de combate."
    },
    {
      seedId: "magia-pagina-8-queda-lenta", nome: "Queda Lenta", prioridadeIndicador: "NP",
      acoes: [{ nome: "Queda Lenta", custoMana: 1, alcance: "pessoal (ou 3m em grupo)", modoAlvo: "nenhum", lembreteNoCard: "você (ou o grupo a até 3m) flutua por 1 minuto sem dano de queda; +1 Mana por alvo além de você" }],
      regra: "Você reduz a gravidade ao redor do corpo. Durante 1 minuto, o alvo (você, ou um grupo a até 3 metros) flutua lentamente, ignorando dano de queda. Custa 1 de Mana por alvo.",
      automatico: "gasto de 1 Mana.",
      manual: "Mana extra por alvo adicional e não aplicar dano de queda enquanto durar."
    },
    {
      seedId: "magia-pagina-9-chuva-de-estrelas", nome: "Chuva de Estrelas", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Chuva de Estrelas", custoMana: 4, alcance: "10m", ehAtaque: false,
        usaTemplate: true, templateTipo: "circle", templateTamanho: 5, modoAlvo: "nenhum",
        usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0",
        templatePersistenteAplicarAoCriar: true, templatePersistenteEventoPeriodico: "inicioTurno",
        templatePersistenteDisposicao: "todos", templatePersistenteEfeito: "dano", templatePersistenteQuantidade: "4d6",
        templatePersistenteSustentadoRecurso: "mana", templatePersistenteSustentadoQuantidade: "2",
        condensarSustentarSemCusto: true
      }],
      regra: "Ação Anunciada. Você abre o céu e faz cair fragmentos brilhantes de energia astral, causando 4d6 de dano na área (5 metros, a até 10 metros de você). Sustentada: 2 de Mana. Em Conjuração Poderosa, o efeito dura 1 turno extra sem pagar a sustentação.",
      automatico: "área no mapa; 4d6 ao conjurar e a cada turno enquanto sustentada (em todos na área); pergunta ao conjurador se sustenta, e a área some se ele recusar ou não tiver Mana.",
      manual: ""
    },
    {
      seedId: "magia-pagina-10-pressao-gravitacional", nome: "Pressão Gravitacional", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Pressão Gravitacional", custoMana: 3, alcance: "9m", ehAtaque: false,
        usaTemplate: true, templateTipo: "circle", templateTamanho: 4,
        modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "inimigos",
        condicoesAplicadas: [
          {
            uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: false,
            perguntarParaEvitar: true, custoParaEvitarRecurso: "estamina", custoParaEvitarQuantidade: "1",
            custoParaEvitarRecursoAlternativo: "estresse", custoParaEvitarQuantidadeAlternativo: "1"
          },
          { uuid: uuidFragmentado, acumulos: 1, ativo: true, soSeAcertar: false, vinculadoAPrimeiraCondicao: true }
        ]
      }],
      regra: "Você intensifica a gravidade local, forçando os inimigos ao solo (área de 4 metros, a até 9 metros). Inimigos voadores caem imediatamente. Inimigos terrestres devem gastar 1 de Estamina ou 1 de Estresse, ou ficam Caídos e sofrem Fragmentado 1.",
      automatico: "área que só pega inimigos: Caído e Fragmentado 1, com a escolha de resistir (Estamina ou Estresse) — quem resiste evita os dois.",
      manual: "queda de inimigos voadores."
    },
    {
      seedId: "magia-pagina-11-mao-dispersora", nome: "Mão Dispersora", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Mão Dispersora", custoMana: 2, alcance: "6m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{
          uuid: uuidDesarmado, acumulos: 1, ativo: true, soSeAcertar: false,
          perguntarParaEvitar: true, custoParaEvitarRecurso: "estresse", custoParaEvitarQuantidade: "1"
        }]
      }],
      regra: "Uma força invisível arranca o equipamento das mãos do inimigo. O alvo solta sua arma, que cai a até 8 metros de distância, onde você escolher, a menos que receba 1 ponto de Estresse.",
      automatico: "Condição Desarmado, com a escolha de resistir com 1 Estresse.",
      manual: "onde a arma cai."
    },
    {
      seedId: "magia-pagina-12-invisibilidade", nome: "Invisibilidade", prioridadeIndicador: "PA",
      acoes: [{
        nome: "Invisibilidade", custoMana: 4, alcance: "pessoal", modoAlvo: "nenhum",
        condicaoEmMimUuid: uuidInvisivel, condicaoEmMimAcumulos: "1"
      }],
      regra: "Você distorce suas cores para ficar invisível por 1 rodada, e não pode ser alvo de ataques, habilidades e magias que precisem de alvo. O efeito termina antes se você causar dano, conjurar outra magia ou sofrer dano.",
      automatico: "Condição Invisível por 1 rodada; ela sai sozinha ao atacar, conjurar outra magia ou sofrer dano.",
      manual: ""
    },
    {
      seedId: "magia-pagina-13-bola-de-fogo", nome: "Bola de Fogo", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Bola de Fogo", custoMana: 6, alcance: "12m", ehAtaque: false,
        usaTemplate: true, templateTipo: "circle", templateTamanho: 3,
        modoAlvo: "area", modoAlvoTravado: true,
        danos: [{ formula: "8d8", aplicarNoAlvo: true }],
        condicoesAplicadas: [{ uuid: uuidQueimando, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
      }],
      regra: "Ação Anunciada. Você concentra chamas puras e as dispara num ponto à frente (raio de 3 metros, a até 12 metros). A explosão causa 8d8 de dano de fogo, e todos na área sofrem 1 acúmulo de Queimando.",
      automatico: "área, 8d8 (uma rolagem para todos) e Queimando. Ação Anunciada: quem está na área pode usar a Prioridade e agir antes (não recebe o dano nem o Queimando).",
      manual: ""
    },
    {
      seedId: "magia-pagina-14-consertar", nome: "[Removida v0.7] Consertar",
      acoes: [{ nome: "Consertar", custoMana: 1, alcance: "toque", modoAlvo: "nenhum" }],
      regra: "Removida na versão 0.7 do livro; mantida só para fichas antigas. Repara objetos não mágicos quebrados, trincados ou rasgados. Em Itens Pigmentados, restaura até 25% da integridade.",
      automatico: "",
      manual: "efeito narrativo."
    },
    {
      seedId: "magia-pagina-15-portal", nome: "Portal", prioridadeIndicador: "NP",
      acoes: [{ nome: "Portal", custoMana: 8, alcance: "fixo (local já visitado e marcado)", modoAlvo: "nenhum", lembreteNoCard: "o portal leva 10 rodadas para abrir e fica estável por 1 minuto (até 5 criaturas passam)" }],
      regra: "Você rasga o espaço entre dois lugares familiares (um local já visitado e marcado). Leva 10 rodadas completas para conjurar e cria um portal estável por 1 minuto, pelo qual passam até 5 criaturas.",
      automatico: "gasto de Mana.",
      manual: "tempo de conjuração e o deslocamento."
    },
    {
      seedId: "magia-pagina-16-implosao-arcana", nome: "[Removida v0.7.1] Implosão Arcana", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Implosão Arcana", custoMana: 5, alcance: "8m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "5d6", aplicarNoAlvo: true }]
      }],
      regra: "Não está na lista de magias do livro 0.7.1; mantida só para fichas antigas. Você concentra toda a energia num único ponto dentro do corpo do alvo (a até 8 metros). Ele sofre 5d6 de dano arcano verdadeiro, ignorando a Defesa. Não pode ser bloqueado nem esquivado. Dano verdadeiro não é reduzido por nenhuma fonte, habilidade ou Estresse.",
      automatico: "dano 5d6 no alvo.",
      manual: "o alvo não deve escolher Bloquear, Esquivar nem Estresse contra este dano."
    },
    {
      seedId: "magia-pagina-17-conjurar-objeto", nome: "Conjurar Objeto", prioridadeIndicador: "PA",
      acoes: [{ nome: "Conjurar Objeto", custoMana: 2, alcance: "1m", modoAlvo: "nenhum", lembreteNoCard: "um objeto pequeno a até 1m, por 1 hora; some se ficar a mais de 10m de você" }],
      regra: "Conjura ferramentas, chaves, copos, armas leves ou outros itens pequenos (a até 1 metro). Dura 1 hora, e os objetos desaparecem se forem afastados a mais de 10 metros.",
      automatico: "gasto de Mana.",
      manual: "o objeto criado e sua duração."
    },
    {
      seedId: "magia-pagina-18-terra-magica", nome: "Terra Mágica", prioridadeIndicador: "PA",
      acoes: [{
        nome: "Terra Mágica", custoMana: 3, alcance: "6m", ehAtaque: false,
        usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "nenhum",
        usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0",
        templatePersistenteDisposicao: "todos",
        templatePersistenteSustentadoRecurso: "mana", templatePersistenteSustentadoQuantidade: "3",
        templatePersistenteSustentarPorRodada: true,
        templatePersistenteCondicaoPresencaUuid: uuidTerraMagica
      }],
      regra: "Você infunde o solo com energia arcana pura (área fixa de 3 metros, a até 6 metros). Magias lançadas dentro da área recebem +1 dado e Facilidade em testes de ataque com magias. Sustentada: 3 de Mana por rodada.",
      automatico: "área no mapa; quem está dentro recebe a Condição Terra Mágica (+1 dado do maior dado da magia e Facilidade em ataques com magia) e a perde ao sair; pede a sustentação a cada rodada.",
      manual: ""
    },
    {
      seedId: "magia-pagina-19-paralisia-mental", nome: "[Removida v0.7] Paralisia Mental",
      acoes: [{
        nome: "Paralisia Mental", custoMana: 3, alcance: "6m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{
          uuid: uuidAtordoado, acumulos: 1, ativo: true, soSeAcertar: false,
          perguntarParaEvitar: true, custoParaEvitarRecurso: "estamina", custoParaEvitarQuantidade: "2"
        }]
      }],
      regra: "Removida na versão 0.7 do livro; mantida só para fichas antigas. Paralisa o alvo até o fim do próximo turno dele. O alvo pode gastar 2 de Estamina para resistir.",
      automatico: "Condição Atordoado, com a escolha de resistir.",
      manual: ""
    },
    {
      seedId: "magia-pagina-20-conjurar-pequeno-mundo", nome: "[Removida v0.7] Conjurar Pequeno Mundo",
      acoes: [{ nome: "Conjurar Pequeno Mundo", custoMana: 10, custoEstamina: 3, alcance: "1m", modoAlvo: "nenhum" }],
      regra: "Removida na versão 0.7 do livro; mantida só para fichas antigas. Gera uma dimensão temporária habitável por 1 hora, fora de combate, com abrigo, água e espaço para treinar (sem comida), permitindo descanso pleno e recuperação de Mana.",
      automatico: "",
      manual: "efeito narrativo."
    },
    {
      seedId: "magia-pagina-21-conjurar-espada-lunar", nome: "Conjurar Espada Lunar",
      acoes: [
        {
          nome: "Conjurar Espada Lunar — Leve", custoMana: 1, alcance: "pessoal", modoAlvo: "nenhum",
          usaConjurarArma: true, armaConjuradaNome: "Espada Lunar (Leve)",
          armaConjuradaFormula: "1d4+@poderMagia", armaConjuradaAtributoAtaque: "poderMagia",
          armaConjuradaAlcance: "1m", armaConjuradaCustoMana: 1, armaConjuradaTipo: "Leve", armaConjuradaArremesso: "4m",
          condensarDobraDanoDado: true, condensarAlcanceExtraMetros: 1
        },
        {
          nome: "Conjurar Espada Lunar — Média", custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum",
          usaConjurarArma: true, armaConjuradaNome: "Espada Lunar (Média)",
          armaConjuradaFormula: "1d6+@poderMagia", armaConjuradaAtributoAtaque: "poderMagia",
          armaConjuradaAlcance: "1m", armaConjuradaCustoMana: 2,
          condensarDobraDanoDado: true, condensarAlcanceExtraMetros: 1
        },
        {
          nome: "Conjurar Espada Lunar — Pesada", custoMana: 3, alcance: "pessoal", modoAlvo: "nenhum",
          usaConjurarArma: true, armaConjuradaNome: "Espada Lunar (Pesada)",
          armaConjuradaFormula: "1d10+@poderMagia", armaConjuradaAtributoAtaque: "poderMagia",
          armaConjuradaAlcance: "1m", armaConjuradaCustoMana: 3,
          condensarDobraDanoDado: true, condensarAlcanceExtraMetros: 1
        }
      ],
      regra: "Conjura uma Espada Lunar do tamanho escolhido: Leve (1 Mana, 1d4 + Poder de Magia), Média (2 Mana, 1d6 + Poder de Magia) ou Pesada (3 Mana, 1d10 + Poder de Magia). Os ataques usam Poder de Magia e custam Mana em vez de Estamina (1 para Leve, 2 para Média e 3 para Pesada). A Leve pode ser arremessada até 4 metros, como toda Arma Leve. Dura 1 cena de combate. Com Conjuração Poderosa, a espada sai com o dado de dano dobrado e +1 metro de alcance.",
      automatico: "cria a arma equipada no inventário; conjurar de novo substitui a anterior; a espada some no fim do combate (card avisa).",
      manual: ""
    },
    {
      seedId: "magia-pagina-22-bomba-cronometrada", nome: "Bomba Cronometrada",
      acoes: [{
        nome: "Bomba Cronometrada", custoMana: 1, alcance: "12m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{
          uuid: uuidMarcaCronometrada, acumulos: 1, ativo: true, soSeAcertar: false,
          perguntarParaEvitar: true, custoParaEvitarRecurso: "estamina", custoParaEvitarQuantidade: "1"
        }]
      }],
      regra: "Marca o alvo (a até 12 metros) com uma runa de chamas: ele sofre 1 acúmulo de Queimando no início de cada turno e, quando os acúmulos chegam a 10, explode sofrendo 10d6 de dano. Ao ser alvo da marca, pode gastar 1 de Estamina para ignorá-la.",
      automatico: "a Marca Cronometrada faz tudo numa Condição só: no início de cada turno do alvo, 1d4 de dano por acúmulo (como Queimando) e +1 acúmulo; em 10 acúmulos, explode com 10d6 + Poder Mágico e some. O alvo pode gastar 1 Estamina para ignorar ao ser marcado.",
      manual: ""
    },
    {
      seedId: "magia-pagina-23-estouro-de-magma", nome: "Estouro de Magma",
      acoes: [{
        nome: "Estouro de Magma", custoMana: 4, alcance: "12m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "5d12+@poderMagia", aplicarNoAlvo: true }],
        danoExtraEmCritico: "5d12",
        usaCondicaoEscolhida: true, condicoesEscolhidasOpcoes: [uuidQueimando, uuidFragmentado],
        condicoesEscolhidasAcumulosFormula: "1d4"
      }],
      regra: "Faça um teste de ataque (1d20 + Poder de Magia) contra um alvo a até 12 metros. Em um acerto, causa 5d12 + Poder de Magia de dano e 1d4 acúmulos de Queimando ou Fragmentado, à sua escolha. Em acerto crítico, soma 5d12 de dano extra.",
      automatico: "ataque, dano, dano extra no crítico, escolha da Condição e rolagem dos acúmulos.",
      manual: ""
    },
    {
      seedId: "magia-pagina-24-espadas-cristal-boreal", nome: "Espadas de Cristal Boreal", prioridadeIndicador: "PA",
      acoes: [{
        nome: "Espadas de Cristal Boreal", custoMana: 2, alcance: "pessoal (até 12m)", modoAlvo: "nenhum",
        condicaoEmMimUuid: uuidEspadasCristalBoreal, condicaoEmMimAcumulos: "3"
      }],
      regra: "Você cria 3 espadas de gelo pontiagudas que se posicionam sobre sua cabeça. Quando um inimigo realiza um teste de ataque contra você, uma das espadas o atinge causando 1d4 + Poder de Magia de dano e 1 acúmulo de Congelando. Dura 1 cena de combate ou até todas serem usadas. Alcance das espadas: até 12 metros.",
      automatico: "Condição Espadas de Cristal Boreal com 3 acúmulos; cada teste de ataque recebido causa 1d4 + PdM e Congelando no atacante e consome uma espada.",
      manual: "remover ao fim da cena, se sobrar espada."
    },
    {
      seedId: "magia-pagina-25-arco-glacial-lazuli", nome: "Arco Glacial da Princesa Lazuli", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Arco Glacial da Princesa Lazuli", custoMana: 3, alcance: "pessoal", ehAtaque: false,
        usaTemplate: true, templateTipo: "ray", templateTamanho: 9, templateLargura: 1,
        modoAlvo: "area", modoAlvoTravado: true,
        danos: [{ formula: "4d4+@poderMagia", aplicarNoAlvo: true }],
        condicoesAplicadas: [{ uuid: uuidCongelando, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }],
        condensarModificadores: [
          { campo: "templateLargura", modo: "somar", valor: "1" },
          { campo: "templateTamanho", modo: "somar", valor: "4" }
        ]
      }],
      regra: "Ação Anunciada. Cria um arco de gelo e uma flecha mágica gélida. O disparo, numa linha de 1 metro de largura e 9 metros de comprimento a partir de você, causa 4d4 + Poder de Magia de dano em todos os alvos na área e aplica 1 acúmulo de Congelando. Em Conjuração Poderosa, a linha ganha +1 metro de largura e +4 metros de comprimento.",
      automatico: "linha no mapa, 4d4 + PdM (uma rolagem para todos) e Congelando; em Conjuração Poderosa, além da opção escolhida, a linha ganha +1m de largura e +4m de comprimento.",
      manual: ""
    },
    {
      seedId: "magia-pagina-26-raio-dourado-topazio", nome: "Raio Dourado do Nobre de Topázio", prioridadeIndicador: "PI",
      acoes: [{
        nome: "Raio Dourado do Nobre de Topázio", custoMana: 2, alcance: "12m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "4d8+@poderMagia", aplicarNoAlvo: true }],
        sustentarPorTurno: true, sustentarCustoMana: 2, sustentarFormula: "4d8+@poderMagia", sustentarIncremento: 5
      }],
      regra: "Dispara uma rajada de luz dourada crepitante num alvo a até 12 metros, causando 4d8 + Poder de Magia de dano e criando uma corrente contínua. Sustentada: 2 de Mana por turno; a cada turno sustentada, o dano contra o alvo aumenta em 5.",
      automatico: "o dano inicial de 4d8 + PdM; depois, a cada turno de qualquer combatente, quem controla o Mago escolhe sustentar (2 Mana): o dano vai direto no mesmo alvo, sem teste, com +5 a cada turno sustentado; encerra se recusar, se o alvo cair ou sair dos 12m, ou se faltar Mana.",
      manual: ""
    },
    {
      seedId: "magia-pagina-27-levitar", nome: "Levitar", prioridadeIndicador: "PA",
      acoes: [{
        nome: "Levitar", custoMana: 1, alcance: "pessoal", modoAlvo: "nenhum",
        condicaoEmMimUuid: uuidLevitando, condicaoEmMimAcumulos: "1"
      }],
      regra: "Você começa a levitar, flutuando a poucos centímetros do chão, ignorando qualquer efeito causado por terreno e ficando imune à condição Caído. Além disso, recebe +3 metros de movimento. Não evita o dano de uma queda de grande altura. Dura 1 cena.",
      automatico: "Condição Levitando: +3 metros de movimento, imune a Caído, sai no fim do combate.",
      manual: "efeitos de terreno."
    }
  ];

  for (const pagina of paginas) {
    const descricaoNota = naurenMontarDescricao(pagina);
    await naurenGarantirItemNoPack(pack, pagina.seedId, {
      name: pagina.nome,
      type: "magia",
      img: NAUREN_ICONE_MAGIA[pagina.seedId] ?? "icons/skills/trades/academics-book-study-purple.webp",
      system: {
        descricao: descricaoNota,
        // Todas as Páginas do Grimório do Mago já nascem marcadas como
        // "Magia de Mago" (ver "ehMagiaDeMago" em NaurenMagiaData) -
        // libera o toggle "Página Aberta" e o popup de Conjuração
        // Poderosa (Condensar Magia) pra elas automaticamente, sem
        // precisar marcar cada uma manualmente na ficha.
        ehMagiaDeMago: true,
        prioridadeIndicador: pagina.prioridadeIndicador ?? "",
        acoes: pagina.acoes
      }
    });
  }
}

/**
 * Correção pontual: os primeiros itens semeados de Arma/Armadura usaram
 * caminhos de ícone que descobrimos não existir de verdade nesta build
 * do Foundry (apareciam quebrados/genéricos). Como a semeadura normal
 * nunca sobrescreve um item já criado (ver naurenGarantirItemNoPack),
 * quem já tinha rodado a versão anterior fica com o ícone errado pra
 * sempre sem essa correção à parte - roda toda vez, mas só GRAVA de novo
 * se o ícone atual bater exatamente com um dos caminhos antigos
 * conhecidos (nunca mexe num ícone que o usuário tenha trocado por conta
 * própria depois).
 */
/** Ícone de cada item semeado (gerado a partir da lista oficial de ícones do Foundry, docs/criacao-ia/icones-foundry.txt). */
// NAUREN_ICONES_SEMEADOS e NAUREN_ICONES_AUTOMATICOS: data/icones.mjs.
/** Caminhos antigos que não existem no Foundry (escolhidos de memória nas versões anteriores). */
const NAUREN_ICONES_INEXISTENTES = new Set(["icons/creatures/abilities/dinosaur-horn-thrust.webp", "icons/creatures/abilities/dinosaur-stomp-impact.webp", "icons/creatures/abilities/mouth-teeth-sharp-red.webp", "icons/creatures/aquatic/salamander-lizard-pink.webp", "icons/creatures/birds/bird-crest-blue.webp", "icons/creatures/claws/claw-scorpion-brown.webp", "icons/creatures/claws/claw-scratch-red.webp", "icons/creatures/invertebrates/centipede-black.webp", "icons/creatures/invertebrates/grub-white.webp", "icons/creatures/invertebrates/spider-white.webp", "icons/creatures/magical/spirit-vulpine-blue.webp", "icons/creatures/mammals/bear-black-white.webp", "icons/creatures/mammals/boar-red-yellow.webp", "icons/creatures/mammals/panther-lynx-blue.webp", "icons/creatures/mammals/tiger-orange-white.webp", "icons/creatures/reptiles/dinosaur-tyrannosaur-orange.webp", "icons/creatures/reptiles/reptile-porcupine-brown.webp", "icons/creatures/tentacles/tentacles-black-pink.webp", "icons/creatures/undead/skeleton-worn-scythe.webp", "icons/environment/people/statue-marble.webp", "icons/magic/air/wind-swirl-gray.webp", "icons/magic/air/wind-tornado-swirl.webp", "icons/magic/control/debuff-chains-orange.webp", "icons/magic/control/silhouette-fear-mind-purple.webp", "icons/magic/control/silhouette-transform-ghost.webp", "icons/magic/fear/humanoid-silhouette-scream-red.webp", "icons/magic/light/beam-strike-yellow.webp", "icons/magic/light/beams-rising-orange.webp", "icons/magic/light/projectile-beam-hex-purple.webp", "icons/magic/nature/thorns-vine-purple.webp", "icons/magic/perception/eye-slit-glow-teal.webp", "icons/magic/perception/eye-slit-red.webp", "icons/magic/perception/orb-crystal-ball-red.webp", "icons/magic/perception/shadow-stealth-eye.webp", "icons/magic/song/musical-notes-single-blue.webp", "icons/magic/sonic/bell-icon-blue.webp", "icons/magic/unholy/orb-smoking-purple.webp", "icons/magic/unholy/silhouette-mind-black.webp", "icons/magic/unholy/silhouette-robe-evil-purple.webp", "icons/magic/unholy/void-silhouette-black.webp", "icons/magic/water/droplet-splash-blue.webp", "icons/skills/melee/strike-blade-heavy-slashing.webp", "icons/skills/melee/strike-blade-persistent-orange.webp", "icons/skills/melee/strike-blade-slashes-red.webp", "icons/skills/melee/strike-claws-red.webp", "icons/skills/melee/strike-hammer-destructive-blow.webp", "icons/skills/movement/arrow-wing-flight-blue.webp", "icons/skills/movement/arrow-wing-flight-red.webp", "icons/skills/movement/wings-birds-blue.webp", "icons/skills/ranged/arrow-flying-red.webp", "icons/skills/targeting/crosshair-arrow-blue.webp", "icons/svg/claw.svg", "icons/svg/cracked-shield.svg", "icons/svg/daggers.svg", "icons/svg/frightened.svg", "icons/svg/frozen-orb.svg", "icons/svg/impact.svg", "icons/svg/moon.svg", "icons/svg/trophy.svg", "icons/weapons/misc/whip-red.webp", "icons/weapons/swords/sword-guard-brass.webp"]);
/**
 * Leva os ícones novos aos itens que já estão nos compêndios: troca só quem
 * ainda está com um .svg genérico ou com um caminho que não existe - uma
 * imagem que o Mestre escolheu para o item não é tocada.
 */
async function naurenCorrigirIconesSemeados(packs) {
  for (const pack of Object.values(packs ?? {})) {
    if (!pack || pack.documentName !== "Item") continue;
    await pack.getIndex({ fields: ["img", "flags.nauren.seedId"] });
    for (const entrada of pack.index) {
      const novoImg = NAUREN_ICONES_SEMEADOS[entrada.flags?.nauren?.seedId];
      if (!novoImg || entrada.img === novoImg) continue;
      if (!(String(entrada.img ?? "").startsWith("icons/svg/") || NAUREN_ICONES_INEXISTENTES.has(entrada.img) || NAUREN_ICONES_AUTOMATICOS.has(entrada.img))) continue;
      const doc = await pack.getDocument(entrada._id);
      await doc.update({ img: novoImg });
      naurenLog(`Nauren RPG | Ícone atualizado: "${doc.name}".`);
    }
  }
}


/**
 * Semeia as Habilidades do Guerreiro (Cap. IV) na "Nauren - Habilidades de
 * Classe", reaproveitando a Condição "Caído" (Cap. V, já semeada) pra
 * Investida - exatamente a mesma integração Magia→Condição que já vínhamos
 * fazendo, agora Habilidade→Condição. Devolve um mapa {chave: uuid} das
 * habilidades criadas, pra naurenSemearClasseGuerreiro montar a tabela de
 * progressão referenciando os UUIDs certos.
 */
async function naurenSemearHabilidadesGuerreiro(pack, packCondicoes, efeitosGuardas = null) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidCaido = await buscarCondicaoUuid("condicao-caido");
  // Faltavam estas 3 (bug real, achado num teste ao vivo do usuário: o
  // compêndio inteiro parava de gerar QUALQUER classe/subclasse depois
  // da Subclasse Druida) - "Superioridade" usa as 3 mais abaixo, mas só
  // "uuidCaido" estava declarada aqui. Sem elas, a função inteira
  // lançava um erro de execução (ReferenceError) e interrompia todo o
  // resto do processo de semeadura - "Condições/Desarmado" já existem
  // no compêndio a esta altura (criadas antes, em naurenSemearMagias).
  const uuidLerdeza = await buscarCondicaoUuid("condicao-lerdeza");
  const uuidSangramento = await buscarCondicaoUuid("condicao-sangramento");
  const uuidDesarmado = await buscarCondicaoUuid("condicao-desarmado");

  const espiritoDeBatalha = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-guerreiro-espirito-de-batalha", {
    name: "Espírito de Batalha", type: "habilidade", img: "icons/weapons/axes/axe-battle-skull-black.webp",
    system: {
      rankMax: 3,
      // Ação SEM custo/dano/alvo nenhum - existe só como CONTADOR de
      // quantas vezes por RODADA você ainda pode trocar Estamina por
      // Espírito da Batalha (ver "Trocar por Espírito da Batalha" no
      // popup de qualquer outra Ação com custo de Estamina). Reseta pro
      // máximo no início de CADA RODADA, pra todo mundo simultaneamente
      // (não no seu turno específico) - bug real corrigido: estava como
      // "usosReset: turno", que só resetava quando o turno DESTE
      // personagem especificamente chegava; num personagem que age
      // tarde na ordem de combate, isso deixava a troca indisponível
      // (mesmo via Prioridade, fora do próprio turno) por boa parte de
      // cada rodada nova, mesmo sem ter usado a troca ainda nela.
      acoes: [{
        nome: "Trocas de Espírito por rodada",
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "rodada",
        usosMaxPorNivel: [{ nivel: 1, valor: 1 }, { nivel: 12, valor: 2 }, { nivel: 20, valor: 3 }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Todo o seu meta atributo de Espírito vira uma reserva própria chamada \"Espírito da Batalha\". Recupera tudo após meditar por 1 hora. Durante combate, pode gastar Espírito da Batalha no lugar de Estamina pra pagar o custo de 1 ação por rodada (rank 2, nível 12: 2 ações por rodada; rank 3, nível 20: 3 ações por rodada). Quando a barra chega a zero, recebe 1 ponto de Estresse.", automatico: "toda Ação com custo de Estamina oferece \"Trocar por Espírito da Batalha\" na janela de confirmação (e nas Guardas, em \"Pagar com\") enquanto houver trocas na rodada; o card mostra o que foi pago. Ao zerar a barra, +1 Estresse, também no card.", manual: "recuperar a barra após meditar 1 hora (encha na ficha)." })
    }
  });

  const guardas = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-guerreiro-guardas", {
    name: "Guardas", type: "habilidade", img: "icons/weapons/swords/sword-guard-engraved-worn.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 5,
      acoes: efeitosGuardas ? [{
        nome: "Entrar em Guarda", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum",
        escolherEfeitoUuids: [efeitosGuardas.defensivaEscudo, efeitosGuardas.defensivaArmaPesada, efeitosGuardas.defensivaArmaNormal, efeitosGuardas.ofensivaArmaPesada, efeitosGuardas.ofensivaArmaNormal]
      }] : [],
      descricao: naurenMontarDescricao({ regra: "Ativa (1 Estamina). Entra numa das duas posturas abaixo, que valem até trocar de novo: Guarda Defensiva: -2 no dano causado, +2 no bônus de Bloqueio. Também ganha +1 (escalando pra +2/+3/+4/+5 nos ranks 2 a 5, níveis 4/8/15/19) de acordo com o item empunhado: Escudo reduz o dano sofrido - Arma Pesada aumenta a Defesa - Arma Normal (qualquer arma que não seja pesada) aumenta o Limiar de Deflexão. Guarda Ofensiva: -2 de Defesa, +2 no dano causado. Também ganha +1 (mesma escala) de acordo com o item empunhado: Arma Pesada aumenta o dano causado - Arma Normal aumenta o teste de acerto. Ativar um deles pede 1 Estamina. Trocar de postura ou de arma é só usar a Ação de novo: a Guarda antiga sai sozinha (nunca mais de uma ativa ao mesmo tempo, salvo Juramento da Guarda).", automatico: "Ação \"Entrar em Guarda\": mostra só as Guardas que servem para o que você tem empunhado, cobra 1 Estamina (ou Espírito da Batalha; grátis com Juramento da Espada) e desliga a anterior. O rank de cada Guarda sobe sozinho junto com o rank desta Habilidade (níveis 4/8/15/19)", manual: "" })
    }
  });

  const investida = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-guerreiro-investida", {
    name: "Investida", type: "habilidade", img: "icons/creatures/abilities/cougar-roar-rush-orange.webp",
    system: {
      acoes: [{
        nome: "Investida", custoEstamina: 1, alcance: "seu deslocamento",
        ehAtaque: true, atributoAtaque: "poderAtaque", usaArmaEscolhida: true,
        usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "@movimento", moverMomento: "antes",
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena",
        usosMaxPorNivel: [{ nivel: 3, valor: 1 }, { nivel: 6, valor: 2 }, { nivel: 9, valor: 3 }, { nivel: 14, valor: 4 }, { nivel: 18, valor: 5 }],
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{
          uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: true,
          perguntarParaEvitar: true, custoParaEvitarRecurso: "estamina", custoParaEvitarQuantidade: "1"
        }]
      }],
      descricao: naurenMontarDescricao({ regra: "Você se move até o seu deslocamento em direção a um inimigo e realiza um ataque ao final do movimento. Em um acerto, o alvo fica Caído, a menos que gaste 1 de Estamina. 1 uso por cena no nível 3 (2 no 6, 3 no 9, 4 no 14, 5 no 18).", automatico: "antes do ataque, você clica no mapa onde parar (até o seu Movimento, sem atravessar paredes e sem gastar Estamina de movimento); depois escolhe a arma e o ataque; Caído com a escolha de resistir; usos por nível.", manual: "" })
    }
  });

  const resiliente = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-guerreiro-resiliente", {
    name: "Resiliente", type: "habilidade", img: "icons/magic/defensive/shield-hex-purple.webp",
    system: {
      rankMax: 3,
      modificadores: [
        { campo: "estresse", valor: "1*@armaduraCompleta", porRank: [{ rank: 2, valor: "2*@armaduraCompleta" }, { rank: 3, valor: "3*@armaduraCompleta" }] }
      ],
      descricao: naurenMontarDescricao({ regra: "Passiva. Enquanto estiver usando armadura completa (Armadura de corpo + Capa + Bota, todas EQUIPADAS ao mesmo tempo), seu limite de Estresse aumenta em 1 (rank 1, nível 7). Sobe para +2 no rank 2 (nível 11) e +3 no rank 3 (nível 16).", automatico: "com Armadura, Capa e Bota equipadas, o limite de Estresse sobe sozinho (some ao desequipar uma peça).", manual: "" })
    }
  });

  const superioridade = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-guerreiro-superioridade", {
    name: "Superioridade", type: "habilidade", img: "icons/magic/control/control-influence-crown-gold.webp",
    system: {
      rankMax: 3,
      acoes: [{
        nome: "Superioridade", custoEstamina: 0, alcance: "alcance da arma",
        usaArmaEscolhida: true, usaArmaEscolhidaSomaCusto: true, usaCondicaoEscolhida: true,
        condicoesEscolhidasOpcoes: [uuidLerdeza, uuidSangramento, uuidDesarmado],
        condicoesEscolhidasRotulos: ["Rompe Tornozelo", "Rasgar", "Desarmar"], somarEmAtaquesEspeciais: true,
        custosRecursoProprio: [{ recurso: "recursoCustom:espiritodabatalha", quantidade: "1", ativo: true }],
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno",
        usosMaxPorNivel: [{ nivel: 10, valor: 1 }, { nivel: 13, valor: 2 }, { nivel: 17, valor: 3 }],
        modoAlvo: "selecionado", modoAlvoTravado: true
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao declarar um ataque, gasta 1 ponto de Espírito da Batalha como parte do custo (sempre, mesmo se errar) e escolhe UM efeito, aplicado se o ataque acertar: Rompe Tornozelo (1 acúmulo de Lerdeza), Rasgar (1 acúmulo de Sangramento), Desarmar (o alvo fica Desarmado, a menos que gaste 1 de Estamina). 1x por turno no nível 10, subindo pra 2x no nível 13 e 3x no nível 17.", automatico: "Ação \"Superioridade\" para um ataque com arma (escolha a arma e o efeito). Nos Ataques Especiais (Investida, Estocada, Guilhotina...), a janela pergunta se quer somar a Superioridade. Em ambos o Espírito da Batalha é gasto mesmo se errar e o efeito só entra no acerto; usos por turno sobem com o nível.", manual: "" })
    }
  });

  return {
    espiritoDeBatalha: espiritoDeBatalha.uuid,
    guardas: guardas.uuid,
    investida: investida.uuid,
    resiliente: resiliente.uuid,
    superioridade: superioridade.uuid
  };
}

/**
 * Semeia o item de Classe do Guerreiro, ligando cada nível às Habilidades
 * já criadas por naurenSemearHabilidadesGuerreiro (recebidas como
 * parâmetro, evitando ter que buscar por UUID de novo). "upgradesDeRank"
 * só é usado pra habilidades cuja escala é por RANK (Guardas, Resiliente,
 * Espírito de Batalha, Superioridade) - a escala de Investida é por USOS
 * (usosMax de uma Ação), que o sistema não tem como automatizar via
 * Classe hoje (só rankAtual é suportado) - fica anotado na própria
 * descrição da Habilidade, pro jogador/mestre ajustar manualmente
 * conforme o nível.
 */
async function naurenSemearClasseGuerreiro(pack, h, uuidDarPrioridade, efeitosGuardas) {
  // "Sendo um Guerreiro" (livro, nível 1): passiva narrativa, igual ao "Sendo um Druida".
  const packHab = game.packs.find(pk => pk.metadata.label === "Nauren - Habilidades de Classe");
  const sendoGuerreiro = packHab ? await naurenGarantirHabilidadeDeClasse(packHab, "habilidade-guerreiro-sendo-um-guerreiro", {
    name: "Sendo um Guerreiro", type: "habilidade", img: "icons/equipment/chest/breastplate-banded-steel-grey.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Por ter nascido com grande capacidade para lidar com armas e armaduras, você sempre sabe que tipo de armadura um alvo está usando e pode supor a Defesa dele com um teste de Inteligência (10). O mesmo vale para armas e seus dados de dano. Não gasta Ação: basta perguntar ao Narrador num momento oportuno.", automatico: "", manual: "pergunte ao Mestre; o teste de Inteligência (10) é rolado pela ficha." })
    }
  }) : null;
  await naurenGarantirItemNoPack(pack, "classe-guerreiro", {
    name: "Guerreiro", type: "classe", img: "icons/skills/melee/strike-sword-slashing-red.webp",
    system: {
      identifier: "guerreiro",
      descricao: "<p>O Guerreiro é a muralha viva e o fio de aço no campo de batalha. Domina armas e armaduras com naturalidade, sendo a linha de frente que protege aliados e esmaga inimigos.</p><p><b>Sendo um guerreiro:</b> você sempre sabe qual tipo de armadura um alvo está usando e pode supor sua Defesa através de um teste de Inteligência (10) - e o mesmo vale pra armas e seus dados de dano. Não gasta ação nenhuma, é só perguntar ao narrador.</p>",
      recursosDeclarados: [{
        id: "espiritodabatalha", nome: "Espírito da Batalha",
        maxFormula: "@espirito", icone: "fa-hand-fist", cor1: "#5a3a12", cor2: "#d9a441", nasceCheio: true
      }],
      niveis: [
        { nivel: 1, itensConcedidos: [{ uuid: h.espiritoDeBatalha }, { uuid: uuidDarPrioridade }, ...(sendoGuerreiro ? [{ uuid: sendoGuerreiro.uuid }] : [])], upgradesDeRank: [] },
        { nivel: 2, itensConcedidos: [{ uuid: h.guardas }, { uuid: efeitosGuardas.defensivaEscudo }, { uuid: efeitosGuardas.defensivaArmaPesada }, { uuid: efeitosGuardas.defensivaArmaNormal }, { uuid: efeitosGuardas.ofensivaArmaPesada }, { uuid: efeitosGuardas.ofensivaArmaNormal }], upgradesDeRank: [] },
        { nivel: 3, itensConcedidos: [{ uuid: h.investida }], upgradesDeRank: [] },
        { nivel: 4, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.guardas, novoRank: 2 },
          { uuidOrigem: efeitosGuardas.defensivaEscudo, novoRank: 2 }, { uuidOrigem: efeitosGuardas.defensivaArmaPesada, novoRank: 2 },
          { uuidOrigem: efeitosGuardas.defensivaArmaNormal, novoRank: 2 }, { uuidOrigem: efeitosGuardas.ofensivaArmaPesada, novoRank: 2 }, { uuidOrigem: efeitosGuardas.ofensivaArmaNormal, novoRank: 2 }
        ] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 7, itensConcedidos: [{ uuid: h.resiliente }], upgradesDeRank: [] },
        { nivel: 8, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.guardas, novoRank: 3 },
          { uuidOrigem: efeitosGuardas.defensivaEscudo, novoRank: 3 }, { uuidOrigem: efeitosGuardas.defensivaArmaPesada, novoRank: 3 },
          { uuidOrigem: efeitosGuardas.defensivaArmaNormal, novoRank: 3 }, { uuidOrigem: efeitosGuardas.ofensivaArmaPesada, novoRank: 3 }, { uuidOrigem: efeitosGuardas.ofensivaArmaNormal, novoRank: 3 }
        ] },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 10, itensConcedidos: [{ uuid: h.superioridade }], upgradesDeRank: [] },
        { nivel: 11, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.resiliente, novoRank: 2 }] },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.espiritoDeBatalha, novoRank: 2 }] },
        { nivel: 13, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.superioridade, novoRank: 2 }] },
        { nivel: 14, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.guardas, novoRank: 4 },
          { uuidOrigem: efeitosGuardas.defensivaEscudo, novoRank: 4 }, { uuidOrigem: efeitosGuardas.defensivaArmaPesada, novoRank: 4 },
          { uuidOrigem: efeitosGuardas.defensivaArmaNormal, novoRank: 4 }, { uuidOrigem: efeitosGuardas.ofensivaArmaPesada, novoRank: 4 }, { uuidOrigem: efeitosGuardas.ofensivaArmaNormal, novoRank: 4 }
        ] },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.resiliente, novoRank: 3 }] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.superioridade, novoRank: 3 }] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.guardas, novoRank: 5 },
          { uuidOrigem: efeitosGuardas.defensivaEscudo, novoRank: 5 }, { uuidOrigem: efeitosGuardas.defensivaArmaPesada, novoRank: 5 },
          { uuidOrigem: efeitosGuardas.defensivaArmaNormal, novoRank: 5 }, { uuidOrigem: efeitosGuardas.ofensivaArmaPesada, novoRank: 5 }, { uuidOrigem: efeitosGuardas.ofensivaArmaNormal, novoRank: 5 }
        ] },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.espiritoDeBatalha, novoRank: 3 }] }
      ]
    }
  });
}

/**
 * Semeia as Habilidades do Ladino (Cap. IV). Diferente do Guerreiro, boa
 * parte do kit dele depende de escolhas narrativas (roubar Prioridade,
 * dobrar "Ameaça" - um valor só o mestre acompanha, sem campo numérico no
 * sistema - ou emprestar uma habilidade de outra classe), então a
 * automação aqui é mais modesta - o que dá pra automatizar (a rolagem de
 * Análise Paciente, a aplicação de Lerdeza/Desestabilizado como resultado
 * dela) foi automatizado; o resto fica bem anotado na descrição.
 */
async function naurenSemearHabilidadesLadino(pack, packCondicoes, packEfeitos) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidEstudado = await buscarCondicaoUuid("condicao-estudado");

  const efeitoInformacaoVital = await naurenGarantirItemNoPack(packEfeitos, "efeito-ladino-informacao-vital", {
    name: "[Fora de uso] Informação: Pontos de Vida (Análise Paciente)", type: "efeito", img: "icons/magic/life/heart-shadow-red.webp",
    system: {
      rankMax: 3,
      ativo: false,
      bonusCondicionalAoAlvo: [{ ativo: true, condicaoUuid: uuidEstudado, campo: "dano", valor: "@rank", porAcumulo: true }],
      descricao: naurenMontarDescricao({ regra: "Origem: Análise Paciente (Ladino). Informação de Pontos de Vida: +1 de dano por acúmulo de Estudado em ataques contra o alvo estudado (+2 no rank 2, +3 no rank 3, nível 10).", automatico: "ligado e desligado pela Ação \"Analisar\" (ao escolher esta informação), nunca junto da informação de Defesa; o bônus entra sozinho nos ataques contra quem tem Estudado." })
    }
  });
  const efeitoInformacaoDefensiva = await naurenGarantirItemNoPack(packEfeitos, "efeito-ladino-informacao-defensiva", {
    name: "[Fora de uso] Informação: Defesa (Análise Paciente)", type: "efeito", img: "icons/magic/perception/eye-ringed-glow-angry-teal.webp",
    system: {
      rankMax: 3,
      ativo: false,
      bonusCondicionalAoAlvo: [{ ativo: true, condicaoUuid: uuidEstudado, campo: "ataque", valor: "@rank", porAcumulo: true }],
      descricao: naurenMontarDescricao({ regra: "Origem: Análise Paciente (Ladino). Informação de Defesa: +1 no teste de ataque por acúmulo de Estudado contra o alvo estudado (+2 no rank 2, +3 no rank 3, nível 10).", automatico: "ligado e desligado pela Ação \"Analisar\" (ao escolher esta informação), nunca junto da informação de Pontos de Vida; o bônus entra sozinho nos ataques contra quem tem Estudado." })
    }
  });
  const uuidEfeitoInformacaoVital = efeitoInformacaoVital.uuid;
  const uuidEfeitoInformacaoDefensiva = efeitoInformacaoDefensiva.uuid;

  const analisePaciente = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-ladino-analise-paciente", {
    name: "Análise Paciente", type: "habilidade", img: "icons/magic/perception/eye-slit-red-orange.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 3,
      // Bug real corrigido: "doc.update(dados)" (ver
      // naurenGarantirItemNoPack) NUNCA remove um campo ausente do
      // objeto passado - só atualiza os que estão presentes. Ao tirar
      // "bonusCondicionalAoAlvo" de daqui (movido pros 2 Efeitos
      // abaixo), o valor ANTIGO ficava esquecido, intacto, no item já
      // existente - e como Habilidade tem "ativo: true" por padrão
      // (diferente de Efeito, que nasce desligado), ainda contribuía
      // seu bônus velho pra qualquer ataque. Zerar explicitamente aqui
      // é o que de fato limpa isso.
      bonusCondicionalAoAlvo: [],
      // Livro 0.8: cada sucesso dá 1 acúmulo de Analisado e desbloqueia UM bônus (não se acumula);
      // os bônus valem "por acúmulo de Analisado" até o fim da cena. Criativas: S.I 12 + Int do alvo.
      tiposEstudo: [
        { id: "movimentos", nome: "Conheço seus movimentos", esquivaContra: true, valor: "1", sobeComRank: false, porAnalisado: true, duracao: "cena", maxAcumulos: "1", contaComoInformacao: true },
        { id: "ondeDoi", nome: "Conheço onde dói", dadosDaArma: true, valor: "1", sobeComRank: false, porAnalisado: true, duracao: "cena", maxAcumulos: "1", contaComoInformacao: true },
        { id: "estrategia", nome: "Conheço sua estratégia", semPrioridade: true, valor: "1", sobeComRank: false, porAnalisado: true, duracao: "cena", maxAcumulos: "1", contaComoInformacao: true },
        { id: "defesa", nome: "Conheço sua defesa", bonusAcerto: true, valor: "1", sobeComRank: false, porAnalisado: true, duracao: "cena", maxAcumulos: "1", contaComoInformacao: true },
        { id: "acima", nome: "Eu estou acima", criativa: "acima", dificuldadeExtra: "4", valor: "1", sobeComRank: false, porAnalisado: true, duracao: "cena", maxAcumulos: "99", contaComoInformacao: true },
        { id: "abaixo", nome: "Você está abaixo", criativa: "abaixo", dificuldadeExtra: "4", valor: "1", sobeComRank: false, porAnalisado: true, duracao: "cena", maxAcumulos: "99", contaComoInformacao: true }
      ],
      acoes: [
        // 3 usos por cena; +1 no nível 6 e no 10 (livro 0.9). Marcar o Alvo soma +rank.
        { nome: "Analisar", custoEstamina: 1, alcance: "campo de visão", ehAtaque: false, modoAlvo: "selecionado", modoAlvoTravado: true, usaEstudar: true,
          usaUsos: true, usosAtual: 3, usosMax: 3, usosReset: "cena", usosMaxPorNivel: [{ nivel: 1, valor: 3 }, { nivel: 6, valor: 4 }, { nivel: 10, valor: 5 }] }
      ],
      descricao: naurenMontarDescricao({ regra: "<p><b>Análise Paciente (P/A).</b> Custo: 1 PdE. Duração: 1 cena. Usos: 3 por cena (+1 nos níveis 6 e 10, total 5).</p><p>Você analisa um oponente no seu campo de visão com um teste de Inteligência (S.I 8 + Inteligência do alvo) e adquire informações sobre ele (atributos, custos, dados de dano, habilidades...). No sucesso, o alvo recebe <b>1 acúmulo de Analisado</b> e você recebe um destes bônus contra ele, que não podem ser acumulados:</p><ul><li><b>Conheço seus movimentos:</b> +1 nas esquivas contra os ataques dele, por acúmulo.</li><li><b>Conheço onde dói:</b> +1 dado de dano da sua arma, por acúmulo.</li><li><b>Conheço sua estratégia:</b> um número de ataques contra ele sem gerar Prioridade igual aos acúmulos (declare antes de rolar).</li><li><b>Conheço sua defesa:</b> +1 nos seus testes de ataque contra ele, por acúmulo.</li></ul><p><b>Análise criativa</b> (S.I 12 + Inteligência do alvo): <b>Eu estou acima</b> (+1 em ___ por acúmulo contra ele até o fim da cena) ou <b>Você está abaixo</b> (ao atingir o alvo com o seu próximo ataque, ele recebe −1 em ___ por acúmulo até o fim da cena, ou até gastar 2 PdE). Complete com qualquer palavra-chave (ex.: Defesa, Poder de Ataque, Espírito, Movimento, Bônus de Bloqueio, Limiar de Deflexão); também não se acumula.</p>", automatico: "\"Analisar\": escolha o bônus (os já desbloqueados somem da lista; as criativas pedem o campo), o teste é rolado (com rerolagem por Destino) e, no sucesso, a SUA marca \"Analisado (por você)\" no alvo ganha o acúmulo. Os bônus valem a cena toda e crescem com os acúmulos; \"sua estratégia\" pergunta antes de cada ataque contra ele. \"Eu estou acima\" vira uma Condição em você que só vale contra esse alvo (Defesa, Esquiva, Bloqueio, Redução de Dano e Limiar de Deflexão quando ele ataca; Ataque, Poder de Ataque/Magia, Bônus de Dano, Alcance e Limiar de Deflexão quando você ataca; Movimento e Espírito valem em geral, +1 por acúmulo, com a Mana máxima acompanhando o Espírito; \"Outro\" fica como lembrete); \"Você está abaixo\" entra no alvo no seu próximo acerto. O painel \"Análises\" (aba Características) mostra e ajusta cada alvo. Dois Ladinos têm marcas separadas.", manual: "Campo \"Outro\" nas criativas: o bônus é narrativo (sem efeito automático)." })
    }
  });

  const oportunismo = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-ladino-oportunismo", {
    name: "Oportunismo", type: "habilidade", img: "icons/weapons/fist/punch-dagger-curved-purple.webp",
    system: {
      tomaPrioridade: "aliado",
      acoes: [{ nome: "Oportunismo", custoEstamina: 1, usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena", modoAlvo: "nenhum",
        usosMaxPorNivel: [{ nivel: 2, valor: 1 }, { nivel: 7, valor: 2 }, { nivel: 12, valor: 3 }, { nivel: 16, valor: 4 }, { nivel: 19, valor: 5 }] }],
      descricao: naurenMontarDescricao({ regra: "Ação especial (não precisa de Prioridade). Rouba a Prioridade de um aliado: ele perde a chance de agir e você age no lugar dele (as ações ainda gastam os recursos de quem originalmente as usaria). 1 uso por cena no nível 2, subindo para 5 usos no nível 19 (2 no nível 7, 3 no 12, 4 no 16).", automatico: "quando um aliado recebe Prioridade, o card dele mostra o botão \"tomar\" para você; os usos por cena sobem sozinhos com o nível.", manual: "" })
    }
  });

  const esquivaInstintiva = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-ladino-esquiva-instintiva", {
    name: "Esquiva Instintiva", type: "habilidade", img: "icons/magic/movement/pinwheel-turning-blue.webp",
    system: {
      // Ação SEM custo/dano/alvo - só um CONTADOR de quantas Esquivas
      // grátis (sem custar Estamina) ainda restam neste turno. Reaparece
      // no popup de Reagir ao Dano como "Esquiva Instintiva (X usos)",
      // ver NaurenActorSheet._mostrarDialogPopupReacao.
      acoes: [{
        nome: "Esquivas Instintivas por turno",
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno",
        usosMaxPorNivel: [{ nivel: 3, valor: 1 }, { nivel: 8, valor: 2 }, { nivel: 13, valor: 3 }, { nivel: 20, valor: 4 }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sua primeira Esquiva de cada turno não custa Estamina (1x por turno no nível 3, subindo pra 4x no nível 20: 2x no nível 8, 3x no 13).", automatico: "no popup de reação, a Esquiva aparece como \"Esquiva Instintiva\" (sem custo) enquanto houver usos no turno; os usos sobem com o nível.", manual: "" })
    }
  });

  const invisivelNoCaos = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-ladino-invisivel-no-caos", {
    name: "Invisível no Caos", type: "habilidade", img: "icons/magic/perception/shadow-stealth-eyes-purple.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{ nome: "Invisível no Caos", custoEstamina: 1, alcance: "9m", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena", modoAlvo: "selecionado", modoAlvoTravado: true, lembreteNoCard: "a Ameaça de @alvo dobra (o Mestre ajusta, a Ameaça não tem número na ficha)",
        usosMaxPorNivel: [{ nivel: 4, valor: 1 }, { nivel: 9, valor: 2 }, { nivel: 14, valor: 3 }, { nivel: 18, valor: 4 }] }],
      descricao: naurenMontarDescricao({ regra: "No seu turno, dobra os pontos de Ameaça de um aliado dentro do alcance (9m). 1 uso por cena no nível 4 (2 no 9, 3 no 14, 4 no 18).", automatico: "Ação com alcance e usos por nível; com Manipular a Verdade, puxa os inimigos estudados e deixa de gerar Prioridade.", manual: "a Ameaça é controlada pelo Mestre (não tem número na ficha): dobre a do aliado escolhido." })
    }
  });

  const falsificarSeuDestino = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-ladino-falsificar-seu-destino", {
    name: "Falsificar Seu Destino", type: "habilidade", img: "icons/equipment/head/mask-carved-face-orange.webp",
    system: {
      acoes: [{ nome: "Falsificar", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", usaEmprestarHabilidade: true }],
      rankMax: 4,
      descricao: naurenMontarDescricao({ regra: "Passiva. Você adquire uma Habilidade de outra Classe (até nível 3 dela), desde que essa classe esteja presente no seu grupo de aliados; usável 1x por dia e sempre no nível de origem. No nível 15, 17 e 20 você adquire mais uma (total 4). Além disso, pode usar Espírito Ardiloso como Mana, Espírito da Batalha ou Energia para as habilidades de outras classes.", automatico: "Ação \"Falsificar\": lista só as habilidades que a classe de um aliado na cena concede do nível 1 ao 3 (e que você não tem); a escolhida vira uma cópia \"(falsificada)\" na sua ficha, com 1 uso por dia, presa no nível de origem: usos, custos e fórmulas por nível e o rank ficam como nesse nível e nunca sobem com o seu nível (nem com \"Atualizar\"). Limite: 1 no nível 10, 2 no 15, 3 no 17, 4 no 20.", manual: "" })
    }
  });

  // Livro 0.8 - Espírito Ardiloso (nível 1): a reserva é declarada pela Classe (como o Espírito da Batalha);
  // gastar 1 ponto depois de ACERTAR um ataque causa Caído, Cego ou Sangramento no alvo atingido.
  const espiritoArdiloso = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-ladino-espirito-ardiloso", {
    name: "Espírito Ardiloso", type: "habilidade", img: "icons/magic/perception/shadow-stealth-eyes-purple.webp",
    system: {
      // A reserva também é declarada aqui: fichas antigas mantêm a lista de recursos da Classe na ressincronização.
      recursosDeclarados: [{ id: "espiritoardiloso", nome: "Espírito Ardiloso", maxFormula: "@espirito", icone: "fa-mask", cor1: "#2a2440", cor2: "#8e6bd8", nasceCheio: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva, nível 1. Todo o seu meta atributo de Espírito é convertido em Espírito Ardiloso. Você possui uma quantidade de pontos de Espírito Ardiloso igual ao seu meta atributo de Espírito e recupera todos eles após meditar por 1 hora. Durante uma cena de combate, você pode gastar 1 ponto de Espírito Ardiloso para causar uma das seguintes condições a um alvo que foi atingido por um ataque seu: Caído, Cego ou Sangramento.", automatico: "a barra \"Espírito Ardiloso\" (máximo = Espírito) aparece na ficha; em combate, ao acertar um ataque com pontos na barra, aparece \"Gastar 1 Espírito Ardiloso?\" com Caído, Cego ou Sangramento para o alvo atingido (linha no card). Com Falsificar Seu Destino, a reserva pode pagar Mana, Espírito da Batalha ou Energia das habilidades falsificadas.", manual: "Recuperar após meditar 1 hora: ajuste a barra (ou use o descanso)." })
    }
  });

  return {
    analisePaciente: analisePaciente.uuid,
    espiritoArdiloso: espiritoArdiloso.uuid,
    efeitoInformacaoVital: uuidEfeitoInformacaoVital,
    efeitoInformacaoDefensiva: uuidEfeitoInformacaoDefensiva,
    oportunismo: oportunismo.uuid,
    esquivaInstintiva: esquivaInstintiva.uuid,
    invisivelNoCaos: invisivelNoCaos.uuid,
    falsificarSeuDestino: falsificarSeuDestino.uuid
  };
}

/** Semeia o item de Classe do Ladino, ligando cada nível às Habilidades já criadas. */
async function naurenSemearClasseLadino(pack, h, uuidDarPrioridade) {
  await naurenGarantirItemNoPack(pack, "classe-ladino", {
    name: "Ladino", type: "classe", img: "icons/weapons/daggers/dagger-crooked-ice-blue.webp",
    system: {
      identifier: "ladino",
      recursosDeclarados: [{
        id: "espiritoardiloso", nome: "Espírito Ardiloso",
        maxFormula: "@espirito", icone: "fa-mask", cor1: "#2a2440", cor2: "#8e6bd8", nasceCheio: true
      }],
      descricao: "<p>O Ladino é a sombra na beira do campo de batalha. Egoísta, oportunista e sempre à espreita, não se destaca no início dos confrontos - é justamente essa irrelevância que o torna invisível, permitindo observar, analisar e esperar pelo momento perfeito de atacar.</p><p><b>Sendo um ladino:</b> sabe abrir fechaduras, lidar com armadilhas e caminhar silenciosamente (teste de Inteligência e Agilidade, dificuldade 10). Também percebe mentiras, comunicação gestual e sentimentos verdadeiros - até onde o narrador permitir.</p>",
      niveis: [
        // Mesmo bug real corrigido no Caçador - sem o "novoRank: 1"
        // aqui, "Análise Paciente" e os 2 Efeitos ficariam com rank 0
        // desde o nível 1 (em vez de 1), então o bônus "@rank" nas
        // fórmulas de dano/acerto sempre daria +0 até o nível 6.
        // Livro 0.8: + Espírito Ardiloso (os 2 Efeitos de Informação antigos não são mais concedidos).
        { nivel: 1, itensConcedidos: [{ uuid: h.analisePaciente }, { uuid: h.espiritoArdiloso }, { uuid: uuidDarPrioridade }], upgradesDeRank: [
          { uuidOrigem: h.analisePaciente, novoRank: 1 }
        ] },
        { nivel: 2, itensConcedidos: [{ uuid: h.oportunismo }], upgradesDeRank: [] },
        { nivel: 3, itensConcedidos: [{ uuid: h.esquivaInstintiva }], upgradesDeRank: [] },
        { nivel: 4, itensConcedidos: [{ uuid: h.invisivelNoCaos }], upgradesDeRank: [] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.analisePaciente, novoRank: 2 }
        ] },
        { nivel: 7, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 8, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [] },
        // Livro 0.9: o 3º degrau da Análise Paciente veio para o nível 10 (antes 11).
        { nivel: 10, itensConcedidos: [{ uuid: h.falsificarSeuDestino }], upgradesDeRank: [{ uuidOrigem: h.analisePaciente, novoRank: 3 }] },
        { nivel: 11, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 13, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 14, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.falsificarSeuDestino, novoRank: 2 }] },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.falsificarSeuDestino, novoRank: 3 }] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.falsificarSeuDestino, novoRank: 4 }] }
      ]
    }
  });
}

/**
 * Semeia as Habilidades do Místico (Cap. IV). O kit dele gira quase
 * inteiro em torno de "Energia" - um recurso próprio que começa em 0 (ao
 * contrário de Espírito/Mana, que começam cheios) e é gerado ativamente
 * via Canalizar o Espírito. Isso só foi possível de automatizar de
 * verdade porque "Gastos de Recurso" de uma Ação agora reconhece Recursos
 * Customizados (extensão feita nesta mesma leva, ver
 * NaurenActorSheet._aplicarRecursoNoAlvo) - uma "Gasto" com quantidade
 * NEGATIVA funciona como um GANHO, é assim que Canalizar o Espírito
 * concede Energia através do mecanismo existente, sem precisar de nada
 * novo além dessa extensão.
 */
async function naurenSemearHabilidadesMistico(pack, packCondicoes) {
  const uuidTracoEtereo = (await naurenGarantirItemNoPack(packCondicoes, "condicao-traco-etereo", {
    name: "Traço Etéreo", type: "condicao", img: "icons/magic/symbols/rune-sigil-black-pink.webp",
    system: { duracaoModo: "cena", usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoBonusDano: "1d8", proximaAcaoDanoVerdadeiro: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Caligrafia Etérea (Místico). O próximo ataque causa +1d8 de dano verdadeiro.", automatico: "+1d8 de dano VERDADEIRO no próximo ataque (rolado à parte; nada o reduz - bloqueio, Estresse, reduções nem Escudo de Mana); gasto nele.", manual: "" }) }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidPreso = await buscarCondicaoUuid("condicao-preso");
  const uuidCaido = await buscarCondicaoUuid("condicao-caido");
  // Faltavam estas 2 (mesmo bug de escopo de naurenSemearHabilidadesGuerreiro,
  // achado no mesmo teste ao vivo do usuário) - "Sutra da Lâmina
  // Carmesim" usa uuidSangramento, e "Prisão das Brumas" usa uuidCego.
  const uuidCego = await buscarCondicaoUuid("condicao-cego");
  const uuidSangramento = await buscarCondicaoUuid("condicao-sangramento");
  const uuidPosturaEterea = await buscarCondicaoUuid("condicao-postura-eterea");
  const uuidTintaCelestial = await buscarCondicaoUuid("condicao-tinta-celestial");
  const uuidTintaCelestialDano = await buscarCondicaoUuid("condicao-tinta-celestial-dano");
  const uuidMarcadoPelasPalavras = await buscarCondicaoUuid("condicao-marcado-pelas-palavras-de-silencio");
  const uuidPontoDePintura = await buscarCondicaoUuid("condicao-ponto-de-pintura");

  const canalizarEspirito = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-canalizar-o-espirito", {
    name: "Canalizar o Espírito", type: "habilidade", img: "icons/weapons/guns/gun-heavy-energy-blue.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 4,
      acoes: [{
        nome: "Canalizar o Espírito", custoEstamina: 1, usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno",
        modoAlvo: "nenhum", usaPerguntaAtaqueNoTurno: true,
        gastosRecurso: [{
          recurso: "recursoCustom:energia", quantidade: "-(1+min(1,max(0,@nivel-3))+min(1,max(0,@nivel-8))+min(1,max(0,@nivel-15))+@atacouNesteTurno)", ativo: true, soSeAcertar: false,
          quantidadePorRank: [] // a Energia escala com o NÍVEL (1 / 2 no 4 / 3 no 9 / 4 no 16), não com o rank
        }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (1 Estamina, 1x por turno). Você recebe Energia (1 ponto base, 2 no nível 4, 3 no nível 9 e 4 no nível 16). Efeito Extra: se você já atacou um inimigo neste turno, +1 Energia.", automatico: "a Energia do seu nível entra na barra; se você atacou neste turno (o sistema sabe ou pergunta), +1.", manual: "" })
    }
  });

  const golpeEspiritual = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-golpe-espiritual", {
    name: "Golpe Espiritual", type: "habilidade", img: "icons/magic/nature/tree-spirit-glow-black-yellow.webp",
    system: {
      prioridadeIndicador: "PI",
      rankMax: 3,
      acoes: [{
        nome: "Golpe Espiritual (Poder de Magia)", custoEstamina: 0, alcance: "1m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true, usaPerguntaAtaqueNoTurno: true,
        custosRecursoProprio: [
          { recurso: "recursoCustom:energia", quantidade: "2", ativo: true },
          // Custo de Estamina agora CONDICIONAL (era o campo fixo
          // "custoEstamina: 1", zerado acima) - só cobra se você NÃO
          // atacou um inimigo neste turno ("1-@atacouNesteTurno" dá 0
          // quando já atacou, 1 quando não). Antes disso existir, o
          // jogador precisava desmarcar manualmente "Consumir Estamina
          // de Combate" no popup de pré-Ação pra reproduzir isso.
          { recurso: "estamina", quantidade: "1", ativo: true, condicaoParaAtivar: "1-@atacouNesteTurno" }
        ],
        danos: [{ formula: "1d6+@espirito", aplicarNoAlvo: true, porRank: [{ rank: 2, formula: "1d8+@espirito" }, { rank: 3, formula: "1d10+@espirito" }] }]
      },
      {
        nome: "Golpe Espiritual (Poder de Ataque)", custoEstamina: 0, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true, usaPerguntaAtaqueNoTurno: true,
        custosRecursoProprio: [
          { recurso: "recursoCustom:energia", quantidade: "2", ativo: true },
          // Custo de Estamina agora CONDICIONAL (era o campo fixo
          // "custoEstamina: 1", zerado acima) - só cobra se você NÃO
          // atacou um inimigo neste turno ("1-@atacouNesteTurno" dá 0
          // quando já atacou, 1 quando não). Antes disso existir, o
          // jogador precisava desmarcar manualmente "Consumir Estamina
          // de Combate" no popup de pré-Ação pra reproduzir isso.
          { recurso: "estamina", quantidade: "1", ativo: true, condicaoParaAtivar: "1-@atacouNesteTurno" }
        ],
        danos: [{ formula: "1d6+@espirito", aplicarNoAlvo: true, porRank: [{ rank: 2, formula: "1d8+@espirito" }, { rank: 3, formula: "1d10+@espirito" }] }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque especial com Poder de Magia ou Poder de Ataque. Custo: 1 Estamina + 2 Energia. Dano: 1d6 + Espírito (1d8 no nível 7, 1d10 no nível 10). Se você já atacou um inimigo neste turno, custa só a Energia.", automatico: "duas Ações, uma com Poder de Magia e outra com Poder de Ataque (escolha a da sua build); o dado sobe pelo rank; a pergunta \"já atacou neste turno?\" dispensa a Estamina.", manual: "" })
    }
  });

  const restauracaoInterior = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-restauracao-interior", {
    name: "Restauração Interior", type: "habilidade", img: "icons/magic/nature/tree-spirit-blue.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 3,
      acoes: [{
        nome: "Restauração Interior", custoEstamina: 1, alcance: "5m", modoAlvo: "selecionado", modoAlvoTravado: true, usaPerguntaAtaqueNoTurno: true,
        numeroAlvos: 1, numeroAlvosPorRank: [{ rank: 2, quantidade: 2 }, { rank: 3, quantidade: 3 }],
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "2", ativo: true }],
        curas: [{ formula: "@espirito", aplicarNoAlvo: true }],
        gastosRecurso: [
          // Remove 1 de Estresse DO ALVO curado - opcional (o próprio
          // checkbox no popup de pré-Ação já é a "pergunta", marcado por
          // padrão mas desmarcável), com o texto deixando claro a
          // condição do manual (só vale se você atacou um inimigo neste
          // turno - o sistema não valida isso sozinho, confia na
          // marcação do jogador).
          { recurso: "estresse", quantidade: "-1", ativo: true, soSeAcertar: false, mostrarConcessaoNoPopup: true, condicaoParaAtivar: "@atacouNesteTurno" }
        ],
        // Slot pré-configurado, INATIVO por padrão - "Epifania Colorida"
        // (Místico - Subclasse Pintura) liga isso via campoCustomizado,
        // concedendo "Ponto de Pintura" a quem for curado.
        condicoesAplicadas: [{ uuid: uuidPontoDePintura, acumulos: 1, ativo: false, soSeAcertar: false, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Cura a si ou um aliado a até 5m em Pontos de Vida iguais ao Espírito. Custo: 1 Estamina + 2 Energia. Efeito Extra: se já atacou um inimigo neste turno, também remove 1 de Estresse do alvo. Ganha 1 alvo adicional no rank 2 (nível 15) e mais 1 no rank 3 (nível 19), totalizando 3 alvos. Subclasse (Pintura) — Epifania Colorida: se investido, o alvo curado também ganha 1 \"Ponto de Pintura\" (Rosa: +1 Movimento, ou Branco: repete outra pintura que ele já tenha; você escolhe).", automatico: "cura Espírito em até 1/2/3 alvos (rank); o Estresse só sai se você atacou um inimigo neste turno (o sistema lembra dos seus ataques; se não viu nenhum, pergunta) e nunca fica abaixo de 0. Para curar menos alvos que o máximo, marque os que quiser e aperte Enter.", manual: "" })
    }
  });

  const caligrafiaEterea = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-caligrafia-eterea", {
    name: "Caligrafia Etérea", type: "habilidade", img: "icons/sundries/books/book-purple-glyph.webp",
    system: {
      prioridadeIndicador: "NP",
      acoes: [
        {
          nome: "Caligrafia — Postura (1 Energia)", custoEstamina: 2, alcance: "5m", modoAlvo: "selecionado", modoAlvoTravado: true,
          custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "1", ativo: true }],
          condicoesAplicadas: [{ uuid: uuidPosturaEterea, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        },
        {
          nome: "Caligrafia — Dano (2 Energia)", custoEstamina: 2, alcance: "5m", modoAlvo: "selecionado", modoAlvoTravado: true,
          custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "2", ativo: true }],
          condicoesAplicadas: [{ uuid: uuidTracoEtereo, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        },
        {
          nome: "Caligrafia — Cura em Área (3 Energia)", custoEstamina: 2, alcance: "5m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 5, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "aliados",
          custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "3", ativo: true }],
          curas: [{ formula: "1d4", aplicarNoAlvo: true }]
        },
        {
          nome: "Caligrafia — Todos os efeitos (4 Energia)", custoEstamina: 2, alcance: "5m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 5, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "aliados",
          custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "4", ativo: true }],
          curas: [{ formula: "1d4", aplicarNoAlvo: true }],
          condicoesAplicadas: [
            { uuid: uuidPosturaEterea, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false },
            { uuid: uuidTracoEtereo, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }
          ]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Custo: 2 Estamina + até 4 Energia. Alcance: 5m. 1 Energia: +2 de Defesa e Esquiva (você ou aliado). 2 Energia: o próximo ataque seu ou de um aliado causa +1d8 de dano verdadeiro. 3 Energia: aliados na área curam 1d4. 4 Energia: todos os efeitos.", automatico: "uma Ação por quantidade de Energia: Postura (1), Dano (2: o alvo recebe \"Traço Etéreo\", +1d8 no próximo ataque), Cura em Área (3) e todos os efeitos (4).", manual: "" })
    }
  });

  const prisaoDasBrumas = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-prisao-das-brumas", {
    name: "Prisão das Brumas", type: "habilidade", img: "icons/magic/air/fog-gas-smoke-blue-gray.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Prisão das Brumas", custoEstamina: 2, alcance: "6m", modoAlvo: "selecionado",
        usaEscolhaDeRecurso: true, escolhaDeRecursoTipo: "recursoCustom:energia", escolhaDeRecursoMinimo: 1,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "@quantidadeEscolhida", ativo: true }],
        numeroAlvos: 1, numeroAlvosExtraPorCrescimento: "@quantidadeEscolhida-1",
        usaPerguntaAtaqueNoTurno: true,
        condicoesAplicadas: [
          // 0.109.12 (livro: "Duração: 1 Turno"): Preso e Cego valem 1 rodada (até o seu próximo turno), não até serem removidos.
          { uuid: uuidPreso, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, duracaoExtraPorCrescimento: "1" },
          { uuid: uuidCego, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, condicaoParaAtivar: "@atacouNesteTurno", duracaoExtraPorCrescimento: "1" }
        ]
      }],
      descricao: naurenMontarDescricao({ regra: "Desenha um selo no ar liberado como névoa espiritual. Custo: 2 Estamina + X Energia, onde X é o número de alvos. Aplica Preso em todos os alvos escolhidos por 1 turno. Efeito Extra: se você já atacou um inimigo neste turno, também aplica Cego nos mesmos alvos.", automatico: "escolha quanto de Energia gastar (= número de alvos, marque-os com T); cada um fica Preso por 1 turno e, se você atacou neste turno, também Cego. Avisa se faltar Energia.", manual: "" })
    }
  });

  const maestriaInterior = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-maestria-interior", {
    name: "Maestria Interior", type: "habilidade", img: "icons/magic/control/silhouette-aura-energy.webp",
    system: {
      rankMax: 3,
      modificadores: [{ campo: "espirito", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Através da sua arte, aumenta sua conexão com o próprio espírito: +1 no meta atributo de Espírito (rank 1, nível 11), subindo pra +2 no rank 2 (nível 17) e +3 no rank 3 (nível 20).", automatico: "Espírito já somado na ficha (sobe com o rank).", manual: "" })
    }
  });

  const sutraDasMilFormas = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-sutra-das-mil-formas", {
    name: "Sutra das Mil Formas", type: "habilidade", img: "icons/sundries/scrolls/scroll-bound-blue-brown.webp",
    system: {
      // Usos no nível do ITEM (não de uma Ação específica) - os dois
      // Sutras abaixo são a MESMA Habilidade com 1 uso/dia no manual,
      // compartilhado entre eles, não duas Ações com 1 uso cada.
      usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "dia",
      acoes: [
        {
          nome: "Sutra da Lâmina Carmesim", custoEstamina: 4, alcance: "10m",
          usaTemplate: true, templateTipo: "ray", templateTamanho: 10, templateLargura: 2, modoAlvo: "area", modoAlvoTravado: true, areaExcluirEu: true,
          usaUsos: true,
          custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "4", ativo: true }],
          danos: [{ formula: "4d10+@espirito", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidSangramento, acumulos: 1, acumulosFormula: "1d4", ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        },
        {
          nome: "Sutra das Palavras de Silêncio", custoEstamina: 4, alcance: "10m", modoAlvo: "selecionado", modoAlvoTravado: true,
          usaUsos: true,
          custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "4", ativo: true }],
          condicoesAplicadas: [{ uuid: uuidMarcadoPelasPalavras, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Custo de cada Sutra: 4 Estamina + 4 Energia. 1 uso por dia para os dois Sutras juntos. Sutra da Lâmina Carmesim: linha de 10m que causa 4d10 + Espírito e 1d4 acúmulos de Sangramento. Sutra das Palavras de Silêncio: um alvo a 10m fica incapaz de usar uma habilidade que você já conheça até o fim da rodada.", automatico: "Lâmina Carmesim: a linha no mapa, o dano e o Sangramento (1d4 rolado no card). Palavras de Silêncio: o alvo recebe \"Marcado pelas Palavras de Silêncio\" até a próxima rodada. O uso do dia vale para os dois.", manual: "qual habilidade o alvo não pode usar (o Mestre aplica)." })
    }
  });

  const chuteDoNascerDoSol = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-chute-do-nascer-do-sol", {
    name: "Chute do Nascer do Sol", type: "habilidade", img: "icons/equipment/head/glasses-sun-aviator.webp",
    system: {
      prioridadeIndicador: "PI",
      rankMax: 2,
      acoes: [{
        nome: "Chute do Nascer do Sol", custoEstamina: 2, alcance: "2m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true, usaPerguntaAtaqueNoTurno: true,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "2", ativo: true }],
        usaEmpurrar: true, empurrarMetros: "3", empurrarColisaoDano: "1d8", empurrarColisaoAmbos: true,
        condicoesAplicadas: [{ uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false, condicaoParaAtivar: "@atacouNesteTurno" }],
        danos: [{ formula: "3d10+@espirito", aplicarNoAlvo: true, porRank: [{ rank: 2, formula: "5d10+@espirito" }] }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque especial. Custo: 2 Estamina + 2 Energia. Dano: 3d10 + Espírito (5d10 no nível 18). O alvo é lançado 3m para trás; se colidir com uma parede ou personagem, ambos sofrem +1d8. Se já atacou neste turno, o alvo também fica Caído.", automatico: "dano pelo rank; empurrão de 3m com colisão (+1d8 em quem bateu e no que foi atingido); Caído se você já atacou no turno.", manual: "" })
    }
  });

  const tintaCelestial = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mistico-tinta-celestial", {
    name: "Tinta Celestial", type: "habilidade", img: "icons/magic/holy/angel-wings-gray.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{
        nome: "Tinta Celestial", custoEstamina: 2, alcance: "10m", modoAlvo: "selecionado", modoAlvoTravado: true,
        numeroAlvos: 2, usaPerguntaAtaqueNoTurno: true,
        usaEscolhaDeRecurso: true, escolhaDeRecursoTipo: "recursoCustom:energia", escolhaDeRecursoMinimo: 1,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "@quantidadeEscolhida", ativo: true }],
        condicoesAplicadas: [
          { uuid: uuidTintaCelestial, acumulos: 1, acumulosFormula: "@quantidadeEscolhida", ativo: true, soSeAcertar: false, perguntarParaEvitar: false },
          { uuid: uuidTintaCelestialDano, acumulos: 1, acumulosFormula: "@quantidadeEscolhida", ativo: true, soSeAcertar: false, perguntarParaEvitar: false, condicaoParaAtivar: "@atacouNesteTurno" }
        ]
      }],
      descricao: naurenMontarDescricao({ regra: "Alcance 10m, até 2 aliados. Custo: 2 Estamina + X Energia. Os aliados ganham bônus em testes de ataque igual a X, durante 1 rodada. Efeito Extra: se você já atacou um inimigo neste turno, os aliados também ganham bônus de dano igual a X.", automatico: "(\"Escolher Quantidade de Recurso\" + \"Custo de Recurso Próprio\"). (o número de acúmulos da Condição aplicada já é igual à Energia gasta). (\"Aplicar só se\").", manual: "" })
    }
  });

  return {
    canalizarEspirito: canalizarEspirito.uuid,
    golpeEspiritual: golpeEspiritual.uuid,
    restauracaoInterior: restauracaoInterior.uuid,
    caligrafiaEterea: caligrafiaEterea.uuid,
    prisaoDasBrumas: prisaoDasBrumas.uuid,
    maestriaInterior: maestriaInterior.uuid,
    sutraDasMilFormas: sutraDasMilFormas.uuid,
    chuteDoNascerDoSol: chuteDoNascerDoSol.uuid,
    tintaCelestial: tintaCelestial.uuid
  };
}

/** Semeia o item de Classe do Místico, com "Energia" declarada como recurso próprio (max = @espirito, começa em 0 - comportamento padrão de um recurso customizado novo). */
async function naurenSemearClasseMistico(pack, h, uuidDarPrioridade) {
  await naurenGarantirItemNoPack(pack, "classe-mistico", {
    name: "Místico", type: "classe", img: "icons/tools/scribal/ink-quill-red.webp",
    system: {
      identifier: "mistico",
      descricao: "<p>O Místico é o guerreiro-artista, que não começa com poder, mas o acumula em cada gesto até liberar golpes tão belos quanto devastadores. Luta como quem dança, escrevendo no ar caligrafias que curam, confundem e ferem.</p><p><b>Sendo um místico:</b> sua Energia (recurso próprio, veja a barra na ficha) começa em 0 todos os dias e sobe através de Canalizar o Espírito - diferente de Espírito/Mana, que começam cheios. Ao chegar ao máximo, permanece lá por apenas 1 minuto antes de começar a esvaziar naturalmente (acompanhe manualmente essa contagem, o sistema não drena a barra sozinho com o tempo).</p>",
      recursosDeclarados: [{
        id: "energia", nome: "Energia",
        maxFormula: "@espirito", icone: "fa-yin-yang", cor1: "#2a2a4a", cor2: "#8f7fd4"
      }],
      niveis: [
        { nivel: 1, itensConcedidos: [{ uuid: h.canalizarEspirito }, { uuid: h.golpeEspiritual }, { uuid: uuidDarPrioridade }], upgradesDeRank: [] },
        { nivel: 2, itensConcedidos: [{ uuid: h.restauracaoInterior }], upgradesDeRank: [] },
        { nivel: 3, itensConcedidos: [{ uuid: h.caligrafiaEterea }], upgradesDeRank: [] },
        { nivel: 4, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 7, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.golpeEspiritual, novoRank: 2 }] },
        { nivel: 8, itensConcedidos: [{ uuid: h.prisaoDasBrumas }], upgradesDeRank: [] },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 10, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.golpeEspiritual, novoRank: 3 }] },
        { nivel: 11, itensConcedidos: [{ uuid: h.maestriaInterior }], upgradesDeRank: [] },
        { nivel: 12, itensConcedidos: [{ uuid: h.sutraDasMilFormas }], upgradesDeRank: [] },
        { nivel: 13, itensConcedidos: [{ uuid: h.tintaCelestial }], upgradesDeRank: [] },
        { nivel: 14, itensConcedidos: [{ uuid: h.chuteDoNascerDoSol }], upgradesDeRank: [] },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.restauracaoInterior, novoRank: 2 }] },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.maestriaInterior, novoRank: 2 }] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.chuteDoNascerDoSol, novoRank: 2 }] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.restauracaoInterior, novoRank: 3 }] },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.maestriaInterior, novoRank: 3 }] }
      ]
    }
  });
}

/**
 * Semeia as Habilidades do Empíreo (Cap. IV). "Dualidade" (nível 1) foi
 * quase inteiramente automatizada: os dois contadores (Determinação e
 * Ofuscação) são Recursos Customizados da Classe com "Condição ao Atingir
 * o Máximo" apontando pras duas Condições de Profusão criadas aqui - e
 * a MOVIMENTAÇÃO desses contadores usa Gatilhos por Evento (inclusive
 * "Eu recebi Prioridade", que cobre exatamente a regra "sempre que...
 * recebe uma prioridade, acumula determinação").
 */
async function naurenSemearHabilidadesEmpireo(pack, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidAtordoado = await buscarCondicaoUuid("condicao-atordoado");
  const uuidProfusaoOusada = await buscarCondicaoUuid("condicao-profusao-ousada");
  const uuidProfusaoRetraida = await buscarCondicaoUuid("condicao-profusao-retraida");

  const dualidade = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-empireo-dualidade", {
    name: "Dualidade", type: "habilidade", img: "icons/magic/holy/yin-yang-balance-symbol.webp",
    system: {
      rankMax: 4,
      usaGatilhos: true,
      gatilhos: [
        { evento: "euAcerteiAtaque", recurso: "recursoCustom:determinacao", quantidade: "1", semEstadoNome: "Profusão", excetoComHabilidade: "Ambivalência, Elevar a Dualidade" },
        { evento: "recebeuPrioridade", recurso: "recursoCustom:determinacao", quantidade: "1", semEstadoNome: "Profusão", excetoComHabilidade: "Ambivalência, Elevar a Dualidade" },
        { evento: "euErreiAtaque", recurso: "recursoCustom:ofuscacao", quantidade: "1", semEstadoNome: "Profusão", excetoComHabilidade: "Ambivalência, Elevar a Dualidade" },
        { evento: "euSofriDano", recurso: "recursoCustom:ofuscacao", quantidade: "1", semEstadoNome: "Profusão", excetoComHabilidade: "Ambivalência, Elevar a Dualidade" }
      ],
      descricao: naurenMontarDescricao({ regra: "Passiva (1 cena). Acumula 1 de Determinação ao acertar um ataque ou receber Prioridade, e 1 de Ofuscação ao errar um ataque ou sofrer dano. Ao atingir 5 de um deles, entra em Profusão (Ousada ou Retraída) e para de acumular.", automatico: "os contadores sobem sozinhos; ao chegar a 5, a Profusão é aplicada; em Profusão, os contadores param (Ambivalência e Elevar a Dualidade liberam, cada uma a seu modo).", manual: "" })
    }
  });

  const impeto = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-empireo-impeto", {
    name: "Ímpeto", type: "habilidade", img: "icons/magic/life/heart-cross-strong-flame-blue.webp",
    system: {
      // "@rank" (usado direto nas fórmulas abaixo) não tem o fallback
      // seguro que "porRank" tem (que cai no valor BASE quando rankAtual
      // é 0) - precisa nascer em 1 pra "1 dado extra"/"+1 em Profusão"
      // valerem desde o nível 2, sem precisar ajustar manualmente. Seguro
      // com "upgradesDeRank" da Classe (nível 7 sobe pra 2 normalmente,
      // já que "1 >= 2" continua falso).
      rankAtual: 1, rankMax: 4,
      acoes: [{
        nome: "Ímpeto", custoEstamina: 1, custoMana: 1, ehAtaque: true, atributoAtaque: "poderAtaque",
        alcance: "1m", modoAlvo: "selecionado", modoAlvoTravado: true,
        // Escolhe arma+ataque equipados (mesmo sistema de Investida/
        // Superioridade, Guerreiro) - custo desta Habilidade some com o
        // custo real do ataque escolhido (ex: Ataque Pesado = +1 Est).
        // Ataque Especial: usa o dano da arma + o do Ímpeto. Em Nauren os
        // tipos de ataque (básico, pesado, especial) não se misturam, então
        // só o golpe básico da arma é oferecido (confirmado 15/10/2026).
        usaArmaEscolhida: true, usaArmaEscolhidaSomaCusto: false, armaEscolhidaQualAtaque: "basico", armaEscolhidaTipos: ["Leve", "Média", "Pesada", "Alcance"],
        // "+1 dado de dano extra" (manual), do MESMO tamanho da arma -
        // "@rank" faz subir pra 2 dados no rank 2 (nível 7), 3 no rank 3
        // (nível 12), 4 no rank 4 (nível 17).
        armaEscolhidaDadoExtraFormula: "@rank",
        // Bônus de Profusão Ousada (+1 dano, escalando +1 nos ranks 2/3/4) -
        // detecta sozinho se a Condição está ativa, sem precisar escolher
        // manualmente qual Profusão está valendo.
        armaEscolhidaBonusExtraFormula: "@euTenhoCondicao*@rank",
        // Bônus de Profusão Retraída (+1m de alcance, mesma escala) -
        // soma por cima do Alcance base (1m) através do campo dedicado
        // (não dá pra embutir no "Alcance" comum, que só lê o 1º número).
        alcanceBonusExtraFormula: "@euTenhoCondicao2*@rank",
        usaCondicaoPropria: true, condicaoPropriaUuid: uuidProfusaoOusada, condicaoPropriaAcumulosMin: 1,
        condicaoPropriaUuid2: uuidProfusaoRetraida, condicaoPropriaAcumulosMin2: 1,
        concessaoAoAtacante: [
          { recurso: "recursoCustom:determinacao", quandoAplicar: "acertar", quantidade: "2", ativo: true },
          { recurso: "recursoCustom:ofuscacao", quandoAplicar: "errar", quantidade: "2", ativo: true }
        ]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial com arma corpo a corpo (P/I). Custo: 1 Estamina + 1 Mana. O ataque causa +1 dado de dano da arma. Em um acerto, você ganha +2 de Determinação; em um erro, +2 de Ofuscação. Em Profusão Ousada, +1 de dano; em Profusão Retraída, +1m de alcance. Os efeitos aumentam em 1 nos níveis 7, 12 e 17: +2/+3/+4 dados, +2/+3/+4 de dano na Ousada e 2/3/4m a mais de alcance na Retraída (a Determinação e a Ofuscação não).", automatico: "escolha a arma na hora: o Ímpeto usa o dano dela + o dado extra (Ataque Especial não se mistura com Ataque Pesado); o dado extra, o bônus da Profusão e os pontos aparecem no card.", manual: "" })
    }
  });

  const presenca = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-empireo-presenca", {
    name: "Presença", type: "habilidade", img: "icons/magic/life/heart-cross-strong-purple-orange.webp",
    system: {
      // "rankAtual: 1" (mesmo motivo de Ímpeto acima) - "emanacaoRaioPorRank"
      // usa "porRank" (com fallback seguro pro raio BASE mesmo em rankAtual
      // 0), mas mantido explícito por clareza/consistência.
      rankAtual: 1, rankMax: 4,
      // "ativo: true" (padrão) - agora seguro: o bônus de ataque (sempre
      // disponível em combate, não depende de Profusão nenhuma) e o
      // dreno de Estamina (só em Profusão Retraída, via
      // "emanacaoAtivaSePorCondicaoUuid" abaixo) são controlados
      // SEPARADAMENTE, sem precisar ligar/desligar a Habilidade inteira
      // manualmente ao entrar/sair de Profusão.
      usaEmanacao: true, emanacaoEvento: "inicioRodada", emanacaoDisposicao: "todos",
      emanacaoRaio: "2",
      // Bug real corrigido: o manual/planejamento original media 2m
      // subindo pra 4m nos ranks 2/3/4 - a versão certa é 2m (rank 1),
      // 3m (rank 2/nível 8), 4m (rank 3/nível 13), 5m (rank 4/nível 18).
      emanacaoRaioPorRank: [{ rank: 2, valor: "3" }, { rank: 3, valor: "4" }, { rank: 4, valor: "5" }],
      emanacaoEfeito: "estamina", emanacaoQuantidade: "1d4",
      // Dreno de Estamina só dispara quando VOCÊ tiver Profusão Retraída
      // ativa - liga/desliga sozinho, sem precisar mexer no "Ativo" da
      // Habilidade manualmente.
      emanacaoAtivaSePorCondicaoUuid: uuidProfusaoRetraida,
      // Bônus de Teste em Área, 1x por turno (ver NaurenHabilidadeData >
      // concedeBonusTesteArea) - oferecido no popup de confirmação de
      // QUALQUER ataque (seu ou de um aliado) dentro do raio acima,
      // detectando sozinho o estado de Profusão do DONO (você).
      concedeBonusTesteArea: true,
      concedeBonusTesteAreaDado: "1d4",
      concedeBonusTesteAreaDadoCondicaoUuid: uuidProfusaoOusada,
      concedeBonusTesteAreaDadoAlternativo: "1d6",
      // Em Profusão Retraída, o bônus de ataque para de ser oferecido
      // (vira o dreno de Estamina configurado acima, em vez disso).
      concedeBonusTesteAreaBloqueadaPorCondicaoUuid: uuidProfusaoRetraida,
      descricao: naurenMontarDescricao({ regra: "Passiva. Uma presença surge até 2m ao seu redor (3m no nível 8, 4m no 13, 5m no 18). Você e aliados dentro dela podem somar 1d4 (1d6 em Profusão Ousada) a um teste de ataque, 1x por turno. Em Profusão Retraída, quem começa a rodada na área (menos você) perde 1d4 de Estamina e não recebe o bônus.", automatico: "no popup de ataque aparece \"Adicionar bônus de Presença\" para quem está na área; o efeito da Retraída é aplicado no início da rodada.", manual: "" })
    }
  });

  const fadiga = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-empireo-fadiga", {
    name: "Fadiga", type: "habilidade", img: "icons/magic/life/heart-cross-strong-green.webp",
    system: {
      rankMax: 4,
      acoes: [{
        nome: "Fadiga", custoEstamina: 2, custoMana: 2, ehAtaque: true, atributoAtaque: "poderAtaque",
        // Bug real corrigido: esta Ação nunca teve um bloco de "danos"
        // configurado (mesmo o manual dizendo "ataca com a arma corpo-
        // a-corpo") - agora usa arma+ataque equipados (mesmo sistema de
        // Investida/Superioridade, Guerreiro), herdando o dano REAL da
        // arma escolhida em vez de nenhum dano nenhum. Manual: "Alcance:
        // alcance de seu ataque com arma" - herda o alcance real da arma
        // escolhida (diferente de Ímpeto, que é corpo-a-corpo fixo).
        usaArmaEscolhida: true, usaArmaEscolhidaSomaCusto: false, usaArmaEscolhidaHerdarAlcance: true, armaEscolhidaQualAtaque: "basico", armaEscolhidaTipos: ["Leve", "Média", "Pesada", "Alcance"],
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena",
        usosMaxPorNivel: [{ nivel: 4, valor: 1 }, { nivel: 9, valor: 2 }, { nivel: 14, valor: 3 }, { nivel: 19, valor: 4 }],
        // Profusão Ousada: +1 uso adicional durante o combate - some em
        // usosMax/usosAtual só enquanto a Condição estiver ativa, sem
        // "vazar" pro contador persistente ao sair dela.
        usosMaxBonusCondicaoUuid: uuidProfusaoOusada, usosMaxBonusQuantidade: "1",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{
          uuid: uuidAtordoado, acumulos: 1, ativo: true, soSeAcertar: true,
          perguntarParaEvitar: true, custoParaEvitarRecurso: "estresse",
          // Profusão Retraída: custo pra resistir sobe de 1 pra 2 -
          // "@euTenhoCondicao" resolvido ANTES da rolagem (ver bloco
          // dedicado em _executarAcao), detecta sozinho sem precisar
          // trocar nada manualmente no popup.
          custoParaEvitarQuantidade: "1+@euTenhoCondicao",
          duracaoExtraPorCrescimento: "1" // 0.109.12 (livro: "atordoado por uma rodada")
        }],
        usaCondicaoPropria: true, condicaoPropriaUuid: uuidProfusaoRetraida, condicaoPropriaAcumulosMin: 1
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial com arma corpo a corpo (P/I). Custo: 2 Estamina + 2 Mana. Alcance da sua arma. Em um acerto, o alvo fica Atordoado por 1 rodada, a menos que sofra 1 de Estresse. 1 uso por combate (2 no nível 9, 3 no 14, 4 no 19). Em Profusão Ousada, +1 uso no combate; em Profusão Retraída, resistir custa 2 de Estresse.", automatico: "escolha a arma na hora: a Fadiga usa o dano dela (Ataque Especial não se mistura com Ataque Pesado); em um acerto, o alvo escolhe entre ficar Atordoado ou receber o Estresse; os usos aparecem no card.", manual: "" })
    }
  });

  const comocao = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-empireo-comocao", {
    name: "Comoção", type: "habilidade", img: "icons/magic/life/heart-red-blue.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 3,
      acoes: [{ nome: "Comoção", subirIniciativa: true, custoEstamina: 2, custoMana: 2, alcance: "9m", modoAlvo: "nenhum" }],
      descricao: naurenMontarDescricao({ regra: "Eleva seu carisma, contagiando os aliados. Custo: 2 Estamina + 2 Mana. Até 2 aliados sobem 1 casa na Ordem de Combate (3 no nível 15, 4 no nível 20).", automatico: "marque os aliados e use: cada um sobe 1 casa na iniciativa (o card mostra quem subiu); só os primeiros 2/3/4 pelo seu nível.", manual: "" })
    }
  });

  return {
    dualidade: dualidade.uuid,
    impeto: impeto.uuid,
    presenca: presenca.uuid,
    fadiga: fadiga.uuid,
    comocao: comocao.uuid
  };
}

/** Semeia o item de Classe do Empíreo, com Determinação/Ofuscação declarados como recursos, cada um aplicando a Profusão correspondente ao atingir o teto de 5. */
async function naurenSemearClasseEmpireo(pack, h, uuidDarPrioridade, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidProfusaoOusada = await buscarCondicaoUuid("condicao-profusao-ousada");
  const uuidProfusaoRetraida = await buscarCondicaoUuid("condicao-profusao-retraida");
  // As Profusões seguem o rank da Dualidade (+1 a +4 nos níveis 1/6/11/16).
  for (const u of [uuidProfusaoOusada, uuidProfusaoRetraida, await buscarCondicaoUuid("condicao-profusao-ousada-elevada"), await buscarCondicaoUuid("condicao-profusao-retraida-elevada")]) {
    const cond = u ? await fromUuid(u).catch(() => null) : null;
    if (cond && h.dualidade && cond.system.rankVemDeItemUuid !== h.dualidade) await cond.update({ "system.rankVemDeItemUuid": h.dualidade }).catch(() => {});
  }

  await naurenGarantirItemNoPack(pack, "classe-empireo", {
    name: "Empíreo", type: "classe", img: "icons/magic/holy/barrier-shield-winged-cross.webp",
    system: {
      identifier: "empireo",
      descricao: "<p>Carregar o peso das emoções pode ser um fardo pra uns, mas pra um Empíreo é o que o torna forte. A Determinação o torna mais forte e radiante; a Ofuscação o torna retraído, mágico e ágil.</p>",
      recursosDeclarados: [
        { id: "determinacao", nome: "Determinação", maxFormula: "5", icone: "fa-sun", cor1: "#4a3a1a", cor2: "#e8b84b", condicaoAoAtingirMax: uuidProfusaoOusada, travaRecursoId: "ofuscacao", resetarNoEscopo: "combate" },
        { id: "ofuscacao", nome: "Ofuscação", maxFormula: "5", icone: "fa-moon", cor1: "#1a2a4a", cor2: "#6f8fd4", condicaoAoAtingirMax: uuidProfusaoRetraida, travaRecursoId: "determinacao", resetarNoEscopo: "combate" }
      ],
      niveis: [
        { nivel: 1, itensConcedidos: [{ uuid: h.dualidade }, { uuid: uuidDarPrioridade }], upgradesDeRank: [] },
        { nivel: 2, itensConcedidos: [{ uuid: h.impeto }], upgradesDeRank: [] },
        { nivel: 3, itensConcedidos: [{ uuid: h.presenca }], upgradesDeRank: [] },
        { nivel: 4, itensConcedidos: [{ uuid: h.fadiga }], upgradesDeRank: [] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.dualidade, novoRank: 2 }] },
        { nivel: 7, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.impeto, novoRank: 2 }] },
        { nivel: 8, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.presenca, novoRank: 2 }] },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.fadiga, novoRank: 2 }] },
        { nivel: 10, itensConcedidos: [{ uuid: h.comocao }], upgradesDeRank: [] },
        { nivel: 11, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.dualidade, novoRank: 3 }] },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.impeto, novoRank: 3 }] },
        { nivel: 13, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.presenca, novoRank: 3 }] },
        { nivel: 14, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.fadiga, novoRank: 3 }] },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.comocao, novoRank: 2 }] },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.dualidade, novoRank: 4 }] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.impeto, novoRank: 4 }] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.presenca, novoRank: 4 }] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.fadiga, novoRank: 4 }] },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.comocao, novoRank: 3 }] }
      ]
    }
  });
}

/**
 * Semeia as Habilidades do Caçador (Cap. IV). "Armadilha de Caça" integra
 * direto com "Preso" (já semeada no Cap. V) e usa Template de área, igual
 * as Magias de área do Mago. "Marca do Caçador" usa a mesma lógica de
 * "Estudado" (Ladino): uma Condição marcadora simples no ALVO, que o
 * Caçador referencia via "Verificar Condição no Alvo" nas próprias Ações
 * de arma pra automatizar a opção "Tiro Letal" (a única das 3 opções que
 * é puramente uma fórmula de dano, as outras duas ficam anotadas).
 */
/**
 * Semeia 2 variantes de arma com "Disparo Carregado" (Caçador) já
 * embutido pro Ataque Pesado dela empurrar o alvo. Não é mais concedida
 * automaticamente no nível 4 (Disparo Carregado agora escala o dado de
 * QUALQUER arma equipada sozinho, ver usaArmaEscolhidaEscalarDado) - só
 * segue existindo no compêndio porque "Rastro do Vendaval" (Subclasse
 * Batedor) precisa de um item concreto pra "apenasUpgrade" apontar; o
 * jogador que investir nessa Subclasse adiciona esta arma manualmente
 * na ficha se quiser usá-la.
 */
async function naurenSemearArmasDisparoCarregado(pack) {
  const distancia = await naurenGarantirItemNoPack(pack, "arma-cacador-distancia-disparo-carregado", {
    name: "Arma à Distância (Disparo Carregado)", type: "arma", img: "icons/weapons/ammunition/arrow-simple-grey.webp",
    system: {
      // Bug real corrigido: o "porRank" do Ataque Pesado escalava o
      // dado por conta própria - com Disparo Carregado (a Habilidade)
      // já escalando o dado de QUALQUER arma escolhida via seu
      // próprio rank, usar esta arma junto causaria ESCALONAMENTO
      // DUPLO (a arma escala o próprio, e a Habilidade escala de novo
      // por cima). Removido - esta arma agora só existe pra "Rastro
      // do Vendaval" ter um item pra modificar, sem escala própria.
      descricao: "<p>Arma antiga, mantida só para fichas que já a tinham. <b>Não é mais necessária:</b> use qualquer arma à distância com a Habilidade <b>Disparo Carregado</b>, que pede a arma na hora. O <b>Rastro do Vendaval</b> (Subclasse Batedor) agora modifica a própria Habilidade Disparo Carregado.</p>",
      acoes: [
        {
          nome: "Ataque Básico", custoEstamina: 1, alcance: "9m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }]
        },
        {
          nome: "Ataque Pesado", custoEstamina: 2, alcance: "9m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "2d8+2*@poderAtaque", aplicarNoAlvo: true }],
          // "usaEmpurrar" começa DESLIGADO - "Rastro do Vendaval"
          // (Caçador - Subclasse Batedor) liga isso via campoCustomizado.
          // "empurrarMetros" já vem preenchido, mas não tem efeito nenhum
          // enquanto "usaEmpurrar" continuar false.
          usaEmpurrar: false, empurrarMetros: "1"
        }
      ]
    }
  });
  return { distancia: distancia.uuid };
}
/**
 * Semeia ARMAS-MODELO pras Habilidades de Subclasse que afetam "qualquer
 * arma" - casos que não dá pra automatizar de forma centralizada (o
 * sistema não tem um gancho de "todo ataque pesado que eu fizer"), mas
 * que ficam prontos se o efeito já vier embutido numa arma.
 *
 * A ideia: o jogador arrasta a arma-modelo pra ficha, e ela já vem com o
 * efeito da Subclasse configurado. Se ele usa uma arma diferente, copia a
 * configuração pra dela (as descrições explicam exatamente o que copiar).
 * Mesmo padrão de "Arma à Distância (Disparo Carregado)" (Caçador).
 */
async function naurenSemearArmasModeloSubclasse(pack, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidFragmentado = await buscarCondicaoUuid("condicao-fragmentado");
  const uuidSangramento = await buscarCondicaoUuid("condicao-sangramento");
  const uuidEstudado = await buscarCondicaoUuid("condicao-estudado");

  // GUERREIRO (Berserker) - Golpe Decisivo: ataques pesados/especiais
  // causam Fragmentado.
  const armaGolpeDecisivo = await naurenGarantirItemNoPack(pack, "arma-modelo-golpe-decisivo", {
    name: "Arma Pesada (Golpe Decisivo)", type: "arma", img: "icons/weapons/ammunition/ammo-round-heavy.webp",
    system: {
      rankMax: 3,
      descricao: "<p>Arma antiga, mantida só para fichas que já a tinham. <b>Não é mais necessária:</b> o Golpe Decisivo agora vale com qualquer arma (Ataque Pesado ou habilidade de ataque).</p>",
      acoes: [
        {
          nome: "Ataque Básico", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d10+@poderAtaque", aplicarNoAlvo: true }]
        },
        {
          nome: "Ataque Pesado (causa Fragmentado)", custoEstamina: 3, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "2d10+2*@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{
            uuid: uuidFragmentado, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false,
            acumulosPorRank: [{ rank: 2, acumulos: 2 }, { rank: 3, acumulos: 3 }]
          }]
        }
      ]
    }
  });

  // LADINO (Ardiloso) - Técnica Suja (Sangramento em acertos) +
  // Lâmina Corrupta (dano máximo). O dano máximo vira uma fórmula fixa
  // no topo do dado (1d4 -> 4), que é exatamente "sempre o máximo".
  const armaTecnicaSuja = await naurenGarantirItemNoPack(pack, "arma-modelo-tecnica-suja", {
    name: "Arma Leve (Técnica Suja)", type: "arma", img: "icons/weapons/swords/sword-guard-worn-brown.webp",
    system: {
      descricao: "<p><b>Arma-modelo do Ladino (Ardiloso) — Técnica Suja.</b> Variante de Arma Leve que já aplica Sangramento em cada acerto.</p><p><b>Usa outra arma leve?</b> Copie pra ela: em Condições Aplicadas do Ataque Básico, adicione \"Sangramento\" com \"Só se acertar\" ligado.</p><p><b>Também tem Lâmina Corrupta?</b> Use a arma-modelo \"Arma Leve (Técnica Suja + Lâmina Corrupta)\" em vez desta - lá o dado já vem fixado no valor máximo.</p>",
      acoes: [{
        nome: "Ataque Básico", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "1d4+@poderAtaque", aplicarNoAlvo: true }],
        condicoesAplicadas: [{ uuid: uuidSangramento, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
      }]
    }
  });
  const armaLaminaCorrupta = await naurenGarantirItemNoPack(pack, "arma-modelo-lamina-corrupta", {
    name: "Arma Leve (Técnica Suja + Lâmina Corrupta)", type: "arma", img: "icons/weapons/swords/sword-guard-brass-worn.webp",
    system: {
      descricao: "<p><b>Arma-modelo do Ladino (Ardiloso) — Técnica Suja + Lâmina Corrupta.</b> Aplica Sangramento em cada acerto E já vem com o dado de dano FIXADO no valor máximo (1d4 vira 4 fixo), que é exatamente o que \"causam dano máximo\" significa - sem precisar rolar e trocar o resultado à mão.</p><p><b>Usa outra arma leve?</b> Copie pra ela: troque a fórmula de dano do dado pelo valor máximo dele (1d4→4, 1d6→6) e adicione \"Sangramento\" em Condições Aplicadas com \"Só se acertar\".</p>",
      acoes: [{
        nome: "Ataque Básico (dano máximo)", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "4+@poderAtaque", aplicarNoAlvo: true }],
        condicoesAplicadas: [{ uuid: uuidSangramento, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
      }]
    }
  });

  // LADINO (Oportunista) - Marcar o Alvo: +1 dado de dano por acúmulo de
  // Estudado no alvo. Usa "Verificar Condição no Alvo" + @alvoAcumulos.
  const armaMarcarOAlvo = await naurenGarantirItemNoPack(pack, "arma-modelo-marcar-o-alvo", {
    name: "Arma (Marcar o Alvo)", type: "arma", img: "icons/weapons/swords/sword-ringed-engraved.webp",
    system: {
      descricao: "<p><b>Arma-modelo do Ladino (Oportunista) — Marcar o Alvo.</b> Já vem com \"Verificar Condição no Alvo\" apontando pra \"Estudado\" e a fórmula de dano escalando sozinha: +1d6 por acúmulo que o alvo tiver (ou seja, por informação que você adquiriu com Análise Paciente).</p><p><b>Usa outra arma?</b> Copie pra ela: ligue \"Verificar Condição no Alvo\" → \"Estudado\" e acrescente <b>+(@alvoAcumulos)d6</b> na fórmula de dano (troque o d6 pelo dado da sua arma).</p>",
      acoes: [{
        nome: "Ataque Básico (escala com Estudado)", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCondicaoAlvo: true, condicaoAlvoUuid: uuidEstudado,
        danos: [{ formula: "1d6+@poderAtaque+(@alvoAcumulos)d6", aplicarNoAlvo: true }]
      }]
    }
  });

  // SACERDOTE (Herege da Luz) - Fogo Divino: +1 dado de dano extra na 1ª
  // rodada, escalando por rank. Vale pras armas dos ALIADOS também.
  const armaFogoDivino = await naurenGarantirItemNoPack(pack, "arma-modelo-fogo-divino", {
    name: "[Fora de uso] Arma Incendiada (Fogo Divino)", type: "arma", img: "icons/weapons/swords/sword-gold-holy.webp",
    system: {
      rankMax: 3,
      descricao: "<p><b>Fora de uso.</b> O Fogo Divino agora dá a Condição <b>Arma Divina</b> a quem recebe a magia (+1 dado da arma e crítico 1 mais fácil por 1 rodada), em qualquer arma. Não é preciso trocar de arma.</p>",
      acoes: [{
        nome: "Ataque Básico (1ª rodada, incendiado)", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{
          formula: "1d6+@poderAtaque+1d6", aplicarNoAlvo: true,
          porRank: [{ rank: 2, formula: "1d6+@poderAtaque+2d6" }, { rank: 3, formula: "1d6+@poderAtaque+3d6" }]
        }]
      }]
    }
  });

  return {
    golpeDecisivo: armaGolpeDecisivo.uuid,
    tecnicaSuja: armaTecnicaSuja.uuid,
    laminaCorrupta: armaLaminaCorrupta.uuid,
    marcarOAlvo: armaMarcarOAlvo.uuid,
    fogoDivino: armaFogoDivino.uuid
  };
}


async function naurenSemearHabilidadesCacador(pack, packCondicoes, packEfeitos) {
  const packArmasR = game.packs.find(pk => pk.metadata.label === "Nauren - Armas");
  const uuidRemedioItem = packArmasR ? await naurenUuidPorSeed(packArmasR, "consumivel-remedio-do-cacador") : "";
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidPreso = await buscarCondicaoUuid("condicao-preso");
  const uuidMarcado = await buscarCondicaoUuid("condicao-marcado-pelo-cacador");

  const efeitoFocoMortal = await naurenGarantirItemNoPack(packEfeitos, "efeito-cacador-foco-mortal", {
    name: "Foco Mortal (Marca do Caçador)", type: "efeito", img: "icons/skills/ranged/target-bullseye-arrow-white.webp",
    system: {
      ativo: false,
      bonusCondicionalAoAlvo: [{ ativo: true, condicaoUuid: uuidMarcado, campo: "alcance", valor: "2+@rank", filtroAtaque: "distancia" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Marca do Caçador. +2 metros no alcance dos seus ataques à distância contra o alvo marcado (+1 nos níveis 6, 9, 12, 15 e 18, até +7).", automatico: "liga ao escolher Foco Mortal na Marca do Caçador; o alcance extra só vale em ataques à distância contra o marcado. Marcar outro alvo ou escolher outro benefício desliga este.", manual: "" })
    }
  });
  const efeitoTiroLetal = await naurenGarantirItemNoPack(packEfeitos, "efeito-cacador-tiro-letal", {
    name: "Tiro Letal (Marca do Caçador)", type: "efeito", img: "icons/skills/ranged/target-bullseye-arrow-blue.webp",
    system: {
      ativo: false,
      bonusCondicionalAoAlvo: [{ ativo: true, condicaoUuid: uuidMarcado, campo: "dano", valor: "@rank", filtroAtaque: "arma" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Marca do Caçador. +2 no dano causado com armas contra o alvo marcado (+1 nos níveis 6, 9, 12, 15 e 18, até +7).", automatico: "liga ao escolher Tiro Letal na Marca do Caçador; o dano extra entra nos ataques com arma (incluindo habilidades em que se escolhe a arma) contra o marcado. Marcar outro alvo ou escolher outro benefício desliga este.", manual: "" })
    }
  });
  const efeitoReflexosDeCaca = await naurenGarantirItemNoPack(packEfeitos, "efeito-cacador-reflexos-de-caca", {
    name: "Reflexos de Caça (Marca do Caçador)", type: "efeito", img: "icons/skills/ranged/target-bullseye-arrow-glowing.webp",
    system: {
      ativo: false,
      // Bônus Condicional ao Alvo, campo "bloqueio"/"esquiva" - o
      // INVERSO do caso normal (que verifica se EU acertei um alvo com
      // a Condição): aqui verifica se QUEM ESTÁ ME ATACANDO tem a
      // Condição "Marcado pelo Caçador" aplicada por MIM especificamente
      // (ver NaurenAlvoHelper#_bonusDefesaContraAtacante) - já
      // automatizado.
      bonusCondicionalAoAlvo: [
        { ativo: true, condicaoUuid: uuidMarcado, campo: "bloqueio", valor: "@rank" },
        { ativo: true, condicaoUuid: uuidMarcado, campo: "esquiva", valor: "@rank" }
      ],
      descricao: naurenMontarDescricao({ regra: "Origem: Marca do Caçador. +2 em Bloqueio e Esquiva contra os ataques do alvo marcado (+1 nos níveis 6, 9, 12, 15 e 18, até +7).", automatico: "liga ao escolher Reflexos de Caça na Marca do Caçador; o bônus aparece na janela de reação quando o marcado ataca você. Marcar outro alvo ou escolher outro benefício desliga este.", manual: "" })
    }
  });
  const uuidEfeitoFocoMortal = efeitoFocoMortal.uuid;
  const uuidEfeitoTiroLetal = efeitoTiroLetal.uuid;
  const uuidEfeitoReflexosDeCaca = efeitoReflexosDeCaca.uuid;

  const marcaDoCacador = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-cacador-marca-do-cacador", {
    name: "Marca do Caçador", type: "habilidade", img: "icons/skills/ranged/target-bullseye-arrow-yellow.webp",
    system: {
      efeitosEmAtaques: [
        { ativo: true, tipoAtaque: "qualquer", tipoArma: "Distância", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, alvoMarcadoPorMimNome: "Marcado pelo Caçador", soComBeneficioMarca: "focoMortal", alcanceExtra: "1+@rank" }, // livro 0.9: +2 … +7
        { ativo: true, tipoAtaque: "comArma", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, alvoMarcadoPorMimNome: "Marcado pelo Caçador", soComBeneficioMarca: "tiroLetal", danoExtraFixoPor: "rank", danoExtraFixoValor: "1", danoExtraFixoSoma: "1" }
      ],
      prioridadeIndicador: "PA",
      rankMax: 6,
      acoes: [{
        nome: "Marcar", custoEstamina: 1, alcance: "visão", modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{ uuid: uuidMarcado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }],
        // Escolher Efeito ao Usar: um popup pergunta qual dos 3
        // benefícios ativar, e ativa/desativa os Efeitos concedidos
        // acima automaticamente - nunca mais de um ativo ao mesmo
        // tempo, sem precisar de 3 Ações separadas nem o jogador
        // lembrar de desativar o antigo manualmente.
        escolherBeneficioMarca: true
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/A). Custo: 1 Estamina. Duração: 1 cena. Você pode marcar um inimigo que você possa ver. Enquanto ele estiver marcado, você recebe um dos seguintes benefícios contra ele: Foco Mortal (aumenta em +2 metros o alcance de seus ataques à distância), Tiro Letal (+2 no dano causado contra o alvo com armas) ou Reflexos de Caça (+2 em Bloqueio e Esquiva contra os ataques desse alvo). Marcar outro alvo encerra os benefícios contra o anterior. Em níveis mais altos, os bônus aumentam em 1 nos níveis 6, 9, 12, 15 e 18, totalizando +7.", automatico: "a marca aparece no alvo como \"Marcado pelo Caçador (por Você)\", uma por Caçador; ao marcar, você escolhe o benefício (o botão mostra o valor atual), e ele vale só contra esse alvo: +2 no nível 1, +3 no 6, +4 no 9, +5 no 12, +6 no 15 e +7 no 18, igual nos três benefícios (metros a mais no alcance à distância, dano com armas, ou Bloqueio e Esquiva contra ele); o painel \"Marcas\" (aba Características) mostra quem você marcou, com o benefício, e permite trocar o benefício ou remover a marca.", manual: "" })
    }
  });

  const armadilhaDeCaca = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-cacador-armadilha-de-caca", {
    name: "Armadilha de Caça", type: "habilidade", img: "icons/magic/nature/trap-spikes-thorns-green.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 4,
      acoes: [{
        nome: "Armadilha de Caça", custoEstamina: 1, alcance: "1m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 1, modoAlvo: "nenhum",
        usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0", templatePersistenteAoEntrar: true, templatePersistenteIgnorarConjurador: true,
        // 0.109.6 (pedido do Mestre): só inimigos disparam a armadilha - aliados passam por cima sem dano nem Preso.
        templatePersistenteDisposicao: "inimigos", templatePersistenteEfeito: "dano", templatePersistenteQuantidade: "1d6",
        templatePersistenteCondicaoUuid: uuidPreso, templatePersistenteCondicaoAcumulos: "1",
        // Remover ao Ativar (ver campoAcao) - a armadilha "estoura" e
        // desaparece do mapa na primeira vez que QUALQUER UM pisar
        // nela, em vez de continuar ali esperando o próximo alvo -
        // comportamento clássico de armadilha física consumida.
        templatePersistenteRemoverAoAtivar: true,
        // Número Máximo de Áreas Simultâneas (ver campoAcao) - "@rank"
        // já dá 1/2/3/4 nos ranks 1 a 4, batendo exatamente com "1
        // simultânea no rank 1, subindo pra 4 no rank 4 (nível 13)".
        // Colocar uma 5ª armadilha (ou uma além do rank atual) apaga a
        // mais antiga automaticamente - já automatizado.
        templatePersistenteLimiteSimultaneas: "@rank"
      }],
      descricao: naurenMontarDescricao({ regra: "Cria uma armadilha num espaço desocupado (raio 1m). Inimigos que entrarem ou se moverem na área sofrem 1d6 de dano e ficam Presos (aliados passam sem disparar). Armadilhas ativas ao mesmo tempo: 1 (rank 1), +1 nos níveis 7, 10 e 13.", automatico: "área no mapa a até 1m; quem já estava dentro ao montar só ativa se se mover nela; ao ativar (dano + Preso), a área some, mas a armadilha continua ativa enquanto o alvo estiver Preso e ocupa uma vaga do limite. Montar além do limite apaga a armadilha ainda não disparada mais antiga; se todas as vagas estão com alguém Preso, não dá para montar outra (aviso, sem gastar nada).", manual: "desarmar uma armadilha não disparada: apague a área no mapa." })
    }
  });

  const remediosDoCacador = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-cacador-remedios-do-cacador", {
    name: "Remédios do Caçador", type: "habilidade", img: "icons/skills/ranged/arrow-gem-flying-poisoned-green.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{
        nome: "Remédios do Caçador", custoEstamina: 1, alcance: "1m", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena",
        usosMaxPorNivel: [{ nivel: 3, valor: 1 }, { nivel: 8, valor: 2 }, { nivel: 16, valor: 3 }],
        modoAlvo: "nenhum", usaConjurarConsumivel: true, consumivelCriadoModeloUuid: uuidRemedioItem ?? "", consumivelCriadoQuantidade: 1, consumivelCriadoCuraFormula: "1d6"
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa. Custo: 1 Estamina. Alcance: 1m. Uso: 1 vez por cena (2 no nível 8, 3 no nível 16). Você aprende a preparar ungüentos e bandagens com ervas e recursos básicos para curar a si mesmo ou um aliado ao consumi-lo, recuperando 1d6 PV.", automatico: "cada uso cria 1 “Remédio do Caçador” no seu inventário (empilha); quem o usar (você ou um aliado, marcado a até 1m) recupera 1d6 PV, ou 6 com a Receita Antiga; o remédio pode ser entregue a outro personagem.", manual: "" })
    }
  });

  const disparoCarregado = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-cacador-disparo-carregado", {
    name: "Disparo Carregado", type: "habilidade", img: "icons/skills/movement/arrow-upward-white.webp",
    system: {
      rankMax: 3,
      // Passiva (livro): vale em todo Ataque Pesado com arma à distância ou de alcance.
      acoes: [],
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "pesado", tipoArma: "Distância,Alcance", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", escalarDadoCasas: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Ao usar Ataque Pesado com armas à distância ou armas de alcance, escale o dado de dano da arma em uma casa (2d6 vira 2d8). No nível 14, duas casas (2d6 vira 2d10); no nível 19, três casas (2d6 vira 2d12).", automatico: "Passiva: em todo Ataque Pesado com arma à distância (Arco, Besta...) ou de alcance (Lança), o dado de dano da arma sobe as casas do seu nível (d4→d6→d8→d10→d12, nunca passa de d12); o card mostra a linha \"Disparo Carregado\" e o dado novo.", manual: "" })
    }
  });

  const tiroMortal = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-cacador-tiro-mortal", {
    name: "Tiro Mortal", type: "habilidade", img: "icons/magic/lightning/strike-arrow-spear-red.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", morteInstantanea20: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao acertar um 20 natural num ataque contra um alvo com menos Vida atual que a sua, ele morre instantaneamente. O limiar aumenta em +10 (sua Vida atual +10) no nível 17 e mais +10 (total +20) no nível 20.", automatico: "em todo ataque seu: se o d20 for 20 natural e o alvo acertado tiver menos Vida que a sua (+10 no nível 17, +20 no 20), a Vida dele vai a 0 e a linha dele diz \"Tiro Mortal\".", manual: "" })
    }
  });

  // Livro 0.9 (0.119) - Espírito do Caçador (nível 1): reserva declarada (máximo = Espírito, volta ao meditar 1 h).
  // Os três aspectos são oferecidos quando o gatilho de cada um acontece (decisão do Gustavo).
  const espiritoDoCacador = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-cacador-espirito-do-cacador", {
    name: "Espírito do Caçador", type: "habilidade", img: "icons/creatures/abilities/paw-print-orange.webp",
    system: {
      recursosDeclarados: [{ id: "espiritodocacador", nome: "Espírito do Caçador", maxFormula: "@espirito", icone: "fa-paw", cor1: "#2b2014", cor2: "#d98b3a", nasceCheio: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva, nível 1. Todo o seu meta atributo de Espírito é convertido em Espírito do Caçador. Você possui uma quantidade de pontos de Espírito do Caçador igual ao seu meta atributo de Espírito e recupera todos eles após meditar por 1 hora. Ao iniciar uma cena de combate, você pode gastar pontos de Espírito do Caçador para assumir um aspecto de predação: <b>Aspecto do Mantis</b> (quando um aliado realizar um ataque durante o turno dele, você pode gastar 3 pontos para realizar um ataque simultaneamente; o alvo recebe apenas 1 Prioridade e pode utilizá-la para responder a apenas um dos dois ataques), <b>Aspecto do Tubarão</b> (antes de realizar um teste de ataque, você pode gastar 1 ponto para que, em caso de acerto, aplique 1 acúmulo de Sangramento ao alvo) ou <b>Aspecto da Harpia</b> (antes de realizar um teste de ataque, você pode gastar 1 ponto para receber +2 no teste de acerto).", automatico: "a barra \"Espírito do Caçador\" (máximo = Espírito) aparece na ficha. Em combate, antes de cada teste de ataque com pontos na barra, uma janela oferece Harpia (+2 no acerto) e Tubarão (Sangramento 1 se acertar), 1 ponto cada, um, os dois ou nenhum. Quando um aliado ataca no turno dele, a tela do Caçador com 3 pontos pergunta se quer atacar junto (Mantis): escolhe a arma ou a habilidade, o ataque sai contra o mesmo alvo e não gera outra Prioridade. Os três podem ser usados na mesma cena enquanto houver pontos.", manual: "" })
    }
  });

  return {
    espiritoDoCacador: espiritoDoCacador.uuid,
    marcaDoCacador: marcaDoCacador.uuid,
    efeitoFocoMortal: uuidEfeitoFocoMortal,
    efeitoTiroLetal: uuidEfeitoTiroLetal,
    efeitoReflexosDeCaca: uuidEfeitoReflexosDeCaca,
    armadilhaDeCaca: armadilhaDeCaca.uuid,
    remediosDoCacador: remediosDoCacador.uuid,
    disparoCarregado: disparoCarregado.uuid,
    tiroMortal: tiroMortal.uuid
  };
}

/** Semeia o item de Classe do Caçador, ligando cada nível às Habilidades já criadas. */
async function naurenSemearClasseCacador(pack, h, uuidDarPrioridade, armasDisparoCarregado) {
  await naurenGarantirItemNoPack(pack, "classe-cacador", {
    name: "Caçador", type: "classe", img: "icons/weapons/bows/bow-ornamental-silver-black.webp",
    system: {
      identifier: "cacador",
      recursosDeclarados: [{ id: "espiritodocacador", nome: "Espírito do Caçador", maxFormula: "@espirito", icone: "fa-paw", cor1: "#2b2014", cor2: "#d98b3a", nasceCheio: true }],
      descricao: "<p>O Caçador é o mestre do terreno, o estrategista que transforma o campo de batalha em sua armadilha pessoal. Observa, espera e ataca no momento exato - vence pela leitura do inimigo, não pela pressa.</p>",
      niveis: [
        // Mesmo bug real corrigido acima (Disparo Carregado) - sem este
        // upgrade, "Marca do Caçador" e os 3 Efeitos ficavam com rank 0
        // desde o nível 1 (em vez de 1), então "Foco Mortal" (alcance
        // "2+@rank") só dava +2 em vez de +3, e "Tiro Letal"/"Reflexos
        // de Caça" (dano/defesa "@rank" puro) davam +0 em vez de +1.
        { nivel: 1, itensConcedidos: [{ uuid: h.marcaDoCacador }, ...(h.espiritoDoCacador ? [{ uuid: h.espiritoDoCacador }] : []), { uuid: uuidDarPrioridade }], upgradesDeRank: [
          { uuidOrigem: h.marcaDoCacador, novoRank: 1 }
        ] },
        { nivel: 2, itensConcedidos: [{ uuid: h.armadilhaDeCaca }], upgradesDeRank: [{ uuidOrigem: h.armadilhaDeCaca, novoRank: 1 }] },
        { nivel: 3, itensConcedidos: [{ uuid: h.remediosDoCacador }], upgradesDeRank: [] },
        // Bug real corrigido: "rankAtual" de um item concedido via
        // "itensConcedidos" sempre começa em 0 (o padrão do schema) até
        // algum "upgradesDeRank" mudar isso - sem este upgrade aqui,
        // "Disparo Carregado" ficava com rank 0 desde o nível 4 até o
        // 14 (onde um "novoRank: 2" já saltava direto pra ele, sem
        // nunca passar pelo rank 1), então "@rank" na fórmula de
        // escalonamento resolvia pra 0 (falsy) e nunca escalava nada
        // até esse salto.
        { nivel: 4, itensConcedidos: [{ uuid: h.disparoCarregado }], upgradesDeRank: [{ uuidOrigem: h.disparoCarregado, novoRank: 1 }] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.marcaDoCacador, novoRank: 2 }
        ] },
        { nivel: 7, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.armadilhaDeCaca, novoRank: 2 }] },
        { nivel: 8, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.marcaDoCacador, novoRank: 3 }
        ] },
        { nivel: 10, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.armadilhaDeCaca, novoRank: 3 }] },
        { nivel: 11, itensConcedidos: [{ uuid: h.tiroMortal }], upgradesDeRank: [] },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.marcaDoCacador, novoRank: 4 }
        ] },
        { nivel: 13, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.armadilhaDeCaca, novoRank: 4 }] },
        { nivel: 14, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.disparoCarregado, novoRank: 2 }] },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.marcaDoCacador, novoRank: 5 }
        ] },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [
          { uuidOrigem: h.marcaDoCacador, novoRank: 6 }
        ] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.disparoCarregado, novoRank: 3 }] },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [] }
      ]
    }
  });
}

/**
 * Semeia a Habilidade "Grimório do Mago" (o mecanismo em si - as 20
 * páginas já foram semeadas como itens de Magia separados, na fase de
 * conteúdo genérico do sistema). Mantém só o essencial descritivo: o
 * sistema não restringe automaticamente "só 2 páginas abertas por vez"
 * (todas as Magias concedidas ficam sempre disponíveis na ficha) - é uma
 * disciplina de mesa, anotada aqui pro grupo que quiser seguir à risca.
 */
/** Semeia "Sendo um Mago" (nível 1, passiva) - bônus de XP e detecção de magia, ambos narrativos/não automatizados. */
async function naurenSemearHabilidadeSendoUmMago(pack) {
  const item = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mago-sendo-um-mago", {
    name: "Sendo um Mago", type: "habilidade", img: "icons/magic/fire/projectile-meteor-salvo-light-purple.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Os Magos possuem forte conexão com a magia, o que aumenta consideravelmente sua percepção e atenção sobre seu entorno. Sempre que você recebe pontos de experiência, recebe um bônus adicional igual ao seu Nível × 10. Além disso, consegue sentir efeitos de magias em locais e itens - um teste de Inteligência (10) pode conceder informações básicas sobre esses efeitos, a critério do Narrador.", automatico: "", manual: "o bônus de experiência e o teste para sentir magia ficam com o Mestre." })
    }
  });
  return item.uuid;
}

/** Semeia "Condensar Magia e Conjuração Poderosa" (nível 2, ativa) - mecanismo de "guardar uma magia e fundir com a próxima igual", não automatizado (estado complexo demais pra rastrear com segurança, além do custo em "PdE" ser ambíguo pro Mago). */
async function naurenSemearHabilidadeCondensarMagia(pack) {
  // 0.91: "Condensar Magia" saiu; a habilidade agora é só a Conjuração Poderosa nova (mesmo seed, as fichas atualizam).
  const item = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mago-condensar-magia", {
    name: "Conjuração Poderosa", type: "habilidade", img: "icons/magic/lightning/bolt-strike-blue.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{ nome: "Conjuração Poderosa", custoMana: 1, custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", usaConjuracaoPoderosa: true }],
      descricao: naurenMontarDescricao({ regra: "<p><b>Conjuração Poderosa (P/A), acumulativo.</b> Custo: 1 Mana + 1 PdE. Duração: até conjurar a próxima magia.</p><p>Sua próxima magia conjurada tem 1 dos seguintes efeitos, que podem ser repetidos caso você execute esta habilidade mais de uma vez (cada efeito no máximo 2 vezes):</p><ul><li>Aumente o dano em 1 dado, caso exista (do mesmo tipo do maior dado da magia).</li><li>Aumente em 1 a quantidade de recurso necessária para resistir à magia, caso exista.</li><li>Aumente o alcance da magia em 3 metros, caso exista.</li><li>Aumente o raio da magia em 2 metros, caso possua uma área de raio.</li><li>Recebe Facilidade em um teste de ataque, caso exista (caso se repita, +2 no teste de ataque para cada repetição).</li></ul>", automatico: "a Ação abre a janela com os 5 efeitos; o escolhido entra na Condição \"Conjuração Poderosa\" (acumula). A próxima magia aplica todos, o card mostra cada um (ou \"não se aplica\") e a Condição sai; sem magia, sai no fim do combate. Os bônus que o texto de cada magia dá \"em Conjuração Poderosa\" (ex.: dano máximo da Bola de Fogo com Piromancia) valem com 1+ efeito armado.", manual: "" })
    }
  });
  return item.uuid;
}

async function naurenSemearHabilidadeGrimorio(pack) {
  const item = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-mago-grimorio", {
    name: "Grimório do Mago", type: "habilidade", img: "icons/magic/light/orb-container-orange.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [
        { nome: "Virar página →", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", virarPagina: 1 },
        { nome: "← Voltar página", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", virarPagina: -1 },
        { nome: "Ir para a página marcada", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", virarPagina: 99 }
      ],
      descricao: naurenMontarDescricao({ regra: "O Mago invoca um Grimório onde suas magias ficam anotadas em sequência. Só pode conjurar as magias das páginas ABERTAS: duas páginas por vez, em sequência (ex.: 1 e 2). Virar a página custa 1 Estamina e dá Prioridade a um aliado. Cada magia nova é anotada na próxima página livre, e o Mago escolhe a ordem.", automatico: "painel \"Grimório\" na aba Magias: páginas numeradas, as abertas em destaque; \"Virar página →\" e \"← Voltar página\" (1 Estamina; o card oferece a Prioridade para o aliado que você escolher); magias fora das páginas abertas não podem ser conjuradas; magia nova entra na próxima página; fora de combate, as setas ↑↓ reordenam.", manual: "" })
    }
  });
  return item.uuid;
}

/** Semeia o item de Classe do Mago, concedendo cada Página do Grimório no nível correspondente. */
async function naurenSemearClasseMago(pack, uuidGrimorio, uuidDarPrioridade, packMagias, packHabilidades) {
  async function buscarMagiaUuid(seedId) {
    await packMagias.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packMagias.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packMagias.getDocument(entrada._id);
    return doc.uuid;
  }
  const paginas = {};
  // Tabela número da página -> seedId (acrescentar aqui quando o livro trouxer magias novas).
  const seedIdPorPagina = {
      1: "magia-pagina-1-misseis-arcanos", 2: "magia-pagina-2-escudo-de-mana", 3: "magia-pagina-3-retardo-temporal",
      4: "magia-pagina-4-salto-eterio", 5: "magia-pagina-5-anular-magia", 6: "magia-pagina-6-polimorfia",
      7: "magia-pagina-7-criar-comida-bebida", 8: "magia-pagina-8-queda-lenta", 9: "magia-pagina-9-chuva-de-estrelas",
      10: "magia-pagina-10-pressao-gravitacional", 11: "magia-pagina-11-mao-dispersora", 12: "magia-pagina-12-invisibilidade",
      13: "magia-pagina-13-bola-de-fogo", 14: "magia-pagina-14-consertar", 15: "magia-pagina-15-portal",
      16: "magia-pagina-16-implosao-arcana", 17: "magia-pagina-17-conjurar-objeto", 18: "magia-pagina-18-terra-magica",
      19: "magia-pagina-19-paralisia-mental", 20: "magia-pagina-20-conjurar-pequeno-mundo",
      21: "magia-pagina-21-conjurar-espada-lunar", 22: "magia-pagina-22-bomba-cronometrada", 23: "magia-pagina-23-estouro-de-magma",
      24: "magia-pagina-24-espadas-cristal-boreal", 25: "magia-pagina-25-arco-glacial-lazuli",
      26: "magia-pagina-26-raio-dourado-topazio", 27: "magia-pagina-27-levitar"
  };
  const totalPaginas = Math.max(...Object.keys(seedIdPorPagina).map(Number));
  for (let n = 1; n <= totalPaginas; n++) {
    const seedId = seedIdPorPagina[n];
    paginas[n] = await buscarMagiaUuid(seedId);
  }

  // Lista de magias "escolhíveis livremente" (v0.7 do manual: cada nível
  // concede "1 Magia", à escolha do jogador, não uma página numerada
  // fixa) - as 20 válidas, SEM as 3 removidas (Consertar, Paralisia
  // Mental, Conjurar Pequeno Mundo, Implosão Arcana). Livro 0.7.1:
  // "Nível 1: Grimório do Mago, e 1 Magia" - a magia inicial também é
  // escolhida (Mísseis Arcanos entra na lista).
  const seedIdsRemovidas = new Set([14, 16, 19, 20]); // fora da lista do livro 0.7.1
  const todasAsMagiasEscolhiveis = [];
  for (let n = 1; n <= totalPaginas; n++) {
    if (seedIdsRemovidas.has(n)) continue;
    if (paginas[n]) todasAsMagiasEscolhiveis.push({ uuid: paginas[n] });
  }

  const uuidSendoUmMago = await naurenSemearHabilidadeSendoUmMago(packHabilidades);
  const uuidCondensarMagia = await naurenSemearHabilidadeCondensarMagia(packHabilidades);
  // Escolha de "1 Magia" (v0.7 do manual) - mesma entrada reaproveitada
  // em todo nível 2-20 (exceto 5, Subclasse), já filtrada pra nunca
  // repetir uma magia que o Ator já tenha (ver _popupEscolhaItens).
  const escolhaUmaMagia = { ativo: true, itensDisponiveis: todasAsMagiasEscolhiveis, quantidadeEscolhas: "1" };

  await naurenGarantirItemNoPack(pack, "classe-mago", {
    name: "Mago", type: "classe", img: "icons/skills/trades/academics-book-study-purple.webp",
    system: {
      identifier: "mago",
      descricao: "<p>O Mago é a mente que dobra o impossível. Seu Grimório é mais que um livro - é uma extensão da alma, onde cada página contém um fragmento de sua compreensão sobre o mundo. Controlar o Grimório é controlar o caos.</p>",
      niveis: [
        { nivel: 1, itensConcedidos: [{ uuid: uuidGrimorio }, { uuid: uuidSendoUmMago }, { uuid: uuidDarPrioridade }], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 2, itensConcedidos: [{ uuid: uuidCondensarMagia }], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 3, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 4, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 7, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 8, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 10, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 11, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 13, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 14, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [], escolhaItens: escolhaUmaMagia }
      ]
    }
  });
}





/**
 * Junta as Subclasses do Mago (Cataclisma, Grimório Vivo, Astral) num
 * único item, mesmo padrão das outras classes. As 3 completas agora.
 */
/**
 * Mago — subclasses (Fase 8): Elemental, Grimório e Astral, na mesma árvore
 * (3 vias × 9 nós), com os textos, posições e ligações da imagem da árvore.
 */
async function naurenSemearSubclasseMagoNova(pack, packHabilidades, packCondicoes, packMagias) {
  const nos = [];
  const cond = seed => naurenUuidPorSeed(packCondicoes, seed);
  const uuidCongelandoM = await cond("condicao-congelando");
  const uuidQueimandoM = await cond("condicao-queimando");
  const uuidPresoM = await cond("condicao-preso");
  const uuidCaidoM = await cond("condicao-caido");
  const uuidFilomena = (await naurenGarantirItemNoPack(packCondicoes, "condicao-filomena", {
    name: "Filomena", type: "condicao", img: "icons/magic/lightning/bolts-forked-large-red.webp",
    system: { duracaoModo: "", negativa: "nao", usaGatilhos: true, gatilhos: [{ evento: "recebeuPrioridade", recurso: "virarPaginaGratis", quantidade: "1", limiteUsos: "1", limiteEscopo: "turno" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Invocar Filomena (Mago). Um gato espiritual deitado no seu Grimório: 1 vez por turno, quando você recebe Prioridade, ela passa a sua página sem custo. Dura até ser dissipada com 1 Estamina.", automatico: "ao receber Prioridade (1 vez por turno), pergunta se ela vira a página.", manual: "dissipar: remova a Condição pagando 1 Estamina." }) }
  })).uuid;
  const uuidEmpoderamento = (await naurenGarantirItemNoPack(packCondicoes, "condicao-empoderamento-estelar", {
    name: "Empoderamento Estelar", type: "condicao", img: "icons/magic/light/explosion-star-blue.webp",
    system: { duracaoModo: "cena", negativa: "nao", acumulativel: true, acumulosMax: 99, modificadores: [{ campo: "poderMagia", valor: "1" }],
      ajusteCustoMana: [{ valor: "1", multiplicarPeloRank: false, soMagiaComDano: false, soItemNome: "", minimo: "0" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Empoderamento Estelar (Mago). +1 de Poder de Magia por acúmulo (acúmulos = Mana gasta); suas magias custam 1 a mais de Mana.", automatico: "sai no fim do combate.", manual: "" }) }
  })).uuid;
  const packMagiasM = packMagias ?? game.packs.find(pk => pk.metadata.label === "Nauren - Magias");
  const uuidBolaDeFogo = await naurenUuidPorSeed(packMagiasM, "magia-pagina-13-bola-de-fogo");
  const uuidEscudoDeMana = await naurenUuidPorSeed(packMagiasM, "magia-pagina-2-escudo-de-mana");
  const uuidSaltoEtereo = await naurenUuidPorSeed(packMagiasM, "magia-pagina-4-salto-eterio");

  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-combustao", {
      name: "Combustão", type: "habilidade", img: "icons/magic/fire/explosion-flame-blue.webp",
      system: { rankMax: 4, prioridadeIndicador: "PA", ajusteCustoMana: [{ valor: "-1", multiplicarPeloRank: true, soMagiaComDano: true, soItemNome: "", minimo: "1" }],
        descricao: naurenMontarDescricao({ regra: "Suas magias que causam dano custam 1 de mana a menos, mas não podem custar 0. Para cada ponto além do 1º nesta habilidade, reduza o custo de mana de suas magias que causem dano em 1 (máximo 4 pontos, livro 0.8).", automatico: "funciona sozinha: as suas magias com dano custam −rank de Mana (nunca menos que 1); a janela de confirmação e o card mostram o custo ajustado.", manual: "" }) }
    });
    nos.push({ id: "combustao", x: 5.4, y: 1.07, largura: 7.1, altura: 5.0, nome: "Combustão", tipo: "Habilidade Passiva", rankMax: 4, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-paginas-em-chamas", {
      name: "Páginas em Chamas", type: "habilidade", img: "icons/magic/fire/flame-burning-eye.webp",
      system: { rankMax: 1, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Sua primeira magia conjurada durante uma cena de combate não tem custo de estamina para ter Conjuração Poderosa. Você pode remover uma das páginas de seu grimório, à sua escolha, para recuperar o uso dessa habilidade assim que usá-la; a página fica indisponível para você até o final da cena de combate.", automatico: "vale para a Conjuração Poderosa: a 1ª de cada combate não cobra o PdE; depois de usar, o índice do Grimório mostra uma chama em cada página: queimando uma, ela some até o fim do combate e a próxima Conjuração Poderosa volta a sair sem PdE.", manual: "" }) }
    });
    nos.push({ id: "paginas-em-chamas", x: 37.6, y: 1.07, largura: 7.1, altura: 5.0, nome: "Páginas em Chamas", tipo: "Habilidade Passiva", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "combustao", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-piromancia", {
      name: "Piromancia", type: "habilidade", img: "icons/magic/fire/projectile-fireball-red-yellow.webp",
      system: { rankMax: 1, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Você aprende a magia Bola de Fogo, e ela causa dano máximo quando está sob o efeito Conjuração Poderosa. Além disso, caso uma das criaturas afetadas por essa magia esteja com 1 ou mais acúmulos da condição Congelando, cause 10 a mais de dano para cada acúmulo da condição.", automatico: "concede a Bola de Fogo; condensada (Conjuração Poderosa), ela sai com dano máximo; em cada criatura atingida com Congelando, +10 de dano por acúmulo (linha no resultado daquele alvo).", manual: "" }) }
    });
    nos.push({ id: "piromancia", x: 69.9, y: 1.07, largura: 7.1, altura: 5.0, nome: "Piromancia", tipo: "Habilidade Passiva", rankMax: 1, itemUuid: it.uuid, itensExtrasUuids: uuidBolaDeFogo ?? "", modificadores: uuidBolaDeFogo ? [
      { itemAlvoUuid: uuidBolaDeFogo, campo: "acoes.0.danoMaximoEmPoderosa", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] },
      { itemAlvoUuid: uuidBolaDeFogo, campo: "acoes.0.bonusDanoPorAcumuloUuid", modo: "substituir", valorPorRank: [{ rank: 1, valor: uuidCongelandoM }] },
      { itemAlvoUuid: uuidBolaDeFogo, campo: "acoes.0.bonusDanoPorAcumuloValor", modo: "substituir", valorPorRank: [{ rank: 1, valor: "10" }] }
    ] : [], prerequisitos: [{ id: "paginas-em-chamas", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-espinho-gelido", {
      name: "Espinho Gélido", type: "magia", img: "icons/magic/water/projectiles-ice-faceted-shard-teal.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PI", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Espinho Gélido", custoMana: 2, alcance: "12m", ehAtaque: true, atributoAtaque: "poderMagia", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: "2d6+@poderMagia", aplicarNoAlvo: true }], condicoesAplicadas: [{ uuid: uuidCongelandoM, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }] }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 12m. Custo: 2 Mana. Realize um teste de ataque contra 1 alvo (1d20+PdM). Em um acerto, você causa 2d6+PdM de dano e o alvo recebe 1 acúmulo da condição Congelando.", automatico: "ataque com Poder de Magia; no acerto, dano e Congelando.", manual: "" }) }
    });
    nos.push({ id: "espinho-gelido", x: 5.4, y: 12.78, largura: 7.1, altura: 5.0, nome: "Espinho Gélido", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-flor-congelante", {
      name: "Flor Congelante", type: "magia", img: "icons/magic/water/tendrils-ice-growth.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PI", rankAtual: 1, rankMax: 3, acoes: [{ nome: "Flor Congelante", custoMana: 2, alcance: "pessoal", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, areaExcluirEu: true, danos: [{ formula: "1d6+@poderMagia", aplicarNoAlvo: true, porRank: [{ rank: 2, formula: "2d6+@poderMagia" }, { rank: 3, formula: "3d6+@poderMagia" }] }], condicoesAplicadas: [{ uuid: uuidPresoM, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }, { nome: "Flor Congelante (cone)", custoMana: 2, alcance: "pessoal", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "cone", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, areaExcluirEu: true, danos: [{ formula: "1d6+@poderMagia", aplicarNoAlvo: true, porRank: [{ rank: 2, formula: "2d6+@poderMagia" }, { rank: 3, formula: "3d6+@poderMagia" }] }], condicoesAplicadas: [{ uuid: uuidPresoM, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }],
        descricao: naurenMontarDescricao({ regra: "Ação Anunciada. Alcance: pessoal, raio de efeito 3m (ou cone de 3m). Custo: 2 Mana. Todos na área sofrem 1d6+PdM de dano e ficam com a condição Preso. Para cada ponto além do 1º nesta habilidade, aumente o dano dessa magia em 1d6.", automatico: "duas Ações: em volta de você (raio de 3m) ou \"(cone)\" de 3m à sua frente; dano direto, sem teste, com reação dos alvos, e Preso (você fica de fora); o dano sobe 1d6 por rank.", manual: "" }) }
    });
    nos.push({ id: "flor-congelante", x: 37.6, y: 12.78, largura: 7.1, altura: 5.0, nome: "Flor Congelante", tipo: "Magia", rankMax: 3, itemUuid: it.uuid, prerequisitos: [{ id: "espinho-gelido", linhaVisivel: false }, { id: "paginas-em-chamas", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-joia-do-vale-boreal", {
      name: "Jóia do Vale Boreal", type: "magia", img: "icons/magic/water/projectiles-ice-faceted-salvo-blue.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "NP", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Jóia do Vale Boreal", custoMana: 4, alcance: "6m", usaTemplate: true, templateTipo: "circle", templateTamanho: 2, modoAlvo: "nenhum", usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0", templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteEfeitoPessoal: true, templatePersistenteDisposicao: "todos", templatePersistenteCondicaoUuid: uuidCongelandoM, templatePersistenteCondicaoAcumulos: "1", usaEntidade: true, entidadeNome: "Jóia do Vale Boreal", entidadeVida: "50", entidadeBloqueia: true, entidadeLargura: "2", entidadeAltura: "2" }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 6m. Custo: 4 Mana. Duração: cena ou até sofrer 50 de dano. Cria uma enorme estrutura de gelo em um espaço desocupado de 1m de raio. Cada personagem que iniciar um turno a 2m da estrutura recebe 1 acúmulo da condição Congelando.", automatico: "a joia vira um token no mapa (Vida 50, bloqueia); a área de 2m em volta dá Congelando a quem começa o turno nela; some ao zerar a Vida da joia.", manual: "" }) }
    });
    nos.push({ id: "joia-do-vale-boreal", x: 69.9, y: 12.78, largura: 7.1, altura: 5.0, nome: "Jóia do Vale Boreal", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "flor-congelante", linhaVisivel: false }, { id: "piromancia", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-esfera-de-raios", {
      name: "Esfera de Raios", type: "magia", img: "icons/magic/lightning/bolt-strike-sparks-teal.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PI", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Esfera de Raios", custoMana: 2, alcance: "12m", ehAtaque: true, atributoAtaque: "poderMagia", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: "2d4+@poderMagia", aplicarNoAlvo: true }], cadeiaCondicaoUuid: uuidQueimandoM, cadeiaRaio: "1" }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 12m. Custo: 2 Mana. Realize um teste de ataque contra 1 alvo (1d20+PdM). Em um acerto, cause 2d4+PdM de dano. Se o alvo estiver com a condição Queimando, cause o mesmo dano a todos os alvos a até 1 metro dele. Esse efeito não gera Prioridade.", automatico: "ataque com Poder de Magia; se o alvo acertado estiver Queimando, o mesmo dano salta para todos a até 1m dele (sem teste e sem Prioridade; cada um reage); o card mostra \"o raio saltou de…\".", manual: "" }) }
    });
    nos.push({ id: "esfera-de-raios", x: 5.4, y: 23.8, largura: 7.1, altura: 5.0, nome: "Esfera de Raios", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-tempestade-criptante", {
      name: "Tempestade Criptante", type: "magia", img: "icons/magic/lightning/bolt-strike-creature-pink.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PI", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Tempestade Criptante", custoMana: 4, alcance: "12m", usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "nenhum", usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0", templatePersistenteAplicarAoCriar: true, templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteDisposicao: "todos", templatePersistenteEfeito: "dano", templatePersistenteQuantidade: "6d4+@poderMagia", templatePersistenteCondicaoUuid: uuidQueimandoM, templatePersistenteCondicaoAcumulos: "1", templatePersistenteSustentadoRecurso: "mana", templatePersistenteSustentadoQuantidade: "2" }],
        descricao: naurenMontarDescricao({ regra: "Ação Anunciada. Alcance: 12m, raio de efeito 3m. Custo: 4 Mana. Sustentada: 2 Mana por turno. Nuvens de tempestade surgem sobre um ponto à sua escolha. Todas as criaturas a até 3 metros do ponto sofrem 6d4+PdM de dano e recebem 1 acúmulo da condição Queimando.", automatico: "área persistente de 3m: dano e Queimando ao criar e no início de cada turno enquanto você sustenta (2 Mana).", manual: "" }) }
    });
    nos.push({ id: "tempestade-criptante", x: 37.6, y: 23.8, largura: 7.1, altura: 5.0, nome: "Tempestade Criptante", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "esfera-de-raios", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-eolos", {
      name: "Éolos", type: "magia", img: "icons/magic/air/wind-tornado-funnel-blue-grey.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PI", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Éolos", custoMana: 5, alcance: "12m", usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "nenhum", usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0", templatePersistenteAoEntrar: true, templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteEfeitoPessoal: true, templatePersistenteDisposicao: "todos", templatePersistenteEfeito: "dano", templatePersistenteQuantidade: "2d4+@poderMagia", templatePersistenteCondicaoUuid: uuidCaidoM, templatePersistenteCondicaoAcumulos: "1", templatePersistenteSustentadoRecurso: "mana", templatePersistenteSustentadoQuantidade: "2", templatePersistenteResistirEstamina: "1", templatePersistenteEmpurrarAleatorio: "1d4" }],
        descricao: naurenMontarDescricao({ regra: "Ação Anunciada. Alcance: 12m, raio de efeito 3m. Custo: 5 Mana. Sustentada: 2 Mana por turno. Cria um furacão. Ao entrar ou iniciar o turno em sua área, o personagem deve gastar 1 PdE ou será empurrado 1d4m em direção aleatória e sofrerá 2d4+PdM de dano, ficando caído.", automatico: "área de 3m, sustentada (2 Mana): ao entrar ou começar o turno nela, o dono do personagem escolhe \"Resistir (−1 Estamina)\"; sem resistir, é empurrado 1d4m numa direção aleatória, sofre 2d4+PdM e fica Caído.", manual: "" }) }
    });
    nos.push({ id: "eolos", x: 69.9, y: 23.8, largura: 7.1, altura: 5.0, nome: "Éolos", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "tempestade-criptante", linhaVisivel: false }, { id: "joia-do-vale-boreal", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-codex-sapiente", {
      name: "Codex Sapiente", type: "habilidade", img: "icons/skills/trades/academics-study-reading-book.webp",
      system: { rankMax: 3, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Sempre que você ou um aliado passar uma página do seu grimório, você pode passar uma página adicional. Para cada ponto além do 1º nesta habilidade, aumente o número de páginas passadas adicionais em 1.", automatico: "ao virar a página, aparece \"Quantas páginas passar?\" (1 até 1 + rank).", manual: "" }) }
    });
    nos.push({ id: "codex-sapiente", x: 5.4, y: 34.68, largura: 7.1, altura: 5.0, nome: "Codex Sapiente", tipo: "Habilidade Passiva", rankMax: 3, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-callux-andaris", {
      name: "Callux Andaris", type: "habilidade", img: "icons/skills/trades/academics-scribe-quill-gray.webp",
      system: { rankMax: 3, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Após realizar uma meditação de 1 hora, você pode inverter a posição de duas magias em seu grimório. Para cada ponto além do 1º nesta habilidade, aumente o número de magias que podem ser invertidas em 1.", automatico: "painel Grimório → \"Meditar (1 hora)\" fora de combate libera rank trocas; as setas ↑↓ gastam uma troca cada.", manual: "" }) }
    });
    nos.push({ id: "callux-andaris", x: 37.6, y: 34.68, largura: 7.1, altura: 5.0, nome: "Callux Andaris", tipo: "Habilidade Passiva", rankMax: 3, itemUuid: it.uuid, prerequisitos: [{ id: "codex-sapiente", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-invocar-filomena", {
      name: "Invocar Filomena", type: "magia", img: "icons/magic/air/fog-gas-smoke-dense-orange.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Invocar Filomena", custoMana: 4, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidFilomena, condicaoEmMimAcumulos: "1" }],
        descricao: naurenMontarDescricao({ regra: "Alcance: pessoal. Custo: 4 Mana. Duração: até ser dissipada com 1 PdE. Invoca um gato espiritual que deita sobre seu grimório. Uma vez por turno, ela pode passar sua página quando você recebe Prioridade, sem custo de PdE.", automatico: "você recebe \"Filomena\"; ao receber Prioridade (1 vez por turno), aparece \"virar a página sem custo?\".", manual: "" }) }
    });
    nos.push({ id: "invocar-filomena", x: 69.9, y: 34.68, largura: 7.1, altura: 5.0, nome: "Invocar Filomena", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "callux-andaris", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-reserva-azul", {
      name: "Reserva Azul", type: "habilidade", img: "icons/magic/air/fog-gas-smoke-swirling-blue.webp",
      system: { rankMax: 1, prioridadeIndicador: "", ativo: true, modificadores: [{ campo: "espirito", valor: "@magiasNoGrimorio" }],
        descricao: naurenMontarDescricao({ regra: "Um antigo desenho rúnico do Cálice surge em seu grimório. Seu Espírito aumenta em 1 para cada magia que possuir no grimório. Além disso, sempre que adquirir uma nova magia, aumente seu Espírito em 1.", automatico: "+1 de Espírito por magia no Grimório (sobe sozinho a cada magia nova).", manual: "" }) }
    });
    nos.push({ id: "reserva-azul", x: 5.4, y: 45.36, largura: 7.1, altura: 5.0, nome: "Reserva Azul", tipo: "Habilidade Passiva", rankMax: 1, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-aspectus-sternvaloir", {
      name: "Aspectus Sternvaloir", type: "habilidade", img: "icons/magic/light/explosion-star-large-teal-purple.webp",
      system: { rankMax: 3, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Uma runa antiga flutua sobre sua testa. Escolha uma de suas magias. Enquanto estiver em posse de seu grimório, você pode conjurá-la sem precisar ter sua página diante dos olhos. Para cada ponto além do 1º nesta habilidade, escolha mais uma magia.", automatico: "painel Grimório → estrela na magia: até rank magias podem ser conjuradas com a página fechada.", manual: "" }) }
    });
    nos.push({ id: "aspectus-sternvaloir", x: 37.6, y: 45.36, largura: 7.1, altura: 5.0, nome: "Aspectus Sternvaloir", tipo: "Habilidade Passiva", rankMax: 3, itemUuid: it.uuid, prerequisitos: [{ id: "reserva-azul", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-grimorio-selvagem", {
      name: "Grimório Selvagem", type: "habilidade", img: "icons/magic/unholy/hand-claw-fire-green.webp",
      system: { rankMax: 3, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Após conjurar uma magia, role 1d4. Seu grimório irá avançar ou retroceder o número do d4 em páginas, à sua escolha. Para cada ponto além do 1º nesta habilidade, aumente o dado de d4 para d6, e então para d8.", automatico: "depois de cada magia de Mago, o dado (d4/d6/d8 pelo rank) é rolado e aparece \"Avançar ou Voltar N páginas\".", manual: "" }) }
    });
    nos.push({ id: "grimorio-selvagem", x: 69.9, y: 45.36, largura: 7.1, altura: 5.0, nome: "Grimório Selvagem", tipo: "Habilidade Passiva", rankMax: 3, itemUuid: it.uuid, prerequisitos: [{ id: "aspectus-sternvaloir", linhaVisivel: false }, { id: "invocar-filomena", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-marcador-de-pagina", {
      name: "Marcador de Página", type: "habilidade", img: "icons/skills/trades/academics-book-study-runes.webp",
      system: { rankMax: 1, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Duração: 1 cena. Ao iniciar uma cena de combate, crie um objeto chamado \"Marcador de página mágico\" que se fixa em uma página à sua escolha. Ao usar a ação de Passar de página, você pode escolher ir direto para a página marcada, pagando o custo de 1 PdE.", automatico: "painel Grimório → marcador na página escolhida; o Grimório ganha \"Ir para a página marcada\" (1 Estamina, dá Prioridade como virar a página).", manual: "" }) }
    });
    nos.push({ id: "marcador-de-pagina", x: 5.4, y: 56.84, largura: 7.1, altura: 5.0, nome: "Marcador de Página", tipo: "Habilidade Passiva", rankMax: 1, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-feitico-de-duplicacao", {
      name: "Feitiço de Duplicação", type: "magia", img: "icons/magic/nature/plant-sproud-hands-dirt-green.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PA", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Feitiço de Duplicação", custoMana: 2, alcance: "8m", modoAlvo: "nenhum" }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 8m. Custo: 2 Mana. Duração: 1 minuto ou 1 cena. Cria uma cópia de 1 objeto que esteja dentro do alcance. Itens, grimórios e etc. são considerados objetos.", automatico: "cobra a Mana e registra no chat.", manual: "criar a cópia do objeto (o Mestre entrega o item duplicado)." }) }
    });
    nos.push({ id: "feitico-de-duplicacao", x: 37.6, y: 56.84, largura: 7.1, altura: 5.0, nome: "Feitiço de Duplicação", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "marcador-de-pagina", linhaVisivel: false }, { id: "aspectus-sternvaloir", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-invocar-moradia", {
      name: "Invocar Moradia", type: "magia", img: "icons/magic/fire/dagger-rune-enchant-purple.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "NP", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Invocar Moradia", custoMana: 3, alcance: "4m", modoAlvo: "nenhum", usaEntidade: true, entidadeNome: "Moradia", entidadeVida: "30", entidadeLargura: "6", entidadeAltura: "6", entidadeBloqueia: false }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 4m. Custo: 3 Mana. Duração: 1 cena ou até sofrer 30 de dano. Cria uma pequena cabana em um espaço desocupado, ocupando um raio de 3 metros. Ela possui itens confortáveis para descanso e utensílios para cozinhar. Seu interior comporta até 4 personagens e ignora os efeitos do clima externo.", automatico: "a cabana vira um token no mapa (Vida 30, 6×6 casas).", manual: "" }) }
    });
    nos.push({ id: "invocar-moradia", x: 69.9, y: 56.84, largura: 7.1, altura: 5.0, nome: "Invocar Moradia", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "feitico-de-duplicacao", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-escudo-de-cristal", {
      name: "Escudo de Cristal", type: "habilidade", img: "icons/equipment/shield/heater-crystal-blue.webp",
      system: { rankMax: 3, prioridadeIndicador: "", 
        descricao: naurenMontarDescricao({ regra: "Você aprende a magia Escudo de Mana. Além disso, sua magia Escudo de Mana adiciona 5 a mais de pontos de vida ao escudo. Para cada ponto além do 1º nesta habilidade, aumente em 5 os pontos de vida extras do seu Escudo de Mana.", automatico: "concede o Escudo de Mana, que ganha +5 de escudo por rank.", manual: "" }) }
    });
    nos.push({ id: "escudo-de-cristal", x: 5.4, y: 68.1, largura: 7.1, altura: 5.0, nome: "Escudo de Cristal", tipo: "Habilidade Passiva", rankMax: 3, itemUuid: it.uuid, itensExtrasUuids: uuidEscudoDeMana ?? "", modificadores: uuidEscudoDeMana ? [{ itemAlvoUuid: uuidEscudoDeMana, campo: "acoes.0.escudoFormula", modo: "substituir", valorPorRank: [{ rank: 1, valor: "@custoManaDaAcao*2+5" }, { rank: 2, valor: "@custoManaDaAcao*2+10" }, { rank: 3, valor: "@custoManaDaAcao*2+15" }] }] : [], prerequisitos: [] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-mover-materia", {
      name: "Mover Matéria", type: "magia", img: "icons/magic/earth/barrier-stone-explosion-debris.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PI", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Mover Matéria (1 quadrado)", custoMana: 2, alcance: "9m", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, danos: [{ formula: "1d10", aplicarNoAlvo: true }] }, { nome: "Mover Matéria (2 quadrados)", custoMana: 2, alcance: "9m", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, danos: [{ formula: "2d10", aplicarNoAlvo: true }] }, { nome: "Mover Matéria (3 quadrados)", custoMana: 2, alcance: "9m", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, danos: [{ formula: "3d10", aplicarNoAlvo: true }] }, { nome: "Mover Matéria (4 quadrados)", custoMana: 2, alcance: "9m", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, danos: [{ formula: "4d10", aplicarNoAlvo: true }] }, { nome: "Mover Matéria (5 quadrados)", custoMana: 2, alcance: "9m", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, danos: [{ formula: "5d10", aplicarNoAlvo: true }] }],
        descricao: naurenMontarDescricao({ regra: "Ação Anunciada. Alcance: 9m. Custo: 2 Mana. Atraia um objeto e arremesse-o em um ponto. Cada personagem a até 3m do ponto sofre dano igual ao número de quadrados ocupados pelo objeto em d10, até o máximo de 5d10.", automatico: "uma Ação por tamanho do objeto (1 a 5 quadrados): área de 3m, dano direto com reação dos alvos.", manual: "" }) }
    });
    nos.push({ id: "mover-materia", x: 37.6, y: 68.1, largura: 7.1, altura: 5.0, nome: "Mover Matéria", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "escudo-de-cristal", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-impacto-arcano", {
      name: "Impacto Arcano", type: "magia", img: "icons/magic/water/projectile-ice-impact-stone.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "NP", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Impacto Arcano", custoMana: 4, alcance: "12m", modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: "4d10", aplicarNoAlvo: true }], usaRoubarRecurso: true, roubarRecursoTipo: "mana", roubarQuantidade: "1", danoMaximoEmPoderosa: true }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 12m. Custo: 4 Mana. Dispara um projétil em um alvo, causando 4d10 de dano arcano e roubando 1 de Mana do alvo, caso ele possua. Se for conjurada como Conjuração Poderosa, o dano é máximo.", automatico: "4d10 no alvo, rouba 1 Mana; condensada em Conjuração Poderosa, dano máximo.", manual: "" }) }
    });
    nos.push({ id: "impacto-arcano", x: 69.9, y: 68.1, largura: 7.1, altura: 5.0, nome: "Impacto Arcano", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "mover-materia", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-buraco-de-minhoca", {
      name: "Buraco de Minhoca", type: "habilidade", img: "icons/magic/movement/portal-vortex-orange.webp",
      system: { rankMax: 2, prioridadeIndicador: "", ajusteCustoMana: [{ valor: "-1", multiplicarPeloRank: true, soMagiaComDano: false, soItemNome: "Salto Etéreo", minimo: "0" }],
        descricao: naurenMontarDescricao({ regra: "Você aprende a magia Salto Etéreo. Além disso, sua magia Salto Etéreo tem seu custo de mana reduzido em 1. Para cada ponto além do 1º nesta habilidade, reduza o custo de mana do Salto Etéreo em 1.", automatico: "concede o Salto Etéreo, que custa −rank de Mana.", manual: "" }) }
    });
    nos.push({ id: "buraco-de-minhoca", x: 5.4, y: 79.6, largura: 7.1, altura: 5.0, nome: "Buraco de Minhoca", tipo: "Habilidade Passiva", rankMax: 2, itemUuid: it.uuid, itensExtrasUuids: uuidSaltoEtereo ?? "", prerequisitos: [] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-explosao-purpura", {
      name: "Explosão Púrpura", type: "magia", img: "icons/magic/lightning/bolt-strike-explosion-purple.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Explosão Púrpura", custoMana: 8, alcance: "pessoal", danoDiretoSemTeste: true, usaTemplate: true, templateTipo: "circle", templateTamanho: 8, modoAlvo: "area", modoAlvoTravado: true, areaExcluirEu: true, danos: [{ formula: "10d10", aplicarNoAlvo: true }], gastosRecurso: [{ recurso: "estresse", quantidade: "1", ativo: true, soSeAcertar: false, soSeSobreviver: true }] }],
        descricao: naurenMontarDescricao({ regra: "Alcance: pessoal (raio de efeito 8m). Custo: 8 Mana. Cria uma explosão que desintegra tudo ao seu redor, causando 10d10 de dano na área. Criaturas afetadas que não morrerem recebem 1 Ponto de Estresse.", automatico: "área de 8m em volta de você: 10d10 de dano direto e +1 Estresse em cada afetado que continuar de pé.", manual: "" }) }
    });
    nos.push({ id: "explosao-purpura", x: 37.6, y: 79.6, largura: 7.1, altura: 5.0, nome: "Explosão Púrpura", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "buraco-de-minhoca", linhaVisivel: false }, { id: "mover-materia", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-singularidade", {
      name: "Singularidade", type: "magia", img: "icons/magic/nature/tree-spirit-black.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Singularidade", custoMana: 6, alcance: "12m", usaTemplate: true, templateTipo: "circle", templateTamanho: 4, modoAlvo: "nenhum", usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "1", templatePersistenteAplicarAoCriar: true, templatePersistenteAoEntrar: true, templatePersistenteDisposicao: "todos", templatePersistenteCondicaoUuid: uuidCaidoM, templatePersistenteCondicaoAcumulos: "1", templatePersistentePuxarAoCentro: true }],
        descricao: naurenMontarDescricao({ regra: "Alcance: 12m (raio de efeito 4m, fixo). Custo: 6 Mana. Duração: 1 rodada. Cria uma singularidade no local que puxa todos os afetados para o centro, deixando-os caídos. Entrar na área também causa esse efeito.", automatico: "área fixa de 4m por 1 rodada: quem está dentro ao criar, ou entra nela, é puxado para o centro e fica Caído.", manual: "" }) }
    });
    nos.push({ id: "singularidade", x: 69.9, y: 79.6, largura: 7.1, altura: 5.0, nome: "Singularidade", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [{ id: "explosao-purpura", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirItemNoPack(packMagiasM, "magia-arvore-empoderamento-estelar", {
      name: "Empoderamento Estelar", type: "magia", img: "icons/magic/light/explosion-star-glow-silhouette.webp",
      system: { ehMagiaDeMago: true, prioridadeIndicador: "PA", rankAtual: 1, rankMax: 1, acoes: [{ nome: "Empoderamento Estelar", custoMana: 0, alcance: "pessoal", modoAlvo: "nenhum", usaEscolhaDeRecurso: true, escolhaDeRecursoTipo: "mana", escolhaDeRecursoMinimo: 1, custosRecursoProprio: [{ recurso: "mana", quantidade: "@quantidadeEscolhida", ativo: true }], condicaoEmMimUuid: uuidEmpoderamento, condicaoEmMimAcumulos: "@quantidadeEscolhida" }],
        descricao: naurenMontarDescricao({ regra: "Alcance: pessoal. Custo: X Mana. Duração: 1 cena. Aumenta seu Poder de Magia em X, sendo X o número de Manas que você gastou para conjurar essa magia. Suas magias custam 1 a mais de mana para serem conjuradas.", automatico: "escolha X (a Mana gasta): você recebe \"Empoderamento Estelar\" com +X de Poder de Magia e +1 no custo de Mana das magias, até o fim do combate.", manual: "" }) }
    });
    nos.push({ id: "empoderamento-estelar", x: 5.4, y: 91.05, largura: 7.1, altura: 5.0, nome: "Empoderamento Estelar", tipo: "Magia", rankMax: 1, itemUuid: it.uuid, prerequisitos: [] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-adentrar-o-infinito", {
      name: "Adentrar o Infinito", type: "habilidade", img: "icons/skills/movement/portal-silhouette-pink.webp",
      system: { rankMax: 3, prioridadeIndicador: "PA", usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena", usosPassivaMaxFormula: "@rank", acoes: [{ nome: "Adentrar o Infinito", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", usaConverterRecurso: false, gastosRecurso: [{ recurso: "mana", quantidade: "-@magiasNoGrimorio", ativo: true, soSeAcertar: false }] }],
        descricao: naurenMontarDescricao({ regra: "Custo: 1 PdE. Uso: 1 vez por cena de combate. Restaura pontos de mana iguais ao número de magias em seu grimório. Para cada ponto além do 1º nesta habilidade, aumente o número de usos dessa habilidade.", automatico: "Ação: 1 Estamina, +Mana igual às magias no Grimório; usos por combate = rank.", manual: "" }) }
    });
    nos.push({ id: "adentrar-o-infinito", x: 37.6, y: 91.05, largura: 7.1, altura: 5.0, nome: "Adentrar o Infinito", tipo: "Habilidade Ativa", rankMax: 3, itemUuid: it.uuid, prerequisitos: [{ id: "empoderamento-estelar", linhaVisivel: false }, { id: "explosao-purpura", linhaVisivel: false }] });
  }
  {
    const it = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mago-onisciencia", {
      name: "Onisciência", type: "habilidade", img: "icons/magic/perception/eye-tendrils-web-purple.webp",
      system: { rankMax: 6, prioridadeIndicador: "PA", acoes: [{ nome: "Aprender magia", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", aprenderMagia: true }],
        descricao: naurenMontarDescricao({ regra: "Você adquire 1 magia nova, à sua escolha, da lista da classe. Para cada ponto além do 1º nesta habilidade, adquira uma nova magia.", automatico: "Ação \"Aprender magia\": lista as magias de Mago que você não tem; limite = rank; a magia entra na próxima página do Grimório.", manual: "" }) }
    });
    nos.push({ id: "onisciencia", x: 69.9, y: 91.05, largura: 7.1, altura: 5.0, nome: "Onisciência", tipo: "Habilidade Passiva", rankMax: 6, itemUuid: it.uuid, prerequisitos: [{ id: "adentrar-o-infinito", linhaVisivel: false }] });
  }
  return nos;
}

async function naurenSemearSubclasseMago(pack, packHabilidades, packCondicoes, packMagias) {
  const nosNovos = await naurenSemearSubclasseMagoNova(pack, packHabilidades, packCondicoes, packMagias);

  await naurenGarantirItemNoPack(pack, "subclasse-mago", {
    name: "Mago — Subclasses", type: "subclasse", img: "icons/sundries/books/book-black-grey.webp",
    system: {
      identifier: "mago-subclasses", classeIdentifier: "mago",
      descricao: "<p>As 3 vias do Mago, sobre a mesma árvore: <b>Elemental</b> (topo) - fogo, gelo e raio em área. <b>Grimório</b> (meio) - o livro como arma: páginas extras, ordem das magias e conjuração fora da página. <b>Astral</b> (base) - estrelas, espaço e matéria.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("mago"), zoomFundo: 100,
      nos: nosNovos
    }
  });
}


/**
 * Semeia as Habilidades do Sacerdote (Cap. IV). O núcleo mecânico
 * ("Provação do Entrelaço" - escolher entre arriscar falha ou aceitar
 * penitência a cada conjuração) é narrativo por natureza (rastrear
 * conjurações consecutivas sem penitência e a chance de falha crescente
 * não tem um contador dedicado no sistema). Onde a Penitência em si é uma
 * fórmula determinística (mais dano/cura, remove condição, concede Dado
 * de Destino), construí uma 2ª Ação dentro da mesma Magia representando
 * o caminho "aceitei a penitência" - o jogador escolhe qual clicar.
 */
async function naurenSemearHabilidadesSacerdote(pack, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidFortitudo = await buscarCondicaoUuid("condicao-fortitudo");
  const uuidOracaoNascimento = await buscarCondicaoUuid("condicao-oracao-do-nascimento");
  const uuidOracaoVida = await buscarCondicaoUuid("condicao-oracao-da-vida");
  const uuidOracaoPrisma = await buscarCondicaoUuid("condicao-oracao-do-prisma");
  const uuidQueimando = await buscarCondicaoUuid("condicao-queimando");
  const uuidCego = await buscarCondicaoUuid("condicao-cego");
  const uuidSemDestinoNaRodada = (await naurenGarantirItemNoPack(packCondicoes, "condicao-sem-destino-na-rodada", {
    name: "Caminho Rompido", type: "condicao", img: "icons/magic/light/explosion-star-teal.webp",
    system: {
      duracaoRodadas: 0, duracaoModo: "cena", destinoCustaEstresse: true,
      descricao: naurenMontarDescricao({ regra: "Origem: Romper o Caminho (Sacerdote, Herege da Luz). Dura a cena. Não pode usar Dados de Destino, a menos que sofra 1 ponto de Estresse; depois de pagar, volta a usar normalmente.", automatico: "na janela de rerolar com Destino, a 1ª rerolagem custa também 1 Estresse e tira esta Condição; com o Estresse no máximo, não dá para rerolar.", manual: "" })
    }
  })).uuid;

  const provacaoDoEntrelaco = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-provacao-do-entrelaco", {
    name: "Provação do Entrelaço", type: "habilidade", img: "icons/magic/holy/prayer-hands-glowing-yellow.webp",
    system: {
      // Contador de "conjurações consecutivas sem penitência" (ver
      // Teste de Falha Escalonado abaixo, e "penitenciaTesteContadorRecurso"
      // em cada Palavra de Destino) - "resetarNoEscopo: combate" reinicia
      // o risco ao final de cada combate (mesmo exemplo já documentado
      // no próprio campo do sistema), além de zerar sempre que aceitar
      // uma Penitência (ver campoAcao > usaPenitencia).
      recursosDeclarados: [{
        id: "provacaoentrelaco", nome: "Provação do Entrelaço (risco)", maxFormula: "6",
        icone: "fa-dice-d6", cor1: "#8a2e2e", cor2: "#c24b4b", resetarNoEscopo: "combate"
      }],
      acoes: [{
        nome: "Ver o risco atual", custoEstamina: 0, custoMana: 0, prioridadeIndicador: "NP",
        usaTesteDeFalhaEscalonado: true, testeFalhaDado: "1d6", testeFalhaSoMostrar: true,
        testeFalhaContadorRecurso: "recursoCustom:provacaoentrelaco",
        testeFalhaIncrementaAoUsar: false, testeFalhaTextoFalha: "A magia falha!"
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. O Sacerdote não conjura apenas com Mana: ele oferece parte de si. Toda vez que usa uma magia, escolhe: <b>Evitar a penitência</b> (conjura sem se ferir, mas rola 1d6; se tirar 1, a magia falha; a cada conjuração consecutiva sem penitência a chance de falha aumenta: 1-2, depois 1-3, e assim por diante) ou <b>Aceitar a penitência</b> (sofre o dano ou o Estresse descrito na magia; o efeito não pode falhar e ainda ganha um bônus adicional).", automatico: "ao conjurar uma Palavra de Destino aparece a escolha entre Evitar e Aceitar, já mostrando o risco atual; a barra \"Provação do Entrelaço (risco)\" conta as conjurações seguidas sem penitência, zera ao aceitar, quando a magia falha e no fim do combate. Se a magia falhar, não gasta Estamina nem Mana e o risco volta a 1. A Ação \"Ver o risco atual\" só mostra o risco no chat.", manual: "" })
    }
  });

  const sanatio = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-sanatio", {
    name: "Palavra de Destino: Sanatio", type: "magia", img: "icons/magic/light/explosion-star-pink.webp",
    system: {
      rankMax: 4,
      ehMagiaDeSacerdote: true,
      acoes: [{
        nome: "Sanatio", custoEstamina: 1, custoMana: 1, alcance: "6m", modoAlvo: "selecionado", modoAlvoTravado: true,
        // 0.94.13 (livro 0.8.1): a cura base fica 1d6 + PdM; quem cresce com o nível é o bônus de penitência,
        // em QUANTIDADE de dados (1d6 → 2d6 → 3d6 → 4d6). O Círculo da Graça sobe o TIPO do dado (d6 → d8...).
        curas: [{ formula: "1d6+@poderMagia", aplicarNoAlvo: true, porRank: [] }],
        usaPenitencia: true,
        penitenciaTesteDado: "1d6",
        penitenciaTesteContadorRecurso: "recursoCustom:provacaoentrelaco",
        penitenciaCustoRecurso: "vida",
        penitenciaCustoQuantidade: "1d4",
        // Bônus de penitência escala em ranks DIFERENTES da cura base
        // acima (que só sobe no rank 3/nível 10) - já sobe no rank 2/nível 6.
        penitenciaBonusCuraDado: "1d6",
        penitenciaBonusCuraDadoPorRank: [{ rank: 2, formula: "2d6" }, { rank: 3, formula: "3d6" }, { rank: 4, formula: "4d6" }],
        penitenciaRemoverCondicaoOuEstresse: true
      }],
      descricao: naurenMontarDescricao({ regra: "Magia (✦). Alcance: 6m. Custo: 1 Estamina, 1 Mana. Cura você ou um aliado em 1d6 + Poder Mágico. Bônus de Penitência: se aceitar sofrer 1d4 de dano verdadeiro, a cura aumenta em +1d6 e o alvo remove 1 acúmulo de uma Condição ou 1 ponto de Estresse. O bônus de penitência sobe para 2d6 no nível 6, 3d6 no 10 e 4d6 no 14. O Círculo da Graça (Subclasse) sobe o tipo do dado (d6 → d8 → d10 → d12), na cura e no bônus.", automatico: "a escolha Evitar/Aceitar aparece ao conjurar; aceitando, o dano em você, o dado extra e a escolha do que remover (só Condições negativas ou Estresse) saem sozinhos; a Subclasse (Toque da Graça, Círculo da Graça, Costurar a Vida, Símbolo Sagrado) entra na conta e aparece no card.", manual: "" })
    }
  });

  const condemnatio = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-condemnatio", {
    name: "Palavra de Destino: Condemnatio", type: "magia", img: "icons/magic/light/explosion-star-small-orange.webp",
    system: {
      rankMax: 5,
      ehMagiaDeSacerdote: true,
      acoes: [{
        nome: "Condemnatio", custoEstamina: 1, custoMana: 2, alcance: "6m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{
          formula: "1d6+@poderMagia", aplicarNoAlvo: true,
          porRank: [{ rank: 2, formula: "1d8+@poderMagia" }, { rank: 3, formula: "1d10+@poderMagia" }, { rank: 4, formula: "1d12+@poderMagia" }, { rank: 5, formula: "1d20+@poderMagia" }]
        }],
        usaPenitencia: true,
        penitenciaTesteDado: "1d6",
        penitenciaTesteContadorRecurso: "recursoCustom:provacaoentrelaco",
        penitenciaCustoRecurso: "vida",
        penitenciaCustoQuantidade: "1d6",
        penitenciaSemPrioridade: true,
        // 2 slots pré-configurados, INATIVOS por padrão - "Toque
        // Abrazador" (Subclasse Penitente) liga o 1º (Queimando, vale
        // sempre) via campoCustomizado; "Flash de Luz" (Subclasse
        // Penitente) liga o 2º (Cego), mas só deve valer na versão COM
        // Penitência - "@penitenciaAceita" (ver _substituirAtributosNaFormula)
        // resolve pra 1/0 e filtra isso sem precisar de Ações separadas.
        condicoesAplicadas: [
          { uuid: uuidQueimando, acumulos: 1, ativo: false, soSeAcertar: true, perguntarParaEvitar: false },
          { uuid: uuidCego, acumulos: 1, ativo: false, soSeAcertar: true, perguntarParaEvitar: false, condicaoParaAtivar: "@penitenciaAceita" },
          { uuid: uuidSemDestinoNaRodada, acumulos: 1, ativo: false, soSeAcertar: true, perguntarParaEvitar: false }
        ]
      }],
      descricao: naurenMontarDescricao({ regra: "Magia (✦). Alcance: 6m. Custo: 1 Estamina, 2 Mana. Realize um ataque mágico que causa 1d6 + Poder Mágico de dano a um inimigo. Bônus de Penitência: se aceitar sofrer 1d6 de dano verdadeiro, este ataque não gera Prioridade. No nível 7 o dano se torna 1d8; no 11, 1d10; no 15, 1d12; no 18, 1d20.", automatico: "ataque com Poder Mágico; com penitência o card marca N/P e o alvo não tem Bloquear, Esquivar nem Contra-Atacar; a Subclasse (Toque Abrazador, Flash de Luz, Romper o Caminho) aplica as Condições sozinha.", manual: "" })
    }
  });

  const fortitudo = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-fortitudo", {
    name: "Palavra de Destino: Fortitudo", type: "magia", img: "icons/magic/light/explosion-star-glow-blue-purple.webp",
    system: {
      rankMax: 4,
      ehMagiaDeSacerdote: true,
      acoes: [{
        nome: "Fortitudo", custoEstamina: 2, custoMana: 2, alcance: "6m", modoAlvo: "selecionado", modoAlvoTravado: true,
        // "copiarRankDoItem" faz a Condição aplicada nascer com
        // "rankAtual" = rank desta Magia - a Condição "Fortitudo" já
        // tem seu próprio "modificadores > vida > porRank" (6→12→16→20,
        // Estresse fixo em +1) configurado no compêndio, então basta
        // isto pra escalar certo, sem duplicar a tabela aqui.
        condicoesAplicadas: [{ uuid: uuidFortitudo, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, copiarRankDoItem: true }],
        usaPenitencia: true,
        penitenciaTesteDado: "1d6",
        penitenciaTesteContadorRecurso: "recursoCustom:provacaoentrelaco",
        penitenciaCustoRecurso: "estresse",
        penitenciaCustoQuantidade: "1",
        // Muda de "1 aliado escolhido" pra "todos os aliados num raio
        // de 6m" quando a Penitência é aceita (ver campoAcao >
        // penitenciaMudaParaArea) - coloca um Template normal no mapa,
        // filtrado só pra aliados.
        penitenciaMudaParaArea: true,
        penitenciaAreaTamanho: "6",
        penitenciaAreaTipo: "circle",
        penitenciaAreaDisposicao: "aliados",
        penitenciaAreaExcluirEu: true
      }],
      descricao: naurenMontarDescricao({ regra: "Magia (✦). Alcance: 6m. Custo: 2 Estamina, 2 Mana. Duração: 1 hora. Concede a um aliado +6 de Vida máxima e aumenta em 1 o limite de Estresse. Bônus de Penitência: se aceitar sofrer 1 de Estresse, o efeito se estende a todos os aliados num raio de 6 metros. No nível 8 o bônus de Vida vai a 12; no 12, a 16; no 16, a 20.", automatico: "a Condição Fortitudo entra no aliado com o valor do seu nível; com penitência, você sofre 1 Estresse e a área de 6m pega os aliados.", manual: "remover a Condição depois de 1 hora (o sistema não conta horas)." })
    }
  });

  const benedictio = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-benedictio", {
    name: "Palavra de Destino: Benedictio", type: "magia", img: "icons/magic/light/explosion-star-glow-blue.webp",
    system: {
      ehMagiaDeSacerdote: true,
      acoes: [{
        nome: "Benedictio", custoEstamina: 1, custoMana: 2, alcance: "9m", modoAlvo: "selecionado", modoAlvoTravado: true,
        // Bug real corrigido: faltava "numeroAlvos" - "selecionado" sem
        // isso usa o padrão de 1 alvo só, mesmo marcando 3 aliados com T
        // (o sistema cortava a lista pros "1 primeiros marcados", sem
        // avisar por quê). Manual: "Escolha até 3 aliados".
        numeroAlvos: 3, alvoSoAliadosMenosEu: true,
        gastosRecurso: [{ recurso: "destino", quantidade: "-1", ativo: true, soSeAcertar: false }],
        usaPenitencia: true,
        penitenciaTesteDado: "1d6",
        penitenciaTesteContadorRecurso: "recursoCustom:provacaoentrelaco",
        penitenciaCustoRecurso: "vida",
        penitenciaCustoQuantidade: "1d6",
        // Dobra "destino: -1" pra "-2" (2 Dados de Destino em vez de 1)
        // quando a Penitência é aceita.
        penitenciaDobraGastosRecurso: true
      }],
      descricao: naurenMontarDescricao({ regra: "Magia (✦). Alcance: 9m. Custo: 1 Estamina, 2 Mana. Escolha até 3 aliados. Cada um recupera 1 Dado de Destino. Bônus de Penitência: se aceitar sofrer 1d6 de dano verdadeiro, o efeito se amplia para 2 Dados de Destino. No nível 20, esses Dados de Destino extras, quando usados em uma rolagem, são considerados sucessos garantidos.", automatico: "marque até 3 aliados (tecla T) e use; o Dado (ou os 2) entra em cada um. Não vale em você nem em inimigos.", manual: "nível 20: o Dado extra usado numa rolagem conta como sucesso garantido (decidir na mesa)." })
    }
  });

  const redemptio = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-redemptio", {
    name: "Palavra de Destino: Redemptio", type: "magia", img: "icons/magic/light/explosion-star-teal-purple.webp",
    system: {
      ehMagiaDeSacerdote: true,
      acoes: [{
        nome: "Redemptio", custoEstamina: 3, custoMana: 5, alcance: "1m", modoAlvo: "selecionado", modoAlvoTravado: true,
        curas: [{ formula: "1+@penitenciaAceita*(@vidaMaxAlvo-1)", aplicarNoAlvo: true }],
        condicoesAplicadas: [],
        efeitoPermanenteNome: "Redemptio: Vida máxima reduzida", efeitoPermanenteCampo: "vida", efeitoPermanenteValor: "-3", efeitoPermanenteValorPenitencia: "-6",
        usaPenitencia: true,
        penitenciaTesteDado: "1d6",
        penitenciaTesteContadorRecurso: "recursoCustom:provacaoentrelaco",
        // Sem custo "sofrido em você mesmo" adicional aqui - a Penitência
        // desta Magia já É o dobro do custo normal (ver
        // penitenciaDobraCustoPrincipal/penitenciaDobraCondicoesAcumulos
        // abaixo), não um dano/estresse extra por cima.
        penitenciaDobraCustoPrincipal: true, // 3/5 → 6/10 Estamina/Mana
        penitenciaDobraCondicoesAcumulos: false,
        penitenciaTextoEfeitoNarrativo: "O aliado renasce com os atributos plenos e Vida cheia, em vez de pela metade e 1 PV.",
        // "Revive um aliado MORTO" - narrativo por natureza (o sistema
        // não distingue "morto" de "vida 0" automaticamente, nem
        // reduz atributos pela metade sozinho) - aplique manualmente
        // os atributos pela metade (ou plenos, com Penitência) e a
        // vida atual (1, ou cheia com Penitência) ao reviver.
      }],
      descricao: naurenMontarDescricao({ regra: "<b>Saiu da progressão no livro 0.8 (o nível 9 agora dá Palavra de Destino: Aureum).</b> Quem já tem continua com ela. Revive um aliado morto, trazendo-o de volta à vida com metade de todos os seus atributos e com 1 Ponto de Vida. Custo: 3 Estamina, 5 Mana e reduzir 3 da sua Vida máxima permanentemente. Bônus de Penitência: se aceitar dobrar o custo (6 Estamina, 10 Mana e 6 da sua Vida máxima permanentemente), o aliado renasce com os atributos sem modificações e com a Vida cheia.", automatico: "custo (dobrado com penitência); a redução de Vida máxima vai para o Sacerdote como o Efeito permanente \"Redemptio: Vida máxima reduzida\" (-3, ou -6 com penitência, somando a cada uso); o aliado volta com 1 PV, ou com a Vida cheia com penitência.", manual: "sem penitência: reduzir os atributos do aliado pela metade." })
    }
  });

  const oracoesDoCiclo = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-oracoes-do-ciclo", {
    name: "Orações do Ciclo", type: "habilidade", img: "icons/magic/light/explosion-star-glow-purple.webp",
    system: {
      rankMax: 3,
      acoes: [
        {
          nome: "Rezar — Oração do Nascimento", custoEstamina: 0, custoMana: 0, alcance: "9m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 9, modoAlvo: "area", modoAlvoTravado: true,
          areaDisposicao: "aliados",
          condicoesAplicadas: [{ uuid: uuidOracaoNascimento, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, grupoExclusivo: "oracoes-do-ciclo" }]
        },
        {
          nome: "Rezar — Oração da Vida", custoEstamina: 0, custoMana: 0, alcance: "9m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 9, modoAlvo: "area", modoAlvoTravado: true,
          areaDisposicao: "aliados",
          condicoesAplicadas: [{ uuid: uuidOracaoVida, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, grupoExclusivo: "oracoes-do-ciclo" }]
        },
        {
          nome: "Rezar — Oração do Prisma", custoEstamina: 0, custoMana: 0, alcance: "9m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 9, modoAlvo: "area", modoAlvoTravado: true,
          areaDisposicao: "aliados",
          condicoesAplicadas: [{ uuid: uuidOracaoPrisma, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, grupoExclusivo: "oracoes-do-ciclo" }]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Ritual diário ao amanhecer (10 minutos, sem custo). Escolha uma oração: Nascimento (Origo: todos os aliados ganham +1 Dado de Destino máximo), Vida (Vita: o grupo recebe +1 de Defesa e +1 em testes de Esquiva) ou Prisma (Prismats: todos os aliados podem usar Dados de Destino para rolar novamente em caso de Perjúrio do Acaso). Dura até o próximo dia. Nos níveis 17 e 19, mais uma oração ativa (não repetidas), até 3.", automatico: "cada Ação \"Rezar\" coloca uma área de 9m e aplica a Condição da oração em você e nos aliados dentro dela; cada um fica com no máximo 1 oração (2 no nível 17, 3 no 19): rezar outra tira a mais antiga.", manual: "remover as Condições no amanhecer seguinte (o sistema não conta dias)." })
    }
  });

  // Livro 0.8 - Palavra de Destino: Aureum (nível 9, passiva), no lugar de Redemptio.
  const aureum = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-sacerdote-aureum", {
    name: "Palavra de Destino: Aureum", type: "habilidade", img: "icons/sundries/gaming/dice-runed-tan.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva, nível 9. No início de cada cena de combate você pode rolar 1d20 e poderá usar o resultado desse d20 durante a cena de combate. Caso o resultado seja 20, além de seu grupo adquirir 1 Dado de Acalanto do Destino, você recebe +1 em seu atributo de Destino permanentemente. O Dado de Acalanto do Destino só pode ser usado para um dos efeitos: sucesso garantido em um teste; erro garantido em um teste; ou garantir que um personagem, ao chegar a 0 pontos de vida, fique automaticamente com 1 ponto de vida.", automatico: "quando você entra num combate, aparece \"Aureum: rolar 1d20?\"; o resultado fica guardado e a janela de rolagem (rerolar com Destino) oferece \"Usar d20 do Aureum\" até você usar ou o combate acabar. Num 20: +1 no Destino (base, permanente) e +1 Dado de Acalanto no item Grupo, que tem o botão \"Usar Acalanto\" (sucesso garantido, erro garantido ou não cair a 0).", manual: "" })
    }
  });

  return {
    aureum: aureum.uuid,
    provacaoDoEntrelaco: provacaoDoEntrelaco.uuid,
    sanatio: sanatio.uuid,
    condemnatio: condemnatio.uuid,
    fortitudo: fortitudo.uuid,
    benedictio: benedictio.uuid,
    redemptio: redemptio.uuid,
    oracoesDoCiclo: oracoesDoCiclo.uuid
  };
}

/** Semeia o item de Classe do Sacerdote, ligando cada nível às Habilidades já criadas. */
async function naurenSemearClasseSacerdote(pack, h, uuidDarPrioridade) {
  await naurenGarantirItemNoPack(pack, "classe-sacerdote", {
    name: "Sacerdote", type: "classe", img: "icons/magic/holy/barrier-shield-winged-blue.webp",
    system: {
      identifier: "sacerdote",
      descricao: "<p>O Sacerdote é o corpo que a fé escolheu para continuar existindo. Em um mundo onde o Criador silenciou, ele sangra para manter o milagre vivo. Suas orações não pedem, exigem; seus milagres não curam, remendam o destino.</p>",
      niveis: [
        { nivel: 1, itensConcedidos: [{ uuid: h.provacaoDoEntrelaco }, { uuid: h.sanatio }, { uuid: uuidDarPrioridade }], upgradesDeRank: [] },
        { nivel: 2, itensConcedidos: [{ uuid: h.condemnatio }], upgradesDeRank: [] },
        { nivel: 3, itensConcedidos: [{ uuid: h.fortitudo }], upgradesDeRank: [] },
        { nivel: 4, itensConcedidos: [{ uuid: h.benedictio }], upgradesDeRank: [] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.sanatio, novoRank: 2 }] },
        { nivel: 7, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.condemnatio, novoRank: 2 }] },
        { nivel: 8, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.fortitudo, novoRank: 2 }] },
        // Livro 0.8: Aureum no lugar de Redemptio (quem já tem Redemptio continua com ela).
        { nivel: 9, itensConcedidos: [{ uuid: h.aureum }], upgradesDeRank: [] },
        { nivel: 10, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.sanatio, novoRank: 3 }] },
        { nivel: 11, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.condemnatio, novoRank: 3 }] },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.fortitudo, novoRank: 3 }] },
        { nivel: 13, itensConcedidos: [{ uuid: h.oracoesDoCiclo }], upgradesDeRank: [] },
        { nivel: 14, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.sanatio, novoRank: 4 }] },
        { nivel: 15, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.condemnatio, novoRank: 4 }] },
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.fortitudo, novoRank: 4 }] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.oracoesDoCiclo, novoRank: 2 }] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.condemnatio, novoRank: 5 }] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.oracoesDoCiclo, novoRank: 3 }] },
        { nivel: 20, itensConcedidos: [], upgradesDeRank: [] }
      ]
    }
  });
}

/**
 * Semeia as Habilidades do Druida (Cap. IV) - a última classe do manual.
 * Três magias integram direto com Condições já existentes (Raízes da
 * Terra Ancestral → Preso, Névoa de Esporos → Envenenamento) ou novas
 * (Infusão Floral, Jardim das Flores Silvestres). "Força da Natureza"
 * segue o mesmo padrão de escolha diária de "Orações do Ciclo"
 * (Sacerdote): 3 Ações que aplicam uma Condição em si mesmo. A mecânica
 * de "Crescimento" (gastar mais Mana pra melhorar QUALQUER magia) é
 * modular demais pra construir uma 2ª Ação em cada uma das 7 magias sem
 * inflar demais esta leva - fica anotada em cada uma, como um ajuste
 * manual de custo/fórmula.
 */
async function naurenSemearHabilidadesDruida(pack, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidPreso = await buscarCondicaoUuid("condicao-preso");
  const uuidEnvenenamento = await buscarCondicaoUuid("condicao-envenenamento");
  const uuidEsporos = await buscarCondicaoUuid("condicao-esporos-venenosos");
  const uuidInfusaoFloral = await buscarCondicaoUuid("condicao-infusao-floral");
  const uuidJardim = await buscarCondicaoUuid("condicao-jardim-das-flores-silvestres");
  const uuidSabedoria = await buscarCondicaoUuid("condicao-forca-da-natureza-sabedoria");
  const uuidFuria = await buscarCondicaoUuid("condicao-forca-da-natureza-furia");
  const uuidResiliencia = await buscarCondicaoUuid("condicao-forca-da-natureza-resiliencia");
  const uuidFormaDeBestiario = await buscarCondicaoUuid("condicao-forma-de-bestiario");

  const crescimento = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-crescimento", {
    name: "Crescimento", type: "habilidade", img: "icons/magic/nature/plant-sprout-hand-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Suas magias podem ser melhoradas através de Crescimento: cada magia com essa opção diz quanto de Mana extra rende quanto de efeito extra (ex.: +2 Mana = +1d8 de dano). Só pode usar Crescimento uma vez por magia, por conjuração.", automatico: "ao conjurar uma magia com Crescimento, a janela deixa escolher 0 ou 1 nível (2 com a Forma Arauto Lunar), cobra a Mana extra e aplica o efeito extra da magia.", manual: "" })
    }
  });

  const florescerDeEspinhos = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-florescer-de-espinhos", {
    name: "Florescer de Espinhos", type: "magia", img: "icons/magic/nature/root-vine-barrier-wall-brown.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Florescer de Espinhos", custoEstamina: 2, custoMana: 2, alcance: "9m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCrescimento: true, crescimentoCustoPorNivel: "2",
        usaCondicoesAlvoMultiplas: true, condicoesAlvoMultiplas: [uuidPreso, uuidEnvenenamento, uuidEsporos], logicaCondicoesAlvo: "ou",
        danos: [{ formula: "2d8+@poderMagia+(@crescimento)d8+(@alvoTemCondicao*2)", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Cipós cobertos de espinhos venenosos brotam das suas mãos. Ataque mágico: 2d8 + Poder de Magia. Se o alvo já estiver Enraizado (Preso) ou Envenenado, +2 de dano. Crescimento: +2 Mana, +1d8 de dano. Subclasse (Crescimento) — Raízes Afiadas: +2 de dano por rodada de combate a partir da 2ª, sem teto.", automatico: "ataque mágico 2d8 + Poder de Magia; +2 de dano se o alvo estiver Preso, Envenenado ou com Esporos (o card mostra); Crescimento: o popup pergunta quantos níveis investir (+2 Mana cada) e soma 1d8 por nível; com Raízes Afiadas o bônus da rodada entra sozinho.", manual: "" })
    }
  });

  const comungar = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-comungar", {
    name: "Comungar", type: "habilidade", img: "icons/magic/nature/leaf-drip-light-green.webp",
    system: {
      prioridadeIndicador: "NP",
      rankMax: 1,
      // Usos no nível do ITEM (não de uma Ação específica) - as duas
      // Ações abaixo ("Vida"/"Mana") são a MESMA Habilidade com 1
      // uso/dia no manual, compartilhado entre elas, não duas Ações
      // com 1 uso cada.
      usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "dia",
      usosMaxPorNivel: [{ nivel: 2, valor: 1 }, { nivel: 6, valor: 2 }, { nivel: 10, valor: 3 }, { nivel: 17, valor: 4 }, { nivel: 19, valor: 5 }],
      acoes: [
        {
          nome: "Comungar — Vida", custoEstamina: 2, alcance: "3m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "aliados",
          usaUsos: true,
          usaCustoPorNivel: true, custoEstaminaPorNivel: [{ nivel: 9, valor: 0 }],
          curas: [{ formula: "1d6", aplicarNoAlvo: true }]
        },
        {
          nome: "Comungar — Mana", custoEstamina: 2, alcance: "3m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "aliados",
          usaUsos: true,
          usaCustoPorNivel: true, custoEstaminaPorNivel: [{ nivel: 9, valor: 0 }],
          gastosRecurso: [{ recurso: "mana", quantidade: "-1d6", ativo: true, soSeAcertar: false }]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Uma onda de energia verde se expande num raio de 3m ao seu redor. Todos os aliados na área recuperam 1d6 PV OU 1d6 Mana, à escolha (use a Ação correspondente). 1 uso por dia no nível 2, subindo pra 5 usos no nível 19 (2 no nível 6, 3 no 10, 4 no 17) No nível 9, Comungar deixa de custar Estamina. Subclasse (Restauradores) — Transbordar: se investido, \"Comungar — Mana\" restaura 1d6+1 (rank 1), 1d6+2 (rank 2) ou 1d6+3 (rank 3) em vez de 1d6.", automatico: "área de 3m em você: \"Comungar — Vida\" cura 1d6 e \"Comungar — Mana\" restaura 1d6 de Mana em cada aliado na área; os usos por dia sobem com o nível e valem para as duas Ações juntas; a partir do nível 9 não custa Estamina.", manual: "" })
    }
  });

  const infusaoFloral = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-infusao-floral", {
    name: "Infusão Floral", type: "magia", img: "icons/magic/nature/root-vine-spiral-thorns-teal.webp",
    system: {
      prioridadeIndicador: "PA",
      // rankMax 3 porque "Comunhão Natural" (Subclasse Restauradores) sobe
      // esta Habilidade até rank 3 - o rank é copiado pra dentro da
      // Condição aplicada (copiarRankDoItem), que tem as tabelas "Por Rank"
      // do dado de cura. Sem este rankMax, a ficha mostraria "3 / 1".
      rankMax: 3,
      acoes: [{
        marcadaComoCura: true,
        nome: "Infusão Floral", custoEstamina: 1, custoMana: 2, alcance: "6m", modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCrescimento: true, crescimentoCustoPorNivel: "2",
        condicoesAplicadas: [{ uuid: uuidInfusaoFloral, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, copiarRankDoItem: true, duracaoExtraPorCrescimento: "3*@crescimento" }]
      }],
      descricao: naurenMontarDescricao({ regra: "Pétalas místicas se dissolvem sobre o corpo do aliado, criando um perfume curativo que age lentamente. Aplica a Condição \"Infusão Floral\" (cura 1d4+Poder de Magia no início de cada turno, de qualquer um, pelos próximos 3 turnos. Crescimento: +2 Mana, a duração aumenta em 3 turnos por nível investido. Subclasse (Restauradores) — Comunhão Natural: se investido, o dado de cura sobe pra 1d6/1d8/1d10 automaticamente (rank desta Habilidade é copiado pra dentro da Condição aplicada).", automatico: "aplica a Condição \"Infusão Floral\" (cura no início de cada turno, de qualquer um, por 3 turnos); Crescimento: +3 turnos por nível (+2 Mana cada).", manual: "" })
    }
  });

  const raizesDaTerraAncestral = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-raizes-da-terra-ancestral", {
    name: "Raízes da Terra Ancestral", type: "magia", img: "icons/magic/earth/projectile-stone-bullet-pink.webp",
    system: {
      prioridadeIndicador: "PI",
      // rankMax 2 porque "Restaurar o Verde" (Subclasse Restauradores)
      // sobe esta Habilidade até rank 2, o que ativa a tabela
      // "numeroAlvosPorRank" abaixo (1 alvo -> 2 alvos no rank 1 -> 3
      // alvos no rank 2).
      rankMax: 2,
      acoes: [{
        nome: "Raízes da Terra Ancestral", custoEstamina: 2, custoMana: 2, alcance: "8m", modoAlvo: "selecionado", modoAlvoTravado: true,
        numeroAlvos: 1, numeroAlvosPorRank: [{ rank: 1, quantidade: 2 }, { rank: 2, quantidade: 3 }],
        usaCrescimento: true, crescimentoCustoPorNivel: "2",
        condicoesAplicadas: [{ uuid: uuidPreso, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "1+@crescimento" }]
      }],
      descricao: naurenMontarDescricao({ regra: "O solo se abre e raízes cobertas de musgo sobem como serpentes vivas, envolvendo as pernas do inimigo: o alvo fica Preso. Caso seja atingido por fogo, perde a condição Preso, mas sofre 1 acúmulo de Queimando. Crescimento: ao gastar +2 de Mana, as raízes ficam mais fortes, aumentando em 1 o custo de Estamina para sair do Preso causado por esta magia.", automatico: "Preso no alvo (sair custa Estamina, com Crescimento +1); número de alvos por rank.", manual: "se o alvo for atingido por fogo: remover o Preso e aplicar 1 acúmulo de Queimando (o sistema ainda não distingue dano de fogo)." })
    }
  });

  const jardimDasFloresSilvestres = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-jardim-das-flores-silvestres", {
    name: "Jardim das Flores Silvestres", type: "magia", img: "icons/magic/nature/root-vine-coiled-crook.webp",
    system: {
      prioridadeIndicador: "NP",
      acoes: [{
        nome: "Jardim das Flores Silvestres", custoEstamina: 2, custoMana: 3, alcance: "6m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "nenhum",
        usaCrescimento: true, crescimentoCustoPorNivel: "2",
        usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0",
        templatePersistenteEventoPeriodico: "inicioRodada", templatePersistenteAplicarAoCriar: true, templatePersistenteDisposicao: "aliados",
        templatePersistenteCondicaoUuid: uuidJardim, templatePersistenteCondicaoAcumulos: "1",
        templatePersistenteModificadorExtraPorCrescimento: "1*@crescimento",
        templatePersistenteSustentadoRecurso: "mana", templatePersistenteSustentadoQuantidade: "2",
        templatePersistenteSustentarPorRodada: true,
        templatePersistenteRegeneraRecurso: "mana", templatePersistenteRegeneraQuantidade: "1"
      }],
      descricao: naurenMontarDescricao({ regra: "Convoca um campo de flores que desabrocha sob os pés dos aliados. Você e aliados JÁ dentro da área recebem \"Jardim das Flores Silvestres\" (+2 Defesa) no instante em que a magia é lançada. No início de cada rodada, você pode gastar 2 de Mana para sustentar. Você também recupera 1 de Mana automaticamente no início do SEU turno. Crescimento: +2 Mana, +1 de Defesa adicional por nível investido. Subclasse (Restauradores) — Topiário: se investido, o raio da área sobe de 3m pra 4m (rank 1), 5m (rank 2) ou 6m (rank 3). Subclasse (Andarilhos das Peles) — Fortificar as Bênçãos: se investido, a duração aumenta em 1 rodada por rank.", automatico: "área de 3m: você e aliados já dentro recebem +2 de Defesa na hora; no início de cada rodada o sistema pergunta se você sustenta (2 Mana) e renova para quem estiver dentro; recusar (ou faltar Mana) apaga a área; você recupera 1 de Mana no início do seu turno; Crescimento: +1 de Defesa por nível.", manual: "" })
    }
  });

  const forcaDaNatureza = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-forca-da-natureza", {
    name: "Força da Natureza", type: "habilidade", img: "icons/magic/nature/root-vine-entangled-hand.webp",
    system: {
      rankMax: 3,
      acoes: [
        { nome: "Força da Natureza — Sabedoria", condicaoEmMimUuid: uuidSabedoria, condicaoEmMimAcumulos: "1", modoAlvo: "nenhum" },
        { nome: "Força da Natureza — Fúria", condicaoEmMimUuid: uuidFuria, condicaoEmMimAcumulos: "1", modoAlvo: "nenhum" },
        { nome: "Força da Natureza — Resiliência", condicaoEmMimUuid: uuidResiliencia, condicaoEmMimAcumulos: "1", modoAlvo: "nenhum" }
      ],
      limitesDeGrupo: [{ grupo: "forca-natureza", maximo: 1, maximoIgualAoRank: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva - escolha diária. Ao iniciar o dia, escolha Fúria, Resiliência ou Sabedoria (use a Ação correspondente, sem custo) - cada uma soma seu atributo de Estamina ao meta atributo indicado. A partir do rank 2 (nível 12), pode ter 1 efeito adicional simultâneo - no rank 3 (nível 18), todos simultâneos - use mais de uma Ação nesse caso.", automatico: "cada Ação aplica a Condição da escolha (+Estamina no meta atributo, sem custo); com mais escolhas do que o rank permite (1/2/3), a mais antiga sai sozinha e o card avisa.", manual: "trocar a escolha só ao iniciar o dia." })
    }
  });

  const nevoaDeEsporos = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-nevoa-de-esporos", {
    name: "Névoa de Esporos", type: "magia", img: "icons/magic/nature/mushroom-glow-red.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Névoa de Esporos", custoEstamina: 3, custoMana: 3, alcance: "12m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "nenhum",
        usaCrescimento: true, crescimentoCustoPorNivel: "2", templateTamanhoExtraPorCrescimento: "3*@crescimento",
        usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "2",
        templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteDisposicao: "inimigos",
        templatePersistenteCondicaoUuid: uuidEsporos, templatePersistenteCondicaoAcumulos: "1",
        templatePersistenteOverrideFormulaCondicao: "1d4"
      }],
      descricao: naurenMontarDescricao({ regra: "Libera uma nuvem de esporos verdes com aroma adocicado, mas mortal. No início de cada turno enquanto a névoa durar, todos os inimigos que estiverem dentro recebem 1 acúmulo de \"Esporos Venenosos\" (um Envenenamento que acumula), que causa 1d4 de dano por acúmulo. Crescimento: +2 Mana, o raio da nuvem aumenta em 3m por nível.", automatico: "a névoa dura 2 rodadas e some sozinha. No início de cada turno, os inimigos dentro ganham 1 acúmulo de Esporos Venenosos e sofrem 1d4 por acúmulo. Crescimento (1 vez): +2 Mana e +3m de raio, escolhido antes de colocar a área.", manual: "" })
    }
  });

  await naurenGarantirItemNoPack(packCondicoes, "condicao-druidismo-lagoa", {
    name: "Druidismo: Lagoa", type: "condicao", img: "icons/magic/nature/leaf-elm-beam-green.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "pontosSubclasse", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Druidismo (Druida). +1 ponto para distribuir nas Subclasses, por acúmulo. Permanente.", automatico: "+1 no máximo de Pontos de Subclasse por acúmulo (e +1 ponto disponível ao receber).", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(packCondicoes, "condicao-druidismo-chuva", {
    name: "Druidismo: Chuva", type: "condicao", img: "icons/magic/nature/leaf-hand-green.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "vida", valor: "3" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Druidismo (Druida). +3 Pontos de Vida adicionais, por acúmulo. Permanente.", automatico: "+3 de Vida máxima por acúmulo (e +3 de Vida atual ao receber).", manual: "" })
    }
  });

  const druidismo = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-druidismo", {
    name: "Druidismo", type: "habilidade", img: "icons/magic/nature/leaf-glow-maple-teal.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "<p><b>Passiva, a partir do nível 13.</b> Estar ao seu lado é estar vinculado à vida da natureza. Quando um personagem do seu grupo (incluindo você) sobe de nível, ele escolhe: <b>Lagoa</b> (+1 ponto para distribuir nas Subclasses), <b>Cachoeira</b> (pode mudar 2 pontos de Subclasse já investidos) ou <b>Chuva</b> (+3 Pontos de Vida adicionais). Só se aplica 1 vez por nível, não importa quantos Druidas com esta Habilidade estejam no grupo.</p><p>Em níveis mais altos, ao alcançar o <b>nível 17</b>, você pode escolher um efeito adicional para esta habilidade.</p>", automatico: "ao subir de nível, o dono do personagem recebe a escolha; Lagoa e Chuva viram Condições permanentes (Druidismo: Lagoa / Chuva) que somam por acúmulo; 1 vez por nível. Com o Druida no nível 17 ou mais, aparece a escolha do efeito adicional (diferente do 1º).", manual: "Cachoeira: remanejar os 2 pontos de Subclasse (resetar e reinvestir, com o Mestre)." })
    }
  });

  const sabedoriaDasCopas = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-sabedoria-das-copas", {
    name: "Sabedoria das Copas", type: "magia", img: "icons/magic/nature/tree-roots-glow-yellow.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [
        {
          // De uma vez: o jogador escolhe quanto (1 ou 2; +2 por Crescimento).
          nome: "Sabedoria das Copas — Mana em Estamina", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum",
          usaCrescimento: true, crescimentoCustoPorNivel: "2",
          usaConverterRecurso: true, converterDe: "mana", converterPara: "estamina", converterModo: "escolher", converterMaximo: "2+2*@crescimento"
        },
        {
          nome: "Sabedoria das Copas — Estamina em Mana", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum",
          usaCrescimento: true, crescimentoCustoPorNivel: "2",
          usaConverterRecurso: true, converterDe: "estamina", converterPara: "mana", converterModo: "escolher", converterMaximo: "2+2*@crescimento"
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Sua mente se conecta à memória das árvores mais antigas. Transforma de uma vez 1 ou 2 pontos de Mana em Estamina, ou de Estamina em Mana (escolha a Ação certa). Crescimento: +2 Mana, o máximo transformável aumenta em 2.", automatico: "depois de pagar o custo, aparece a escolha de quanto transformar (até 2, +2 por Crescimento, e nunca além do espaço livre na barra de destino); o card mostra o que saiu e o que entrou.", manual: "" })
    }
  });

  const bestiario = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-bestiario", {
    name: "Bestiário", type: "habilidade", img: "icons/magic/nature/root-vine-caduceus-healing.webp",
    system: {
      acoes: [{
        nome: "Bestiário", custoEstamina: 2, custoMana: 2, alcance: "pessoal", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "dia", modoAlvo: "nenhum",
        condicaoEmMimUuid: uuidFormaDeBestiario, condicaoEmMimAcumulos: "1"
      }],
      descricao: naurenMontarDescricao({ regra: "Transforma-se numa ave ou animal aquático pequeno, mantendo seus atributos e meta atributos, mas sem poder conjurar magias, usar Habilidades ou atacar. Perde a forma se sofrer qualquer dano. Pode se comunicar de forma que os aliados entendam. Dura 1 hora ou até dissipar (1 Estamina). 1 uso por dia. Pronto pra usar: aplica automaticamente a Condição \"Forma de Bestiário\", que já troca a imagem do seu token sozinha (configure a imagem desejada na própria Condição, uma vez só) - remover a Condição (dissipar, ou sofrer dano) devolve o token ao normal automaticamente.", automatico: "Pronto pra usar: aplica automaticamente a Condição \"Forma de Bestiário\", que já troca a imagem do seu token sozinha (configure a imagem desejada na própria Condição, uma vez só) Remover a Condição (dissipar, ou sofrer dano) devolve o token ao normal automaticamente.", manual: "" })
    }
  });

  const renascimentoVerdejante = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-renascimento-verdejante", {
    name: "Renascimento Verdejante", type: "magia", img: "icons/magic/nature/leaf-glow-maple-green.webp",
    system: {
      prioridadeIndicador: "NP",
      acoes: [{
        nome: "Renascimento Verdejante", custoMana: 5, alcance: "6m", modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCrescimento: true, crescimentoCustoPorNivel: "2",
        // Custo de quem conjura (2 Estresse), não do alvo.
        custosRecursoProprio: [{ recurso: "estresse", quantidade: "2", ativo: true }],
        gastosRecurso: [],
        // Revive com 1 PV; com Crescimento, com metade da Vida máxima do alvo.
        curas: [{ formula: "max(1, min(1,@crescimento)*floor(@vidaMaxAlvo/2))", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "<b>Removida no livro 0.8</b> (o Druida não recebe mais no nível 16). Quem já tinha continua com ela até o Mestre decidir. Você sopra o hálito de vida sobre um corpo caído, e flores nascem entre suas feridas, revivendo um aliado com 1 Ponto de Vida. Custo: 5 Mana + 2 de Estresse (em você). Sem custo caso o alvo seja uma planta ou animal. Crescimento: ao gastar +2 de Mana, revive com metade dos Pontos de Vida.", automatico: "custo de Mana e os 2 de Estresse em você; o alvo volta com 1 PV, ou com metade da Vida máxima se usar Crescimento (o card mostra o valor).", manual: "dispensar o custo se o alvo for uma planta ou animal." })
    }
  });

  const continuarACrescer = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-druida-continuar-a-crescer", {
    name: "Continuar a Crescer", type: "habilidade", img: "icons/magic/nature/root-vine-thorned-coil-green.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva, nível 20. Você pode continuar subindo de nível além do 20, precisando de 2000 pontos de experiência por nível adicional. Não recebe novos pontos de Subclasse nem outros benefícios além de Pontos de Vida - regra de progressão pós-nível-20, puramente de mesa.", automatico: "", manual: "a experiência além do nível 20 é controlada na mesa." })
    }
  });

  return {
    crescimento: crescimento.uuid,
    florescerDeEspinhos: florescerDeEspinhos.uuid,
    comungar: comungar.uuid,
    infusaoFloral: infusaoFloral.uuid,
    raizesDaTerraAncestral: raizesDaTerraAncestral.uuid,
    jardimDasFloresSilvestres: jardimDasFloresSilvestres.uuid,
    forcaDaNatureza: forcaDaNatureza.uuid,
    nevoaDeEsporos: nevoaDeEsporos.uuid,
    druidismo: druidismo.uuid,
    sabedoriaDasCopas: sabedoriaDasCopas.uuid,
    bestiario: bestiario.uuid,
    renascimentoVerdejante: renascimentoVerdejante.uuid,
    continuarACrescer: continuarACrescer.uuid
  };
}

/** Semeia o item de Classe do Druida, ligando cada nível às Habilidades já criadas. */
async function naurenSemearClasseDruida(pack, h, uuidDarPrioridade) {
  // "Sendo um Druida" (livro, nível 1): passiva narrativa, igual ao "Sendo um Mago".
  const packHab = game.packs.find(pk => pk.metadata.label === "Nauren - Habilidades de Classe");
  const sendoDruida = packHab ? await naurenGarantirHabilidadeDeClasse(packHab, "habilidade-druida-sendo-um-druida", {
    name: "Sendo um Druida", type: "habilidade", img: "icons/magic/nature/leaf-glow-teal.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Como Druida, você tem conhecimento aflorado de fauna e flora e sempre recebe Facilidade em testes que envolvam esses temas. Além disso, pode usar seu Espírito (Mana) para criar efeitos menores: criar frutas, fazer árvores crescerem mais rápido, germinar flores, até falar com certos animais. Esses efeitos costumam custar 1 de Mana (o Narrador decide pelo contexto) e levam minutos ou horas, por isso raramente entram em combate.", automatico: "", manual: "a Facilidade nos testes de fauna e flora e o custo dos efeitos menores ficam com o Mestre; para gastar a Mana, ajuste a barra na ficha." })
    }
  }) : null;

  await naurenGarantirItemNoPack(pack, "classe-druida", {
    name: "Druida", type: "classe", img: "icons/magic/nature/wolf-paw-glow-green.webp",
    system: {
      identifier: "druida",
      descricao: "<p>O Druida é o grande defensor da natureza, que usa dos poderes elementais pra defender os espíritos ancestrais e a vida natural. Cresce em força conforme a batalha se prolonga - suas magias não são explosões imediatas, mas efeitos de dano contínuo e cura gradual.</p><p><b>Sendo um Druida:</b> tem conhecimentos aflorados em fauna e flora, ganhando sempre facilidade em testes que envolvam esses temas. Pode usar seu Espírito (Mana) pra criar pequenos efeitos utilitários fora de combate (criar frutas, crescer árvores, germinar flores, falar com certos animais) - custo de Mana normalmente 1, a critério do narrador.</p>",
      niveis: [
        { nivel: 1, itensConcedidos: [{ uuid: h.crescimento }, { uuid: h.florescerDeEspinhos }, { uuid: uuidDarPrioridade }, ...(sendoDruida ? [{ uuid: sendoDruida.uuid }] : [])], upgradesDeRank: [] },
        { nivel: 2, itensConcedidos: [{ uuid: h.comungar }], upgradesDeRank: [] },
        { nivel: 3, itensConcedidos: [{ uuid: h.infusaoFloral }], upgradesDeRank: [] },
        { nivel: 4, itensConcedidos: [{ uuid: h.raizesDaTerraAncestral }], upgradesDeRank: [] },
        { nivel: 5, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 6, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 7, itensConcedidos: [{ uuid: h.jardimDasFloresSilvestres }], upgradesDeRank: [] },
        { nivel: 8, itensConcedidos: [{ uuid: h.forcaDaNatureza }], upgradesDeRank: [] },
        { nivel: 9, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 10, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 11, itensConcedidos: [{ uuid: h.nevoaDeEsporos }], upgradesDeRank: [] },
        { nivel: 12, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.forcaDaNatureza, novoRank: 2 }] },
        { nivel: 13, itensConcedidos: [{ uuid: h.druidismo }], upgradesDeRank: [] },
        { nivel: 14, itensConcedidos: [{ uuid: h.sabedoriaDasCopas }], upgradesDeRank: [] },
        { nivel: 15, itensConcedidos: [{ uuid: h.bestiario }], upgradesDeRank: [] },
        // Livro 0.8: Renascimento Verdejante saiu. Livro 0.9: o efeito adicional do Druidismo é escolhido a partir do nível 17.
        { nivel: 16, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 17, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 18, itensConcedidos: [], upgradesDeRank: [{ uuidOrigem: h.forcaDaNatureza, novoRank: 3 }] },
        { nivel: 19, itensConcedidos: [], upgradesDeRank: [] },
        { nivel: 20, itensConcedidos: [{ uuid: h.continuarACrescer }], upgradesDeRank: [] }
      ]
    }
  });
}

/**
 * Semeia UMA ÚNICA Habilidade compartilhada "Dar Prioridade" (Cap. III do
 * manual, "Prioridade Estratégica" - disponível pra QUALQUER personagem,
 * de qualquer Classe, desde o nível 1). Chamada uma vez só; devolve o
 * UUID pra cada função de Classe incluir no próprio nível 1, reaproveitando
 * o MESMO item em vez de duplicar uma cópia por classe.
 */
async function naurenSemearHabilidadeDarPrioridade(pack) {
  const item = await naurenGarantirHabilidadeDeClasse(pack, "habilidade-universal-dar-prioridade", {
    name: "Dar Prioridade", type: "habilidade", img: "icons/equipment/hand/gloves-leather-tan.webp",
    system: {
      acoes: [{
        nome: "Dar Prioridade", custoEstamina: 1, alcance: "",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaDarPrioridade: true
      }],
      descricao: naurenMontarDescricao({ regra: "Prioridade Estratégica (todas as classes). Custo: 1 Estamina. Alcance: qualquer aliado que você consiga ver. Concede Prioridade a um aliado à sua escolha: uma abertura, um momento de proteção ou uma ação coordenada.", automatico: "marque o aliado (T) e use: ele recebe a Prioridade na hora e o card registra.", manual: "" })
    }
  });
  return item.uuid;
}

/**
 * Semeia os 5 Efeitos prontos de "Guardas" (Guerreiro) - cada um já
 * combina a postura (Defensiva/Ofensiva) com o item empunhado
 * (Escudo/Arma Pesada/Arma Normal), incluindo a escala "Por Rank" certa,
 * pra o jogador só ARRASTAR o Efeito certo pra ficha e ativar quando
 * entrar naquela postura, em vez de montar tudo à mão. Ficam na pasta
 * "Nauren - Efeitos", não vinculados automaticamente à Habilidade (já
 * que a escolha de qual usar depende do que está empunhado no momento).
 */
async function naurenSemearEfeitosGuardas(pack) {
  const porRank = (r2, r3, r4, r5) => [
    { rank: 2, valor: String(r2) },
    { rank: 3, valor: String(r3) },
    { rank: 4, valor: String(r4) },
    { rank: 5, valor: String(r5) }
  ];

  const defensivaEscudo = await naurenGarantirEfeitoDeClasse(pack, "efeito-guarda-defensiva-escudo", {
    name: "Guarda Defensiva (com Escudo)", type: "efeito", img: "icons/magic/defensive/shield-barrier-glowing-triangle-red.webp",
    system: {
      grupoExclusivo: "guarda", grupoMaximo: 1,
      rankMax: 5, ativo: false, custoParaAtivarEstamina: 1,
      modificadores: [
        { campo: "danoBonus", valor: "-2" },
        { campo: "bloqueio", valor: "2" },
        // Livro 0.9.1: o Escudo reduz o dano sofrido "que não seja causado por condições".
        { campo: "reducaoDanoAtaque", valor: "1", porRank: porRank(2, 3, 4, 5) }
      ],
      descricao: naurenMontarDescricao({ regra: "Guerreiro, Guardas: Guarda Defensiva empunhando Escudo. −2 no dano causado, +2 no Bônus de Bloqueio e Redução de Dano igual ao rank (1 a 5), exceto no dano causado por condições.", automatico: "a redução não vale no dano de Condições (Sangramento, Queimando...); ative pela Ação \"Entrar em Guarda\" (Guardas), que só oferece as Guardas do que você empunha; o rank sobe junto com Guardas; só uma Guarda por vez (duas com Juramento da Guarda)." })
    }
  });
  const defensivaArmaPesada = await naurenGarantirEfeitoDeClasse(pack, "efeito-guarda-defensiva-arma-pesada", {
    name: "Guarda Defensiva (Arma Pesada)", type: "efeito", img: "icons/magic/death/weapon-sword-skull-purple.webp",
    system: {
      grupoExclusivo: "guarda", grupoMaximo: 1,
      rankMax: 5, ativo: false, custoParaAtivarEstamina: 1,
      modificadores: [
        { campo: "danoBonus", valor: "-2" },
        { campo: "bloqueio", valor: "2" },
        { campo: "defesa", valor: "1", porRank: porRank(2, 3, 4, 5) }
      ],
      descricao: naurenMontarDescricao({ regra: "Guerreiro, Guardas: Guarda Defensiva empunhando Arma Pesada. −2 no dano causado, +2 no Bônus de Bloqueio e +Defesa igual ao rank (1 a 5).", automatico: "ative pela Ação \"Entrar em Guarda\" (Guardas); o rank sobe junto com Guardas; só uma Guarda por vez (duas com Juramento da Guarda)." })
    }
  });
  const defensivaArmaNormal = await naurenGarantirEfeitoDeClasse(pack, "efeito-guarda-defensiva-arma-normal", {
    name: "Guarda Defensiva (Arma Normal)", type: "efeito", img: "icons/skills/melee/sword-shield-stylized-white.webp",
    system: {
      grupoExclusivo: "guarda", grupoMaximo: 1,
      rankMax: 5, ativo: false, custoParaAtivarEstamina: 1,
      modificadores: [
        { campo: "danoBonus", valor: "-2" },
        { campo: "bloqueio", valor: "2" },
        { campo: "limiarDeflexao", valor: "1", porRank: porRank(2, 3, 4, 5) }
      ],
      descricao: naurenMontarDescricao({ regra: "Guerreiro, Guardas: Guarda Defensiva empunhando Arma Normal. −2 no dano causado, +2 no Bônus de Bloqueio e +Limiar de Deflexão igual ao rank (1 a 5).", automatico: "ative pela Ação \"Entrar em Guarda\" (Guardas); o rank sobe junto com Guardas; só uma Guarda por vez (duas com Juramento da Guarda)." })
    }
  });
  const ofensivaArmaPesada = await naurenGarantirEfeitoDeClasse(pack, "efeito-guarda-ofensiva-arma-pesada", {
    name: "Guarda Ofensiva (Arma Pesada)", type: "efeito", img: "icons/skills/melee/strike-sword-dagger-runes-gray.webp",
    system: {
      grupoExclusivo: "guarda", grupoMaximo: 1,
      rankMax: 5, ativo: false, custoParaAtivarEstamina: 1,
      modificadores: [
        { campo: "defesa", valor: "-2" },
        { campo: "danoBonus", valor: "3", porRank: porRank(4, 5, 6, 7) }
      ],
      descricao: naurenMontarDescricao({ regra: "Guerreiro, Guardas: Guarda Ofensiva empunhando Arma Pesada. −2 de Defesa e +2 de dano da postura, mais +1 de dano por rank da arma: +3 no rank 1 até +7 no rank 5.", automatico: "ative pela Ação \"Entrar em Guarda\" (Guardas); o bônus de dano já soma postura e rank; só uma Guarda por vez (duas com Juramento da Guarda)." })
    }
  });
  const ofensivaArmaNormal = await naurenGarantirEfeitoDeClasse(pack, "efeito-guarda-ofensiva-arma-normal", {
    name: "Guarda Ofensiva (Arma Normal)", type: "efeito", img: "icons/skills/melee/strike-weapon-polearm-ice-blue.webp",
    system: {
      grupoExclusivo: "guarda", grupoMaximo: 1,
      rankMax: 5, ativo: false, custoParaAtivarEstamina: 1,
      modificadores: [
        { campo: "defesa", valor: "-2" },
        { campo: "danoBonus", valor: "2" },
        { campo: "ataque", valor: "1", porRank: porRank(2, 3, 4, 5) }
      ],
      descricao: naurenMontarDescricao({ regra: "Guerreiro, Guardas: Guarda Ofensiva empunhando Arma Normal. −2 de Defesa, +2 de dano e +Bônus de Ataque igual ao rank (1 a 5).", automatico: "ative pela Ação \"Entrar em Guarda\" (Guardas); o rank sobe junto com Guardas; só uma Guarda por vez (duas com Juramento da Guarda)." })
    }
  });

  return {
    defensivaEscudo: defensivaEscudo.uuid,
    defensivaArmaPesada: defensivaArmaPesada.uuid,
    defensivaArmaNormal: defensivaArmaNormal.uuid,
    ofensivaArmaPesada: ofensivaArmaPesada.uuid,
    ofensivaArmaNormal: ofensivaArmaNormal.uuid
  };
}

/**
 * Semeia os Pigmentos (Cap. VI/VII do manual) - a mesma tabela de 8 cores
 * usada na criação de personagem ("Sobre você e sua Herança", pág. 9),
 * só que como item aplicável (o mecanismo em si - tipo "cor", acumulador
 * PERMANENTE separado de Efeito - já existia no sistema de uma leva
 * anterior; isso aqui só preenche o conteúdo). Onde o manual dá uma
 * escolha ("Poder de Ataque OU Poder de Magia", "qualquer meta atributo"),
 * viram variantes separadas em vez de um único item com uma escolha
 * embutida - mesmo padrão já usado em Guarda (Guerreiro) e Análise
 * Paciente (Ladino).
 */
/** 0.99: Equipamentos genéricos (luz, moeda). Tudo editável pelo Mestre depois de arrastar para o mundo. */
async function naurenSemearEquipamentos(pack) {
  if (!pack) return;
  await naurenGarantirItemNoPack(pack, "equip-tocha", {
    name: "Tocha", type: "consumivel", img: "icons/sundries/lights/torch-brown-lit.webp",
    system: {
      categoria: "utensilio", quantidade: 1, quantidadeMax: 1, efeito: "", equipado: false,
      descricao: "<p>Equipe para iluminar: <b>4 m de luz clara</b> e mais <b>4 m de penumbra</b> ao redor (8 m no total), com chama animada.</p><p>Não ocupa pontos de equipamento ofensivo. Use o botão de chama na linha do inventário (ou no HUD) para apagar sem desequipar.</p>",
      luzVisao: { luz: { ativa: true, quando: "equipado", acesa: true, bright: 4, dim: 8, color: "#ff9c3a", alpha: 0.4, angle: 360,
        animation: { type: "torch", speed: 5, intensity: 5, reverse: false } } }
    }
  });
  // 0.109.5: modelo de chave para baús trancados (Armazenamento → Configurar → "Abre com o item": arraste a chave).
  await naurenGarantirItemNoPack(pack, "equip-chave-de-ferro", {
    name: "Chave de Ferro", type: "consumivel", img: "icons/sundries/misc/key-flat-steel.webp",
    system: {
      categoria: "utensilio", quantidade: 1, quantidadeMax: 1, efeito: "", equipado: false,
      descricao: "<p>Uma chave de ferro comum. <b>Modelo:</b> arraste para o mundo, troque o nome (ex.: \"Chave da Cripta\") e a imagem.</p><p>Para trancar um Armazenamento com ela: na ficha do armazenamento, aba <b>Configurar</b>, ligue <b>Trancado</b> e arraste esta chave para <b>Abre com o item</b>. Quem tiver um item com o mesmo nome abre o baú (e, se \"Gasta a chave ao abrir\" estiver ligado, perde a chave).</p>"
    }
  });
  // 0.110: Pigmentos para aplicar em armas e armaduras (Códex Inventariun) - 8 cores × 3 qualidades.
  const icones = { Vermelho: "icons/consumables/potions/bottle-round-corked-red.webp", Azul: "icons/consumables/potions/bottle-round-corked-blue.webp",
    Verde: "icons/consumables/potions/bottle-round-corked-green.webp", Roxo: "icons/consumables/potions/bottle-bulb-corked-purple.webp",
    Preto: "icons/commodities/materials/powder-black.webp", Branco: "icons/commodities/materials/bowl-liquid-white.webp",
    Rosa: "icons/consumables/potions/bottle-round-corked-pink.webp", Dourado: "icons/commodities/materials/bowl-powder-gold.webp" };
  const efeitos = { Vermelho: "Poder de Ataque ou Poder de Magia (escolha ao aplicar)", Azul: "Espírito", Verde: "Vitalidade", Roxo: "seu menor atributo",
    Preto: "limite de Estresse", Branco: "qualquer meta atributo (escolha ao aplicar)", Rosa: "Movimento", Dourado: "Destino" };
  for (const [cor, img] of Object.entries(icones)) for (const q of [1, 2, 3]) {
    await naurenGarantirItemNoPack(pack, `equip-pigmento-${cor.toLowerCase()}-${q}`, {
      name: `Pigmento ${cor} (qualidade ${q})`, type: "consumivel", img,
      system: {
        categoria: "pigmento", pigmentoCor: cor, pigmentoQualidade: q, quantidade: 1, quantidadeMax: 1, efeito: "", equipado: false,
        descricao: `<p>Aplicado num item, dá <b>+${q} em ${efeitos[cor]}</b> enquanto o item estiver equipado.</p><p><b>Como usar:</b> abra a ficha da arma ou armadura, aba <b>Aprimorar</b>, e arraste o pigmento para "Pigmentos". Espaços pelo tier do item: Bronze 1, Prata 2, Ouro 3. Com os espaços cheios, o novo substitui um antigo, que se perde. Item sem tier não aceita pigmento.</p>`
      }
    });
  }
  await naurenGarantirItemNoPack(pack, "equip-florins", {
    name: "Florins", type: "consumivel", img: "icons/commodities/currency/coins-plain-stack-gold-yellow.webp",
    system: {
      categoria: "moeda", quantidade: 1, quantidadeMax: 0, efeito: "",
      descricao: "<p>Moeda corrente. A quantidade é o saldo. Ao receber mais Florins, tudo vira uma pilha só.</p>"
    }
  });
}

/** 0.106: exemplos de Escritos (notas, cartas, pergaminhos, livros e diários) — ver modulos/escritos.mjs. */
async function naurenSemearEscritos(pack) {
  if (!pack) return;
  const pg = (nome, texto, extra = {}) => ({ id: foundry.utils.randomID(10), nome, tipo: "texto", texto, src: "", legenda: "", ...extra });
  const base = (escrito, extra = {}) => ({ categoria: "escrito", quantidade: 1, quantidadeMax: 1, efeito: "", equipado: false, escrito, ...extra });
  // Queimando (para o pergaminho de Bola de Fogo)
  let uuidQueimando = "";
  try {
    const pc = game.packs.find(p => p.metadata?.name === "nauren-condicoes-e-venenos");
    if (pc) { await pc.getIndex({ fields: ["flags.nauren.seedId"] }); const e = pc.index.find(i => i.flags?.nauren?.seedId === "condicao-queimando"); if (e) uuidQueimando = (await pc.getDocument(e._id))?.uuid ?? ""; }
  } catch (err) { uuidQueimando = ""; }

  await naurenGarantirItemNoPack(pack, "escrito-bilhete-amassado", {
    name: "Bilhete Amassado", type: "consumivel", img: "icons/sundries/scrolls/scroll-writing-tan.webp",
    system: base({ formato: "nota", papel: "envelhecido", fonte: "caligrafia", paginas: [pg("",
      "<p>Se você está lendo isto, eu não voltei.</p><p>A chave da oficina está <strong>debaixo da terceira lata de pigmento azul</strong>, na prateleira de cima. Não acenda a fornalha sem antes abrir a válvula de pressão — ela range, mas aguenta.</p><p>Não confie no relojoeiro da Rua das Engrenagens.</p><p style=\"text-align: right\"><em>— M.</em></p>")] }, { descricao: "<p>Um pedaço de papel dobrado várias vezes, com manchas de tinta e graxa. Exemplo de <b>Escrito</b> (nota): clique em <b>Ler</b>.</p>" })
  });
  await naurenGarantirItemNoPack(pack, "escrito-carta-lacrada", {
    name: "Carta Lacrada da Condessa", type: "consumivel", img: "icons/sundries/documents/document-sealed-beige-red.webp",
    system: base({ formato: "carta", papel: "creme", fonte: "caligrafia", lacre: { ativo: true, cor: "#7d1820", simbolo: "V", rompido: false }, paginas: [
      pg("", "<p>Prezados aventureiros,</p><p>Soube que vocês atravessaram o Véu de Cinza e voltaram com as cores intactas. Poucos podem dizer o mesmo.</p><p>Tenho um trabalho que exige discrição. Um carregamento de <strong>pigmento rubro</strong> desapareceu entre o porto e a minha torre, e os guardas da cidade fingem que nada aconteceu.</p><p>Encontrem-me no jardim de vidro, ao badalar da sexta hora. Venham sem armas à mostra.</p>"),
      pg("", "<p>Pagarei <strong>300 Florins</strong> agora e outros 300 quando o carregamento voltar para as minhas mãos.</p><section class=\"secret\"><p>(Mestre: a própria condessa vendeu o pigmento ao Sindicato da Névoa para pagar uma dívida. Ela quer que os personagens o recuperem antes que o marido descubra.)</p></section><p style=\"text-align: right\">Com estima,<br><em>Condessa Valéria de Altamira</em></p>")] }, { descricao: "<p>Envelope selado com cera vermelha. Exemplo de <b>Escrito</b> (carta lacrada): quem abre rompe o lacre. A segunda página tem um trecho <b>secreto</b> que só o Mestre vê.</p>" })
  });
  await naurenGarantirItemNoPack(pack, "escrito-pergaminho-bola-de-fogo", {
    name: "Pergaminho: Bola de Fogo", type: "consumivel", img: "icons/sundries/scrolls/scroll-writing-orange-black.webp",
    system: base({ formato: "pergaminho", papel: "pergaminho", fonte: "antiga", tinta: "#5a1d0c", gastaAoUsar: true, paginas: [
      pg("Bola de Fogo", "<p style=\"text-align: center\"><em>Ignis, rubrum, ruptura.</em></p><p>Quem ler estas palavras em voz alta libera uma esfera de chamas puras num ponto a até <strong>12 metros</strong>. A explosão atinge todos num raio de <strong>3 metros</strong>.</p><hr><p>O pergaminho se desfaz em cinzas assim que a última palavra é dita.</p>")] },
      { acoes: [{ nome: "Ler em voz alta: Bola de Fogo", custoMana: 0, alcance: "12m", ehAtaque: false, usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", modoAlvoTravado: true,
        danos: [{ formula: "6d8", aplicarNoAlvo: true }], condicoesAplicadas: uuidQueimando ? [{ uuid: uuidQueimando, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] : [] }],
        descricao: "<p>Pergaminho mágico de uso único. Exemplo de <b>Escrito mágico</b>: a Ação aparece no rodapé do leitor e na linha do inventário. Ao usar, o pergaminho some.</p>" })
  });
  await naurenGarantirItemNoPack(pack, "escrito-tomo-das-mares", {
    name: "Tomo das Marés Coloridas", type: "consumivel", img: "icons/sundries/books/book-backed-blue-gold.webp",
    system: base({ formato: "livro", papel: "creme", fonte: "livro", capa: { cor: "#1f3b5c", detalhe: "#d9b45f", titulo: "Tomo das Marés Coloridas", subtitulo: "Anotações do Almirante Corvo" }, paginas: [
      pg("Prefácio", "<p>O mar de Nauren não é azul. Quem já navegou além do Farol Partido sabe disso: ele muda de cor com a lua, com o vento e, dizem os velhos marinheiros, com o humor de quem o atravessa.</p><p>Neste tomo registrei o que aprendi em trinta anos de travessias — as rotas seguras, as cores que anunciam tempestade e os lugares onde nenhuma bússola funciona.</p>"),
      pg("As cores da água", "<ul><li><strong>Turquesa:</strong> águas calmas; boa pesca.</li><li><strong>Âmbar:</strong> correnteza forte vinda do sul. Recolha as velas menores.</li><li><strong>Violeta:</strong> a aurora está perto da superfície. Não olhe para baixo por muito tempo.</li><li><strong>Cinza:</strong> volte. Volte agora.</li></ul>"),
      pg("Carta náutica", "", { tipo: "imagem", src: "icons/tools/navigation/compass-brass-blue-red.webp", legenda: "Rascunho da rota até o Farol Partido." }),
      pg("O Farol Partido", "<p>O farol foi construído pelos engenheiros da Guilda do Vapor para guiar os navios pela névoa. Hoje a luz dele pisca em cores que não existem em nenhum catálogo de pigmentos.</p><blockquote><p>A luz não aponta o caminho. Ela aponta para quem está olhando.</p></blockquote>")] }, { descricao: "<p>Livro de capa azul com cantoneiras douradas. Exemplo de <b>Escrito</b> (livro): capa, páginas lado a lado e uma página de imagem.</p>" })
  });
  await naurenGarantirItemNoPack(pack, "escrito-diario-em-branco", {
    name: "Diário de Viagem", type: "consumivel", img: "icons/sundries/books/book-embossed-bound-brown.webp",
    system: base({ formato: "diario", papel: "creme", fonte: "caligrafia", quemEscreve: "dono", capa: { cor: "#5a3a22", detalhe: "#caa46a", titulo: "Diário de Viagem", subtitulo: "" }, paginas: [pg("Dia 1", ""), pg("", ""), pg("", ""), pg("", "")] }, { descricao: "<p>Um diário em branco, com fita marcadora. Exemplo de <b>Escrito</b> em que <b>o dono escreve</b>: o jogador que estiver com ele pode anotar o que quiser.</p>" })
  });
  // 0.116: modelos modernos e cyberpunk (Mensagens, Terminal, Cartazes nas três eras) — modulos/escritos-modelos.mjs
  for (const { seedId, json } of NAUREN_ESCRITOS_MODELOS) {
    try {
      const { _pasta, ...dados } = naurenEscritoDoJson(json);
      // ids das páginas/mensagens fixos por modelo (senão cada atualização do compêndio muda o item à toa)
      let k = 0; const fixa = lista => (lista ?? []).forEach(x => { x.id = `${seedId.slice(-8)}${String(k++).padStart(2, "0")}`.slice(-10); });
      fixa(dados.system.escrito.paginas); fixa(dados.system.escrito.mensagens?.lista);
      await naurenGarantirItemNoPack(pack, seedId, dados);
    } catch (err) { console.error(`Nauren RPG | modelo de escrito ${seedId}`, err); }
  }
}

async function naurenSemearPigmentos(pack) {
  await naurenGarantirItemNoPack(pack, "pigmento-vermelho-poder-de-ataque", {
    name: "Pigmento Vermelho (Poder de Ataque)", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#c24b4b", poderAtaque: "1", descricao: "<p>Vermelho: força e agressividade. +1 em Poder de Ataque.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-vermelho-poder-de-magia", {
    name: "Pigmento Vermelho (Poder de Magia)", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#c24b4b", poderMagia: "1", descricao: "<p>Vermelho: força e agressividade. +1 em Poder de Magia.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-azul", {
    name: "Pigmento Azul", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#4b7fc2", espirito: "2", descricao: "<p>Azul: calma e magia. +2 de Espírito.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-verde", {
    name: "Pigmento Verde", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#4bc26f", vitalidade: "1", descricao: "<p>Verde: vitalidade e crescimento. +1 de Vitalidade.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-roxo", {
    name: "Pigmento Roxo", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#8f4bc2", bonusMenorAtributo: true, bonusMenorAtributoValor: 1, descricao: "<p>Roxo: curiosidade e astúcia. +1 no seu menor atributo (recalculado automaticamente - segue quem for o menor a cada momento).</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-preto", {
    name: "Pigmento Preto", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#2a2a2a", estresse: "1", descricao: "<p>Preto: resiliência e mistério. +1 no limite de Estresse.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-branco-espirito", {
    name: "Pigmento Branco (Espírito)", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#e8e4d8", espirito: "1", descricao: "<p>Branco: pureza e ordem. +1 em qualquer meta atributo - aqui, Espírito.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-branco-poder-de-ataque", {
    name: "Pigmento Branco (Poder de Ataque)", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#e8e4d8", poderAtaque: "1", descricao: "<p>Branco: pureza e ordem. +1 em qualquer meta atributo - aqui, Poder de Ataque.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-branco-poder-de-magia", {
    name: "Pigmento Branco (Poder de Magia)", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#e8e4d8", poderMagia: "1", descricao: "<p>Branco: pureza e ordem. +1 em qualquer meta atributo - aqui, Poder de Magia.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-branco-vitalidade", {
    name: "Pigmento Branco (Vitalidade)", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#e8e4d8", vitalidade: "1", descricao: "<p>Branco: pureza e ordem. +1 em qualquer meta atributo - aqui, Vitalidade.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-rosa", {
    name: "Pigmento Rosa", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#e88fc2", movimento: "1", descricao: "<p>Rosa: sentimentalismo e inocência. +1 de Movimento.</p>" }
  });
  await naurenGarantirItemNoPack(pack, "pigmento-dourado", {
    name: "Pigmento Dourado", type: "cor", img: "icons/svg/ice-aura.svg",
    system: { corHex: "#cca162", destino: "1", descricao: "<p>Dourado: Destino e Sagrado. +1 de Destino.</p>" }
  });
}

/**
 * Semeia a Subclasse "Restauradores" (Druida) - 9 nós + 1 capstone. Onde
 * um nó só melhora uma Habilidade que a Classe já concede, usa
 * "apenasUpgrade" (ver investirPonto) - nunca cria item duplicado. Onde a
 * mecânica exigiria ler o rank de uma Habilidade a partir de uma
 * Condição TEMPORÁRIA que ela aplica (o valor não vive na própria
 * Habilidade), fica anotado - o sistema não tem como automatizar essa
 * ponte entre item permanente e Condição temporária ainda.
 */
async function naurenSemearSubclasseDruidaRestauradores(pack, packHabilidades, packCondicoes) {
  async function buscarHabilidadeUuid(seedId) {
    await packHabilidades.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packHabilidades.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packHabilidades.getDocument(entrada._id);
    return doc.uuid;
  }
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidComungar = await buscarHabilidadeUuid("habilidade-druida-comungar");
  const uuidInfusaoFloral = await buscarHabilidadeUuid("habilidade-druida-infusao-floral");
  const uuidRaizes = await buscarHabilidadeUuid("habilidade-druida-raizes-da-terra-ancestral");
  const uuidJardim = await buscarHabilidadeUuid("habilidade-druida-jardim-das-flores-silvestres");
  const uuidPreso = await buscarCondicaoUuid("condicao-preso");

  // ---- Habilidades novas exclusivas desta Subclasse ----
  const abundanciaDeVida = await naurenGarantirEfeitoDeSubclasse(packHabilidades, "habilidade-druida-abundancia-de-vida", {
    name: "Abundância de Vida", type: "efeito", img: "icons/magic/life/heart-glowing-red.webp",
    system: {
      ativo: true, rankMax: 3,
      modificaOutroItem: true,
      // 2 modificadores independentes, ambos em Infusão Floral, com o
      // PRÓPRIO rank deste Efeito (nunca o rank de Infusão Floral, que
      // já é usado por Comunhão Natural pra escalar o dado de cura -
      // os dois investimentos são independentes um do outro e não
      // disputam o mesmo campo/rank).
      modificadoresExternos: [
        {
          itemAlvoUuid: uuidInfusaoFloral, campo: "acoes.0.numeroAlvos", modo: "substituir",
          valorPorRank: [{ rank: 1, valor: "2" }, { rank: 2, valor: "3" }, { rank: 3, valor: "4" }]
        },
        {
          itemAlvoUuid: uuidInfusaoFloral, campo: "acoes.0.condicoesAplicadas.0.forcarMaximoEfeitoPeriodico", modo: "substituir",
          valorPorRank: [{ rank: 1, valor: "true" }]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "<p><b>Passiva.</b> Infusão Floral ganha 1 alvo a mais por rank (2 alvos no rank 1, 3 no rank 2, 4 no rank 3) e a cura dela sai sempre no valor máximo do dado.</p>", automatico: "vale ao conjurar Infusão Floral (o card mostra \"Ajustado por Abundância de Vida\")." })
    }
  });
  const rastroEsmeralda = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-rastro-esmeralda", {
    name: "Rastro Esmeralda", type: "habilidade", img: "icons/magic/nature/leaf-oak-glow-green.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{ nome: "Rastro Esmeralda", categoria: "Subclasse", custoEstamina: 1, alcance: "8m", modoAlvo: "selecionado", modoAlvoTravado: true,
        usaMoverEscolhendo: true, moverQuem: "alvo", moverMetros: "1",
        usaCondicaoAlvo: true, condicaoAlvoUuid: uuidPreso, exigirCondicaoAlvo: true, exigirCondicaoAlvoMinimo: 1 }],
      descricao: naurenMontarDescricao({ regra: "Enquanto um alvo estiver Preso por Raízes da Terra Ancestral, você pode gastar 1 de Estamina para movê-lo até 1 metro para qualquer direção. Gera Prioridade para o inimigo.", automatico: "só funciona em alvo Preso (sem o Preso, avisa e não gasta nada); depois de usar, você clica no mapa para onde o alvo vai (até 1m, sem atravessar parede nem ocupar outra casa); Prioridade P/I no card.", manual: "" })
    }
  });
  const uuidNevoaDeEsporos = await buscarHabilidadeUuid("habilidade-druida-nevoa-de-esporos");
  const florescerDeFlores = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-florescer-de-flores", {
    name: "Florescer da Vida", type: "magia", img: "icons/magic/life/heart-hand-gold-green-light.webp",
    system: {
      acoes: [{
        nome: "Florescer de Flores", categoria: "Subclasse", custoEstamina: 2, custoMana: 4, alcance: "6m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "nenhum",
        usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "1", usaCrescimento: true, crescimentoCustoPorNivel: "2",
        templatePersistenteDuracaoExtraPorCrescimento: "@crescimento",
        templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteEfeitoPessoal: true, templatePersistenteDisposicao: "aliados",
        templatePersistenteEfeito: "cura", templatePersistenteQuantidade: "3d6+@poderMagia"
      }],
      descricao: naurenMontarDescricao({ regra: "Capstone de Restauradores. Cria uma área alagada e repleta de flores (raio 3m, fixo). Durante 1 rodada, cada aliado cura 3d6 + Poder de Magia especificamente no INÍCIO DO PRÓPRIO TURNO dele, e só se estiver dentro da área nesse momento - agora só cura quem de fato está começando o turno, nunca no turno de outro aliado nem durante uma Prioridade). Crescimento: +2 Mana por nível, a duração aumenta em 1 rodada por nível.", automatico: "área fixa de 3m; cada aliado dentro cura 3d6 + Poder de Magia no início do PRÓPRIO turno; Crescimento: +1 rodada por nível (+2 Mana cada).", manual: "" })
    }
  });
  const oasisVerdejante = await naurenGarantirEfeitoDeSubclasse(packHabilidades, "habilidade-druida-oasis-verdejante", {
    name: "Oásis Verdejante", type: "efeito", img: "icons/magic/water/barrier-ice-crystal-wall-green.webp",
    system: {
      ativo: true, rankMax: 1,
      usaGatilhoTemplatePersistente: true,
      // Um gatilho "aoEntrar" por Magia de Classe do Druida que já cria
      // uma área FIXA (persistente) - cada entrada aplica "Preso" (a
      // mesma Condição de Raízes da Terra Ancestral) em quem entrar,
      // sem mudar NADA na própria Raízes (ela continua de alvo único -
      // "Restaurar o Verde" depende disso pra "2 alvos marcados com T"
      // continuar fazendo sentido). Cometa Lunar e Raízes ficam de fora
      // de propósito: nenhuma das duas cria uma área fixa.
      gatilhosTemplatePersistente: [
        { itemAlvoUuid: uuidJardim, evento: "aoEntrar", disposicao: "inimigos", efeito: "", quantidade: "1", condicaoUuid: uuidPreso, condicaoAcumulos: "1" },
        { itemAlvoUuid: uuidNevoaDeEsporos, evento: "aoEntrar", disposicao: "inimigos", efeito: "", quantidade: "1", condicaoUuid: uuidPreso, condicaoAcumulos: "1" },
        { itemAlvoUuid: florescerDeFlores.uuid, evento: "aoEntrar", disposicao: "inimigos", efeito: "", quantidade: "1", condicaoUuid: uuidPreso, condicaoAcumulos: "1" }
      ],
      descricao: naurenMontarDescricao({ regra: "<p><b>Passiva.</b> Quando um inimigo entra numa área fixa sua (Jardim das Flores Silvestres, Névoa de Esporos, Florescer da Vida ou Santuário Selvagem), ele fica Preso, como se tivesse sido atingido por Raízes da Terra Ancestral.</p>", automatico: "ao entrar numa dessas áreas, o inimigo recebe Preso (com card); Raízes da Terra Ancestral continua de alvo único." })
    }
  });
  const bencaoDosCristais = await naurenGarantirEfeitoDeSubclasse(packHabilidades, "habilidade-druida-bencao-dos-cristais", {
    name: "Bênção dos Cristais", type: "efeito", img: "icons/magic/water/barrier-ice-crystal-wall-faceted-light.webp",
    system: {
      ativo: true, rankMax: 1,
      usaGatilhoTemplatePersistente: true,
      gatilhosTemplatePersistente: [{
        itemAlvoUuid: uuidJardim, evento: "inicioTurno", disposicao: "aliados",
        efeito: "reduzEstresse", quantidade: "1", condicaoUuid: "", condicaoAcumulos: "1"
      }],
      descricao: naurenMontarDescricao({ regra: "<p><b>Passiva.</b> Aliados que começarem o turno dentro do seu Jardim das Flores Silvestres removem 1 de Estresse, se tiverem.</p>", automatico: "no início do turno de cada aliado dentro do Jardim (com card)." })
    }
  });


  // ---- A Subclasse em si: 9 nós + 1 capstone, sobre a arte original ----
  return [
    {
      id: "comunhao-natural", x: 17.5, y: 0.79, largura: 4.89, altura: 6.24, nome: "Comunhão Natural", tipo: "Habilidade Passiva",
      rankMax: 3, apenasUpgrade: true, itemUuid: uuidInfusaoFloral,
      modificadores: [{ itemAlvoUuid: uuidInfusaoFloral, campo: "rank", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "2" }, { rank: 3, valor: "3" }] }],
      prerequisitos: []
    },
    {
      id: "abundancia-de-vida", x: 41.88, y: 0.48, largura: 4.66, altura: 6.34, nome: "Abundância de Vida", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: abundanciaDeVida.uuid,
      prerequisitos: [{ id: "comunhao-natural", linhaVisivel: false }]
    },
    {
      id: "florescer-de-flores", x: 83.04, y: 1.1, largura: 4.8, altura: 6.5, nome: "Florescer da Vida", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: florescerDeFlores.uuid,
      prerequisitos: [{ id: "abundancia-de-vida", linhaVisivel: false }]
    },
    {
      id: "restaurar-o-verde", x: 17.42, y: 11.34, largura: 4.73, altura: 6.55, nome: "Restaurar o Verde", tipo: "Habilidade Passiva",
      rankMax: 2, apenasUpgrade: true, itemUuid: uuidRaizes,
      modificadores: [{ itemAlvoUuid: uuidRaizes, campo: "rank", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "2" }] }],
      prerequisitos: []
    },
    {
      id: "rastro-esmeralda", x: 41.65, y: 11.55, largura: 4.93, altura: 6.55, nome: "Rastro Esmeralda", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: rastroEsmeralda.uuid,
      prerequisitos: [{ id: "restaurar-o-verde", linhaVisivel: false }, { id: "abundancia-de-vida", linhaVisivel: false }]
    },
    {
      id: "oasis-verdejante", x: 63.93, y: 11.23, largura: 4.66, altura: 6.55, nome: "Oásis Verdejante", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: oasisVerdejante.uuid,
      prerequisitos: [{ id: "rastro-esmeralda", linhaVisivel: false }]
    },
    {
      id: "transbordar", x: 17.18, y: 23.85, largura: 4.84, altura: 6.48, nome: "Transbordar", tipo: "Habilidade Passiva",
      rankMax: 3, apenasUpgrade: true, itemUuid: uuidComungar,
      modificadores: [{ itemAlvoUuid: uuidComungar, campo: "acoes.1.gastosRecurso.0.quantidade", modo: "substituir", valorPorRank: [{ rank: 1, valor: "-1d6-1" }, { rank: 2, valor: "-1d6-2" }, { rank: 3, valor: "-1d6-3" }] }],
      prerequisitos: []
    },
    {
      id: "topiario", x: 42.01, y: 24.15, largura: 4.67, altura: 6.0, nome: "Topiário", tipo: "Habilidade Passiva",
      rankMax: 3, apenasUpgrade: true, itemUuid: uuidJardim,
      modificadores: [{ itemAlvoUuid: uuidJardim, campo: "acoes.0.templateTamanho", modo: "substituir", valorPorRank: [{ rank: 1, valor: "4" }, { rank: 2, valor: "5" }, { rank: 3, valor: "6" }] }],
      prerequisitos: [{ id: "transbordar", linhaVisivel: false }, { id: "rastro-esmeralda", linhaVisivel: false }]
    },
    {
      id: "bencao-dos-cristais", x: 63.79, y: 24.09, largura: 4.84, altura: 6.54, nome: "Bênção dos Cristais", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: bencaoDosCristais.uuid,
      prerequisitos: [{ id: "topiario", linhaVisivel: false }, { id: "oasis-verdejante", linhaVisivel: false }]
    }
  ];
}

/**
 * Semeia a Subclasse "Andarilhos das Peles" (Druida) - 9 nós + 1 capstone.
 * O núcleo mecânico (3 formas de besta) usa Transformação de Token +
 * Modificadores na MESMA Condição (ver as 3 Condições criadas em
 * naurenSemearCondicoes) - imagem e stats mudam juntos, revertendo
 * sozinhos quando a forma é desfeita.
 */
async function naurenSemearSubclasseDruidaAndarilhosDasPeles(pack, packHabilidades, packCondicoes) {
  const uuidBencaoSolarReconjurar = (await naurenGarantirItemNoPack(packCondicoes, "condicao-bencao-solar-reconjurar", {
    name: "Bênção Solar: reconjurar", type: "condicao", img: "icons/magic/nature/symbol-sun-yellow.webp",
    system: {
      duracaoRodadas: 1, duracaoModo: "rodadas",
      usaProximaAcao: true, proximaAcaoTipoItem: "magia", proximaAcaoConsumir: 1, proximaAcaoReducaoEstamina: "99",
      descricao: naurenMontarDescricao({ regra: "Origem: Bênção Solar. Você pode conjurar a mesma magia novamente contra o mesmo alvo sem gastar Estamina.", automatico: "logo depois da magia aparece a oferta de conjurá-la de novo no mesmo alvo; a nova conjuração não gasta Estamina e consome esta Condição; recusando, ela sai.", manual: "" })
    }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  async function buscarCondicaoDoc(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return null;
    return packCondicoes.getDocument(entrada._id);
  }
  async function buscarHabilidadeUuid(seedId) {
    await packHabilidades.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packHabilidades.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packHabilidades.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidJardim = await buscarHabilidadeUuid("habilidade-druida-jardim-das-flores-silvestres");
  const uuidArautoLunar = await buscarCondicaoUuid("condicao-forma-arauto-lunar");
  const uuidSenhorDaFloresta = await buscarCondicaoUuid("condicao-forma-senhor-da-floresta");
  const uuidSabioDosMatos = await buscarCondicaoUuid("condicao-forma-sabio-dos-matos");
  const uuidPresoAndarilhos = await buscarCondicaoUuid("condicao-preso");
  const uuidEnvenenamentoAndarilhos = await buscarCondicaoUuid("condicao-envenenamento");
  const uuidEsporosAndarilhos = await buscarCondicaoUuid("condicao-esporos-venenosos");

  const formaArautoLunar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-forma-arauto-lunar", {
    name: "Forma Arauto Lunar", type: "habilidade", img: "icons/magic/nature/root-vine-beanstalk-moon.webp",
    system: {
      acoes: [{ nome: "Assumir Forma Arauto Lunar", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidArautoLunar, condicaoEmMimAcumulos: "1" },
            {
              nome: "Servo de Luz: teleporte", categoria: "Subclasse", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum",
              usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "rodada",
              usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "9", moverTeleporte: true
            }],
      // O limite de 1x por rodada fica na própria Ação de teleporte.
      usaUsosPassiva: false,
      descricao: naurenMontarDescricao({ regra: "Você assume a forma Arauto da Lua: +2 em testes de Esquiva, +2 de Poder Mágico, +3 metros de movimento e pode usar Crescimento duas vezes por magia. Dura 1 cena. Somente uma forma pode estar ativa por vez. Ao ter Prioridade contra um inimigo, pode se tornar um servo de luz branca e se teleportar 9 metros, 1 vez por rodada.", automatico: "a Condição da forma (bônus, Crescimento 2x); assumir outra forma encerra esta; a Ação \"Servo de Luz: teleporte\" deixa você clicar no mapa para onde vai (até 9m, atravessa obstáculos), 1 vez por rodada.", manual: "usar o teleporte só com a forma ativa e com Prioridade contra um inimigo." })
    }
  });
  const bencaoDeLaguna = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-bencao-de-laguna", {
    name: "Bênção de Laguna", type: "habilidade", img: "icons/skills/melee/sword-winged-holy-orange.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "inicioRodada", recurso: "mana", quantidade: "@poderMagia" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. No início de cada rodada em combate, recupere Mana igual ao seu Poder de Magia.", automatico: "no início de cada rodada de combate, recupera Mana igual ao seu Poder de Magia (card do gatilho).", manual: "" })
    }
  });
  const bencaoSolar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-bencao-solar", {
    name: "Bênção Solar", type: "habilidade", img: "icons/magic/holy/meditation-chi-focus-blue.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      // Rola sozinho ao dar dano com uma Magia (não Arma/Habilidade,
      // ver "tipoItemUsado") e avisa no chat se bateu o limiar - "7-@rank"
      // resolve pra 6/5/4 nos ranks 1/2/3. NÃO reconjura sozinho (ver
      // descrição) - o resultado é só um aviso, o jogador decide.
      gatilhos: [{ evento: "euDeiDano", recurso: "rolarLimiar", rolarDadoFace: 6, rolarLimiarFormula: "7-@rank", tipoItemUsado: "magia", efeitoUuid: uuidBencaoSolarReconjurar, umaVezPorAcao: true, reconjurarMesmaMagia: true }],
      descricao: naurenMontarDescricao({ regra: "Sempre que você causar dano com uma magia, role 1d6: com 6 (rank 1), 5 ou mais (rank 2) ou 4 ou mais (rank 3), você pode conjurar a mesma magia novamente contra o mesmo alvo sem gastar Estamina.", automatico: "o 1d6 é rolado uma vez por magia que causa dano (mesmo atingindo vários alvos); ao passar, aparece \"Conjurar de novo\" com o mesmo alvo já marcado, e a magia sai de novo sem Estamina (a Mana é gasta). Se recusar, a chance se perde.", manual: "" })
    }
  });
  const cometaLunar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-cometa-lunar", {
    name: "Cometa Lunar", type: "magia", img: "icons/magic/nature/symbol-moon-stars-white.webp",
    system: {
      acoes: [{
        nome: "Cometa Lunar", categoria: "Subclasse", custoEstamina: 2, custoMana: 6, alcance: "6m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true, usaCrescimento: true, crescimentoCustoPorNivel: "2",
        usaCondicoesAlvoMultiplas: true, condicoesAlvoMultiplas: [uuidPresoAndarilhos, uuidEnvenenamentoAndarilhos, uuidEsporosAndarilhos], logicaCondicoesAlvo: "ou",
        usaDanoMaximoCondicional: true, formulaDanoMaximoCondicional: "@alvoTemCondicao",
        // Um bloco só: o Crescimento soma +2d10 ao MESMO golpe (em dois
        // blocos, o Poder Mágico entrava duas vezes).
        danos: [{ formula: "4d10+@poderMagia+(@crescimento*2)d10", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Capstone de Andarilhos das Peles. Invoca o poder dos astros pra enviar uma massa de energia contra um alvo. Em um acerto, causa 4d10 + Poder de Magia. Se o alvo estiver Enraizado (Preso) ou Envenenado, o dano é máximo. Crescimento: +2 Mana por nível investido, +2d10 de dano por nível.", automatico: "ataque mágico 4d10 + Poder de Magia; dano máximo se o alvo estiver Preso, Envenenado ou com Esporos; Crescimento: +2d10 por nível (+2 Mana cada).", manual: "" })
    }
  });

  const garrasDoSenhorDaFloresta = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-garras-do-senhor-da-floresta", {
    name: "Garras/Presas (Senhor da Floresta)", type: "habilidade", img: "icons/commodities/tech/claw-grip.webp",
    system: {
      acoes: [{
        nome: "Garras/Presas", categoria: "Subclasse", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "1d8+@poderAtaque", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque desarmado concedido automaticamente enquanto a Forma Senhor da Floresta estiver ativa - causa 1d8 + Poder de Ataque em um acerto, custa 2 de Estamina, alcance 1 metro.", automatico: "Ataque desarmado concedido automaticamente enquanto a Forma Senhor da Floresta estiver ativa. Some sozinho quando a Forma acaba.", manual: "" })
    }
  });
  // Liga a Condição "Forma Senhor da Floresta" (já semeada em
  // naurenSemearCondicoes, ANTES das Garras existirem) pra conceder essa
  // Habilidade automaticamente enquanto durar - ver
  // NaurenCondicaoData#usaConcederItem/concederItemUuid + os Hooks
  // "createItem"/"deleteItem" que ligam/desligam a Garras junto da
  // Condição sozinhos (mesma mecânica de "arma-modelo" que a magia
  // Espada Lunar do Mago usa pra criar/substituir uma arma, mas com
  // remoção automática também, que a Espada Lunar não tem).
  const docFormaSenhorDaFloresta = await buscarCondicaoDoc("condicao-forma-senhor-da-floresta");
  if (docFormaSenhorDaFloresta && !docFormaSenhorDaFloresta.system.concederItemUuid) {
    await docFormaSenhorDaFloresta.update({ "system.usaConcederItem": true, "system.concederItemUuid": garrasDoSenhorDaFloresta.uuid });
  }
  // Senhor da Floresta: cada Crescimento dá +1 de Defesa OU +1 de Poder de Ataque até o fim do combate.
  const uuidSenhorDefesa = (await naurenGarantirItemNoPack(packCondicoes, "condicao-senhor-da-floresta-defesa", {
    name: "Senhor da Floresta: +Defesa", type: "condicao", img: "icons/magic/nature/tree-bare-glow-yellow.webp",
    system: { acumulativel: true, acumulosMax: 99, duracaoModo: "cena", negativa: "nao", modificadores: [{ campo: "defesa", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Forma Senhor da Floresta. +1 de Defesa por acúmulo até o fim do combate.", automatico: "1 acúmulo a cada Crescimento usado na forma (quando você escolhe Defesa); sai no fim do combate.", manual: "" }) }
  })).uuid;
  const uuidSenhorAtaque = (await naurenGarantirItemNoPack(packCondicoes, "condicao-senhor-da-floresta-ataque", {
    name: "Senhor da Floresta: +Poder de Ataque", type: "condicao", img: "icons/magic/nature/tree-elm-roots-brown.webp",
    system: { acumulativel: true, acumulosMax: 99, duracaoModo: "cena", negativa: "nao", modificadores: [{ campo: "poderAtaque", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Forma Senhor da Floresta. +1 de Poder de Ataque por acúmulo até o fim do combate.", automatico: "1 acúmulo a cada Crescimento usado na forma (quando você escolhe Poder de Ataque); sai no fim do combate.", manual: "" }) }
  })).uuid;
  const formaSenhorDaFloresta = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-forma-senhor-da-floresta", {
    name: "Forma Senhor da Floresta", type: "habilidade", img: "icons/magic/nature/tree-spirit-green.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "usoCrescimento", recurso: `condicaoEmMim:${uuidSenhorDefesa}`, recursoAlternativo: `condicaoEmMim:${uuidSenhorAtaque}`, quantidade: "1", condicaoNecessariaUuid: uuidSenhorDaFloresta }],
      acoes: [{ nome: "Assumir Forma Senhor da Floresta", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidSenhorDaFloresta, condicaoEmMimAcumulos: "1" }],
      descricao: naurenMontarDescricao({ regra: "Custo: 2 Estamina + 2 Mana. Você assume a forma Senhor da Floresta: +2 Defesa, +2 Poder de Ataque, +3m de deslocamento e sua Mana Máxima vira Vida Máxima adicional. Garras/Presas: 1d8 + Poder de Ataque (2 Estamina, 1m). Ao usar Crescimento, ganha +1 de Defesa ou +1 de Poder de Ataque até o fim do combate. Dura 1 cena; só uma forma por vez.", automatico: "a Condição da forma (bônus e Vida extra) e a Habilidade \"Garras/Presas\" enquanto durar; a cada Crescimento na forma, aparece a escolha +1 Defesa / +1 Poder de Ataque (soma até o fim do combate); assumir outra forma encerra esta; sai no fim do combate.", manual: "" })
    }
  });
  const matilha = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-matilha", {
    name: "Matilha", type: "habilidade", img: "icons/magic/nature/wolf-paw-glow-large-orange.webp",
    system: {
      rankMax: 3,
      acoes: [{
        nome: "Matilha", categoria: "Subclasse", custoEstamina: 1, alcance: "9m", modoAlvo: "selecionado", modoAlvoTravado: true,
        numeroAlvos: 1, numeroAlvosPorRank: [],
        concederHabilidadeAoAlvoUuid: "",
        usaConcederBeneficios: true, beneficiosGrupo: "forma-druida", beneficiosQuantidade: "@rank+1"
      }],
      descricao: naurenMontarDescricao({ regra: "Um aliado seu recebe 2 habilidades da sua forma atual (3 no rank 2, 4 no rank 3). Cada benefício da forma conta como uma habilidade: Esquiva, Poder, Movimento, Defesa, Vida, Garras/Presas etc.", automatico: "estando numa Forma, você escolhe 2/3/4 benefícios dela num popup; o aliado marcado recebe a Condição \"Matilha: (Forma)\" com esses benefícios até o fim do combate (sai sozinha ao encerrar). Penalidades da forma não são oferecidas.", manual: "" })
    }
  });
  const pelesDeEspinhos = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-peles-de-espinhos", {
    name: "Peles de Espinhos", type: "habilidade", img: "icons/magic/nature/stealth-hide-eyes-green.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      gatilhos: [
        { evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "(@rank)d4", condicaoNecessariaUuid: uuidArautoLunar, alcance: "1" },
        { evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "(@rank)d4", condicaoNecessariaUuid: uuidSenhorDaFloresta, alcance: "1" },
        { evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "(@rank)d4", condicaoNecessariaUuid: uuidSabioDosMatos, alcance: "1" }
      ],
      descricao: naurenMontarDescricao({ regra: "Enquanto estiver em uma de suas formas, quem o atacar corpo a corpo e causar dano sofre 1d4 de dano (2d4 no rank 2, 3d4 no rank 3).", automatico: "ao sofrer dano de um ataque em qualquer forma, o atacante a até 1m sofre (rank)d4, com card; atacantes a mais de 1m (à distância) não sofrem.", manual: "" })
    }
  });

  const uuidComunhaoDoSabioPendente = (await naurenGarantirItemNoPack(packCondicoes, "condicao-comunhao-do-sabio-pendente", {
    name: "Comunhão do Sábio (Pendente)", type: "condicao", img: "icons/magic/nature/root-vine-leaves-green.webp",
    system: {
descricao: naurenMontarDescricao({ regra: "Origem: Forma Sábio dos Matos (Druida). Você usou Crescimento numa magia de cura enquanto na Forma: o próximo Comungar restaura Estamina em vez de Vida ou Mana.", automatico: "o próximo Comungar (Vida ou Mana) troca o que restaura por Estamina (mesmo dado) e esta Condição sai.", manual: "" })
    }
  })).uuid;
  const formaSabioDosMatos = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-forma-sabio-dos-matos", {
    name: "Forma Sábio dos Matos", type: "habilidade", img: "icons/magic/nature/leaf-glow-orange.webp",
    system: {
      acoes: [{ nome: "Assumir Forma Sábio dos Matos", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidSabioDosMatos, condicaoEmMimAcumulos: "1" }],
      usaGatilhos: true,
      // "Restaura 1 de Mana no início do seu turno" - só enquanto a Forma
      // estiver ativa (condicaoNecessariaUuid trava nisso, senão
      // dispararia mesmo sem estar transformado). A 2ª linha marca
      // "Comunhão do Sábio (Pendente)" sempre que usar Crescimento numa
      // magia de CURA enquanto na Forma - ver descrição pra o resto
      // (consumo/efeito em Comungar continua manual).
      gatilhos: [
        { evento: "inicioTurno", recurso: "mana", quantidade: "1", condicaoNecessariaUuid: uuidSabioDosMatos },
        { evento: "usoCrescimento", soSeCura: true, condicaoNecessariaUuid: uuidSabioDosMatos, recurso: `condicaoEmMim:${uuidComunhaoDoSabioPendente}`, quantidade: "1" }
      ],
      descricao: naurenMontarDescricao({ regra: "Você assume a forma Sábio dos Matos: +2 em todas as curas que realizar, +1 dado extra (do mesmo tamanho) em qualquer cura, e -1 metro de movimento. Magias de cura custam 1 de Estamina a menos. Restaura 1 de Mana no início do seu turno. Ao usar Crescimento numa magia de cura, seu próximo Comungar cura Estamina em vez de Vida ou Mana. Dura 1 cena. Somente uma forma pode estar ativa por vez.", automatico: "a Condição da forma (+2 e +1 dado nas curas, -1m), magias de cura custando 1 Estamina a menos (o card mostra \"Custo reduzido\"), 1 de Mana no início do turno; Crescimento numa cura deixa o próximo Comungar restaurando Estamina; assumir outra forma encerra esta; sai no fim do combate.", manual: "" })
    }
  });
  const fortificarAsBencaos = await naurenGarantirEfeitoDeSubclasse(packHabilidades, "habilidade-druida-fortificar-as-bencaos", {
    name: "Fortificar as Bênçãos", type: "efeito", img: "icons/magic/nature/root-vine-entangled-humanoid.webp",
    system: {
      ativo: true, rankMax: 3,
      modificaOutroItem: true,
      modificadoresExternos: [{
        itemAlvoUuid: uuidJardim, campo: "acoes.0.templatePersistenteRodadasGratis", modo: "substituir",
        valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "2" }, { rank: 3, valor: "3" }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Jardim das Flores Silvestres dura 1 rodada a mais por ponto (1/2/3).", automatico: "o Jardim fica 1/2/3 rodadas sem pedir os 2 de Mana da sustentação; depois disso, a pergunta de sustentar volta normalmente. Funciona junto com Topiário.", manual: "" })
    }
  });

  return [
    {
      id: "forma-arauto-lunar", x: 17.27, y: 33.07, largura: 4.89, altura: 6.89, nome: "Forma Arauto Lunar", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: formaArautoLunar.uuid, prerequisitos: []
    },
    {
      id: "bencao-de-laguna", x: 42.06, y: 33.43, largura: 4.98, altura: 6.83, nome: "Bênção de Laguna", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: bencaoDeLaguna.uuid, prerequisitos: [{ id: "forma-arauto-lunar", linhaVisivel: false }]
    },
    {
      id: "bencao-solar", x: 63.88, y: 34.03, largura: 4.8, altura: 6.36, nome: "Bênção Solar", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: bencaoSolar.uuid, prerequisitos: [{ id: "bencao-de-laguna", linhaVisivel: false }]
    },
    {
      id: "cometa-lunar", x: 82.94, y: 33.79, largura: 4.94, altura: 6.54, nome: "Cometa Lunar", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: cometaLunar.uuid, prerequisitos: [{ id: "bencao-solar", linhaVisivel: false }]
    },
    {
      id: "forma-senhor-da-floresta", x: 17.13, y: 46.45, largura: 4.84, altura: 6.54, nome: "Forma Senhor da Floresta", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: formaSenhorDaFloresta.uuid, prerequisitos: []
    },
    {
      id: "matilha", x: 42.1, y: 46.33, largura: 4.93, altura: 6.3, nome: "Matilha", tipo: "Habilidade Ativa",
      rankMax: 3, itemUuid: matilha.uuid, prerequisitos: [{ id: "forma-senhor-da-floresta", linhaVisivel: false }, { id: "bencao-de-laguna", linhaVisivel: false }]
    },
    {
      id: "peles-de-espinhos", x: 64.06, y: 46.69, largura: 4.71, altura: 6.6, nome: "Peles de Espinhos", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: pelesDeEspinhos.uuid, prerequisitos: [{ id: "matilha", linhaVisivel: false }, { id: "bencao-solar", linhaVisivel: false }]
    },
    {
      id: "forma-sabio-dos-matos", x: 17.09, y: 59.76, largura: 5.02, altura: 6.66, nome: "Forma Sábio dos Matos", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: formaSabioDosMatos.uuid, prerequisitos: []
    },
    {
      id: "fortificar-as-bencaos", x: 42.15, y: 59.7, largura: 4.93, altura: 6.77, nome: "Fortificar as Bênçãos", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: fortificarAsBencaos.uuid, prerequisitos: [{ id: "forma-sabio-dos-matos", linhaVisivel: false }, { id: "matilha", linhaVisivel: false }]
    }
  ];
}

/**
 * Semeia a Subclasse "Crescimento" (Druida) - 8 nós + 1 capstone. O tema
 * central (acumular poder rodada a rodada, ligado ao gatilho manual de
 * "Crescimento" que já existe na Habilidade base) é o menos automatizável
 * dos 3 - a maioria dos nós fica anotada, com exceção de Santuário
 * Selvagem (Template Persistente) e Raízes Afiadas (porRank direto em
 * Florescer de Espinhos).
 */
async function naurenSemearSubclasseDruidaCrescimento(pack, packHabilidades, packCondicoes) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  async function buscarHabilidadeUuid(seedId) {
    await packHabilidades.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packHabilidades.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packHabilidades.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidSantuarioSelvagem = await buscarCondicaoUuid("condicao-santuario-selvagem");
  const uuidTemporadaDeCrescimento = await buscarCondicaoUuid("condicao-temporada-de-crescimento");
  const uuidFlorescerDeEspinhos = await buscarHabilidadeUuid("habilidade-druida-florescer-de-espinhos");
  const uuidRaizes = await buscarHabilidadeUuid("habilidade-druida-raizes-da-terra-ancestral");

  const circuitoDeCrescimento = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-circuito-de-crescimento", {
    name: "Circuito de Crescimento", type: "habilidade", img: "icons/magic/nature/plant-sprout-potted-blue.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      // Reaproveita a MESMA Condição acumulável de "Temporada de
      // Crescimento" (+1 Mana Máxima por acúmulo) - "@rank" resolve pro
      // rank ATUAL desta Habilidade (1/2/3), então cada rank soma mais
      // acúmulos por rodada de uma vez.
      gatilhos: [{ evento: "inicioRodada", recurso: `condicaoEmMim:${uuidTemporadaDeCrescimento}`, quantidade: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. No início de cada rodada, aumenta sua Mana Máxima em 1 no rank 1, 2 no rank 2 ou 3 no rank 3 (cumulativo), até o fim do combate.", automatico: "no início de cada rodada de combate, +rank acúmulos de \"Temporada de Crescimento\" (+1 de Mana Máxima cada); saem sozinhos no fim do combate.", manual: "" })
    }
  });
  // "Vinhas Sagradas" não cria item próprio de propósito - segue o
  // mesmo padrão de Comunhão Natural/Restaurar o Verde/Transbordar/
  // Topiário (apenasUpgrade escrevendo direto num campo de Raízes da
  // Terra Ancestral, que já explica o efeito na PRÓPRIA descrição dela).
  const santuarioSelvagem = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-santuario-selvagem", {
    name: "Santuário Selvagem", type: "magia", img: "icons/magic/nature/stealth-hide-beast-eyes-green.webp",
    system: {
      acoes: [
        {
          nome: "Santuário Selvagem", categoria: "Subclasse", custoEstamina: 5, custoMana: 20, alcance: "12m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 5, modoAlvo: "nenhum",
          usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "2",
          templatePersistenteEventoPeriodico: "inicioRodada", templatePersistenteDisposicao: "aliados",
          templatePersistenteCondicaoUuid: uuidSantuarioSelvagem, templatePersistenteCondicaoAcumulos: "1"
        },
        {
          nome: "Santuário Selvagem — Restauração", categoria: "Subclasse", custoEstamina: 0, custoMana: 0, alcance: "12m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 5, modoAlvo: "nenhum",
          usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "2",
          templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteDisposicao: "aliados",
          templatePersistenteEfeito: "restauraEstamina", templatePersistenteQuantidade: "3"
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Capstone de Crescimento. Invoca estruturas semelhantes a torres de árvores espectrais (raio 5m, fixo). Durante 2 rodadas, você e aliados na área recebem +3 Defesa, +3 Poder de Ataque, +3 Poder de Magia e metade do dano recebido, e restauram 3 de Estamina no início do turno de cada um.", automatico: "Ação \"Santuário Selvagem\": área fixa de 5m por 2 rodadas; no início de cada rodada, você e aliados dentro recebem \"Santuário Selvagem\" (+3 Defesa, +3 Poder de Ataque, +3 Poder de Magia, metade do dano recebido). Ação \"Santuário Selvagem — Restauração\" (sem custo, no mesmo lugar): área que devolve 3 de Estamina no início do turno de cada aliado dentro.", manual: "" })
    }
  });
  const uuidLotusAstralCondicao = (await naurenGarantirItemNoPack(packCondicoes, "condicao-lotus-astral", {
    name: "Lótus Astral", type: "condicao", img: "icons/magic/nature/lotus-glow-pink.webp",
    system: {
      duracaoModo: "cena", acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "poderMagia", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Lótus Astral (Druida - Crescimento). +1 Poder de Magia por acúmulo, ganhando acúmulos no início de cada um dos seus turnos, até o fim do combate.", automatico: "soma por acúmulo; sai sozinha no fim do combate.", manual: "" })
    }
  })).uuid;
  const lotusAstral = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-lotus-astral", {
    name: "Lótus Astral", type: "habilidade", img: "icons/magic/light/explosion-star-blue-large.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      gatilhos: [{ evento: "inicioTurno", recurso: `condicaoEmMim:${uuidLotusAstralCondicao}`, quantidade: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "<p><b>Passiva.</b> No início de cada turno seu, o Poder de Magia aumenta em 1 (rank 1), 2 (rank 2) ou 3 (rank 3), somando até o fim do combate.</p>", automatico: "recebe acúmulos de \"Lótus Astral\" (+1 Poder de Magia cada) no início do seu turno; saem sozinhos no fim do combate." })
    }
  });

  const cristalGenesis = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-cristal-genesis", {
    name: "Cristal Genesis", type: "habilidade", img: "icons/equipment/neck/pendant-bronze-gem-blue.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      gatilhos: [{ evento: "usoCrescimento", recurso: `condicaoEmMim:${uuidTemporadaDeCrescimento}`, quantidade: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que usar Crescimento, sua Mana Máxima aumenta em 1 (rank 1), 2 (rank 2) ou 3 (rank 3) até o fim do combate.", automatico: "ao usar Crescimento, +rank acúmulos de \"Temporada de Crescimento\" (+1 de Mana Máxima cada; saem no fim do combate).", manual: "" })
    }
  });
  const cultivarAUtopia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-cultivar-a-utopia", {
    name: "Cultivar a Utopia", type: "habilidade", img: "icons/magic/nature/plant-maneater-yellow.webp",
    system: {
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "rodada",
      descricao: naurenMontarDescricao({ regra: "Passiva. Seu primeiro uso de Crescimento em cada rodada não custa Mana extra.", automatico: "no 1º Crescimento de cada rodada, a Mana extra não é cobrada.", manual: "" })
    },
    flags: { nauren: { cultivarAUtopia: true } }
  });
  const temporadaDeCrescimento = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-temporada-de-crescimento", {
    name: "Temporada de Crescimento", type: "magia", img: "icons/magic/nature/plant-sprout-hands-vines.webp",
    system: {
      acoes: [{
        nome: "Temporada de Crescimento", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum",
        usaCrescimento: true, crescimentoCustoPorNivel: "2",
        condicaoEmMimUuid: uuidTemporadaDeCrescimento, condicaoEmMimAcumulos: "1+@crescimento"
      }],
      descricao: naurenMontarDescricao({ regra: "Magia. Cumulativo. Aumenta sua Mana Máxima em 1 durante o combate. Dura até o fim do combate. Crescimento: +2 Mana, ganha 1 de Mana Máxima extra.", automatico: "+1 acúmulo de \"Temporada de Crescimento\" (+1 de Mana Máxima), mais 1 por nível de Crescimento; saem sozinhos no fim do combate.", manual: "" })
    }
  });
  const soloFertil = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-druida-solo-fertil", {
    name: "Solo Fértil", type: "habilidade", img: "icons/magic/earth/orb-ringed-lava-black-orange.webp",
    system: {
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena", usaGatilhos: true,
      // "Temporada de Crescimento" (a Condição) tem "Limiar pra Gatilho"
      // em 10 - soma o total de VERDADE de +Mana Máxima ganho em
      // combate, vindo de QUALQUER fonte que reaproveite essa mesma
      // Condição (Circuito de Crescimento, Cristal Genesis, ou ela
      // mesma). Ao cruzar 10 acúmulos, dispara "condicaoAtingiuLimiar" -
      // "Usos Passivos" (1x/cena) garante o "1 vez por combate".
      gatilhos: [{ evento: "condicaoAtingiuLimiar", condicaoDoContextoUuid: uuidTemporadaDeCrescimento, recurso: "mana", quantidade: "10" }],
      descricao: naurenMontarDescricao({ regra: "Passiva, 1x por combate. Ao acumular +10 de Mana Máxima durante o combate (via Circuito de Crescimento, Cristal Genesis, Temporada de Crescimento ou qualquer combinação delas - todas somam no mesmo total, porque compartilham a mesma Condição por baixo), recupera 10 de Mana imediatamente.", automatico: "quando os acúmulos de \"Temporada de Crescimento\" chegam a 10 (de qualquer fonte), recupera 10 de Mana na hora; 1 vez por combate.", manual: "" })
    }
  });

  return [
    {
      id: "circuito-de-crescimento", x: 17.27, y: 69.04, largura: 4.98, altura: 6.48, nome: "Circuito de Crescimento", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: circuitoDeCrescimento.uuid, prerequisitos: []
    },
    {
      id: "vinhas-sagradas", x: 42.33, y: 69.04, largura: 5.07, altura: 6.66, nome: "Vinhas Sagradas", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidRaizes,
      modificadores: [{ itemAlvoUuid: uuidRaizes, campo: "acoes.0.condicoesAplicadas.0.custoParaRemoverQuantidade", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1+@crescimento+min(3,max(0,@rodadaCombate-1))" }] }],
      prerequisitos: [{ id: "circuito-de-crescimento", linhaVisivel: false }]
    },
    {
      id: "lotus-astral", x: 64.37, y: 69.28, largura: 4.93, altura: 6.48, nome: "Lótus Astral", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: lotusAstral.uuid, prerequisitos: [{ id: "vinhas-sagradas", linhaVisivel: false }]
    },
    {
      id: "santuario-selvagem", x: 82.85, y: 69.22, largura: 4.85, altura: 6.36, nome: "Santuário Selvagem", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: santuarioSelvagem.uuid, prerequisitos: [{ id: "lotus-astral", linhaVisivel: false }]
    },
    {
      id: "raizes-afiadas", x: 17.54, y: 80.63, largura: 4.93, altura: 6.48, nome: "Raízes Afiadas", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidFlorescerDeEspinhos,
      modificadores: [{ itemAlvoUuid: uuidFlorescerDeEspinhos, campo: "acoes.0.danos.0.formula", modo: "substituir", valorPorRank: [{ rank: 1, valor: "2d8+@poderMagia+(@crescimento)d8+(@alvoTemCondicao*2)+2*max(0,@rodadaCombate-1)" }] }],
      prerequisitos: []
    },
    {
      id: "cristal-genesis", x: 42.46, y: 80.51, largura: 4.8, altura: 6.36, nome: "Cristal Genesis", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: cristalGenesis.uuid, prerequisitos: [{ id: "raizes-afiadas", linhaVisivel: false }, { id: "vinhas-sagradas", linhaVisivel: false }]
    },
    {
      id: "cultivar-a-utopia", x: 64.33, y: 80.69, largura: 4.98, altura: 6.48, nome: "Cultivar a Utopia", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: cultivarAUtopia.uuid, prerequisitos: [{ id: "cristal-genesis", linhaVisivel: false }, { id: "lotus-astral", linhaVisivel: false }]
    },
    {
      id: "temporada-de-crescimento", x: 17.36, y: 91.25, largura: 4.93, altura: 6.6, nome: "Temporada de Crescimento", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: temporadaDeCrescimento.uuid, prerequisitos: []
    },
    {
      id: "solo-fertil", x: 42.28, y: 91.79, largura: 4.89, altura: 6.66, nome: "Solo Fértil", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: soloFertil.uuid, prerequisitos: [{ id: "temporada-de-crescimento", linhaVisivel: false }, { id: "cristal-genesis", linhaVisivel: false }]
    }
  ];
}

/**
 * Junta as 3 Subclasses do Druida (Restauradores, Andarilhos das Peles,
 * Crescimento) NUM ÚNICO item de Subclasse, já que a arte de referência
 * (druida_1.png) mostra as 3 juntas numa imagem só - um item por
 * subclasse duplicaria a mesma imagem de fundo e só mostraria 1/3 dos
 * nós clicáveis em cada. As posições Y de cada função já foram
 * desenhadas pra caber juntas na MESMA imagem, sem sobrepor.
 */
async function naurenSemearSubclasseDruida(pack, packHabilidades, packCondicoes) {
  const nosRestauradores = await naurenSemearSubclasseDruidaRestauradores(pack, packHabilidades, packCondicoes);
  const nosAndarilhos = await naurenSemearSubclasseDruidaAndarilhosDasPeles(pack, packHabilidades, packCondicoes);
  const nosCrescimento = await naurenSemearSubclasseDruidaCrescimento(pack, packHabilidades, packCondicoes);

  // Ajuste tardio do Oásis Verdejante (Restauradores): Santuário Selvagem
  // só existe a partir daqui (é semeado por naurenSemearSubclasseDruidaCrescimento,
  // ACIMA - Restauradores roda primeiro e não tinha esse UUID disponível
  // quando montou seus próprios gatilhos). Busca de novo agora que os 3
  // já foram semeados, e completa a lista se ainda não tiver essa entrada
  // (checa por "itemAlvoUuid" pra nunca duplicar em reprocessamentos).
  await packHabilidades.getIndex({ fields: ["flags.nauren.seedId"] });
  const entradaSantuario = packHabilidades.index.find(i => i.flags?.nauren?.seedId === "habilidade-druida-santuario-selvagem");
  const entradaOasis = packHabilidades.index.find(i => i.flags?.nauren?.seedId === "habilidade-druida-oasis-verdejante");
  if (entradaSantuario && entradaOasis) {
    const uuidSantuarioSelvagem = (await packHabilidades.getDocument(entradaSantuario._id)).uuid;
    const docOasis = await packHabilidades.getDocument(entradaOasis._id);
    const jaTem = (docOasis.system.gatilhosTemplatePersistente ?? []).some(g => g.itemAlvoUuid === uuidSantuarioSelvagem);
    if (!jaTem) {
      const gatilhosCompletos = [
        ...docOasis.system.gatilhosTemplatePersistente,
        { itemAlvoUuid: uuidSantuarioSelvagem, evento: "aoEntrar", disposicao: "inimigos", efeito: "", quantidade: "1", condicaoUuid: docOasis.system.gatilhosTemplatePersistente[0]?.condicaoUuid ?? "", condicaoAcumulos: "1" }
      ];
      await docOasis.update({
        "system.gatilhosTemplatePersistente": gatilhosCompletos
      });
    }
  }

  await naurenGarantirItemNoPack(pack, "subclasse-druida", {
    name: "Druida — Subclasses", type: "subclasse", img: "icons/magic/nature/leaf-armor-scale-green.webp",
    system: {
      identifier: "druida-subclasses", classeIdentifier: "druida",
      descricao: "<p>As 3 vias do Druida, sobre a mesma árvore: <b>Restauradores</b> (topo) - guardiões de vida que curam aliados aos poucos. <b>Andarilhos das Peles</b> (meio) - metamorfose em formas de besta. <b>Crescimento</b> (base) - poder que se acumula rodada a rodada em combate.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("druida"), zoomFundo: 100,
      nos: [...nosRestauradores, ...nosAndarilhos, ...nosCrescimento]
    }
  });
}

/**
 * Semeia a Subclasse "Guardião" (Guerreiro) - 9 nós, sem capstone. Protetor
 * de linha de frente: escudo, redução de dano, comando de tropas.
 */
async function naurenSemearSubclasseGuerreiroGuardiao(pack, packHabilidades, packCondicoes, uuidDarPrioridade) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidCaido = await buscarCondicaoUuid("condicao-caido");

  const golpeDeEscudo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-golpe-de-escudo", {
    name: "Golpe de Escudo", type: "habilidade", img: "icons/skills/melee/strike-sword-dagger-runes-yellow.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Golpe de Escudo", categoria: "Subclasse", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque", requerEscudo: true,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "@poderAtaque", aplicarNoAlvo: true }],
        usaEmpurrar: true, empurrarMetros: "2",
        condicoesAplicadas: [{ uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial com escudo. Faça um teste de ataque com Poder de Ataque; em um acerto, o alvo sofre seu Poder de Ataque em dano exato (sem dado), é empurrado 2 metros e fica Caído.", automatico: "só pode ser usado com um escudo equipado (avisa se não houver); dano, empurrão de 2m com colisão e Caído.", manual: "" })
    }
  });
  const defesaAtacante = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-defesa-atacante", {
    name: "Defesa Atacante", type: "habilidade", img: "icons/equipment/shield/heater-wooden-sword-green.webp",
    system: {
      ativo: true, modificadoresSoComEstado: "Guarda Defensiva", modificadores: [{ campo: "bloqueio", valor: "1d4" }, { campo: "contraAtaque", valor: "1d4" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Enquanto estiver em Guarda Defensiva, +1d4 em Bloqueio e nos testes de Contra-Ataque.", automatico: "em Guarda Defensiva, o +1d4 é rolado sozinho: no Bloqueio (aparece no valor do Bloqueio da janela de reação) e no Contra-Ataque (linha \"Bônus no Contra-Ataque\" no card); fora dela, nada.", manual: "" })
    }
  });
  const indestrutivel = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-indestrutivel-subclasse", {
    name: "Indestrutível", type: "habilidade", img: "icons/skills/melee/hand-grip-sword-strike-orange.webp",
    system: {
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "turno",
      reducaoDanoPorUso: "@poderAtaque",
      descricao: naurenMontarDescricao({ regra: "Passiva. A primeira vez a cada turno que você sofrer dano, reduza-o em um valor igual ao seu Poder de Ataque.", automatico: "o primeiro dano que você sofre em cada turno (o seu ou o de qualquer outro) já vem reduzido pelo seu Poder de Ataque; o card mostra a linha \"Indestrutível\". Recarrega no início de cada turno.", manual: "" })
    }
  });
  const corpoDePedra = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-corpo-de-pedra", {
    name: "Corpo de Pedra", type: "habilidade", img: "icons/magic/earth/strike-body-stone-crumble.webp",
    system: {
      rankMax: 3,
      efeitosVinculados: [{
        ativo: true,
        modificadores: [
          { campo: "reducaoDano", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }] },
          { campo: "forca", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }] }
        ]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva, sempre ativa. Reduz todo dano sofrido em 1 e aumenta Força em 1 (rank 1) - escala pra 2/2 (rank 2) e 3/3 (rank 3).", automatico: "Redução de Dano e Força já somadas na ficha (sobem com o rank).", manual: "" })
    }
  });
  const protegerOMaisFraco = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-proteger-o-mais-fraco", {
    name: "Proteger o Mais Fraco", type: "habilidade", img: "icons/equipment/shield/targe-boss-steel-brown.webp",
    system: {
      reacaoPreAtaque: "proteger", reacaoAlcance: "1", reacaoQuem: "aliado",
      reacaoCustoRecurso: "estaminaCombate", reacaoCustoQuantidade: "1",
      descricao: naurenMontarDescricao({ regra: "Sempre que um aliado a até 1 metro de você for alvo de um ataque, você pode gastar 1 Estamina para virar o alvo em seu lugar. Se fizer isso, você recebe Prioridade, mas seu aliado não.", automatico: "quando um inimigo ataca um aliado a até 1m, aparece para você (antes da rolagem) a pergunta \"Proteger\"; aceitando, você vira o alvo, paga 1 Estamina e fica com a Prioridade.", manual: "" })
    }
  });
  const bastiao = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-bastiao", {
    name: "Bastião", type: "habilidade", img: "icons/equipment/shield/heater-wooden-steel-boss.webp",
    system: {
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Escolha 1 aliado - você o ensina a usar um tipo de arma e um tipo de armadura. Para cada ponto nesta Habilidade, ensina um aliado adicional (até 3).", automatico: "", manual: "anote na ficha de cada aliado a arma e a armadura ensinadas." })
    }
  });
  const chamarAsArmas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-chamar-as-armas", {
    name: "Chamar as Armas", type: "habilidade", img: "icons/magic/water/strike-weapon-blade-ice-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que usar a Ação Geral \"Gerar Abertura\", pode gastar 1 ponto de Espírito de Batalha - se fizer isso, um aliado à sua escolha também recebe Prioridade.", automatico: "ao usar \"Dar Prioridade\", pergunta se quer gastar 1 Espírito da Batalha; aceitando, você marca 2 aliados e os dois recebem a Prioridade.", manual: "" })
    }
  });
  const comandanteDasTropas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-comandante-das-tropas", {
    name: "Comandante das Tropas", type: "habilidade", img: "icons/skills/melee/strike-sword-blood-red.webp",
    system: {
      usaGatilhos: true, usaUsosPassiva: true, usosPassivaAtual: 3, usosPassivaMax: 3, usosPassivaReset: "cena",
      gatilhos: [{ evento: "recebeuPrioridade", recurso: "recursoCustom:espiritodabatalha", quantidade: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que você recebe Prioridade, recupera 1 ponto de Espírito da Batalha (até 3 vezes por cena).", automatico: "ao receber Prioridade, +1 Espírito da Batalha (card do gatilho); 3 usos por combate.", manual: "" })
    }
  });
  const avancar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-avancar", {
    name: "Avançar!", type: "habilidade", img: "icons/weapons/ammunition/explosive-charge-timer.webp",
    system: {
      acoes: [{
        nome: "Avançar!", categoria: "Subclasse", custoEstamina: 3, alcance: "pessoal", modoAlvo: "nenhum",
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "cena",
        prioridadeIndicador: "PA", prioridadeQuemRecebe: "noRaio", prioridadeRaio: "12", prioridadeDisposicao: "aliados"
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa. Realiza um grito de batalha - todos aliados até 12m recebem Prioridade.", automatico: "Ação \"Avançar!\": os aliados a até 12m já vêm marcados no card para receber a Prioridade; confirme (ou desmarque alguém). 1 uso por cena; pode pagar com Espírito da Batalha no popup.", manual: "" })
    }
  });

  return [
    {
      id: "golpe-de-escudo", x: 5.43, y: 1.09, largura: 7.01, altura: 5.05, nome: "Golpe de Escudo", tipo: "Ataque Especial",
      rankMax: 1, itemUuid: golpeDeEscudo.uuid, prerequisitos: []
    },
    {
      id: "defesa-atacante", x: 37.57, y: 0.96, largura: 7.18, altura: 5.17, nome: "Defesa Atacante", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: defesaAtacante.uuid, prerequisitos: [{ id: "golpe-de-escudo", linhaVisivel: false }]
    },
    {
      id: "indestrutivel-guardiao", x: 69.89, y: 1.04, largura: 7.12, altura: 5.09, nome: "Indestrutível", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: indestrutivel.uuid, prerequisitos: [{ id: "defesa-atacante", linhaVisivel: false }]
    },
    {
      id: "corpo-de-pedra", x: 5.43, y: 12.71, largura: 6.89, altura: 4.96, nome: "Corpo de Pedra", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: corpoDePedra.uuid, prerequisitos: []
    },
    {
      id: "proteger-o-mais-fraco", x: 37.51, y: 12.71, largura: 7.18, altura: 5.05, nome: "Proteger o Mais Fraco", tipo: "Ação Especial",
      rankMax: 1, itemUuid: protegerOMaisFraco.uuid, prerequisitos: [{ id: "corpo-de-pedra", linhaVisivel: false }, { id: "defesa-atacante", linhaVisivel: false }]
    },
    {
      id: "bastiao", x: 69.83, y: 12.71, largura: 7.24, altura: 5.05, nome: "Bastião", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: bastiao.uuid, prerequisitos: [{ id: "proteger-o-mais-fraco", linhaVisivel: false }]
    },
    {
      id: "chamar-as-armas", x: 5.31, y: 23.67, largura: 7.24, altura: 5.13, nome: "Chamar as Armas", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: chamarAsArmas.uuid, prerequisitos: []
    },
    {
      id: "comandante-das-tropas", x: 37.57, y: 23.75, largura: 7.18, altura: 5.13, nome: "Comandante das Tropas", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: comandanteDasTropas.uuid, prerequisitos: [{ id: "chamar-as-armas", linhaVisivel: false }, { id: "proteger-o-mais-fraco", linhaVisivel: false }]
    },
    {
      id: "avancar", x: 69.89, y: 23.79, largura: 7.3, altura: 4.96, nome: "Avançar!", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: avancar.uuid, prerequisitos: [{ id: "comandante-das-tropas", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Berserker" (Guerreiro) - 9 nós, sem capstone. Fúria
 * alimentada por Estresse: mais dano/acerto quanto mais perto do limite.
 */
async function naurenSemearSubclasseGuerreiroBerserker(pack, packHabilidades, packCondicoes, armasModelo = {}) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidFragmentado = await buscarCondicaoUuid("condicao-fragmentado");

  const impetoFrenetico = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-impeto-frenetico", {
    name: "Ímpeto Frenético", type: "habilidade", img: "icons/skills/melee/strike-sword-dagger-runes-gold.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "pesado", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "1d10", perguntarEstresse: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao realizar um Ataque Pesado, pode receber 1 Ponto de Estresse; se fizer isso, +1d10 de dano no ataque.", automatico: "no Ataque Pesado, pergunta \"receber 1 Estresse para +1d10 de dano?\"; aceitando, soma o dado e o Estresse (não pergunta com o Estresse no máximo).", manual: "" })
    }
  });
  const destruicaoMultua = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-destruicao-multua", {
    name: "Destruição Mútua", type: "habilidade", img: "icons/magic/lightning/barrier-shield-orb-pink.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "pesado", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", acertoExtraDado: "(@rank)d6", perguntarEstresse: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao realizar um Ataque Pesado, pode receber 1 Ponto de Estresse; se fizer isso, +1d6 no teste de ataque (2d6 com 2 pontos, 3d6 com 3 pontos).", automatico: "no Ataque Pesado, pergunta \"receber 1 Estresse para +Xd6 no acerto?\" (X = pontos nesta Habilidade); aceitando, os dados entram no teste de ataque.", manual: "" })
    }
  });
  const retalhadorBrutal = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-retalhador-brutal", {
    name: "Retalhador Brutal", type: "habilidade", img: "icons/skills/melee/blood-slash-foam-red.webp",
    system: {
      acoes: [{
        nome: "Retalhador Brutal", categoria: "Subclasse", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", soNoMeuTurno: true,
        usaEscolhaDeRecurso: false,
        usaConverterRecurso: true, converterDe: "estresse", converterPara: "estamina", converterModo: "escolher",
        gastosRecurso: []
      }],
      descricao: naurenMontarDescricao({ regra: "No seu turno, remova qualquer quantidade de Estresse que possuir e restaure Estamina em quantidade igual.", automatico: "só no seu turno (fora dele, avisa sem gastar nada). Ao usar, escolha quanto Estresse remover (a janela avisa se passar do que você tem); o mesmo tanto volta como Estamina (até o máximo). Sem alvo e sem janela de reação. O card mostra \"Converteu: 2 de Estresse → +2 de Estamina\".", manual: "" })
    }
  });
  const rubraTempestade = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-rubra-tempestade", {
    name: "Rubra Tempestade", type: "habilidade", img: "icons/magic/lightning/bolt-forked-large-red.webp",
    system: {
      acoes: [{
        nome: "Rubra Tempestade", categoria: "Subclasse", custoEstamina: 3, alcance: "2m", atributoAtaque: "poderAtaque",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 2, modoAlvo: "area", modoAlvoTravado: true, areaExcluirEu: true,
        usaArmaEscolhida: true, armaEscolhidaQualAtaque: "pesado", danoDiretoSemTeste: true, ehAtaque: false,
        danos: []
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial, Ação Anunciada. Custo: 3 Estamina. Você gira sua arma, causando o dano do seu Ataque Pesado a todos os alvos até 2 metros (área centrada em você), aliados também.", automatico: "ao usar, escolha a arma equipada (só aparecem os Ataques Pesados); sem teste de ataque: o dano real da arma vai direto para todos na área (menos você), e cada alvo recebe o popup de reação (bloquear, esquivar, Estresse).", manual: "" })
    }
  });
  const golpeDecisivo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-golpe-decisivo", {
    name: "Golpe Decisivo", type: "habilidade", img: "icons/skills/melee/strike-sword-steel-yellow.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "pesadoOuEspecial", tipoArma: "", condicaoUuid: uuidFragmentado, acumulos: "1", multiplicarPeloRank: true, danoExtraDado: "" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Seus ataques pesados e especiais causam 1 acúmulo de Fragmentado (2 no rank 2, 3 no rank 3).", automatico: "em todo acerto de Ataque Pesado (com qualquer arma) ou de habilidade de ataque, o alvo recebe Fragmentado ×rank; o card mostra a linha \"Golpe Decisivo\". Não precisa de arma especial.", manual: "" })
    }
  });
  const guilhotinaDevastadora = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-guilhotina-devastadora", {
    name: "Guilhotina Devastadora", type: "habilidade", img: "icons/skills/melee/strike-axe-blood-red.webp",
    system: {
      acoes: [{
        nome: "Guilhotina Devastadora", categoria: "Subclasse", custoEstamina: 3, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaArmaEscolhida: true, armaEscolhidaTipos: ["Pesada"], armaEscolhidaQualAtaque: "basico", armaEscolhidaSomarDanoProprio: true, usaArmaEscolhidaHerdarAlcance: true,
        usaDanoMaximoPorMargem: true, margemMinimaDanoMaximo: 10,
        danos: [{ formula: "(@alvoEstresse)d10", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial com arma pesada. Custo: 3 Estamina. Em um acerto, causa 1d10 de dano extra para cada ponto de Estresse que o alvo possua. Se seu teste superar a Defesa do alvo em 10 ou mais, o dano é máximo.", automatico: "ao usar, escolha a arma pesada equipada (só armas pesadas aparecem; Ataque Especial usa o ataque básico dela); o dano dela + 1d10 por Estresse do alvo; dano máximo ao superar a Defesa por 10+.", manual: "" })
    }
  });
  const treinamentoVermelho = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-treinamento-vermelho", {
    name: "Treinamento Vermelho", type: "habilidade", img: "icons/skills/melee/strike-sword-dagger-runes-red.webp",
    system: {
      rankMax: 4,
      efeitosVinculados: [{
        ativo: true,
        modificadores: [{ campo: "poderAtaque", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }, { rank: 4, valor: "4" }] }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva, sempre ativa. +1 de Poder de Ataque (rank 1), escalando pra +2/+3/+4 (ranks 2 a 4)", automatico: "Poder de Ataque já somado na ficha (sobe com o rank).", manual: "" })
    }
  });
  const berserker = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-berserker", {
    name: "Berserker", type: "habilidade", img: "icons/equipment/shield/round-wooden-axe-brown.webp",
    system: {
      ignoraPenalidadeEstresse: true,
      descricao: naurenMontarDescricao({ regra: "Passiva, sempre ativa. Você não sofre a penalidade automática de -1 em Ataque/Defesa/Dano/Movimento por ponto de Estresse.", automatico: "a penalidade de Estresse não é aplicada nos seus testes, Defesa, dano e Movimento.", manual: "" })
    }
  });
  const explorarADor = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-explorar-a-dor", {
    name: "Explorar a Dor", type: "habilidade", img: "icons/magic/control/voodoo-doll-pain-damage-yellow.webp",
    system: {
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "critMin", valor: "-min(3,@estresse)" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva, sempre ativa. +1 no Limiar de Acerto Crítico para cada ponto de Estresse (até +3).", automatico: "o número natural para crítico cai 1 por ponto de Estresse, no máximo 3 (com Resiliente e 4+ de Estresse, continua 3).", manual: "" })
    }
  });

  return [
    {
      id: "impeto-frenetico", x: 5.31, y: 34.63, largura: 7.18, altura: 5.01, nome: "Ímpeto Frenético", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: impetoFrenetico.uuid, prerequisitos: []
    },
    {
      id: "destruicao-multua", x: 37.63, y: 34.63, largura: 7.18, altura: 5.13, nome: "Destruição Mútua", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: destruicaoMultua.uuid, prerequisitos: [{ id: "impeto-frenetico", linhaVisivel: false }]
    },
    {
      id: "retalhador-brutal", x: 69.77, y: 34.67, largura: 7.3, altura: 5.01, nome: "Retalhador Brutal", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: retalhadorBrutal.uuid, prerequisitos: [{ id: "destruicao-multua", linhaVisivel: false }]
    },
    {
      id: "rubra-tempestade", x: 5.31, y: 45.59, largura: 7.18, altura: 5.05, nome: "Rubra Tempestade", tipo: "Ataque Especial",
      rankMax: 1, itemUuid: rubraTempestade.uuid, prerequisitos: []
    },
    {
      id: "golpe-decisivo", x: 37.57, y: 45.54, largura: 7.12, altura: 5.13, nome: "Golpe Decisivo", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: golpeDecisivo.uuid,
      prerequisitos: [{ id: "rubra-tempestade", linhaVisivel: false }, { id: "destruicao-multua", linhaVisivel: false }]
    },
    {
      id: "guilhotina-devastadora", x: 69.83, y: 45.63, largura: 7.12, altura: 4.92, nome: "Guilhotina Devastadora", tipo: "Ataque Especial",
      rankMax: 1, itemUuid: guilhotinaDevastadora.uuid, prerequisitos: [{ id: "golpe-decisivo", linhaVisivel: false }]
    },
    {
      id: "treinamento-vermelho", x: 5.31, y: 56.8, largura: 7.24, altura: 5.17, nome: "Treinamento Vermelho", tipo: "Habilidade Passiva",
      rankMax: 4, itemUuid: treinamentoVermelho.uuid, prerequisitos: []
    },
    {
      id: "berserker", x: 37.57, y: 56.88, largura: 7.24, altura: 5.01, nome: "Berserker", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: berserker.uuid, prerequisitos: [{ id: "treinamento-vermelho", linhaVisivel: false }, { id: "golpe-decisivo", linhaVisivel: false }]
    },
    {
      id: "explorar-a-dor", x: 69.77, y: 56.84, largura: 7.24, altura: 5.13, nome: "Explorar a Dor", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: explorarADor.uuid, prerequisitos: [{ id: "berserker", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Juramentado" (Guerreiro) - 9 nós, sem capstone.
 * Duelista de código de honra: posturas refinadas, deflexão, juramentos.
 */
async function naurenSemearSubclasseGuerreiroJuramentado(pack, packHabilidades, packCondicoes) {
  const juramento = async (seed, nome, regra, extra) => (await naurenGarantirItemNoPack(packCondicoes, seed, {
    name: nome, type: "condicao", img: "icons/magic/control/buff-flight-wings-blue.webp",
    system: { duracaoModo: "cena", negativa: "nao", proibeBloqueio: true, proibeEsquiva: true, ...extra,
      descricao: naurenMontarDescricao({ regra, automatico: "sem Bloqueio nem Esquiva no popup de reação; sai no fim do combate.", manual: "" }) }
  })).uuid;
  const uuidJurHonra = await juramento("condicao-juramento-da-honra", "Juramento da Honra", "Enquanto ativo, não pode usar Bloqueio ou Esquiva; em troca, pode realizar 1 Contra-Ataque por turno, mesmo se atacado durante uma Prioridade.", { contraAtaqueEmPrioridade: true });
  const uuidJurEspada = await juramento("condicao-juramento-da-espada", "Juramento da Espada", "Enquanto ativo, não pode usar Bloqueio ou Esquiva; em troca, pode mudar de Guarda sem custo de Estamina.",
    { reduzCustoEstamina: [{ quantidade: "99", tipoItem: "", soCura: false, minimo: "0", soItemNome: "Guardas" }] });
  const uuidJurGuarda = await juramento("condicao-juramento-da-guarda", "Juramento da Guarda", "Enquanto ativo, não pode usar Bloqueio ou Esquiva; em troca, pode manter as duas Guardas ativas ao mesmo tempo.", {});
  const uuidDeflexaoAurea = (await naurenGarantirItemNoPack(packCondicoes, "condicao-deflexao-aurea", {
    name: "Deflexão Áurea", type: "condicao", img: "icons/magic/defensive/shield-barrier-deflect-gold.webp",
    system: { duracaoModo: "cena", negativa: "nao", acumulativel: true, acumulosMax: 3, modificadores: [{ campo: "defesa", valor: "-1" }, { campo: "limiarDeflexao", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Deflexão Áurea (Guerreiro). −1 de Defesa e +1 no Limiar de Deflexão por acúmulo, até o fim do combate.", automatico: "sai no fim do combate.", manual: "" }) }
  })).uuid;
  await packHabilidades.getIndex({ fields: ["flags.nauren.seedId"] });
  const entradaInvestida = packHabilidades.index.find(e => e.flags?.nauren?.seedId === "habilidade-guerreiro-investida");
  const uuidInvestida = entradaInvestida ? (await packHabilidades.getDocument(entradaInvestida._id)).uuid : "";
  const deflexaoAurea = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-deflexao-aurea", {
    name: "Deflexão Áurea", type: "habilidade", img: "icons/skills/melee/shield-damaged-broken-gold.webp",
    system: {
      acoes: [1, 2, 3].map(n => ({ nome: `Investir ${n}`, custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidDeflexaoAurea, condicaoEmMimAcumulos: String(n) })),
      descricao: naurenMontarDescricao({ regra: "Passiva (escolha no início da cena). Pode reduzir sua Defesa em até 3; para cada ponto reduzido, +1 no Limiar de Deflexão durante a cena.", automatico: "Ações \"Investir 1/2/3\": você recebe \"Deflexão Áurea\" com esse número de acúmulos (−1 Defesa e +1 Limiar cada), até o fim do combate.", manual: "" })
    }
  });
  const apararMestre = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-aparar-mestre", {
    name: "Aparar Mestre", type: "habilidade", img: "icons/skills/melee/swords-parry-block-blue.webp",
    system: {
      rankMax: 3,
      usaGatilhos: true,
      gatilhos: [{ evento: "euRealizeiDeflexao", recurso: "estresseNoAtacante", quantidade: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Passiva, sempre ativa. Sempre que você realizar uma Deflexão, o atacante recebe Estresse igual ao rank desta Habilidade (1/2/3)", automatico: "ao defletir, o atacante recebe o Estresse sozinho (card do gatilho).", manual: "" })
    }
  });
  const juramentoDaHonra = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-juramento-da-honra", {
    name: "Juramento da Honra", type: "habilidade", img: "icons/skills/melee/strike-sword-stabbed-brown.webp",
    system: {
      acoes: [{ nome: "Fazer o Juramento", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidJurHonra, condicaoEmMimAcumulos: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva (escolha no início da cena). Enquanto ativo, não pode usar Bloqueio ou Esquiva; em troca, pode realizar 1 Contra-Ataque por turno, mesmo se atacado durante uma Prioridade.", automatico: "Ação \"Fazer o Juramento\" no início do combate: o Bloqueio e a Esquiva somem da sua janela de reação até o fim do combate; quando um Contra-Ataque te acerta, a janela oferece Contra-Atacar de volta (1 vez por turno).", manual: "" })
    }
  });
  const estocada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-estocada", {
    name: "Estocada", type: "habilidade", img: "icons/skills/melee/strike-spear-red.webp",
    system: {
      rankMax: 3,
      acoes: [{
        nome: "Estocada", categoria: "Subclasse", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaArmaEscolhida: true, armaEscolhidaQualAtaque: "basico", usaArmaEscolhidaSomaCusto: true, usaArmaEscolhidaHerdarAlcance: true, alcanceBonusExtraFormula: "1",
        armaEscolhidaSomarDanoProprio: true,
        danos: [{
          formula: "1d6", aplicarNoAlvo: true,
          porRank: [{ rank: 2, formula: "2d6" }, { rank: 3, formula: "3d6" }]
        }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial. Custo: custo normal da arma + 1 Estamina. +1 metro de alcance. Em um acerto, causa 1d6 de dano extra (2d6 no rank 2, 3d6 no rank 3).", automatico: "ao usar, escolha a arma (Ataque Especial: usa o ataque básico dela); o custo da arma +1, o alcance dela +1m e o dano dela + o dado extra do rank, tudo somado sozinho.", manual: "" })
    }
  });
  const posturaReal = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-postura-real", {
    name: "Postura Real", type: "habilidade", img: "icons/weapons/swords/sword-guard-blue.webp",
    system: {
      rankMax: 3,
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaMaxFormula: "@rank", usosPassivaReset: "meuTurno",
      suprimePrioridadePorUso: true, modificadoresSoComEstado: "Guarda Ofensiva",
      descricao: naurenMontarDescricao({ regra: "Passiva. Sua Guarda Ofensiva é tão refinada que o 1º ataque do seu turno não concede Prioridade ao alvo (rank 1).", automatico: "em Guarda Ofensiva, os primeiros ataques do seu turno (1 por ponto nesta habilidade) não concedem Prioridade; recarrega no início do seu turno.", manual: "" })
    }
  });
  const juramentoDaEspada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-juramento-da-espada", {
    name: "Juramento da Espada", type: "habilidade", img: "icons/skills/melee/strike-sword-gray.webp",
    system: {
      acoes: [{ nome: "Fazer o Juramento", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidJurEspada, condicaoEmMimAcumulos: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva (escolha no início da cena). Enquanto ativo, não pode usar Bloqueio ou Esquiva; em troca, no final dos seus turnos pode mudar de Guarda sem custo de Estamina.", automatico: "Ação \"Fazer o Juramento\" no início do combate: sem Bloqueio nem Esquiva até o fim do combate; ao trocar de Guarda (a qualquer momento), a janela das Guardas já vem com \"Sem custo (Juramento da Espada)\" marcado, com a opção de pagar normalmente.", manual: "" })
    }
  });
  const estiloDasMares = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-estilo-das-mares", {
    name: "Estilo das Marés", type: "habilidade", img: "icons/magic/water/wave-water-explosion.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Suas Posturas não possuem penalidades. Além disso, ao receber Prioridade de um aliado, pode empunhar ou guardar uma arma sem gastar Estamina como parte de outra ação.", automatico: "as Guardas perdem os −2 (dano na Defensiva, Defesa na Ofensiva) - os bônus continuam.", manual: "empunhar/guardar a arma de graça ao receber Prioridade de um aliado (equipe na ficha)." })
    }
  });
  const investidaRelampago = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-investida-relampago", {
    name: "Investida Relâmpago", type: "habilidade", img: "icons/magic/lightning/bolt-strike-wide-white.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Enquanto estiver em Guarda Ofensiva, sua Investida não gera Prioridade. Enquanto estiver em Guarda Defensiva, acertar o ataque da Investida também empurra o alvo 2 metros para trás.", automatico: "a Investida muda sozinha conforme a Guarda ativa: em Guarda Ofensiva o card mostra \"Não gera Prioridade\"; em Guarda Defensiva, o acerto empurra o alvo 2m (com colisão).", manual: "" })
    }
  });
  const juramentoDaGuarda = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-guerreiro-juramento-da-guarda", {
    name: "Juramento da Guarda", type: "habilidade", img: "icons/equipment/shield/heater-steel-sword-yellow-black.webp",
    system: {
      acoes: [{ nome: "Fazer o Juramento", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidJurGuarda, condicaoEmMimAcumulos: "1" }],
      limitesDeGrupo: [],
      descricao: naurenMontarDescricao({ regra: "Passiva (escolha no início da cena). Enquanto ativo, não pode usar Bloqueio ou Esquiva; em troca, pode manter AMBAS as Guardas ativas ao mesmo tempo, recebendo os benefícios das duas.", automatico: "Ação \"Fazer o Juramento\" no início do combate: sem Bloqueio nem Esquiva; com o juramento ativo, você fica com 1 Guarda Defensiva e 1 Ofensiva juntas (trocar uma Defensiva só troca a Defensiva) até o fim do combate.", manual: "" })
    }
  });

  return [
    {
      id: "deflexao-aurea", x: 5.31, y: 68.13, largura: 7.18, altura: 5.09, nome: "Deflexão Áurea", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: deflexaoAurea.uuid, prerequisitos: []
    },
    {
      id: "aparar-mestre", x: 37.57, y: 68.09, largura: 7.3, altura: 5.17, nome: "Aparar Mestre", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: apararMestre.uuid, prerequisitos: [{ id: "deflexao-aurea", linhaVisivel: false }]
    },
    {
      id: "juramento-da-honra", x: 69.83, y: 68.0, largura: 7.18, altura: 5.13, nome: "Juramento da Honra", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: juramentoDaHonra.uuid, prerequisitos: [{ id: "aparar-mestre", linhaVisivel: false }]
    },
    {
      id: "estocada", x: 5.43, y: 79.67, largura: 7.01, altura: 5.13, nome: "Estocada", tipo: "Ataque Especial",
      rankMax: 3, itemUuid: estocada.uuid, prerequisitos: []
    },
    {
      id: "postura-real", x: 37.63, y: 79.59, largura: 7.12, altura: 5.17, nome: "Postura Real", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: posturaReal.uuid, prerequisitos: [{ id: "estocada", linhaVisivel: false }, { id: "aparar-mestre", linhaVisivel: false }]
    },
    {
      id: "juramento-da-espada", x: 70.01, y: 79.63, largura: 7.06, altura: 5.09, nome: "Juramento da Espada", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: juramentoDaEspada.uuid, prerequisitos: [{ id: "postura-real", linhaVisivel: false }, { id: "juramento-da-honra", linhaVisivel: false }]
    },
    {
      id: "estilo-das-mares", x: 5.37, y: 91.08, largura: 7.01, altura: 5.09, nome: "Estilo das Marés", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: estiloDasMares.uuid, prerequisitos: []
    },
    {
      id: "investida-relampago", x: 37.57, y: 90.96, largura: 7.24, altura: 5.3, nome: "Investida Relâmpago", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: investidaRelampago.uuid, prerequisitos: [{ id: "estilo-das-mares", linhaVisivel: false }, { id: "postura-real", linhaVisivel: false }],
      modificadores: uuidInvestida ? [
        { itemAlvoUuid: uuidInvestida, campo: "acoes.0.naoGeraPrioridade", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }], estadoAtivoNome: "Guarda Ofensiva" },
        { itemAlvoUuid: uuidInvestida, campo: "acoes.0.usaEmpurrar", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }], estadoAtivoNome: "Guarda Defensiva" },
        { itemAlvoUuid: uuidInvestida, campo: "acoes.0.empurrarMetros", modo: "substituir", valorPorRank: [{ rank: 1, valor: "2" }], estadoAtivoNome: "Guarda Defensiva" }
      ] : []
    },
    {
      id: "juramento-da-guarda", x: 69.83, y: 91.0, largura: 7.18, altura: 5.13, nome: "Juramento da Guarda", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: juramentoDaGuarda.uuid, prerequisitos: [{ id: "investida-relampago", linhaVisivel: false }, { id: "juramento-da-espada", linhaVisivel: false }]
    }
  ];
}
/**
 * Junta as 3 Subclasses do Guerreiro (Guardião, Berserker, Juramentado)
 * NUM ÚNICO item, mesmo padrão do Druida - a arte de referência mostra as
 * 3 juntas numa imagem só.
 */
async function naurenSemearSubclasseGuerreiro(pack, packHabilidades, packCondicoes, uuidDarPrioridade, armasModelo = {}) {
  const nosGuardiao = await naurenSemearSubclasseGuerreiroGuardiao(pack, packHabilidades, packCondicoes, uuidDarPrioridade);
  const nosBerserker = await naurenSemearSubclasseGuerreiroBerserker(pack, packHabilidades, packCondicoes, armasModelo);
  const nosJuramentado = await naurenSemearSubclasseGuerreiroJuramentado(pack, packHabilidades, packCondicoes);

  await naurenGarantirItemNoPack(pack, "subclasse-guerreiro", {
    name: "Guerreiro — Subclasses", type: "subclasse", img: "icons/equipment/shield/Scutum-steel-worn.webp",
    system: {
      identifier: "guerreiro-subclasses", classeIdentifier: "guerreiro",
      descricao: "<p>As 3 vias do Guerreiro, sobre a mesma árvore: <b>Guardião</b> (topo) - protege aliados, comanda tropas, reduz dano. <b>Berserker</b> (meio) - fúria alimentada por Estresse, mais forte quanto mais perto do limite. <b>Juramentado</b> (base) - postura refinada, deflexão, juramentos de honra.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("guerreiro"), zoomFundo: 100,
      nos: [...nosGuardiao, ...nosBerserker, ...nosJuramentado]
    }
  });
}
/**
 * Semeia a Subclasse "Paixão" (Empíreo) - 9 nós, sem capstone. O núcleo
 * mecânico real (Ambivalência) usa a trava de recurso par construída
 * especificamente pra isso - ver naurenRecursoEstaTravado.
 */
async function naurenSemearSubclasseEmpireoPaixao(pack, packHabilidades, packCondicoes, uuidDarPrioridade) {
  const uuidFadigaE = await naurenUuidPorSeed(packHabilidades, "habilidade-empireo-fadiga");
  const uuidVantagemProxE = await naurenUuidPorSeed(packCondicoes, "condicao-vantagem-proximo-ataque");
  const uuidAdrenalinaCheia = (await naurenGarantirItemNoPack(packCondicoes, "condicao-adrenalina-cheia", {
    name: "Adrenalina Cheia", type: "condicao", img: "icons/skills/wounds/anatomy-organ-heart-red.webp",
    system: { duracaoModo: "cena", negativa: "nao", usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoSemCusto: true, proximaAcaoConsumir: 1,
      proximaAcaoItemNomeContem: "Ímpeto, Fadiga", proximaAcaoZerarRecurso: "adrenalina",
      descricao: naurenMontarDescricao({ regra: "Origem: Adrenalina (Empíreo). Com 5 pontos, o próximo Ímpeto ou Fadiga sai sem custo.", automatico: "o próximo Ímpeto ou Fadiga sai sem custo; ao usar, a Adrenalina volta a 0.", manual: "" }) }
  })).uuid;

  const ambivalencia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-ambivalencia", {
    name: "Ambivalência", type: "habilidade", img: "icons/magic/life/heart-pink.webp",
    system: {
      desbloqueiaTravaDeRecurso: "determinacao,ofuscacao",
      descricao: naurenMontarDescricao({ regra: "Passiva, sempre ativa. Enquanto estiver em Profusão, você continua acumulando pontos do estado oposto. Ao atingir 5 pontos dele, você entra na segunda Profusão, podendo manter ambas simultaneamente.", automatico: "(desbloqueia a trava que normalmente impede Determinação e Ofuscação de estarem no máximo ao mesmo tempo).", manual: "" })
    }
  });
  const impulso = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-impulso", {
    name: "Impulso", type: "habilidade", img: "icons/equipment/neck/amulet-heart.webp",
    system: {
      rankMax: 3, usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaMaxFormula: "1+@rank", usosPassivaReset: "cena",
      descricao: naurenMontarDescricao({ regra: "Passiva. Número de usos: 1 por cena. Enquanto estiver em Profusão, você pode se mover em direção a um inimigo sem gastar Pontos de Estamina. Para cada ponto nesta habilidade, aumente esse limite em 1 uso (rank 1 = 2 usos, rank 2 = 3, rank 3 = 4).", automatico: "em Profusão, quando o movimento for cobrar Estamina, um uso do Impulso é gasto no lugar (aviso na tela); usos por cena = 1 + rank.", manual: "" })
    }
  });
  const surto = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-surto", {
    name: "Surto", type: "habilidade", img: "icons/magic/life/cross-explosion-burst-green.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "entrouOuEvoluiuProfusao", recurso: "oferecerAcaoDesteItem", quantidade: "1" }],
      acoes: [
        {
          nome: "Surto — Profusão Ousada", categoria: "Subclasse", custoEstamina: 0, custoMana: 0, alcance: "3m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true, modoAlvoTravado: true,
          danos: [{ formula: "3d10", aplicarNoAlvo: true }]
        },
        {
          nome: "Surto — Profusão Retraída", categoria: "Subclasse", custoEstamina: 0, custoMana: 0, alcance: "3m",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true, modoAlvoTravado: true,
          gastosRecurso: [{ recurso: "estresse", quantidade: "1", ativo: true, soSeAcertar: false }]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao entrar ou evoluir uma Profusão: Profusão Ousada causa 3d10 de dano a todos os inimigos num raio de 3m; Profusão Retraída causa 1 de Estresse a todos os inimigos num raio de 3m.", automatico: "ao entrar/evoluir a Profusão, aparece \"Usar Surto agora?\" já com a versão certa (Ousada ou Retraída).", manual: "" })
    }
  });

  const fulgor = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-fulgor", {
    name: "Fulgor", type: "habilidade", img: "icons/magic/lightning/bolt-cloud-sky-green.webp",
    system: {
      rankMax: 3,
      acoes: [{
        nome: "Fulgor", categoria: "Subclasse", custoEstamina: 3, custoMana: 3, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          // Ataque Especial COM ARMA PESADA: golpe da arma (dado + Poder de Ataque) + o dano adicional abaixo.
          usaArmaEscolhida: true, armaEscolhidaTipos: ["Pesada"], armaEscolhidaQualAtaque: "basico", usaArmaEscolhidaSomaCusto: false,
          usaArmaEscolhidaHerdarAlcance: true, armaEscolhidaSomarDanoProprio: true,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{
          formula: "3d10", aplicarNoAlvo: true,
          porRank: [{ rank: 1, formula: "3d10" }, { rank: 2, formula: "4d10" }, { rank: 3, formula: "5d10" }]
        }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial com arma pesada (P/I). Custo: 3 Estamina + 3 Mana. Causa 3d10 de dano adicional; cada ponto a mais soma 1d10 (1 ponto: 3d10; 2 pontos: 4d10; 3 pontos: 5d10).", automatico: "escolha a arma pesada na hora: o Fulgor usa o dano dela + o dano adicional (Ataque Especial não se mistura com Ataque Pesado); o card mostra os dois em linhas separadas.", manual: "" })
    }
  });
  const rapidez = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-rapidez", {
    name: "Rapidez", type: "habilidade", img: "icons/magic/movement/acceleration-speed-tech-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Na primeira rodada de combate, você sempre age primeiro, independente da ordem dos turnos.", automatico: "ao iniciar o combate, a sua iniciativa passa a ser a maior da mesa; na 2ª rodada ela volta ao valor que você tirou (cards avisam).", manual: "" })
    }
  });
  const euforia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-euforia", {
    name: "Euforia", type: "habilidade", img: "icons/magic/water/heart-ice-freeze.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euAcerteiAtaque", recurso: "condicaoEmMim", efeitoUuid: uuidVantagemProxE, quantidade: "1", soSemFacilidade: true }],
      rankMax: 3,
      // Ataques especiais (habilidades em que você escolhe a arma: Ímpeto,
      // Fadiga, Fulgor...) feitos com Facilidade: +1d10 por ponto.
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "especialComArma", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "1d10", danoExtraDadoPorRank: true, soComFacilidade: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Após acertar 1 ataque sem Facilidade, o próximo terá Facilidade. Para cada ponto nesta habilidade, seus Ataques Especiais causam 1d10 de dano extra quando são feitos com Facilidade (1 ponto: 1d10; 2: 2d10; 3: 3d10).", automatico: "acertar um ataque rolado sem Facilidade dá \"Facilidade (Próximo Ataque)\" (um acerto que já veio com Facilidade não renova). Ímpeto, Fadiga, Fulgor e outras habilidades em que você escolhe a arma somam o dano extra quando saem com Facilidade, numa linha \"Euforia\" no card; sem Facilidade, o card diz que não somou.", manual: "" })
    }
  });

  const raiva = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-raiva", {
    name: "Raiva", type: "habilidade", img: "icons/magic/life/heart-cross-green.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "aliadoSofreuDano", recurso: "recursoCustom:determinacao", recursoAlternativo: "recursoCustom:ofuscacao", quantidade: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que um aliado sofre dano, você recebe 1 ponto de Determinação OU de Ofuscação (sua escolha).", automatico: "quando um aliado sofre dano, aparece a escolha entre Determinação e Ofuscação (card).", manual: "" })
    }
  });
  const adrenalina = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-adrenalina", {
    name: "Adrenalina", type: "habilidade", img: "icons/magic/fire/barrier-wall-flame-ring-blue.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "useiHabilidade", recurso: "recursoCustom:adrenalina", quantidade: "1", soAtaque: true }],
      recursosDeclarados: [{ id: "adrenalina", nome: "Adrenalina", maxFormula: "5", icone: "fa-bolt", cor1: "#3a2a1a", cor2: "#e8904b", condicaoAoAtingirMax: uuidAdrenalinaCheia, resetarNoEscopo: "combate" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que usar um Ataque Especial, você recebe 1 ponto de Adrenalina durante a cena. Ao acumular 5 pontos, gaste-os para usar Ímpeto ou Fadiga sem pagar seus custos.", automatico: "barra \"Adrenalina\" (0/5) sobe a cada habilidade de ataque; em 5, vem \"Adrenalina Cheia\": o próximo Ímpeto ou Fadiga sai sem custo e a barra volta a 0.", manual: "" })
    }
  });
  const astenia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-astenia", {
    name: "Astenia", type: "habilidade", img: "icons/magic/death/hand-withered-gray.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Reduz o custo de Fadiga em 1 de Estamina e 1 de Mana. Para cada ponto nesta habilidade, reduza mais 1 de cada.", automatico: "a Fadiga passa a custar 1 Estamina + 1 Mana (rank 1) e nada (rank 2+); a ficha da Fadiga mostra a origem.", manual: "" })
    }
  });

  return [
    {
      id: "ambivalencia", x: 5.37, y: 1.07, largura: 7.02, altura: 4.96, nome: "Ambivalência", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: ambivalencia.uuid, prerequisitos: []
    },
    {
      id: "impulso", x: 37.72, y: 1.07, largura: 6.49, altura: 4.91, nome: "Impulso", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: impulso.uuid, prerequisitos: [{ id: "ambivalencia", linhaVisivel: false }]
    },
    {
      id: "surto", x: 70.01, y: 1.02, largura: 7.02, altura: 4.91, nome: "Surto", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: surto.uuid, prerequisitos: [{ id: "impulso", linhaVisivel: false }]
    },
    {
      id: "fulgor", x: 5.63, y: 12.78, largura: 6.69, altura: 4.81, nome: "Fulgor", tipo: "Ataque Especial",
      rankMax: 3, itemUuid: fulgor.uuid, prerequisitos: []
    },
    {
      id: "rapidez", x: 37.72, y: 12.74, largura: 7.02, altura: 5.0, nome: "Rapidez", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: rapidez.uuid, prerequisitos: [{ id: "fulgor", linhaVisivel: false }, { id: "impulso", linhaVisivel: false }]
    },
    {
      id: "euforia", x: 70.14, y: 12.78, largura: 6.89, altura: 4.86, nome: "Euforia", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: euforia.uuid, prerequisitos: [{ id: "rapidez", linhaVisivel: false }, { id: "surto", linhaVisivel: false }]
    },
    {
      id: "raiva", x: 5.37, y: 23.83, largura: 7.09, altura: 4.86, nome: "Raiva", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: raiva.uuid, prerequisitos: []
    },
    {
      id: "adrenalina", x: 37.58, y: 23.74, largura: 7.16, altura: 5.0, nome: "Adrenalina", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: adrenalina.uuid, prerequisitos: [{ id: "raiva", linhaVisivel: false }, { id: "rapidez", linhaVisivel: false }]
    },
    {
      id: "astenia", x: 69.87, y: 23.78, largura: 7.16, altura: 4.96, nome: "Astenia", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: astenia.uuid, prerequisitos: [{ id: "adrenalina", linhaVisivel: false }, { id: "euforia", linhaVisivel: false }],
      modificadores: uuidFadigaE ? [
        { itemAlvoUuid: uuidFadigaE, campo: "acoes.0.custoEstamina", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "0" }, { rank: 3, valor: "0" }] },
        { itemAlvoUuid: uuidFadigaE, campo: "acoes.0.custoMana", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "0" }, { rank: 3, valor: "0" }] }
      ] : []
    }
  ];
}
/**
 * Semeia a Subclasse "Virtude" (Empíreo) - 9 nós, sem capstone. Inclui
 * "Elevar a Dualidade", que usa 2 recursos customizados PRÓPRIOS
 * (declarados por ESTE item, não pela Classe) pra rastrear pontos ALÉM
 * do teto normal de Determinação/Ofuscação, com gatilhos espelhando
 * Dualidade mas só contando enquanto já em Profusão (condicaoNecessariaUuid).
 */
async function naurenSemearSubclasseEmpireoVirtude(pack, packHabilidades, packCondicoes) {
  const uuidMotivado = (await naurenGarantirItemNoPack(packCondicoes, "condicao-motivado", {
    name: "Motivado", type: "condicao", img: "icons/commodities/biological/organ-heart-black.webp",
    system: { duracaoModo: "cena", negativa: "nao", modificadores: [{ campo: "ataqueDado", valor: "1d4" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Motivação (Empíreo). +1d4 nos testes de ataque durante a cena.", automatico: "+1d4 em cada teste de ataque; sai no fim do combate.", manual: "" }) }
  })).uuid;
  const uuidAtaqueCombinado = (await naurenGarantirItemNoPack(packCondicoes, "condicao-ataque-combinado", {
    name: "Ataque Combinado", type: "condicao", img: "icons/magic/unholy/strike-beam-blood-large-red-blue.webp",
    system: { duracaoRodadas: 1, negativa: "nao", usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoSemPrioridade: true, proximaAcaoPrioridadeParaAliado: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Ataque Combinado (Empíreo). No próximo ataque, o alvo não recebe a Prioridade: um aliado à sua escolha recebe.", automatico: "o próximo ataque não gera Prioridade para o alvo e pergunta qual aliado recebe.", manual: "" }) }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidProfusaoOusada = await buscarCondicaoUuid("condicao-profusao-ousada");
  const uuidProfusaoRetraida = await buscarCondicaoUuid("condicao-profusao-retraida");
  const uuidProfusaoOusadaElevada = await buscarCondicaoUuid("condicao-profusao-ousada-elevada");
  const uuidProfusaoRetraidaElevada = await buscarCondicaoUuid("condicao-profusao-retraida-elevada");

  const virtudeDaNobreza = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-virtude-da-nobreza", {
    name: "Virtude da Nobreza", type: "habilidade", img: "icons/magic/death/skull-humanoid-crown-white-blue.webp",
    system: {
      acoes: [{ nome: "Escolher atributos", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", escolherAtributos: true }],
      rankMax: 3,
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "forca", valor: "0" }, { campo: "agilidade", valor: "0" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Aumenta 2 dos seus atributos em 1 (rank 1), +1 por rank adicional (até 3).", automatico: "use \"Escolher atributos\" uma vez e escolha os 2; eles recebem +rank na ficha (dá para escolher de novo depois).", manual: "subir 2 atributos DIFERENTES nos ranks 2 e 3: escolha de novo." })
    }
  });
  const virtudeDaCoragem = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-virtude-da-coragem", {
    name: "Virtude da Coragem", type: "habilidade", img: "icons/magic/holy/chalice-glowing-yellow-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao iniciar uma cena de combate, caso você seja o primeiro a agir, recebe +3 de Poder de Ataque ou de Poder de Magia para esta cena.", automatico: "ao iniciar o combate, se você for o primeiro da iniciativa, aparece a escolha Poder de Ataque / Poder de Magia (+3 até o fim do combate).", manual: "" })
    }
  });
  const virtudeDaDeterminacao = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-virtude-da-determinacao", {
    name: "Virtude da Determinação", type: "habilidade", img: "icons/magic/holy/saint-glass-portrait-halo.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      gatilhos: [{ evento: "entrouOuEvoluiuProfusao", recurso: "estaminaCombate", quantidade: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao entrar ou elevar uma Profusão, você recupera Estamina (1 por ponto nesta habilidade, até 3).", automatico: "ao entrar/elevar a Profusão, +rank de Estamina (card do gatilho).", manual: "" })
    }
  });
  const motivacao = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-motivacao", {
    name: "Motivação", type: "habilidade", img: "icons/sundries/flags/banner-symbol-sun-gold-red.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "entrouOuEvoluiuProfusao", recurso: "condicaoEmAliadoEscolhido", efeitoUuid: uuidMotivado, quantidade: "1", profusaoTipo: "ousada" }, { evento: "aliadoAcertouAtaque", recurso: "recursoCustom:determinacao", quantidade: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que um aliado acertar um ataque, você ganha 1 ponto de Determinação. Quando entra em Profusão Ousada ou a eleva, um aliado à sua escolha ganha 1d4 de bônus em teste de ataque durante a cena.", automatico: "Determinação sobe sozinha; ao entrar/elevar a Profusão Ousada, aparece a escolha do aliado, que recebe \"Motivado\" (+1d4 nos ataques até o fim do combate).", manual: "" })
    }
  });
  const fervor = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-fervor", {
    name: "Fervor", type: "habilidade", img: "icons/skills/toxins/poison-bottle-corked-fire-green.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: true, danoExtraDado: "", alcanceExtra: "1", soComEstadoNome: "Profusão" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Enquanto em estado de Profusão, o alcance de seus ataques aumenta em 1m (rank 1), +1m por rank (até 3).", automatico: "em Profusão (qualquer uma), seus ataques ganham +rank metros de alcance sozinhos; fora dela, nada.", manual: "" })
    }
  });
  const elevarADualidade = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-elevar-a-dualidade", {
    name: "Elevar a Dualidade", type: "habilidade", img: "icons/magic/light/projectile-halo-teal.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [
        // Pontos do MESMO estado: Ousada sobe com o que dá Determinação
        // (acertar, receber Prioridade); Retraída com o que dá Ofuscação
        // (errar, sofrer dano).
        { evento: "euAcerteiAtaque", recurso: "recursoCustom:pontoselevadosousada", quantidade: "1", condicaoNecessariaUuid: uuidProfusaoOusada },
        { evento: "recebeuPrioridade", recurso: "recursoCustom:pontoselevadosousada", quantidade: "1", condicaoNecessariaUuid: uuidProfusaoOusada },
        { evento: "euErreiAtaque", recurso: "recursoCustom:pontoselevadosretraida", quantidade: "1", condicaoNecessariaUuid: uuidProfusaoRetraida },
        { evento: "euSofriDano", recurso: "recursoCustom:pontoselevadosretraida", quantidade: "1", condicaoNecessariaUuid: uuidProfusaoRetraida }
      ],
      recursosDeclarados: [
        { id: "pontoselevadosousada", nome: "Pontos Elevados (Ousada)", maxFormula: "5", icone: "fa-sun", cor1: "#4a3a1a", cor2: "#e8b84b", condicaoAoAtingirMax: uuidProfusaoOusadaElevada, resetarNoEscopo: "combate" },
        { id: "pontoselevadosretraida", nome: "Pontos Elevados (Retraída)", maxFormula: "5", icone: "fa-moon", cor1: "#1a2a4a", cor2: "#6f8fd4", condicaoAoAtingirMax: uuidProfusaoRetraidaElevada, resetarNoEscopo: "combate" }
      ],
      descricao: naurenMontarDescricao({ regra: "Passiva. Enquanto estiver em Profusão, continue acumulando pontos do MESMO estado, até 5 pontos a mais. Com os 5, a Profusão fica Elevada e os efeitos da Dualidade dobram.", automatico: "barra \"Pontos Elevados\" de cada Profusão: em Ousada sobe ao acertar ou receber Prioridade; em Retraída, ao errar ou sofrer dano. Com 5, entra \"Profusão Ousada/Retraída Elevada\" junto da Profusão normal, com o mesmo bônus dela.", manual: "" })
    }
  });

  const forcaInterior = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-forca-interior", {
    name: "Força Interior", type: "habilidade", img: "icons/magic/control/buff-strength-muscle-damage-red.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "recebeuPrioridade", recurso: "estaminaCombate", quantidade: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que você recebe Prioridade, recupera 1 de Estamina.", automatico: "ao receber Prioridade, +1 Estamina (card do gatilho).", manual: "" })
    }
  });
  const seguirOExemplo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-seguir-o-exemplo", {
    name: "Seguir o Exemplo", type: "habilidade", img: "icons/sundries/flags/banner-flag-blue.webp",
    system: {
      acoes: [{ nome: "Treinar com um aliado", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", naoGeraPrioridade: true, prioridadeIndicador: "NP", usaUsos: true, usosMax: 1, usosAtual: 1, usosReset: "dia", seguirOExemplo: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. 1x por dia, pode treinar por 1 hora com um aliado. Após 5 treinamentos, ambos recebem +1 em Força, Agilidade ou Estamina (à escolha), até 2 vezes por personagem.", automatico: "a Ação \"Treinar com um aliado\" (fora de combate, 1 vez por dia) conta os treinos com cada aliado; no 5º, pergunta o atributo e dá +1 permanente aos dois (Efeito \"Seguir o Exemplo\" na ficha), até 2 vezes por personagem.", manual: "" })
    }
  });
  const ataqueCombinado = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-ataque-combinado", {
    name: "Ataque Combinado", type: "habilidade", img: "icons/magic/lightning/bolts-strike-salvo-blue.webp",
    system: {
      acoes: [{ nome: "Ataque Combinado", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidAtaqueCombinado, condicaoEmMimAcumulos: "1" }],
      transferePrioridadeDoAtaque: true,
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      descricao: naurenMontarDescricao({ regra: "Passiva. Usos: 1 por cena. Quando você realizar um ataque, em vez do alvo receber a Prioridade, escolha um aliado para recebê-la.", automatico: "use \"Ataque Combinado\" antes de atacar: o próximo ataque não dá Prioridade ao alvo e pergunta qual aliado a recebe (1 uso por combate).", manual: "" })
    }
  });

  return [
    {
      id: "virtude-da-nobreza", x: 5.3, y: 34.68, largura: 7.22, altura: 4.91, nome: "Virtude da Nobreza", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: virtudeDaNobreza.uuid, prerequisitos: []
    },
    {
      id: "virtude-da-coragem", x: 37.45, y: 34.63, largura: 7.29, altura: 5.0, nome: "Virtude da Coragem", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: virtudeDaCoragem.uuid, prerequisitos: [{ id: "virtude-da-nobreza", linhaVisivel: false }]
    },
    {
      id: "virtude-da-determinacao", x: 69.74, y: 34.68, largura: 7.29, altura: 4.96, nome: "Virtude da Determinação", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: virtudeDaDeterminacao.uuid, prerequisitos: [{ id: "virtude-da-coragem", linhaVisivel: false }]
    },
    {
      id: "motivacao", x: 5.16, y: 45.36, largura: 7.36, altura: 5.1, nome: "Motivação", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: motivacao.uuid, prerequisitos: []
    },
    {
      id: "fervor", x: 37.65, y: 45.36, largura: 7.02, altura: 5.05, nome: "Fervor", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: fervor.uuid, prerequisitos: [{ id: "motivacao", linhaVisivel: false }, { id: "virtude-da-coragem", linhaVisivel: false }]
    },
    {
      id: "elevar-a-dualidade", x: 69.87, y: 45.36, largura: 7.16, altura: 4.96, nome: "Elevar a Dualidade", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: elevarADualidade.uuid, prerequisitos: [{ id: "fervor", linhaVisivel: false }, { id: "virtude-da-determinacao", linhaVisivel: false }]
    },
    {
      id: "forca-interior", x: 5.23, y: 56.84, largura: 7.36, altura: 4.91, nome: "Força Interior", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: forcaInterior.uuid, prerequisitos: []
    },
    {
      id: "seguir-o-exemplo", x: 37.58, y: 56.84, largura: 7.36, altura: 5.05, nome: "Seguir o Exemplo", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: seguirOExemplo.uuid, prerequisitos: [{ id: "forca-interior", linhaVisivel: false }, { id: "fervor", linhaVisivel: false }]
    },
    {
      id: "ataque-combinado", x: 69.87, y: 56.84, largura: 7.16, altura: 4.86, nome: "Ataque Combinado", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: ataqueCombinado.uuid, prerequisitos: [{ id: "seguir-o-exemplo", linhaVisivel: false }, { id: "elevar-a-dualidade", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Sombras" (Empíreo) - 9 nós, sem capstone. Usa
 * "condicaoFormula" (Solitude) - o filtro genérico de gatilho por
 * fórmula construído nesta sessão.
 */
async function naurenSemearSubclasseEmpireoSombras(pack, packHabilidades, packCondicoes) {
  const uuidVidaQueimada = (await naurenGarantirItemNoPack(packCondicoes, "condicao-vida-maxima-queimada", {
    name: "Vida Máxima Queimada", type: "condicao", img: "icons/magic/life/heart-cross-strong-blue.webp",
    system: { duracaoModo: "cena", negativa: "sim", acumulativel: true, acumulosMax: 999, modificadores: [{ campo: "vida", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Chamas Negras (Empíreo). −1 de Vida máxima por acúmulo até o fim da cena.", automatico: "sai no fim do combate.", manual: "" }) }
  })).uuid;
  const uuidOlhos = (await naurenGarantirItemNoPack(packCondicoes, "condicao-olhos-malignos", {
    name: "Olhos Malignos", type: "condicao", img: "icons/magic/perception/eye-ringed-glow-angry-large-teal.webp",
    system: { duracaoModo: "cena", negativa: "nao", acumulativel: true, acumulosMax: 3,
      descricao: naurenMontarDescricao({ regra: "Origem: Olhar Culposo (Empíreo). Ao ser atacado, consuma 1 Olho para reduzir a rolagem do atacante em 1d10 (máximo em Profusão Retraída).", automatico: "ao ser atacado, aparece \"Usar um Olho\"; sai no fim do combate.", manual: "" }) }
  })).uuid;
  const uuidChamasNegrasArma = (await naurenGarantirItemNoPack(packCondicoes, "condicao-chamas-negras-arma", {
    name: "Chamas Negras (arma)", type: "condicao", img: "icons/magic/fire/flame-burning-campfire-rocks.webp",
    system: { duracaoModo: "cena", negativa: "nao",
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "comArma", tipoArma: "", condicaoUuid: uuidVidaQueimada, acumulos: "@poderMagia", multiplicarPeloRank: false, danoExtraDado: "" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Chamas Negras (Empíreo). Ao causar dano com a arma, o alvo perde Vida Máxima igual ao seu Poder de Magia.", automatico: "cada acerto aplica \"Vida Máxima Queimada\" no alvo (−1 de Vida máxima por ponto do seu Poder de Magia); sai no fim do combate.", manual: "" }) }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidAmedrontado = await buscarCondicaoUuid("condicao-amedrontado");
  const uuidPanicoCondicao = await buscarCondicaoUuid("condicao-panico");
  const uuidSeAlimentarDoNegativo = (await naurenGarantirItemNoPack(packCondicoes, "condicao-se-alimentar-do-negativo", {
    name: "Se Alimentar do Negativo", type: "condicao", img: "icons/commodities/biological/organ-heart-pink.webp",
    system: { duracaoModo: "cena", negativa: "nao",
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "poderMagia", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Se Alimentar do Negativo (Empíreo). +1 Poder de Magia por acúmulo.", automatico: "cada vez que alguém fica Amedrontado, entram acúmulos iguais ao rank da habilidade (1 a 3); sai no fim do combate.", manual: "" })
    }
  })).uuid;

  const colapsoEmocional = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-colapso-emocional", {
    name: "Colapso Emocional", type: "habilidade", img: "icons/magic/life/heart-cross-strong-flame-green.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "entrouOuEvoluiuProfusao", recurso: "oferecerAcaoDesteItem", quantidade: "1", profusaoTipo: "retraida" }],
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      acoes: [{
        nome: "Colapso Emocional", categoria: "Subclasse", custoEstamina: 0, custoMana: 0, alcance: "2m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 2, modoAlvo: "area", areaExcluirEu: true, modoAlvoTravado: true,
        condicoesAplicadas: [{ uuid: uuidAmedrontado, acumulos: 1, ativo: true, soSeAcertar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Usos: 1 por cena. Ao entrar em Profusão Retraída pela 1ª vez na cena, todos num raio de 2m ficam Amedrontados.", automatico: "ao entrar em Profusão Retraída, aparece \"Usar Colapso Emocional agora?\"; 1 uso por combate.", manual: "" })
    }
  });
  const seAfastar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-se-afastar", {
    name: "Se Afastar", type: "habilidade", img: "icons/magic/control/fear-fright-shadow-monster-green.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Enquanto não houver aliados a até 4m de você, reduza todo o dano recebido em um valor igual ao seu Poder de Magia.", automatico: "ao sofrer dano, se nenhum aliado estiver a até 4m, o dano cai pelo seu Poder de Magia (aparece na linha de Redução de Dano).", manual: "" })
    }
  });
  const panico = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-panico-subclasse", {
    name: "Pânico", type: "habilidade", img: "icons/magic/control/fear-fright-mask-orange.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "alguemRecebeuCondicao", condicaoDoContextoUuid: uuidAmedrontado, recurso: "condicaoEmQuemRecebeu", efeitoUuid: uuidPanicoCondicao, quantidade: "1", alvoInimigoAteMetros: "6" }],
      acoes: [{
        nome: "Aplicar Pânico", categoria: "Subclasse", custoEstamina: 0, alcance: "6m",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{ uuid: uuidPanicoCondicao, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que um inimigo a até 6m de você ficar Amedrontado, ele passa a sofrer Pânico também.", automatico: "quando um inimigo a até 6m fica Amedrontado, recebe Pânico sozinho (card do gatilho). A Ação \"Aplicar Pânico\" continua para uso à mão.", manual: "" })
    }
  });

  const fortalezaDasEmocoes = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-fortaleza-das-emocoes", {
    name: "Fortaleza das Emoções", type: "habilidade", img: "icons/magic/life/heart-cross-blue.webp",
    system: {
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      descricao: naurenMontarDescricao({ regra: "Passiva. Usos: 1 por cena. Quando em Profusão Retraída, ao gastar 1 ponto de Estresse para reduzir o dano recebido, reduza TODO o dano em vez de apenas metade.", automatico: "em Profusão Retraída, escolher \"Estresse\" no popup de dano zera o dano (1 vez por combate).", manual: "" })
    }
  });
  const solitude = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-solitude", {
    name: "Solitude", type: "habilidade", img: "icons/magic/life/ankh-shadow-green.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      gatilhos: [{ evento: "inicioTurno", recurso: "mana", quantidade: "@rank", condicaoFormula: "!@aliados_4m" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. No início do seu turno, se não houver aliados a até 4m de você, recupera Mana (1 por ponto nesta habilidade, até 3).", automatico: "no início do seu turno, sem aliados a até 4m, +rank de Mana (card do gatilho).", manual: "" })
    }
  });
  const olharCulposo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-olhar-culposo", {
    name: "Olhar Culposo", type: "habilidade", img: "icons/magic/perception/third-eye-blue-red.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{ nome: "Olhar Culposo", condicaoEmMimUuid: uuidOlhos, condicaoEmMimAcumulos: "3", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "pessoal", modoAlvo: "nenhum" }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/A). Custo: 2 Estamina + 2 Mana. Duração: 1 cena. Cria 3 Olhos Malignos. Ao ser atacado, consuma 1 para reduzir a rolagem do atacante em 1d10 (máximo se em Profusão Retraída).", automatico: "você recebe \"Olhos Malignos\" ×3; ao ser atacado, aparece \"Usar um Olho\" antes de decidir o acerto (−1d10, ou −10 em Profusão Retraída).", manual: "" })
    }
  });

  const emocoesObscuras = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-emocoes-obscuras", {
    name: "Emoções Obscuras", type: "habilidade", img: "icons/magic/air/fog-gas-smoke-purple-blue.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Emoções Obscuras", categoria: "Subclasse", custoEstamina: 2, custoMana: 2, alcance: "3m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true, numeroAlvos: 2,
        danos: [{ formula: "1d6+@poderMagia", aplicarNoAlvo: true }],
        condicoesAplicadas: [{ uuid: uuidAmedrontado, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/I). Custo: 2 PdE + 2 Mana. Alcance: 3m. Crie chamas negras e lance-as contra até 2 alvos. Ao acertar, causa 1d6 + PdM e aplica Amedrontado.", automatico: "marque até 2 alvos (T) e use; um teste de ataque vale para os dois, e quem for atingido fica Amedrontado.", manual: "" })
    }
  });
  const seAlimentarDoNegativo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-se-alimentar-do-negativo", {
    name: "Se Alimentar do Negativo", type: "habilidade", img: "icons/magic/unholy/beam-impact-purple.webp",
    system: {
      rankMax: 3, usaGatilhos: true,
      gatilhos: [{
        evento: "alguemRecebeuCondicao", condicaoDoContextoUuid: uuidAmedrontado,
        recurso: `condicaoEmMim:${uuidSeAlimentarDoNegativo}`, quantidade: "@rank"
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que um alvo ficar Amedrontado, aumente seu Poder de Magia em +1 até o fim da cena (rank 1), +1 por rank (até 3).", automatico: "cada vez que alguém fica Amedrontado, +rank Poder de Magia (Condição acumulável que sai no fim do combate).", manual: "" })
    }
  });
  const chamasNegras = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-empireo-chamas-negras", {
    name: "Chamas Negras", type: "habilidade", img: "icons/magic/fire/flame-burning-hand-purple.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{ nome: "Chamas Negras", condicaoEmMimUuid: uuidChamasNegrasArma, condicaoEmMimAcumulos: "1", categoria: "Subclasse", custoEstamina: 3, custoMana: 3, alcance: "pessoal", modoAlvo: "nenhum" }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/A). Custo: 3 Estamina + 3 Mana. Duração: 1 cena. Embui sua arma com chamas negras: ao causar dano com ela num inimigo, ele perde Pontos de Vida MÁXIMOS igual ao seu Poder de Magia.", automatico: "você recebe \"Chamas Negras (arma)\": cada acerto seu aplica no alvo \"Vida Máxima Queimada\" com acúmulos = seu Poder de Magia (−1 de Vida máxima cada), até o fim do combate.", manual: "" })
    }
  });

  return [
    {
      id: "colapso-emocional", x: 5.3, y: 68.11, largura: 7.16, altura: 5.1, nome: "Colapso Emocional", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: colapsoEmocional.uuid, prerequisitos: []
    },
    {
      id: "se-afastar", x: 37.58, y: 68.02, largura: 7.42, altura: 5.05, nome: "Se Afastar", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: seAfastar.uuid, prerequisitos: [{ id: "colapso-emocional", linhaVisivel: false }]
    },
    {
      id: "panico-subclasse", x: 69.81, y: 68.07, largura: 7.29, altura: 5.05, nome: "Pânico", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: panico.uuid, prerequisitos: [{ id: "se-afastar", linhaVisivel: false }]
    },
    {
      id: "fortaleza-das-emocoes", x: 5.16, y: 79.74, largura: 7.29, altura: 5.1, nome: "Fortaleza das Emoções", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: fortalezaDasEmocoes.uuid, prerequisitos: []
    },
    {
      id: "solitude", x: 37.58, y: 79.5, largura: 7.16, altura: 5.14, nome: "Solitude", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: solitude.uuid, prerequisitos: [{ id: "fortaleza-das-emocoes", linhaVisivel: false }, { id: "se-afastar", linhaVisivel: false }]
    },
    {
      id: "olhar-culposo", x: 69.87, y: 79.55, largura: 7.29, altura: 5.14, nome: "Olhar Culposo", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: olharCulposo.uuid, prerequisitos: [{ id: "solitude", linhaVisivel: false }, { id: "panico-subclasse", linhaVisivel: false }]
    },
    {
      id: "emocoes-obscuras", x: 5.43, y: 91.08, largura: 7.09, altura: 5.0, nome: "Emoções Obscuras", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: emocoesObscuras.uuid, prerequisitos: []
    },
    {
      id: "se-alimentar-do-negativo", x: 37.65, y: 91.03, largura: 7.16, altura: 5.19, nome: "Se Alimentar do Negativo", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: seAlimentarDoNegativo.uuid, prerequisitos: [{ id: "emocoes-obscuras", linhaVisivel: false }, { id: "solitude", linhaVisivel: false }]
    },
    {
      id: "chamas-negras", x: 69.94, y: 91.03, largura: 6.95, altura: 4.96, nome: "Chamas Negras", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: chamasNegras.uuid, prerequisitos: [{ id: "se-alimentar-do-negativo", linhaVisivel: false }, { id: "olhar-culposo", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Ardiloso" (Ladino) - 12 nós (fileiras de 4/3/2/3,
 * estrutura irregular - a árvore original não é uma grade 3x3 limpa como
 * as outras classes). Mestre da manipulação: sangramento, mentiras e
 * fuga furtiva.
 */
async function naurenSemearSubclasseLadinoArdiloso(pack, packHabilidades, packCondicoes, armasModelo = {}) {
  await naurenGarantirItemNoPack(packCondicoes, "condicao-atordoado-pela-verdade", {
    name: "[Fora de uso] Atordoado pela Verdade", type: "condicao", img: "icons/magic/perception/eye-ringed-glow-angry-red.webp",
    system: { acumulativel: true, acumulosMax: 99, duracaoRodadas: 1, modificadores: [{ campo: "ataque", valor: "-1" }],
      descricao: naurenMontarDescricao({ regra: "<p><b>Fora de uso.</b> A Verdade Atordoante agora reduz o ataque do inimigo direto na hora em que ele ataca você, sem Condição.</p>", manual: "pode apagar esta Condição das fichas." }) }
  });
  const uuidEsquivaGalante = (await naurenGarantirItemNoPack(packCondicoes, "condicao-esquiva-galante", {
    name: "Esquiva Galante: ataque rápido", type: "condicao", img: "icons/magic/control/debuff-chains-shackles-movement-purple.webp",
    system: { acumulativel: true, acumulosMax: 3, duracaoRodadas: 1, negativa: "nao", usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoTipoItem: "arma", proximaAcaoSemCusto: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Esquiva Galante (Ladino). Depois de esquivar, você pode atacar com sua arma como parte da mesma ação.", automatico: "o próximo ataque com a arma sai sem custo (1 acúmulo por ataque; acúmulos = rank); some em 1 rodada.", manual: "" }) }
  })).uuid;
  const uuidConspiradoMagico = await naurenUuidPorSeed(packCondicoes, "condicao-conspirado-magico");
  const uuidInvisivelNoCaos = await naurenUuidPorSeed(packHabilidades, "habilidade-ladino-invisivel-no-caos");
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidSangramento = await buscarCondicaoUuid("condicao-sangramento");
  const conspiradoItem = await naurenGarantirItemNoPack(packCondicoes, "condicao-conspirado", {
    name: "Conspirado", type: "condicao", img: "icons/magic/control/fear-fright-shadow-monster-purple.webp",
    system: {
      duracaoRodadas: 1, negativa: "nao",
      modificadores: [{ campo: "defesa", valor: "-2" }, { campo: "poderAtaque", valor: "2" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Conspirar (Ladino, Ardiloso). −2 de Defesa e +2 de Poder de Ataque por 1 rodada.", automatico: "os dois valores entram na ficha; some em 1 rodada.", manual: "" })
    }
  });
  await naurenGarantirItemNoPack(packCondicoes, "condicao-conspirado-magico", {
    name: "Conspirado (Mágico)", type: "condicao", img: "icons/magic/light/orb-shadow-blue.webp",
    system: {
      duracaoRodadas: 1, negativa: "nao",
      modificadores: [{ campo: "defesa", valor: "-2" }, { campo: "poderMagia", valor: "2" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Conspirar (Ladino, Ardiloso). −2 de Defesa e +2 de Poder de Magia por 1 rodada.", automatico: "os dois valores entram na ficha; some em 1 rodada.", manual: "" })
    }
  });

  const preparacao = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-preparacao", {
    name: "Preparação", type: "habilidade", img: "icons/weapons/daggers/dagger-ritual-simple-green.webp",
    system: {
      acoesGratisPrimeiraRodada: "1",
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Na 1ª rodada do combate, sua 1ª ação não custa Estamina (rank 1). Para cada ponto, mais uma ação gratuita na 1ª rodada (até 3).", automatico: "na 1ª rodada, as suas primeiras (rank) Ações saem sem Estamina; o card mostra \"Custo reduzido (Preparação 1/2)\".", manual: "" })
    }
  });
  const tecnicaSuja = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-tecnica-suja", {
    name: "Técnica Suja", type: "habilidade", img: "icons/skills/melee/strike-dagger-poison-green.webp",
    system: {
      bonusDanoPeriodico: [
        { condicaoNome: "Sangramento", valor: "1", multiplicarPeloRank: true },
        { condicaoNome: "Hemorragia", valor: "1", multiplicarPeloRank: true }
      ],
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "Leve", condicaoUuid: uuidSangramento, acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Seus ataques com armas leves causam a condição Sangramento em acertos. Aumenta o dano de Sangramento e Hemorragia em 1 (rank 1), +1 por rank (até 3).", automatico: "qualquer ataque com arma de categoria Leve aplica Sangramento no acerto; o Sangramento e a Hemorragia que VOCÊ aplicou causam +rank de dano por acúmulo em cada tique (o card mostra “Técnica Suja +N por acúmulo”).", manual: "" })
    }
  });
  const laminaCorrupta = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-lamina-corrupta", {
    name: "Lâmina Corrupta", type: "habilidade", img: "icons/magic/unholy/hands-circle-light-green.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "Leve", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", danoMaximo: true }],
      descricao: naurenMontarDescricao({ regra: "Suas armas leves causam dano máximo.", automatico: "qualquer ataque com arma de categoria Leve sai com o dano no máximo (sem arma especial); o card mostra a linha \"Lâmina Corrupta\".", manual: "" })
    }
  });
  const estocadaProfunda = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-estocada-profunda", {
    name: "Estocada Profunda", type: "habilidade", img: "icons/weapons/polearms/spear-hooked-blue.webp",
    system: {
      acoes: [{
        nome: "Estocada Profunda", categoria: "Subclasse", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true, usaCondicaoAlvo: true, condicaoAlvoUuid: uuidSangramento,
        usaArmaEscolhida: true, armaEscolhidaTipos: ["Leve"], usaArmaEscolhidaHerdarAlcance: true, armaEscolhidaDadoExtraFormula: "@alvoAcumulos",
        danos: []
      }],
      descricao: naurenMontarDescricao({ regra: "Ataque Especial com arma leve. Custo: 2 Estamina. Causa 1 dado de dano extra em um acerto para cada acúmulo de Sangramento no alvo.", automatico: "ao usar, escolha a arma Leve equipada (só elas aparecem); o dano é o da arma + 1 dado DA ARMA por acúmulo de Sangramento no alvo.", manual: "" })
    }
  });

  const conspirar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-conspirar", {
    name: "Conspirar", type: "habilidade", img: "icons/weapons/daggers/dagger-double-brown.webp",
    system: {
      acoes: [
        { nome: "Conspirar (Ataque)", categoria: "Subclasse", custoEstamina: 1, alcance: "1m", modoAlvo: "selecionado", modoAlvoTravado: true, alvoSoAliadosMenosEu: true, condicoesAplicadas: [{ uuid: conspiradoItem.uuid, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] },
        { nome: "Conspirar (Magia)", categoria: "Subclasse", custoEstamina: 1, alcance: "1m", modoAlvo: "selecionado", modoAlvoTravado: true, alvoSoAliadosMenosEu: true, condicoesAplicadas: [{ uuid: uuidConspiradoMagico, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }
      ],
      descricao: naurenMontarDescricao({ regra: "Ativa. Custo: 1 Estamina. Duração: 1 rodada. Conspire com um aliado a até 1m: ele recebe −2 de Defesa e +2 de Poder de Ataque ou +2 de Poder de Magia.", automatico: "duas Ações: \"Conspirar (Ataque)\" (+2 Poder de Ataque) e \"Conspirar (Magia)\" (+2 Poder de Magia); o aliado marcado recebe a Condição, que sai em 1 rodada. Não vale em você nem em inimigos.", manual: "" })
    }
  });
  const verdadeAtordoante = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-verdade-atordoante", {
    name: "Verdade Atordoante", type: "habilidade", img: "icons/magic/perception/eye-winged-pink.webp",
    system: {
      acoes: [],
      prioridadeIndicador: "NP",
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      descricao: naurenMontarDescricao({ regra: "Ação Especial (não gera Prioridade). Uma vez por combate, reduza o teste de ataque de um inimigo em um valor igual ao número de informações que você possui sobre ele.", automatico: "quando um inimigo que você estudou ataca VOCÊ, antes de decidir se acertou aparece \"Usar Verdade Atordoante e reduzir o ataque em N?\"; aceitando, o ataque dele cai N (suas informações) e o uso do combate é gasto.", manual: "" })
    }
  });
  const manipularAVerdade = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-manipular-a-verdade", {
    name: "Manipular a Verdade", type: "habilidade", img: "icons/magic/perception/hand-eye-pink.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Sua Invisível no Caos obriga cada inimigo a até 9m de você, sobre o qual você tenha 1+ informação, a gastar 1 de Estamina e usar todo o movimento em direção ao aliado alvo da Invisível no Caos, a menos que sofra 1 de Estresse. A Invisível no Caos deixa de gerar Prioridade.", automatico: "ao usar Invisível no Caos, o Mestre recebe, para cada inimigo estudado a até 9m, a escolha \"Ir até o aliado (−1 Estamina)\" ou \"Resistir (+1 Estresse)\"; indo, o token anda até ficar ao lado do aliado. O card mostra o que cada um escolheu e \"Não gera Prioridade\".", manual: "" })
    }
  });

  const passoGatuno = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-passo-gatuno", {
    name: "Passo Gatuno", type: "habilidade", img: "icons/magic/fire/dagger-rune-enchant-flame-teal.webp",
    system: {
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "movimento", valor: "-2" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Seu movimento em direção a inimigos não gera Prioridade, mas é reduzido em 2m.", automatico: "−2m de movimento; ao terminar um movimento ao lado de um inimigo, o card registra \\u201cPasso Gatuno: não gera Prioridade\\u201d e não sugere ninguém.", manual: "" })
    }
  });
  const olharDoInquisidor = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-olhar-do-inquisidor", {
    name: "Olhar do Inquisidor", type: "habilidade", img: "icons/equipment/neck/amulet-carved-stone-eye.webp",
    system: {
      bonusTesteEstudo: "1",
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. +1 de bônus nos testes de Análise Paciente (rank 1), +1 por rank (até 3).", automatico: "o teste de Inteligência do \"Analisar\" soma +rank; a janela de rerolar e o card mostram a linha \"Olhar do Inquisidor\".", manual: "" })
    }
  });

  const esquivaGalante = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-esquiva-galante", {
    name: "Esquiva Galante", type: "habilidade", img: "icons/skills/movement/arrows-up-trio-red.webp",
    system: {
      usaGatilhos: true, gatilhos: [
        { evento: "euEsquivei", recurso: "condicaoEmMim", efeitoUuid: uuidEsquivaGalante, quantidade: "@rank" },
        { evento: "euEsquivei", recurso: "atacarComArmaNoAtacante", quantidade: "1", condicaoContadoraNome: "Esquiva Galante" }
      ],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando você esquiva de um ataque, pode realizar um ataque com arma como parte da mesma ação (rank 1), +1 ataque adicional por rank (até 3).", automatico: "ao esquivar com sucesso, aparece \"Atacar agora com a sua arma, sem custo?\" já mirando quem atacou; dá para atacar 1 vez por rank. Os ataques que você não usar na hora ficam como \"Esquiva Galante: ataque rápido\" até o fim da rodada (ataque com arma sem custo).", manual: "" })
    }
  });
  const esquivaElegante = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-esquiva-elegante", {
    name: "Esquiva Elegante", type: "habilidade", img: "icons/skills/movement/feet-bladed-boots-fire.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euEsquivei", recurso: "moverEscolhendo", quantidade: "@rank" }],
      rankMax: 3,
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "esquiva", valor: "1d6" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ganha 1d6 extra para desviar. Quando esquiva, pode se mover 1m (rank 1), +1m por rank (até 3).", automatico: "+1d6 nas esquivas; ao esquivar com sucesso, aparece a prévia no mapa para você se mover até rank metros (Esc = ficar).", manual: "" })
    }
  });
  const florCintilante = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-flor-cintilante", {
    name: "Flor Cintilante", type: "habilidade", img: "icons/magic/fire/dagger-rune-enchant-red.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Pode usar a ação de Esquivar contra ataques que tenham você como alvo, mesmo que feitos durante uma Prioridade. Caso a Esquiva falhe, perde o uso desta Habilidade até o início da próxima rodada.", automatico: "o sistema não bloqueia a esquiva contra ataques feitos em Prioridade (para ninguém), então você sempre vê a opção de Esquivar.", manual: "sem esta habilidade, a mesa não deve esquivar ataques feitos em Prioridade; e se a sua Esquiva falhar, não a use de novo nessa situação até a próxima rodada." })
    }
  });

  return [
    {
      id: "preparacao", x: 17.25, y: 1.35, largura: 4.84, altura: 6.7, nome: "Preparação", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: preparacao.uuid, prerequisitos: []
    },
    {
      id: "tecnica-suja", x: 40.69, y: 0.89, largura: 4.7, altura: 6.61, nome: "Técnica Suja", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: tecnicaSuja.uuid,
      prerequisitos: [{ id: "preparacao", linhaVisivel: false }]
    },
    {
      id: "lamina-corrupta", x: 64.86, y: 0.75, largura: 4.84, altura: 6.97, nome: "Lâmina Corrupta", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: laminaCorrupta.uuid,
      prerequisitos: [{ id: "tecnica-suja", linhaVisivel: false }]
    },
    {
      id: "estocada-profunda", x: 83.54, y: 0.85, largura: 5.01, altura: 6.56, nome: "Estocada Profunda", tipo: "Ataque Especial",
      rankMax: 1, itemUuid: estocadaProfunda.uuid, prerequisitos: [{ id: "lamina-corrupta", linhaVisivel: false }]
    },
    {
      id: "conspirar", x: 17.41, y: 12.8, largura: 4.84, altura: 6.7, nome: "Conspirar", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: conspirar.uuid, prerequisitos: []
    },
    {
      id: "verdade-atordoante", x: 40.63, y: 12.89, largura: 4.84, altura: 6.79, nome: "Verdade Atordoante", tipo: "Ação Especial",
      rankMax: 1, itemUuid: verdadeAtordoante.uuid, prerequisitos: [{ id: "conspirar", linhaVisivel: false }, { id: "tecnica-suja", linhaVisivel: false }]
    },
    {
      id: "manipular-a-verdade", x: 64.97, y: 12.85, largura: 4.84, altura: 6.61, nome: "Manipular a Verdade", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: manipularAVerdade.uuid,
      modificadores: uuidInvisivelNoCaos ? [
        { itemAlvoUuid: uuidInvisivelNoCaos, campo: "acoes.0.puxarInimigosEstudados", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] },
        { itemAlvoUuid: uuidInvisivelNoCaos, campo: "acoes.0.naoGeraPrioridade", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] }
      ] : [], prerequisitos: [{ id: "verdade-atordoante", linhaVisivel: false }]
    },
    {
      id: "passo-gatuno", x: 17.37, y: 23.48, largura: 4.88, altura: 6.56, nome: "Passo Gatuno", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: passoGatuno.uuid, prerequisitos: []
    },
    {
      id: "olhar-do-inquisidor", x: 40.73, y: 23.98, largura: 4.77, altura: 6.47, nome: "Olhar do Inquisidor", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: olharDoInquisidor.uuid, prerequisitos: [{ id: "passo-gatuno", linhaVisivel: false }, { id: "verdade-atordoante", linhaVisivel: false }]
    },
    {
      id: "esquiva-galante", x: 17.14, y: 32.24, largura: 4.91, altura: 6.65, nome: "Esquiva Galante", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: esquivaGalante.uuid, prerequisitos: []
    },
    {
      id: "esquiva-elegante", x: 40.87, y: 32.24, largura: 4.84, altura: 6.65, nome: "Esquiva Elegante", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: esquivaElegante.uuid, prerequisitos: [{ id: "esquiva-galante", linhaVisivel: false }]
    },
    {
      id: "flor-cintilante", x: 82.82, y: 31.78, largura: 4.91, altura: 6.65, nome: "Flor Cintilante", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: florCintilante.uuid, prerequisitos: [{ id: "esquiva-elegante", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Oportunista" (Ladino) - 6 nós (2 fileiras de 3, a
 * única via do Ladino com estrutura regular). Predador paciente: quase
 * tudo aqui escala com "informações sobre o alvo" (acúmulos de
 * Estudado, aplicada por Análise Paciente).
 */
async function naurenSemearSubclasseLadinoOportunista(pack, packHabilidades, packCondicoes, uuidAnalisePaciente, armasModelo = {}) {
  const uuidTecnicaSinistra = (await naurenGarantirItemNoPack(packCondicoes, "condicao-tecnica-sinistra", {
    name: "Técnica Sinistra", type: "condicao", img: "icons/magic/unholy/strike-beam-blood-small-red-purple.webp",
    system: { acumulativel: true, acumulosMax: 3, duracaoRodadas: 1, usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoBonusDano: "1", proximaAcaoConsumir: 99,
      descricao: naurenMontarDescricao({ regra: "Origem: Técnica Sinistra (Ladino). O próximo ataque causa +1 de dano por acúmulo (acúmulos = rank do Ladino).", automatico: "+dano no próximo ataque; gasta tudo; some em 1 rodada.", manual: "" }) }
  })).uuid;
  const uuidImpiedoso = (await naurenGarantirItemNoPack(packCondicoes, "condicao-impiedoso", {
    name: "Impiedoso", type: "condicao", img: "icons/magic/nature/plant-venus-flytrap-blood.webp",
    system: { duracaoRodadas: 1, usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoInformacoesDoConjurador: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Impiedoso (Ladino). O próximo ataque recebe bônus no acerto igual ao número de informações que o Ladino possui sobre o alvo desse ataque.", automatico: "no próximo ataque, soma as informações do Ladino que aplicou sobre o alvo marcado; some em 1 rodada.", manual: "" }) }
  })).uuid;

  const avaliar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-avaliar", {
    name: "Avaliar", type: "habilidade", img: "icons/weapons/thrown/dagger-simple-wood.webp",
    system: {
      bonusCondicionalAoAlvo: [],
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", criticoPorInformacao: true, soPrimeiroAtaque: false }],
      descricao: naurenMontarDescricao({ regra: "Quando você adquire informação do inimigo com Análise Paciente, sua chance de crítico aumenta em 1 contra ele para cada informação, no seu primeiro ataque contra ele.", automatico: "no primeiro ataque contra o alvo DEPOIS dos estudos, o crítico fica 1 mais fácil por informação nova (estudada desde o seu último ataque contra ele); esse ataque gasta as informações novas, e para valer de novo é preciso estudar de novo. O total de informações (usado por Marcar o Alvo etc.) não diminui.", manual: "" })
    }
  });
  const marcarOAlvo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-marcar-o-alvo", {
    name: "Marcar o Alvo", type: "habilidade", img: "icons/skills/targeting/target-glowing-yellow.webp",
    system: {
      // Livro 0.8: virou +1 uso de Análise Paciente por ponto (até 3). O dado extra agora é o "Conheço onde dói".
      rankMax: 3,
      efeitosEmAtaques: [],
      usosExtrasEm: [{ itemNome: "Análise Paciente", valor: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Você aumenta em 1 o número de usos da sua habilidade Análise Paciente. Para cada ponto nessa habilidade a partir do 1º, aumente em 1 o número de usos.", automatico: "+1 uso por cena na Ação \"Analisar\" por ponto investido (o máximo aparece no HUD e na ficha; os usos novos já entram na hora, inclusive no meio da cena).", manual: "" })
    }
  });
  const fazerEmSilencio = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-fazer-em-silencio", {
    name: "Fazer em Silêncio", type: "habilidade", img: "icons/weapons/daggers/dagger-straight-blue.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: true, danoExtraDado: "", danoExtraFixoPor: "prioridadesGeradas", danoExtraFixoValor: "1", soNoCritico: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Aumenta seu dano em acertos críticos em 1 para cada Prioridade que você gerou para aliados durante o combate (rank 1), +1 por rank (até 3).", automatico: "em acertos críticos, soma rank × (Prioridades que você deu a aliados neste combate) de dano; fora do crítico, nada.", manual: "" })
    }
  });


  const tecnicaSinistra = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-tecnica-sinistra", {
    name: "Técnica Sinistra", type: "habilidade", img: "icons/skills/melee/strike-dagger-arcane-pink.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euConcediPrioridade", recurso: "condicaoEmQuemRecebeu", efeitoUuid: uuidTecnicaSinistra, quantidade: "@rank", itemNomeContem: "Análise Paciente" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando você gera Prioridade para um aliado através de Análise Paciente, o próximo ataque dele causará 1 de dano a mais (rank 1), +1 por rank (até 3).", automatico: "ao conceder a Prioridade da Análise Paciente pelo card, o aliado escolhido recebe \"Técnica Sinistra\" (+rank de dano no próximo ataque dele).", manual: "" })
    }
  });
  const impiedoso = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-impiedoso", {
    name: "Impiedoso", type: "habilidade", img: "icons/skills/melee/strike-dagger-blood-red.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euConcediPrioridade", recurso: "condicaoEmQuemRecebeu", efeitoUuid: uuidImpiedoso, quantidade: "1", itemNomeContem: "Análise Paciente" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando você gera Prioridade para um aliado através de Análise Paciente, o próximo ataque dele terá bônus no teste de acerto igual ao número de informações que você possui sobre o alvo do ataque.", automatico: "ao conceder a Prioridade da Análise Paciente, o aliado recebe \"Impiedoso\"; no próximo ataque dele, o acerto soma as SUAS informações sobre o alvo que ele marcar.", manual: "" })
    }
  });

  return [
    {
      id: "avaliar", x: 17.28, y: 43.09, largura: 4.91, altura: 6.56, nome: "Avaliar", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: avaliar.uuid, prerequisitos: []
    },
    {
      id: "marcar-o-alvo", x: 40.77, y: 43.32, largura: 4.81, altura: 6.61, nome: "Marcar o Alvo", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: marcarOAlvo.uuid,
      prerequisitos: [{ id: "avaliar", linhaVisivel: false }]
    },
    {
      id: "fazer-em-silencio", x: 64.91, y: 43.46, largura: 4.91, altura: 6.61, nome: "Fazer em Silêncio", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: fazerEmSilencio.uuid, prerequisitos: [{ id: "marcar-o-alvo", linhaVisivel: false }]
    },
    {
      id: "olhar-da-morte", x: 17.34, y: 55.83, largura: 4.91, altura: 6.65, nome: "Olhar da Morte", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidAnalisePaciente,
      modificadores: [{ itemAlvoUuid: uuidAnalisePaciente, campo: "acoes.0.estudosPorSucesso", modo: "substituir", valorPorRank: [{ rank: 1, valor: "2" }] }],
      prerequisitos: []
    },
    {
      id: "tecnica-sinistra", x: 40.8, y: 56.15, largura: 4.84, altura: 6.33, nome: "Técnica Sinistra", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: tecnicaSinistra.uuid, prerequisitos: [{ id: "olhar-da-morte", linhaVisivel: false }, { id: "marcar-o-alvo", linhaVisivel: false }]
    },
    {
      id: "impiedoso", x: 64.97, y: 55.92, largura: 4.91, altura: 6.65, nome: "Impiedoso", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: impiedoso.uuid, prerequisitos: [{ id: "tecnica-sinistra", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Egoísta" (Ladino) - 10 nós (fileiras de 4/3/3). O
 * traidor silencioso: rouba recursos, prioridade e sorte dos outros. É a
 * via mais narrativa/situacional das 3 - a maioria depende de contexto
 * social (quem errou, quem foi ridicularizado) sem gancho de sistema.
 */
async function naurenSemearSubclasseLadinoEgoista(pack, packHabilidades, packCondicoes, uuidInvisivelNoCaos) {
  const uuidRidicularizado = (await naurenGarantirItemNoPack(packCondicoes, "condicao-ridicularizado", {
    name: "Ridicularizado", type: "condicao", img: "icons/magic/fire/dagger-rune-enchant-teal.webp",
    system: { duracaoRodadas: 1, modificadores: [{ campo: "vantagemAtaqueRecebido", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Acovardar (Ladino). Ataques contra este personagem têm Facilidade.", automatico: "quem o ataca rola com Facilidade; some em 1 rodada.", manual: "" }) }
  })).uuid;
  const uuidAmedrontado = await naurenUuidPorSeed(packCondicoes, "condicao-amedrontado");
  const uuidVantagemProximo = await naurenUuidPorSeed(packCondicoes, "condicao-vantagem-proximo-ataque");
  // Livro 0.8: Baderna também GERA 1 de Estamina ao usar a Invisível no Caos (o custo 0 continua no nó).
  const baderna = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-baderna", {
    name: "Baderna", type: "habilidade", img: "icons/magic/fire/flame-burning-fence.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "useiHabilidade", itemUsadoUuid: uuidInvisivelNoCaos, recurso: "estaminaCombate", quantidade: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Invisível no Caos não custará estamina para você. Além disso, gera 1 de estamina para você.", automatico: "a Invisível no Caos sai com custo 0 (camada do nó) e, ao usá-la, você ganha 1 de Estamina (card de gatilho).", manual: "" })
    }
  });
  const roubarDestino = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-roubar-destino", {
    name: "Roubar Destino", type: "habilidade", img: "icons/skills/melee/hand-grip-axe-strike-orange.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [
        { evento: "euAcerteiAtaque", recurso: "roubarDestino", quantidade: "1" },
        { evento: "euRoubeiPrioridade", recurso: "roubarDestino", quantidade: "1" }
      ],
      acoes: [],
      descricao: naurenMontarDescricao({ regra: "Passiva. Você rouba 1 Dado de Destino do alvo que acertar com um ataque, ou de quem teve a Prioridade roubada por você.", automatico: "ao acertar um ataque, o alvo perde 1 Dado de Destino e você ganha 1 (até o seu máximo); ao tomar uma Prioridade (Oportunismo), o mesmo com quem a perdeu. Sem Dados de Destino no alvo: o card avisa.", manual: "" })
    }
  });
  const oportunistaAoExtremo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-oportunista-ao-extremo", {
    name: "Oportunista ao Extremo", type: "habilidade", img: "icons/weapons/daggers/dagger-black.webp",
    system: {
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Agora você pode roubar Prioridade de um INIMIGO (não só aliados), a menos que ele gaste 1 Estamina para resistir (rank 1), +1 de Estamina para resistir por rank (até 3), usando sua Habilidade Oportunismo.", automatico: "o Oportunismo passa a oferecer \"tomar\" também nas Prioridades de inimigos; ao tentar, o Mestre recebe \"Impedir (−rank Estamina)\" ou \"Deixar roubar\".", manual: "" })
    }
  });
  const roubarVontade = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-roubar-vontade", {
    name: "Roubar Vontade", type: "habilidade", img: "icons/equipment/hand/glove-ringed-cloth-brown.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euRoubeiPrioridade", recurso: "roubarEstamina", quantidade: "@rank" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Após roubar a Prioridade de alguém (via Oportunismo), você também rouba 1 de Estamina dele (rank 1), +1 por rank (até 3).", automatico: "ao tomar uma Prioridade, rank de Estamina sai de quem a perdeu e vem para você (até o seu máximo).", manual: "" })
    }
  });
  const tudoEMeu = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-tudo-e-meu", {
    name: "Tudo é Meu!", type: "habilidade", img: "icons/weapons/daggers/dagger-curved-blue.webp",
    system: {
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      descricao: naurenMontarDescricao({ regra: "Passiva. 1x por combate, pode roubar o resultado de uma jogada de d20 de um aliado; o dado fica guardado até você usá-lo em outra jogada de d20 sua durante este combate.", automatico: "em combate, o card de rolagem de um aliado mostra o botão \"Tudo é Meu!: roubar este d20\" (só para você, enquanto o uso estiver livre); também dá pelo painel Análises (aba Características) → \"Roubar d20 de um aliado\". Nas suas rolagens, a janela oferece \"Usar d20 guardado\". 1 uso por combate.", manual: "" })
    }
  });


  const tesouroNaBatalha = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-tesouro-na-batalha", {
    name: "Tesouro na Batalha", type: "habilidade", img: "icons/equipment/chest/vest-improvised-plated-heavy.webp",
    system: {
      rankMax: 3, usaGatilhos: true, usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      gatilhos: [{ evento: "aliadoSofreuDano", recurso: "estaminaCombate", quantidade: "@rank" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Após um aliado sofrer dano, você ganha 1 de Estamina (2 no rank 2, 3 no rank 3). Uma vez por combate.", automatico: "quando um aliado (não você) sofre dano, você recebe Estamina igual ao rank; 1 vez por combate.", manual: "" })
    }
  });
  const tesouroDoLadino = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-tesouro-do-ladino", {
    name: "Tesouro do Ladino", type: "habilidade", img: "icons/weapons/daggers/dagger-straight-stone.webp",
    system: {
      
      descricao: naurenMontarDescricao({ regra: "Passiva. Após um aliado sofrer dano de um ataque SEM usar Prioridade, você recupera 1 uso de uma das suas Habilidades de Ladino.", automatico: "", manual: "quando isso acontecer, recupere 1 uso de uma habilidade sua na ficha (clique no contador de usos). Fica com a mesa porque o sistema não sabe se o aliado quis ou não usar a Prioridade." })
    }
  });

  const aterrorizarProvocador = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-aterrorizar-provocador", {
    name: "Aterrorizar Provocador", type: "habilidade", img: "icons/weapons/daggers/dagger-ritual-black.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: uuidAmedrontado, acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", soEmPrioridadeRoubada: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Atingir um inimigo numa Prioridade roubada (via Oportunismo) causa a condição Amedrontado.", automatico: "ataques feitos numa Prioridade que você roubou aplicam Amedrontado no acerto; o card mostra a linha \"Aterrorizar Provocador\".", manual: "" })
    }
  });
  const acovardar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-acovardar", {
    name: "Acovardar", type: "habilidade", img: "icons/weapons/daggers/dagger-simple-blue.webp",
    system: {
      acoes: [{ nome: "Acovardar", categoria: "Subclasse", custoEstamina: 1, alcance: "campo de visão", modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{ uuid: uuidRidicularizado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }],
        condicaoEmMimUuid: uuidVantagemProximo, condicaoEmMimAcumulos: "1" }],
      descricao: naurenMontarDescricao({ regra: "Ativa. Custo: 1 Estamina. Quando um personagem (não necessariamente você) erra um ataque, você pode ridicularizá-lo: ele fica mais fácil de acertar e você ganha Facilidade no seu próximo ataque.", automatico: "em combate, quando qualquer outro personagem erra um ataque (e você tem a Estamina), aparece \"Acovardar?\"; aceitando, a Ação é usada nele: ele recebe \"Ridicularizado\" (ataques contra ele com Facilidade, 1 rodada) e você recebe Facilidade no próximo ataque. Também dá para usar a Ação à mão, marcando quem errou.", manual: "" })
    }
  });
  const aIscaPerfeita = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-ladino-a-isca-perfeita", {
    name: "A Isca Perfeita", type: "habilidade", img: "icons/weapons/daggers/dagger-simple-hooked.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", danoExtraFixoPor: "estresseAliados", danoExtraFixoValor: "2" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Você causa 2 de dano a mais para cada ponto de Estresse que TODOS os seus aliados (somados) possuam.", automatico: "em todo ataque seu, +2 × (Estresse somado dos seus aliados na cena) de dano; o card mostra a conta.", manual: "" })
    }
  });

  return [
    {
      id: "roubar-destino", x: 17.52, y: 67.07, largura: 4.97, altura: 6.65, nome: "Roubar Destino", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: roubarDestino.uuid, prerequisitos: []
    },
    {
      id: "oportunista-ao-extremo", x: 41.24, y: 66.93, largura: 4.8, altura: 6.61, nome: "Oportunista ao Extremo", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: oportunistaAoExtremo.uuid, prerequisitos: [{ id: "roubar-destino", linhaVisivel: false }]
    },
    {
      id: "roubar-vontade", x: 65.07, y: 67.3, largura: 4.84, altura: 6.75, nome: "Roubar Vontade", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: roubarVontade.uuid, prerequisitos: [{ id: "oportunista-ao-extremo", linhaVisivel: false }]
    },
    {
      id: "tudo-e-meu", x: 82.87, y: 66.79, largura: 4.87, altura: 6.56, nome: "Tudo é Meu!", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: tudoEMeu.uuid, prerequisitos: [{ id: "roubar-vontade", linhaVisivel: false }]
    },
    {
      id: "baderna", x: 17.62, y: 78.15, largura: 4.88, altura: 6.79, nome: "Baderna", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: baderna.uuid,
      modificadores: [{ itemAlvoUuid: uuidInvisivelNoCaos, campo: "acoes.0.custoEstamina", modo: "substituir", valorPorRank: [{ rank: 1, valor: "0" }] }],
      prerequisitos: []
    },
    {
      id: "tesouro-na-batalha", x: 41.01, y: 78.33, largura: 4.95, altura: 6.56, nome: "Tesouro na Batalha", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: tesouroNaBatalha.uuid, prerequisitos: [{ id: "baderna", linhaVisivel: false }, { id: "oportunista-ao-extremo", linhaVisivel: false }]
    },
    {
      id: "tesouro-do-ladino", x: 65.08, y: 78.19, largura: 4.95, altura: 7.02, nome: "Tesouro do Ladino", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: tesouroDoLadino.uuid, prerequisitos: [{ id: "tesouro-na-batalha", linhaVisivel: false }, { id: "roubar-vontade", linhaVisivel: false }]
    },
    {
      id: "aterrorizar-provocador", x: 17.52, y: 89.6, largura: 4.84, altura: 6.65, nome: "Aterrorizar Provocador", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: aterrorizarProvocador.uuid, prerequisitos: []
    },
    {
      id: "acovardar", x: 40.9, y: 89.95, largura: 4.77, altura: 6.42, nome: "Acovardar", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: acovardar.uuid, prerequisitos: [{ id: "aterrorizar-provocador", linhaVisivel: false }, { id: "tesouro-na-batalha", linhaVisivel: false }]
    },
    {
      id: "a-isca-perfeita", x: 65.21, y: 90.46, largura: 4.84, altura: 6.47, nome: "A Isca Perfeita", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: aIscaPerfeita.uuid, prerequisitos: [{ id: "acovardar", linhaVisivel: false }, { id: "tesouro-do-ladino", linhaVisivel: false }]
    }
  ];
}
/**
 * Junta as 3 Subclasses do Ladino (Ardiloso, Oportunista, Egoísta) NUM
 * ÚNICO item, mesmo padrão das outras classes - a árvore tem estrutura
 * IRREGULAR (12+6+10=28 nós, fileiras de tamanho variável), diferente da
 * grade 3x3 limpa de Druida/Guerreiro/Empíreo.
 */
async function naurenSemearSubclasseLadino(pack, packHabilidades, packCondicoes, h, armasModelo = {}) {
  const nosArdiloso = await naurenSemearSubclasseLadinoArdiloso(pack, packHabilidades, packCondicoes, armasModelo);
  const nosOportunista = await naurenSemearSubclasseLadinoOportunista(pack, packHabilidades, packCondicoes, h.analisePaciente, armasModelo);
  const nosEgoista = await naurenSemearSubclasseLadinoEgoista(pack, packHabilidades, packCondicoes, h.invisivelNoCaos);

  await naurenGarantirItemNoPack(pack, "subclasse-ladino", {
    name: "Ladino — Subclasses", type: "subclasse", img: "icons/skills/melee/strike-dagger-skull-white.webp",
    system: {
      identifier: "ladino-subclasses", classeIdentifier: "ladino",
      descricao: "<p>As 3 vias do Ladino, sobre a mesma árvore: <b>Ardiloso</b> (topo) - manipulação, sangramento e mentiras. <b>Oportunista</b> (meio) - precisão cirúrgica baseada em informação (Análise Paciente/Estudado). <b>Egoísta</b> (base) - rouba recursos, prioridade e sorte de aliados e inimigos.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("ladino"), zoomFundo: 100,
      nos: [...nosArdiloso, ...nosOportunista, ...nosEgoista]
    }
  });
}
/**
 * Semeia a Subclasse "Poesia" (Místico) - 9 nós, sem capstone. Versos que
 * ressoam com aliados: buffs de Prioridade, ataque à distância baseado em
 * pontos acumulados, e um mini-jogo de risco com dados (Brinde ao Destino).
 */
async function naurenSemearSubclasseMisticoPoesia(pack, packHabilidades, packCondicoes) {
  await naurenGarantirItemNoPack(packCondicoes, "condicao-inundacao-espiritual", {
    name: "Inundação Espiritual", type: "condicao", img: "icons/magic/water/orb-ice-glow.webp",
    system: { duracaoRodadas: 1, negativa: "nao",
      descricao: naurenMontarDescricao({ regra: "Origem: Inundação Espiritual (Místico). A Poesia toma conta de você: você gera o dobro de Energia neste turno.", automatico: "toda Energia que você ganhar enquanto a tiver vale o dobro; some em 1 rodada.", manual: "" }) }
  });
  const uuidPoesiaLunar = (await naurenGarantirItemNoPack(packCondicoes, "condicao-poesia-lunar", {
    name: "Poesia Lunar", type: "condicao", img: "icons/magic/time/day-night-sun-moon.webp",
    system: { duracaoModo: "cena", usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoBonusDano: "1d(4+2*@rank)", proximaAcaoEscolherAcertoOuDano: false, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Poesia Lunar (Místico). Um dado extra de dano (1d6; 1d8 no rank 2; 1d10 no rank 3) no próximo ataque. Não acumula; dura até ser gasto ou o fim do combate.", automatico: "o dado entra no dano do próximo ataque e o card mostra quanto saiu; gasto nele.", manual: "" }) }
  })).uuid;
  const uuidPoesiaEspada = (await naurenGarantirItemNoPack(packCondicoes, "condicao-poesia-da-espada", {
    name: "Poesia da Espada", type: "condicao", img: "icons/magic/symbols/runes-etched-steel-blade.webp",
    system: { duracaoRodadas: 1, usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoReducaoEstamina: "@rank", proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Poesia da Espada (Místico). O próximo ataque custa 1 de Estamina a menos por rank.", automatico: "−rank de Estamina no próximo ataque; gasto nele; some em 1 rodada.", manual: "" }) }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidCego = await buscarCondicaoUuid("condicao-cego");

  const poesiaLunar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-poesia-lunar", {
    name: "Poesia Lunar", type: "habilidade", img: "icons/weapons/staves/staff-crescent-purple.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euConcediPrioridade", recurso: "condicaoEmQuemRecebeu", efeitoUuid: uuidPoesiaLunar, quantidade: "1" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Gerar Prioridade para um aliado concede 1d6 para as rolagens de dano dele. O dado não acumula e dura até ser gasto ou o fim do combate (rank 1); sobe para 1d8 (rank 2) e 1d10 (rank 3).", automatico: "ao conceder Prioridade pelo card, o aliado recebe \"Poesia Lunar\": +1d6/1d8/1d10 (pelo seu rank) no dano do próximo ataque dele.", manual: "" })
    }
  });
  const poesiaDaEspada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-poesia-da-espada", {
    name: "Poesia da Espada", type: "habilidade", img: "icons/skills/melee/strikes-sword-triple-gray.webp",
    system: {
      prioridadeIndicador: "PA",
      rankMax: 3,
      acoes: [{
        nome: "Poesia da Espada", categoria: "Subclasse", custoEstamina: 1, alcance: "4m", modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{ uuid: uuidPoesiaEspada, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false, copiarRankDoItem: true }],
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "1", ativo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/A). Alcance: 4m. Custo: 1 Estamina + 1 Energia. Ressoa um verso para um aliado: o próximo ataque dele custa 1 de Estamina a menos (rank 1), −1 adicional por rank (até 3).", automatico: "o aliado marcado recebe \"Poesia da Espada\": o próximo ataque dele custa −rank de Estamina (gasto nele).", manual: "" })
    }
  });
  const poesiaDaChuva = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-poesia-da-chuva", {
    name: "Poesia da Chuva", type: "habilidade", img: "icons/magic/water/snowflake-ice-gray.webp",
    system: {
      prioridadeIndicador: "NP",
      usaGatilhos: true,
      gatilhos: [{ evento: "aliadoAcertouAtaque", recurso: "recursoCustom:pontosdapoesiadachuva", quantidade: "1" }],
      acoes: [{
        nome: "Poesia da Chuva — Descarregar", categoria: "Subclasse", custoEstamina: 0, alcance: "10m", ehAtaque: false,
        modoAlvo: "selecionado", modoAlvoTravado: true,
        danos: [{ formula: "@recurso_pontosdapoesiadachuva", aplicarNoAlvo: true }],
        custosRecursoProprio: [{ recurso: "recursoCustom:pontosdapoesiadachuva", quantidade: "@recurso_pontosdapoesiadachuva", ativo: true }]
      }],
      recursosDeclarados: [{ id: "pontosdapoesiadachuva", nome: "Pontos de Poesia da Chuva", maxFormula: "99", icone: "fa-cloud-rain", cor1: "#1a2a4a", cor2: "#6f8fd4", resetarNoEscopo: "combate" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. No final da rodada, use a Ação \"Descarregar\" pra gastar TODOS os pontos causando dano igual a esse total num alvo a até 10m.", automatico: "os pontos acumulam na barra própria; a Ação \"Descarregar\" gasta todos e causa esse dano no alvo marcado (até 10m).", manual: "" })
    }
  });

  const esgrimaDaChuva = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-esgrima-da-chuva", {
    name: "Esgrima da Chuva", type: "habilidade", img: "icons/magic/water/projectile-water-rings.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: true, danoExtraDado: "", semCusto: true, alcanceExtra: "1", soPrimeiroAtaqueTurno: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Seu 1º ataque em cada turno recebe +1m de alcance e não custa Estamina (rank 1), +1m de alcance adicional por rank (até 3).", automatico: "o seu 1º ataque de cada turno, com arma ou com habilidade de ataque (Golpe Espiritual, Chute do Nascer do Sol...), sai sem Estamina e com +rank metros de alcance (linha \\u201cEsgrima da Chuva\\u201d no card); Energia e outros recursos continuam sendo cobrados; os ataques seguintes no mesmo turno são normais.", manual: "" })
    }
  });
  const posturaGruhua = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-postura-gruhua", {
    name: "Postura Gruhua", type: "habilidade", img: "icons/equipment/shield/kite-wooden-dragon-green.webp",
    system: {
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "esquiva", valor: "floor(@espirito/2)" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Adiciona metade do seu Espírito aos testes de Esquiva. Além disso, pode realizar a ação de Esquivar gastando 2 Pontos de Energia em vez de Estamina.", automatico: "+metade do Espírito nas esquivas; com 2+ Energia, o popup de reação mostra \"Esquivar (2 Energia, Postura Gruhua)\".", manual: "" })
    }
  });
  const gruhuaSenhorDasBrumas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-gruhua-senhor-das-brumas", {
    name: "Gruhua, Senhor das Brumas", type: "habilidade", img: "icons/equipment/finger/ring-crown-dragon-green.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euEsquivei", recurso: "oferecerAcaoDesteItem", quantidade: "1" }],
      acoes: [{
        nome: "Dragão de Névoa", categoria: "Subclasse", custoEstamina: 0, alcance: "3m",
        // Livro 0.8 - Efeito extra: se atacou neste turno, recupera 1 Energia por inimigo atingido.
        usaPerguntaAtaqueNoTurno: true, recursoPorAlvoAtingido: "recursoCustom:energia", recursoPorAlvoAtingidoQtd: "1", recursoPorAlvoSoSeAtacou: true,
        usaTemplate: true, templateTipo: "circle", templateTamanho: 3, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true, modoAlvoTravado: true,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "2", ativo: true }],
        danos: [{ formula: "1d4+@espirito", aplicarNoAlvo: true }],
        condicoesAplicadas: [{ uuid: uuidCego, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ao ser bem-sucedido num teste de Esquiva, pode gastar 2 Pontos de Energia para invocar um dragão de névoa que golpeia todos os inimigos a até 3m, causando 1d4 + Espírito de dano e a condição Cego. Efeito extra: caso tenha atacado neste turno, recupere 1 Energia para cada inimigo atingido.", automatico: "ao esquivar com sucesso, aparece \"Usar Gruhua agora?\"; aceitando, a Ação de área roda (2 Energia). Ela pergunta se você atacou neste turno: se sim, você recupera 1 Energia por inimigo atingido (linha \"Energia recuperada\" no card).", manual: "" })
    }
  });

  // Livro 0.9 (0.121) - Poesia Ghurua: Condição-fonte no Místico (1 rodada) + Condições de presença por lado,
  // ligadas e desligadas pelo módulo poesia-ghurua.mjs conforme a distância (20 m).
  const textoPG = "Origem: Poesia Ghurua (Místico, Dança do Espírito Bêbado). As Poesias Ghurua não ocorrem ao mesmo tempo: escolher uma nova encerra a anterior.";
  const condPG = async (seed, dados) => (await naurenGarantirItemNoPack(packCondicoes, seed, { type: "condicao", ...dados })).uuid;
  await condPG("condicao-poesia-ghurua-chuva", { name: "Poesia Ghurua: Chuva Infinita", img: "icons/magic/water/water-drop-swirl-blue.webp", flags: { nauren: { poesiaGhurua: "chuva" } },
    system: { negativa: "nao", duracaoRodadas: 1, descricao: naurenMontarDescricao({ regra: `${textoPG} <b>Poesia da Chuva Infinita (N/P).</b> Alcance: Pessoal (20 m). A Poesia da Chuva Infinita altera a realidade, fazendo surgir chuva e aromas de floresta na área. Inimigos gastam 1 Estamina adicional para realizar ataques, e seus ataques causam 1 dado de dano a menos. Aliados recuperam 1d6 Pontos de Vida no início de cada turno.`, automatico: "área de 20 m presa ao seu token; quem está dentro recebe \"Sob a Chuva Infinita\" do seu lado (inimigo: +1 Estamina por ataque e 1 dado de dano a menos; aliado: 1d6 de Vida no início de cada turno, de qualquer um) e perde ao sair. Dura 1 rodada.", manual: "" }) } });
  await condPG("condicao-sob-chuva-infinita-inimigo", { name: "Sob a Chuva Infinita", img: "icons/magic/water/water-drop-swirl-blue.webp",
    system: { negativa: "sim", custoEstaminaExtraAtaques: 1, dadosDanoAMenos: 1, descricao: naurenMontarDescricao({ regra: "Origem: Poesia da Chuva Infinita (Místico). Enquanto estiver na área, você gasta 1 Estamina adicional para realizar ataques, e seus ataques causam 1 dado de dano a menos.", automatico: "o custo e o dado a menos aparecem no card do ataque; sai quando você deixa a área ou a Poesia acaba.", manual: "" }) } });
  await condPG("condicao-sob-chuva-infinita-aliado", { name: "Chuva Infinita (aliado)", img: "icons/magic/water/heart-ice-freeze.webp",
    system: { negativa: "nao", efeitosPeriodicos: [{ recurso: "cura", formula: "1d6", aumentaPorAcumulo: false, quando: "inicioTurnoQualquer" }], descricao: naurenMontarDescricao({ regra: "Origem: Poesia da Chuva Infinita (Místico). Enquanto estiver na área, recupere 1d6 Pontos de Vida no início de cada turno.", automatico: "1d6 de Vida no início de cada turno (de qualquer combatente), com card; sai quando você deixa a área ou a Poesia acaba.", manual: "" }) } });
  await condPG("condicao-poesia-ghurua-aroma", { name: "Poesia Ghurua: Aroma de Licor", img: "icons/consumables/drinks/tea-jug-gourd-brown.webp", flags: { nauren: { poesiaGhurua: "aroma" } },
    system: { negativa: "nao", duracaoRodadas: 1, efeitosPeriodicos: [{ recurso: "recursoCustom:energia", formula: "1", aumentaPorAcumulo: false, quando: "inicioTurnoQualquer" }],
      descricao: naurenMontarDescricao({ regra: `${textoPG} <b>Poesia do Aroma de Licor (N/P).</b> Alcance: Pessoal (20 m de raio). Duração: 1 rodada. Um aroma de bebida alcoólica adocicada surge na área, junto de 1d6 cabaças de bebida alcoólica, que aparecem aleatoriamente em espaços desocupados a até 4 m de você. Enquanto estiver na área, você recupera 1 Energia no início de cada turno. Além disso, sempre que gastar Pontos de Energia, recupera Pontos de Vida iguais à quantidade de Energia gasta. Ao beber uma das cabaças criadas por esta habilidade, você ativa Brinde ao Destino; para bebê-las você deve gastar 1 PdE (P/A). Caso, ao tomar de uma das cabaças, o dado de Brinde ao Destino ative uma nova Poesia Ghurua, as cabaças ainda permanecerão durante toda a cena de combate.`, automatico: "as cabaças (1d6) aparecem no mapa em casas livres a até 4 m; +1 Energia no início de cada turno (de qualquer combatente); cada Energia gasta volta como Vida (card). \"Beber cabaça\" fica no Brinde ao Destino: 1 PdE, a até 1 casa de uma cabaça. As cabaças somem quando a Poesia acaba, salvo se o Brinde de uma cabaça trouxe outra Poesia (aí ficam até o fim do combate).", manual: "" }) } });
  await condPG("condicao-poesia-ghurua-veu", { name: "Poesia Ghurua: Véu das Brumas", img: "icons/magic/air/fog-gas-smoke-swirling-gray.webp", flags: { nauren: { poesiaGhurua: "veu" } },
    system: { negativa: "nao", duracaoRodadas: 1, descricao: naurenMontarDescricao({ regra: `${textoPG} <b>Poesia do Véu das Brumas (N/P).</b> Alcance: Pessoal (20 m de raio). Duração: 1 rodada. Uma névoa de tinta surge na área, enquanto o brilho da lua envolve todos os seus ocupantes. Inimigos não podem realizar a primeira Prioridade de cada turno, e aliados recebem Facilidade em seus ataques enquanto estiverem na área.`, automatico: "área de 20 m presa ao seu token; inimigos dentro: a 1ª Prioridade que tentarem usar em cada turno se perde (card); aliados dentro: Facilidade nos ataques. Dura 1 rodada.", manual: "reações (Bloquear/Esquivar/Contra-Atacar) não são barradas automaticamente." }) } });
  await condPG("condicao-sob-veu-das-brumas-inimigo", { name: "Sob o Véu das Brumas", img: "icons/magic/air/fog-gas-smoke-swirling-gray.webp",
    system: { negativa: "sim", bloqueiaPrimeiraPrioridadeTurno: true, descricao: naurenMontarDescricao({ regra: "Origem: Poesia do Véu das Brumas (Místico). Enquanto estiver na área, você não pode realizar a primeira Prioridade de cada turno.", automatico: "a 1ª Ação que você tentar fazer numa Prioridade em cada turno não acontece e a Prioridade se perde (card); as seguintes valem.", manual: "" }) } });
  await condPG("condicao-sob-veu-das-brumas-aliado", { name: "Véu das Brumas (aliado)", img: "icons/magic/light/orb-lightbulb-gray.webp",
    system: { negativa: "nao", modificadores: [{ campo: "vantagemAtaque", valor: "vantagem" }], descricao: naurenMontarDescricao({ regra: "Origem: Poesia do Véu das Brumas (Místico). Enquanto estiver na área, você recebe Facilidade em seus ataques.", automatico: "Facilidade nos seus testes de ataque; sai quando você deixa a área ou a Poesia acaba.", manual: "" }) } });

  const brindeAoDestino = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-brinde-ao-destino", {
    name: "Brinde ao Destino", type: "habilidade", img: "icons/magic/symbols/star-rising-purple.webp",
    system: {
      rankMax: 3,
      acoes: [{
        nome: "Brinde ao Destino", categoria: "Subclasse", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", rolarBrinde: true,
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "turno",
        gastosRecurso: [{
          recurso: "recursoCustom:energia", quantidade: "-2", ativo: true, soSeAcertar: false,
          quantidadePorRank: [{ rank: 2, quantidade: "-3" }, { rank: 3, quantidade: "-4" }]
        }]
      }, {
        // Livro 0.9: Poesia do Aroma de Licor - beber uma cabaça (1 PdE, P/A) ativa o Brinde ao Destino.
        nome: "Beber cabaça (Aroma de Licor)", categoria: "Subclasse", custoEstamina: 1, alcance: "1m", modoAlvo: "nenhum", rolarBrinde: true, beberCabacaGhurua: true,
        prioridadeIndicador: "PA",
        gastosRecurso: [{
          recurso: "recursoCustom:energia", quantidade: "-2", ativo: true, soSeAcertar: false,
          quantidadePorRank: [{ rank: 2, quantidade: "-3" }, { rank: 3, quantidade: "-4" }]
        }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa, no início do seu turno. Tome esta bebida para ganhar 2 Energia (rank 1), +1 por rank (até 3). Em seguida, role 1d6: com resultado 1, receba 1 Ponto de Estresse.", automatico: "ganha a Energia do rank e o 1d6 é rolado sozinho: 1 = +1 Estresse; com Dança do Espírito Bêbado ou Inundação Espiritual, o mesmo dado decide esses efeitos.", manual: "" })
    }
  });
  const dancaDoEspiritoBebado = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-danca-do-espirito-bebado", {
    name: "Dança do Espírito Bêbado", type: "habilidade", img: "icons/consumables/drinks/wine-bottle-glass-white.webp",
    system: {
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao tirar 6 no d6 de Brinde ao Destino, receba o efeito de uma Poesia: você tem acesso às 3 Poesias Ghurua (Chuva Infinita, Aroma de Licor e Véu das Brumas), mas seus efeitos não podem ocorrer simultaneamente; escolher uma nova encerra a anterior. Para cada ponto além do 1º, reduza em 1 o limiar necessário (5+ no rank 2, 4+ no rank 3).", automatico: "no Brinde (ou ao beber uma cabaça do Aroma de Licor), com o d6 no limiar, aparece a escolha entre as 3 Poesias Ghurua; a escolhida vira uma área de 20 m em volta de você por 1 rodada, e a anterior se encerra.", manual: "" })
    }
  });
  const inundacaoEspiritual = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-inundacao-espiritual", {
    name: "Inundação Espiritual", type: "habilidade", img: "icons/magic/water/wave-water-teal.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Duração: 1 turno. Ao tirar 2 no d6 de Brinde ao Destino, a Poesia toma conta de você: você gera o dobro de Energia nesse turno.", automatico: "com 2 no d6 do Brinde: a Energia do Brinde vem em dobro e você recebe a Condição \"Inundação Espiritual\"; enquanto a tiver, toda Energia que ganhar vale o dobro.", manual: "" })
    }
  });

  return [
    {
      id: "poesia-lunar", x: 5.38, y: 1.03, largura: 7.15, altura: 5.05, nome: "Poesia Lunar", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: poesiaLunar.uuid, prerequisitos: []
    },
    {
      id: "poesia-da-espada", x: 37.5, y: 0.99, largura: 7.34, altura: 5.12, nome: "Poesia da Espada", tipo: "Habilidade Ativa",
      rankMax: 3, itemUuid: poesiaDaEspada.uuid, prerequisitos: [{ id: "poesia-lunar", linhaVisivel: false }]
    },
    {
      id: "poesia-da-chuva", x: 69.9, y: 0.96, largura: 7.25, altura: 5.15, nome: "Poesia da Chuva", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: poesiaDaChuva.uuid, prerequisitos: [{ id: "poesia-da-espada", linhaVisivel: false }]
    },
    {
      id: "esgrima-da-chuva", x: 5.38, y: 12.66, largura: 7.2, altura: 5.18, nome: "Esgrima da Chuva", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: esgrimaDaChuva.uuid, prerequisitos: []
    },
    {
      id: "postura-gruhua", x: 37.64, y: 12.63, largura: 7.1, altura: 5.02, nome: "Postura Gruhua", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: posturaGruhua.uuid, prerequisitos: [{ id: "esgrima-da-chuva", linhaVisivel: false }, { id: "poesia-da-espada", linhaVisivel: false }]
    },
    {
      id: "gruhua-senhor-das-brumas", x: 69.9, y: 12.63, largura: 7.2, altura: 4.98, nome: "Gruhua, Senhor das Brumas", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: gruhuaSenhorDasBrumas.uuid, prerequisitos: [{ id: "postura-gruhua", linhaVisivel: false }, { id: "poesia-da-chuva", linhaVisivel: false }]
    },
    {
      id: "brinde-ao-destino", x: 5.24, y: 23.66, largura: 7.34, altura: 5.08, nome: "Brinde ao Destino", tipo: "Habilidade Ativa",
      rankMax: 3, itemUuid: brindeAoDestino.uuid, prerequisitos: []
    },
    {
      id: "danca-do-espirito-bebado", x: 37.54, y: 23.76, largura: 7.29, altura: 5.12, nome: "Dança do Espírito Bêbado", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: dancaDoEspiritoBebado.uuid, prerequisitos: [{ id: "brinde-ao-destino", linhaVisivel: false }] // livro 0.9: sem a seta de Postura Gruhua
    },
    {
      id: "inundacao-espiritual", x: 69.9, y: 23.73, largura: 7.34, altura: 5.05, nome: "Inundação Espiritual", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: inundacaoEspiritual.uuid, prerequisitos: [{ id: "danca-do-espirito-bebado", linhaVisivel: false }] // livro 0.9: sem a seta de Gruhua, Senhor das Brumas
    }
  ];
}
/**
 * Semeia a Subclasse "Caligrafia" (Místico) - 9 nós, sem capstone. Marca
 * alvos com "Palavras" místicas (Condição acumulável nova), escalando
 * pra efeitos mais fortes quanto mais Palavras um alvo acumula.
 */
async function naurenSemearSubclasseMisticoCaligrafia(pack, packHabilidades, packCondicoes, uuidGolpeEspiritual, uuidCaligrafiaEterea) {
  await naurenGarantirItemNoPack(packCondicoes, "condicao-eco-do-ideograma", {
    name: "Eco do Ideograma", type: "condicao", img: "icons/magic/symbols/rune-sigil-horned-white-purple.webp",
    system: { duracaoRodadas: 1, negativa: "nao", efeitosPeriodicos: [{ recurso: "dano", formula: "0", aumentaPorAcumulo: false, porTurno: false }],
      descricao: naurenMontarDescricao({ regra: "Origem: Eco do Ideograma (Místico). O alvo sofre de novo o dano do Golpe Espiritual no início da próxima rodada.", automatico: "dano no início da próxima rodada; depois some.", manual: "" }) }
  });
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidPalavra = await buscarCondicaoUuid("condicao-palavra");
  const uuidLerdeza = await buscarCondicaoUuid("condicao-lerdeza");
  const uuidLoucura = await buscarCondicaoUuid("condicao-loucura");
  const uuidFragmentado = await buscarCondicaoUuid("condicao-fragmentado");
  const uuidMarcadoPelaEpigrafia = await buscarCondicaoUuid("condicao-marcado-pela-epigrafia");

  const tracoCelestial = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-traco-celestial", {
    name: "Traço Celestial", type: "habilidade", img: "icons/magic/symbols/runes-star-pentagon-magenta.webp",
    system: {
      // Livro 0.8: 1 uso por turno (a janela automática e as 3 Ações gastam o mesmo uso).
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "turno",
      acoes: [
        {
          nome: "Traço Celestial — Lerdeza", categoria: "Subclasse", custoEstamina: 0, alcance: "4m", modoAlvo: "selecionado", modoAlvoTravado: true,
          condicoesAplicadas: [
            { uuid: uuidPalavra, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false },
            { uuid: uuidLerdeza, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }
          ]
        },
        {
          nome: "Traço Celestial — Loucura", categoria: "Subclasse", custoEstamina: 0, alcance: "4m", modoAlvo: "selecionado", modoAlvoTravado: true,
          condicoesAplicadas: [
            { uuid: uuidPalavra, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false },
            { uuid: uuidLoucura, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }
          ]
        },
        {
          nome: "Traço Celestial — Fragmentado", categoria: "Subclasse", custoEstamina: 0, alcance: "4m", modoAlvo: "selecionado", modoAlvoTravado: true,
          condicoesAplicadas: [
            { uuid: uuidPalavra, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false },
            { uuid: uuidFragmentado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }
          ]
        }
      ],
      descricao: naurenMontarDescricao({ regra: "Passiva, use a Ação certa (escolha uma das 3) quando a situação surgir. Alcance: 4m. Duração: 1 cena. Usos: 1 por turno. Quando realiza uma ação durante uma Prioridade gerada por um aliado, pode escrever uma Palavra num alvo dentro do alcance - o alvo sofre 1 acúmulo de Lerdeza, Loucura ou Fragmentado, à sua escolha.", automatico: "quando você age numa Prioridade que um ALIADO te deu e há um alvo marcado (T) a até 4m, aparece \"Escrever uma Palavra?\" com Lerdeza, Loucura ou Fragmentado; o alvo recebe a Palavra e a Condição escolhida. As 3 Ações continuam na ficha para uso manual. Janela e Ações gastam o mesmo uso (1 por turno; volta no início de cada turno).", manual: "" })
    }
  });
  const espalharAPalavra = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-espalhar-a-palavra", {
    name: "Espalhar a Palavra", type: "habilidade", img: "icons/magic/symbols/rune-sigil-red-orange.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando um aliado atinge um ataque em um alvo durante uma Prioridade gerada por você, ele também marcará o alvo com uma Palavra. Alvos marcados com Palavras sofrem 1 acúmulo da condição Lerdeza, Loucura ou Fragmentado.", automatico: "quando um aliado acerta usando uma Prioridade que VOCÊ deu, você escolhe Lerdeza, Loucura ou Fragmentado e o alvo recebe a Palavra e a Condição (linha \"Espalhar a Palavra\" no card do aliado).", manual: "" })
    }
  });
  // Livro 0.8: exige 5 Palavras no alvo e vale 1 vez por cena POR ALVO; o dragão dá +3 PdM a você (Condição de cena).
  const uuidDragaoShirintou = (await naurenGarantirItemNoPack(packCondicoes, "condicao-dragao-de-tinta-shirintou", {
    name: "Dragão de Tinta (Shirintou)", type: "condicao", img: "icons/sundries/books/book-backed-silver-gold.webp",
    system: { duracaoModo: "cena", negativa: "nao", acumulativel: false, modificadores: [{ campo: "poderMagia", valor: "3" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Conto Antigo, Shirintou (Místico). O dragão te circunda: +3 de Poder de Magia.", automatico: "+3 Poder de Magia; sai no fim do combate.", manual: "" }) }
  })).uuid;
  const contoAntigoShirintou = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-conto-antigo-shirintou", {
    name: "Conto Antigo, Shirintou", type: "habilidade", img: "icons/sundries/books/book-backed-silver-gold.webp",
    system: {
      prioridadeIndicador: "PI",
      usaUsosPassiva: false,
      acoes: [{
        nome: "Conto Antigo, Shirintou", categoria: "Subclasse", custoEstamina: 2, alcance: "9m", modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCondicaoAlvo: true, condicaoAlvoUuid: uuidPalavra, exigirCondicaoAlvo: true, exigirCondicaoAlvoMinimo: 5, umaVezPorCenaPorAlvo: true,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "8", ativo: true }],
        danos: [{ formula: "10d10+@espirito", aplicarNoAlvo: true }],
        condicaoEmMimUuid: uuidDragaoShirintou, condicaoEmMimAcumulos: "1"
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/I). Custo: 2 Est + 8 Energias. Duração: 1 Cena. Requisito: alvo com 5 Palavras. Uso: 1 vez por cena por alvo. Invoca um dragão de tinta sombria sobre o alvo, causando 10d10 + Espírito de dano. O dragão te circunda, aumentando seu PdM em 3.", automatico: "o botão fica apagado se o alvo marcado tiver menos de 5 Palavras, e o uso é recusado se ele já recebeu o Shirintou nesta cena; ao usar, você recebe a Condição \"Dragão de Tinta (Shirintou)\" (+3 Poder de Magia até o fim do combate).", manual: "" })
    }
  });

  const ecoDoIdeograma = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-eco-do-ideograma", {
    name: "Eco do Ideograma", type: "habilidade", img: "icons/magic/nature/leaf-rune-glow-green.webp",
    system: {
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao atingir um alvo com seu 1º Golpe Espiritual numa cena de combate, ele sofre o mesmo dano novamente no início da próxima rodada (rank 1); esse dano dobra por rank (até 3).", automatico: "o 1º Golpe Espiritual que acerta no combate deixa \"Eco do Ideograma\" no alvo: ele sofre o dano de novo (× rank) no início da próxima rodada.", manual: "" })
    }
  });
  const sequenciaCaligrafica = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-sequencia-caligrafica", {
    name: "Sequência Caligráfica", type: "habilidade", img: "icons/sundries/scrolls/scroll-bound-blue-red.webp",
    system: {
      acoes: [{
        nome: "Golpe Espiritual (Sequência)", danoComoGolpeEspiritual: true, categoria: "Subclasse", custoEstamina: 0, alcance: "1m", ehAtaque: true, atributoAtaque: "poderMagia",
        modoAlvo: "selecionado", modoAlvoTravado: true, naoGeraPrioridade: true,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "1", ativo: true }],
        danos: [{ formula: "1d6+@espirito", aplicarNoAlvo: true }],
        // A Palavra vem pela regra geral (todo Golpe Espiritual que acerta, com a escolha da Condição).
        condicoesAplicadas: []
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao acertar um Golpe Espiritual, você pode gastar 1 de Energia para realizar outro Golpe Espiritual sem PdE. Este segundo Golpe Espiritual não gera Prioridade. Golpe Espiritual marca o alvo com uma Palavra.", automatico: "Ação \"Golpe Espiritual (Sequência)\": 1 Energia, sem Estamina, não gera Prioridade; o dado acompanha o rank do seu Golpe Espiritual (1d6/1d8/1d10). Com esta habilidade, TODO Golpe Espiritual que acerta marca uma Palavra e você escolhe Lerdeza, Loucura ou Fragmentado.", manual: "usar logo depois de acertar um Golpe Espiritual." })
    }
  });
  const surgirDaPalavra = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-surgir-da-palavra", {
    name: "Surgir da Palavra", type: "habilidade", img: "icons/magic/fire/dagger-rune-enchant-blue.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{ nome: "Surgir da Palavra", usaCondicaoAlvo: true, condicaoAlvoUuid: uuidPalavra, exigirCondicaoAlvo: true, trocarLugarSeAtacou: true, categoria: "Subclasse", custoEstamina: 0, alcance: "campo de visão", modoAlvo: "selecionado", modoAlvoTravado: true, usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "1", moverTeleporte: true, moverPertoDoAlvo: true, moverMomento: "depois", custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "2", ativo: true }] }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/A). Custo: 2 de Energia. Teleporte-se para um espaço desocupado a até 1m de um alvo marcado por uma Palavra. Se já atacou neste turno, pode em vez disso trocar de lugar com o alvo.", automatico: "exige Palavra no alvo (sem ela, avisa e não gasta nada); aparece \"Trocar de lugar (já ataquei)\" ou \"Teleportar para perto\"; teleportando, clique numa casa livre a até 1m do alvo.", manual: "" })
    }
  });


  const epigrafiaDaMorte = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-epigrafia-da-morte", {
    name: "Epigrafia da Morte", type: "habilidade", img: "icons/magic/death/skeleton-bird-skull-gray.webp",
    system: {
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Epigrafia da Morte", categoria: "Subclasse", custoEstamina: 1, alcance: "12m", modoAlvo: "selecionado", modoAlvoTravado: true,
        usaEscolhaDeRecurso: true, escolhaDeRecursoTipo: "recursoCustom:energia", escolhaDeRecursoMinimo: 1,
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "@quantidadeEscolhida", ativo: true }],
        condicoesAplicadas: [{ uuid: uuidMarcadoPelaEpigrafia, acumulos: 1, acumulosPorEscolhida: true, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/I). Alcance: 12m. Custo: 1 Estamina + X Pontos de Energia. Duração: 1 cena. Marca um alvo visível com a Epigrafia da Morte: se a Vida dele cair abaixo de 5 × a Energia gasta, ele morre.", automatico: "escolha quanto de Energia gastar; o alvo recebe \"Marcado pela Epigrafia\" com esse número de acúmulos; quando a Vida dele cair abaixo de 5 × acúmulos (sem chegar a 0), ele morre na hora, com card.", manual: "" })
    }
  });
  const movimentoDoEscritor = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-movimento-do-escritor", {
    name: "Movimento do Escritor", type: "habilidade", img: "icons/commodities/materials/feather-black-blue.webp",
    system: {
      prioridadeIndicador: "PI",
      usaUsos: false,
      acoes: [{ nome: "Movimento do Escritor", categoria: "Subclasse", custoEstamina: 2, alcance: "4m", usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "rodada", modoAlvo: "selecionado", modoAlvoTravado: true, custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "4", ativo: true }] }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/I). Alcance: 4m. Custo: 2 PdE + 4 de Energia. Usos: 1 vez por rodada. \"O alvo realiza 2 ações determinadas por você, a menos que receba 1 Ponto de Estresse. Caso morra durante o efeito, seu corpo realiza outras 2 ações determinadas por você, sem custos\" - o Mestre narra as ações.", automatico: "cobra o custo e marca o alvo no card.", manual: "Narre e execute manualmente." })
    }
  });

  return [
    {
      id: "traco-celestial", x: 5.24, y: 34.5, largura: 7.25, altura: 5.12, nome: "Traço Celestial", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: tracoCelestial.uuid, prerequisitos: []
    },
    {
      id: "espalhar-a-palavra", x: 37.59, y: 34.63, largura: 7.15, altura: 5.05, nome: "Espalhar a Palavra", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: espalharAPalavra.uuid, prerequisitos: [{ id: "traco-celestial", linhaVisivel: false }]
    },
    {
      id: "conto-antigo-shirintou", x: 70.04, y: 35.0, largura: 6.96, altura: 4.88, nome: "Conto Antigo, Shirintou", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: contoAntigoShirintou.uuid, prerequisitos: [{ id: "espalhar-a-palavra", linhaVisivel: false }]
    },
    {
      id: "eco-do-ideograma", x: 5.43, y: 45.46, largura: 7.01, altura: 5.12, nome: "Eco do Ideograma", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: ecoDoIdeograma.uuid, prerequisitos: []
    },
    {
      id: "sequencia-caligrafica", x: 37.78, y: 45.42, largura: 7.15, altura: 5.18, nome: "Sequência Caligráfica", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: sequenciaCaligrafica.uuid, prerequisitos: [{ id: "eco-do-ideograma", linhaVisivel: false }, { id: "espalhar-a-palavra", linhaVisivel: false }]
    },
    {
      id: "surgir-da-palavra", x: 70.04, y: 45.46, largura: 7.06, altura: 5.18, nome: "Surgir da Palavra", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: surgirDaPalavra.uuid, prerequisitos: [{ id: "sequencia-caligrafica", linhaVisivel: false }, { id: "conto-antigo-shirintou", linhaVisivel: false }]
    },
    {
      id: "apoteose", x: 5.19, y: 56.79, largura: 7.34, altura: 5.15, nome: "Apoteose", tipo: "Habilidade Passiva",
      // Livro 0.8: /3 - Caligrafia Etérea custa 1 PdE (rank 1), −1 por ponto além do 1º (0 no rank 2 e 3). Vale para as 4 Ações.
      rankMax: 3, apenasUpgrade: true, itemUuid: uuidCaligrafiaEterea,
      modificadores: [0, 1, 2, 3].map(k => ({ itemAlvoUuid: uuidCaligrafiaEterea, campo: `acoes.${k}.custoEstamina`, modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }, { rank: 2, valor: "0" }, { rank: 3, valor: "0" }] })),
      prerequisitos: []
    },
    {
      id: "epigrafia-da-morte", x: 37.78, y: 56.92, largura: 6.91, altura: 4.85, nome: "Epigrafia da Morte", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: epigrafiaDaMorte.uuid, prerequisitos: [{ id: "apoteose", linhaVisivel: false }, { id: "sequencia-caligrafica", linhaVisivel: false }]
    },
    {
      id: "movimento-do-escritor", x: 70.04, y: 56.82, largura: 7.1, altura: 5.02, nome: "Movimento do Escritor", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: movimentoDoEscritor.uuid, prerequisitos: [{ id: "epigrafia-da-morte", linhaVisivel: false }, { id: "surgir-da-palavra", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Pintura" (Místico) - 9 nós, sem capstone. O núcleo
 * mecânico real (Pintura da Harmonia + Epifania Colorida) usa a Condição
 * "Ponto de Pintura" construída especificamente pra isso - acumula em
 * quem usa Canalizar Espírito (você) OU em quem é curado por Restauração
 * Interior (um aliado), então precisava ser Condição, não recursoCustom
 * (que só serve pra "quem disparou o gatilho").
 */
async function naurenSemearSubclasseMisticoPintura(pack, packHabilidades, packCondicoes, uuidCanalizarEspirito, uuidRestauracaoInterior) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidPontoDePintura = await buscarCondicaoUuid("condicao-ponto-de-pintura");
  // Cores da Pintura: cada uma é uma Condição própria que acumula; o bônus é por acúmulo.
  for (const [, cor] of Object.entries(NAUREN_CORES_PINTURA)) {
    if (!cor.seed) continue;
    await naurenGarantirItemNoPack(packCondicoes, cor.seed, {
      name: cor.nomeCondicao, type: "condicao", img: cor.img,
      system: { acumulativel: true, acumulosMax: 99, duracaoModo: "cena", negativa: "nao", modificadores: cor.modificadores,
        descricao: naurenMontarDescricao({ regra: `Origem: Pintura (Místico). ${cor.texto} por Ponto de Pintura desta cor. Dura a cena.`, automatico: "o bônus soma por acúmulo; cada cor tem a sua própria Condição.", manual: "" }) }
    });
  }
  // Arte Divina: a próxima habilidade ativa ou ataque especial do Místico causa dano máximo.
  const uuidArteDivina = (await naurenGarantirItemNoPack(packCondicoes, "condicao-arte-divina", {
    name: "Arte Divina (dano máximo)", type: "condicao", img: "icons/magic/holy/chalice-glowing-gold-water.webp",
    system: { duracaoModo: "cena", negativa: "nao", usaProximaAcao: true, proximaAcaoDanoMaximo: true, proximaAcaoConsumir: 1, proximaAcaoTipoItem: "habilidade", proximaAcaoSoComDano: true,
      descricao: naurenMontarDescricao({ regra: "Origem: Arte Divina (Místico). Sua próxima Habilidade ativa ou Ataque Especial causa dano máximo. Dura a cena ou até ser usada.", automatico: "a próxima Habilidade sua que cause dano sai com o dano no máximo e gasta esta Condição; ataques básicos e pesados com a arma não a gastam.", manual: "" }) }
  })).uuid;

  const pinturaDaHarmonia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-pintura-da-harmonia", {
    name: "Pintura da Harmonia", type: "habilidade", img: "icons/tools/hand/brush-paint-pink.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "useiHabilidade", itemUsadoUuid: uuidCanalizarEspirito, recurso: `condicaoEmMim:${uuidPontoDePintura}`, quantidade: "1" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Duração: 1 cena. Ao usar Canalizar o Espírito, você ganha 1 Ponto de Pintura. O efeito de acordo com a cor (Vermelho: +1 PdA/PdM - Azul: +2 Espírito).", automatico: "ao usar Canalizar, você ganha 1 Ponto de Pintura e escolhe a cor: Vermelho (+1 Poder de Ataque), Vermelho (+1 Poder de Magia) ou Azul (+2 Espírito). Cada cor é uma Condição própria que soma os seus acúmulos (ex.: 2 Vermelho + 1 Azul = +2 PdA e +2 Espírito). Dura a cena.", manual: "" })
    }
  });
  const estrelaDoArcoIris = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-estrela-do-arco-iris", {
    name: "Estrela do Arco Íris, Otaki", type: "habilidade", img: "icons/magic/air/weather-clouds-rainbow.webp",
    system: {
      acoes: [{
        nome: "Dragão de Tinta", categoria: "Subclasse", custoEstamina: 0, alcance: "2m",
        usaTemplate: true, templateTipo: "ray", templateTamanho: 2, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true, modoAlvoTravado: true,
        danos: [{ formula: "(@poderMagia)d6", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva, use a Ação quando alguém chegar a 5 Pontos de Pintura. Duração: 1 rodada. Quando você ou um aliado chega a 5 Pontos de Pintura, um dragão de tinta percorre uma linha de 2m até o alvo, causando PdM em d6s de dano em inimigos na área. ", automatico: "quando você ou um aliado chega a 5 Pontos de Pintura, sai um card e aparece \"Usar o Dragão de Tinta agora?\"; aceitando, coloque a linha de 2m até o alvo: o dano é PdM d6, só nos inimigos da linha.", manual: "\"passa a acompanhá-lo\" é narrativo." })
    }
  });

  const tracoDaAquarela = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-traco-da-aquarela", {
    name: "Traço da Aquarela", type: "habilidade", img: "icons/magic/water/barrier-ice-crystal-wall-faceted-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Duração: 1 cena. Ao se mover, desenhe uma linha de 1m de largura e comprimento igual ao seu movimento. Você e aliados que terminarem 1 turno sobre ela recebem 1 Ponto de Pintura, com efeito conforme a cor (Verde: +1 Vida Máxima por Nível - Laranja: +1 Limiar de Acerto Crítico).", automatico: "em combate, cada movimento seu deixa uma linha de 1m no mapa pelo caminho; quem é do seu lado e termina o turno sobre uma linha recebe 1 Ponto de Pintura (card no chat); as linhas somem no fim do combate. Na hora, quem ganhou o ponto escolhe a cor: Verde (+1 Vida Máxima por Nível) ou Laranja (crítico 1 mais fácil); cada cor soma os seus acúmulos.", manual: "" })
    }
  });
  const pinturaDaAlegria = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-pintura-da-alegria", {
    name: "Pintura da Alegria", type: "habilidade", img: "icons/magic/light/beam-deflect-path-yellow.webp",
    system: {
      prioridadeIndicador: "PA",
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      acoes: [{
        nome: "Pintura da Alegria", categoria: "Subclasse", custoEstamina: 3, alcance: "3m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 2, modoAlvo: "nenhum", usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0", templatePersistenteDisposicao: "aliados", templatePersistenteCargasEstamina: "@quantidadeEscolhida",
        usaEscolhaDeRecurso: true, escolhaDeRecursoTipo: "recursoCustom:energia", escolhaDeRecursoMinimo: 1, custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "@quantidadeEscolhida", ativo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa (P/A). Alcance: 3m. Efeito: raio de 2m. Custos: 3 PdE + X Pontos de Energia. Duração: 1 cena ou até acabar as cargas. Usos: 1 por cena. Cria uma pintura com X cargas, onde X é a Energia gasta ao criá-la. Aliados na área podem usar as cargas no lugar de PdE.", automatico: "a área fica no mapa com X cargas; quando um aliado dentro dela vai pagar Estamina, aparece “Usar cargas da Pintura da Alegria?” com quantas usar; o card mostra quantas usou e quantas restam; a área some quando as cargas acabam ou no fim do combate.", manual: "" })
    }
  });
  const arteDivina = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-arte-divina", {
    name: "Arte Divina", type: "habilidade", img: "icons/magic/holy/chalice-glowing-gold-water.webp",
    system: {
      acoes: [{
        nome: "Arte Divina", categoria: "Subclasse", custoEstamina: 2, alcance: "4m", modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCondicaoAlvo: true, condicaoAlvoUuid: uuidPontoDePintura, exigirCondicaoAlvo: true, exigirCondicaoAlvoMinimo: 3,
        condicaoEmMimUuid: uuidArteDivina, condicaoEmMimAcumulos: "1",
        custosRecursoProprio: [{ recurso: "recursoCustom:energia", quantidade: "4", ativo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa. Alcance: 4m. Custos: 2 PdE + 4 Pontos de Energia. Duração: 1 cena ou até usada. Pinta um símbolo num alvo. Caso ele possua 3+ Pontos de Pintura, sua próxima Habilidade ativa ou Ataque Especial causa dano máximo.", automatico: "marque o alvo: sem 3 Pontos de Pintura nele, a Ação avisa e não gasta nada; com 3 ou mais, você recebe \"Arte Divina (dano máximo)\", e a sua próxima Ação com dano sai no máximo (linha no card).", manual: "" })
    }
  });

  const tintaEnergetica = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-tinta-energetica", {
    name: "Tinta Energética", type: "habilidade", img: "icons/consumables/potions/potion-vial-corked-labeled-purple.webp",
    system: {
      rankMax: 3, usaGatilhos: true, usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      gatilhos: [{ evento: "inicioCombate", recurso: "recursoCustom:energia", quantidade: "@herancasDeCor+max(@rank,1)-1" }], // rank 0 conta como 1
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao iniciar uma cena de combate, ganhe 1 Energia para cada Herança de Cor que possua (rank 1), +1 Energia adicional por rank (até 3).", automatico: "no início do combate: Energia = suas Heranças de Cor + (rank − 1).", manual: "" })
    }
  });
  const conexaoComAArte = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-conexao-com-a-arte", {
    name: "Conexão com a Arte", type: "habilidade", img: "icons/tools/hand/paint-palette.webp",
    system: {
      acoes: [{ nome: "Conectar", categoria: "Subclasse", custoEstamina: 0, alcance: "campo de visão", modoAlvo: "selecionado", usaDobrarHeranca: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Dobre o efeito de uma Herança das Cores (Pigmento) de um personagem (rank 1), afetando +1 personagem adicional por rank (até 3).", automatico: "Ação \"Conectar\": marque o personagem e escolha uma Herança dele; os bônus dela passam a contar em dobro (\"×2\" no detalhamento da ficha).", manual: "respeitar o número de personagens pelo rank." })
    }
  });
  const colorir = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-mistico-colorir", {
    name: "Colorir!", type: "habilidade", img: "icons/commodities/materials/bowl-powder-grey.webp",
    system: {
      acoes: [{ nome: "Colorir", categoria: "Subclasse", custoEstamina: 0, alcance: "campo de visão", modoAlvo: "selecionado", usaConcederHeranca: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Você e até 3 aliados obtêm permanentemente 1 nova Herança de Cor que ainda não possuam (rank 1), +1 Herança adicional por rank (até 3).", automatico: "Ação \"Colorir\": marque o aliado (ou nenhum, para você) e escolha uma Herança de Cor que ele não tenha; ela entra na ficha dele.", manual: "respeitar o limite de personagens e de Heranças pelo rank." })
    }
  });

  return [
    {
      id: "pintura-da-harmonia", x: 5.24, y: 67.96, largura: 7.25, altura: 5.12, nome: "Pintura da Harmonia", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: pinturaDaHarmonia.uuid, prerequisitos: []
    },
    {
      id: "epifania-colorida", x: 37.59, y: 68.03, largura: 7.15, altura: 5.15, nome: "Epifania Colorida", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidRestauracaoInterior,
      modificadores: [{ itemAlvoUuid: uuidRestauracaoInterior, campo: "acoes.0.condicoesAplicadas.0.ativo", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] }],
      prerequisitos: [{ id: "pintura-da-harmonia", linhaVisivel: false }]
    },
    {
      id: "estrela-do-arco-iris", x: 69.94, y: 68.06, largura: 7.06, altura: 5.05, nome: "Estrela do Arco Íris, Otaki", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: estrelaDoArcoIris.uuid, prerequisitos: [{ id: "epifania-colorida", linhaVisivel: false }]
    },
    {
      id: "traco-da-aquarela", x: 5.09, y: 79.56, largura: 7.15, altura: 5.12, nome: "Traço da Aquarela", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: tracoDaAquarela.uuid, prerequisitos: []
    },
    {
      id: "pintura-da-alegria", x: 37.69, y: 79.56, largura: 7.15, altura: 5.08, nome: "Pintura da Alegria", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: pinturaDaAlegria.uuid, prerequisitos: [{ id: "traco-da-aquarela", linhaVisivel: false }, { id: "epifania-colorida", linhaVisivel: false }]
    },
    {
      id: "arte-divina", x: 69.99, y: 79.46, largura: 7.1, altura: 5.12, nome: "Arte Divina", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: arteDivina.uuid, prerequisitos: [{ id: "pintura-da-alegria", linhaVisivel: false }, { id: "estrela-do-arco-iris", linhaVisivel: false }]
    },
    {
      id: "tinta-energetica", x: 5.28, y: 91.14, largura: 7.15, altura: 5.12, nome: "Tinta Energética", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: tintaEnergetica.uuid, prerequisitos: []
    },
    {
      id: "conexao-com-a-arte", x: 37.69, y: 91.07, largura: 7.1, altura: 5.12, nome: "Conexão com a Arte", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: conexaoComAArte.uuid, prerequisitos: [{ id: "tinta-energetica", linhaVisivel: false }, { id: "pintura-da-alegria", linhaVisivel: false }]
    },
    {
      id: "colorir", x: 69.94, y: 90.97, largura: 7.15, altura: 5.08, nome: "Colorir!", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: colorir.uuid, prerequisitos: [{ id: "conexao-com-a-arte", linhaVisivel: false }, { id: "arte-divina", linhaVisivel: false }]
    }
  ];
}
/**
 * Junta as 3 Subclasses do Místico (Poesia, Caligrafia, Pintura) NUM
 * ÚNICO item, mesmo padrão das outras classes.
 */
async function naurenSemearSubclasseMistico(pack, packHabilidades, packCondicoes, h) {
  const nosPoesia = await naurenSemearSubclasseMisticoPoesia(pack, packHabilidades, packCondicoes);
  const nosCaligrafia = await naurenSemearSubclasseMisticoCaligrafia(pack, packHabilidades, packCondicoes, h.golpeEspiritual, h.caligrafiaEterea);
  const nosPintura = await naurenSemearSubclasseMisticoPintura(pack, packHabilidades, packCondicoes, h.canalizarEspirito, h.restauracaoInterior);

  await naurenGarantirItemNoPack(pack, "subclasse-mistico", {
    name: "Místico — Subclasses", type: "subclasse", img: "icons/tools/hand/brush-paint-brown-tan.webp",
    system: {
      identifier: "mistico-subclasses", classeIdentifier: "mistico",
      descricao: "<p>As 3 vias do Místico, sobre a mesma árvore: <b>Poesia</b> (topo) - versos que ressoam com aliados, buffs de Prioridade e um mini-jogo de risco com dados. <b>Caligrafia</b> (meio) - marca alvos com Palavras místicas, escalando pra efeitos mais fortes. <b>Pintura</b> (base) - o núcleo mecânico usa \"Ponto de Pintura\", uma Condição acumulável ligada à sua Herança de Cor.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("mistico"), zoomFundo: 100,
      nos: [...nosPoesia, ...nosCaligrafia, ...nosPintura]
    }
  });
}
/**
 * Semeia a Subclasse "Agraciado" (Sacerdote) - 9 nós, sem capstone.
 * Serenidade e graça: cura amplificada, proteção que redireciona dano,
 * e uma relação especial com os Dados de Destino.
 */
async function naurenSemearSubclasseSacerdoteAgraciado(pack, packHabilidades, packCondicoes, uuidSanatio) {
  const uuidSobCosturarAVida = (await naurenGarantirItemNoPack(packCondicoes, "condicao-sob-costurar-a-vida", {
    name: "Sob Costurar a Vida", type: "condicao", img: "icons/magic/life/heart-hand-gold-green.webp",
    system: {
      duracaoRodadas: 0, duracaoModo: "cena", negativa: "nao", salvaguardaVida: true,
      descricao: naurenMontarDescricao({ regra: "Origem: Costurar a Vida (Sacerdote, Agraciado). A primeira vez que chegar a 0 de Vida nesta cena de combate, fica com 1.", automatico: "ao chegar a 0, a Vida fica em 1, a marca sai e um card avisa; some no fim do combate.", manual: "" })
    }
  })).uuid;

  // Nó 1 - "Toque da Graça" (bônus fixo de cura, escala com o rank deste
  // nó) - via Efeito Vinculado em "curaBonus" (soma em QUALQUER cura sua,
  // não só Sanatio especificamente - equivalente na prática, já que
  // Sanatio costuma ser sua única magia de cura nesse ponto da árvore).
  const toqueDaGracaBonus = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-toque-da-graca-bonus", {
    name: "Toque da Graça", type: "habilidade", img: "icons/magic/light/projectiles-trio-pink.webp",
    system: {
      rankMax: 3, efeitosVinculados: [],
      descricao: naurenMontarDescricao({ regra: "Passiva. Aumenta em 2 a cura da Palavra de Destino: Sanatio. Para cada ponto além do 1º, aumente em 2 essa cura (rank 2: +4, rank 3: +6).", automatico: "o bônus entra na fórmula da Sanatio (e em tudo que usa o efeito dela: Orbe de Luz, Banhar-se em Graças); o card mostra \"Ajustado por Toque da Graça\".", manual: "" })
    }
  });

  // Nó 2 - "Círculo da Graça" (não é um 2º "Toque da Graça" - nome
  // corrigido após conferência direta com a imagem original) - aumenta o
  // DADO de cura de Sanatio, d6→d8→d10→d12 - upgrade DIRETO em Sanatio via
  // apenasUpgrade + campoCustomizado + valorCustomizadoPorRank (mecanismo
  // estendido nesta sessão pra suportar um valor DIFERENTE por rank do
  // NÓ, não só um valor fixo) - os 3 ranks agora ficam automatizados de
  // verdade. Ressalva real que continua existindo: a fórmula de Sanatio
  // TAMBÉM escala sozinha por NÍVEL (rank dela própria, ver Sanatio na
  // classe base) - as duas escalas (nível E rank deste nó) não se
  // combinam automaticamente, esta aqui sempre SOBRESCREVE com o valor do
  // rank atual do nó. Na prática isso só gera problema se o personagem
  // estiver MUITO mais alto de nível (Sanatio rank 4, nível 14+, dado
  // d10) do que investido neste nó específico (rank 1, dado d8) - confira
  // manualmente se o dado final não deveria ser mais alto nesse cenário
  // específico.

  // Nó 4 - "Símbolo Sagrado" (faltando na primeira reconstrução - eu
  // tinha confundido esta card com um suposto 3º "Toque da Graça", quando
  // na verdade é uma habilidade totalmente separada).
  const simboloSagrado = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-simbolo-sagrado", {
    name: "Símbolo Sagrado", type: "habilidade", img: "icons/magic/light/projectile-beams-salvo-yellow.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Quando você conjura Palavra de Destino: Sanatio usando penitência, pode remover 1 acúmulo de uma Condição extra ou 1 ponto de Estresse extra.", automatico: "na Sanatio com penitência, depois da remoção normal, o alvo recebe mais uma escolha de Condição ou Estresse para remover.", manual: "" })
    }
  });

  const costurarAVida = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-costurar-a-vida", {
    name: "Costurar a Vida", type: "habilidade", img: "icons/magic/life/heart-cross-purple-orange.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Duração: cena de combate. Usos: 1 por aliado. Quando sua Palavra de Destino: Sanatio realizar uma cura excedente num aliado (curar além do máximo dele), esse aliado fica marcado por Costurar a Vida: a primeira vez que chegar a 0 de Vida na cena, fica com 1.", automatico: "a Sanatio que cura além do máximo aplica \"Sob Costurar a Vida\" no aliado (o card mostra quanto excedeu), uma vez por aliado em cada combate; a marca segura a Vida em 1 sozinha.", manual: "" })
    }
  });

  const esferaPrismatica = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-esfera-prismatica", {
    name: "Esfera Prismática", type: "habilidade", img: "icons/magic/light/orb-hand-green.webp",
    system: {
      prioridadeIndicador: "PA",
      usaUsosPassiva: false,
      acoes: [{
        nome: "Esfera Prismática", categoria: "Subclasse", custoEstamina: 2, alcance: "pessoal", modoAlvo: "nenhum",
        gastosRecurso: [{ recurso: "destino", quantidade: "1", ativo: true, soSeAcertar: false }],
        usaEntidade: true, entidadeNome: "Orbe de Luz", entidadeCargas: "3", entidadeMaximo: "1",
        entidadeInteracaoCusto: "1", entidadeInteracaoCura: "item:habilidade-sacerdote-sanatio#curas.0"
      }],
      descricao: naurenMontarDescricao({ regra: "Custo: 2 Estamina + 1 Dado de Destino. Cria um orbe de luz num espaço desocupado; 1 orbe ativo por vez. Aliados que tocarem o orbe gastam 1 Estamina e recebem o efeito de Palavra de Destino: Sanatio. O orbe tem 3 cargas e some ao esgotar.", automatico: "o orbe vira um token no mapa (você escolhe onde); aliados interagem dando target (T) nele e confirmando; cada toque cobra 1 Estamina, cura o mesmo que a sua Sanatio (com Toque da Graça e Círculo da Graça) e gasta 1 carga; criar outro orbe remove o anterior; com Erradiar Luz Sagrada, ao esgotar cura aliados a até 9m.", manual: "" })
    }
  });
  const erradiarLuzSagrada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-erradiar-luz-sagrada", {
    name: "Erradiar Luz Sagrada", type: "habilidade", img: "icons/magic/light/explosion-star-large-pink.webp",
    system: {
      rankMax: 3, acoes: [],
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando a Esfera Prismática chega ao fim (0 cargas), ela explode curando aliados a até 9m em 10 pontos de Vida. Para cada ponto além do 1º, aumente em 5 essa cura (rank 2: 15, rank 3: 20). Não gera Prioridade.", automatico: "quando o Orbe de Luz gasta a última carga, os aliados a até 9m dele são curados sozinhos (o card lista quem).", manual: "" })
    }
  });

  const guiarODestino = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-guiar-o-destino", {
    name: "Guiar o Destino", type: "habilidade", img: "icons/magic/light/explosion-star-blue-yellow.webp",
    system: {
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Quando você ou um aliado rerolar um teste usando 1 Dado de Destino, resultados inferiores a 9 (o 1 não incluso) são considerados 9 (rank 1). Para cada ponto além do 1º, aumente esse valor em 1, até 11 (rank 2: mínimo 10; rank 3: mínimo 11).", automatico: "na rerolagem com Dado de Destino (a janela que aparece depois do d20), o novo resultado abaixo do mínimo vira o mínimo, para você e para os aliados na cena; a janela avisa o piso e o card mostra \"(Guiar o Destino: 4 vira 9)\".", manual: "" })
    }
  });
  const uuidPrismaAliado = (await naurenGarantirItemNoPack(packCondicoes, "condicao-manutencao-do-prisma-aliado", {
    name: "Manutenção do Prisma: +1 de Destino", type: "condicao", img: "icons/weapons/daggers/dagger-ritual-crooked-crystal.webp",
    system: { duracaoRodadas: 0, negativa: "nao", modificadores: [{ campo: "destino", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Manutenção do Prisma (Sacerdote). +1 no atributo de Destino.", automatico: "fica até o Sacerdote escolher outro aliado.", manual: "" }) }
  })).uuid;
  const manutencaoDoPrisma = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-manutencao-do-prisma", {
    name: "Manutenção do Prisma", type: "habilidade", img: "icons/weapons/daggers/dagger-ritual-crooked-crystal.webp",
    system: {
      acoes: [{ nome: "Escolher o aliado do Prisma", categoria: "Subclasse", custoEstamina: 0, alcance: "visão", modoAlvo: "selecionado", modoAlvoTravado: true, prioridadeIndicador: "NP",
        condicoesAplicadas: [{ uuid: uuidPrismaAliado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }],
      usaGatilhos: true,
      gatilhos: [{ evento: "aliadoGastouDadoDeDestino", recurso: "mana", recursoAlternativo: "dadosDestino", quantidade: "1" }],
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "destino", valor: "1" }] }],
      descricao: naurenMontarDescricao({ regra: "Sempre que um aliado usa um Dado de Destino, você recupera 1 de Mana ou 1 Dado de Destino, à sua escolha. Você e um aliado aumentam seu atributo de Destino em 1.", automatico: "quando um aliado gasta Dado de Destino, aparece a escolha entre 1 de Mana e 1 Dado de Destino; +1 de Destino em você; a Ação \"Escolher o aliado do Prisma\" dá +1 de Destino ao aliado marcado (troca o anterior).", manual: "" })
    }
  });
  const caridade = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-caridade", {
    name: "Caridade", type: "habilidade", img: "icons/magic/light/projectiles-pink-purple.webp",
    system: {
      reacaoPreAtaque: "dificuldade", reacaoAlcance: "", reacaoQuem: "euOuAliado",
      reacaoCustoRecurso: "dadosDestino", reacaoCustoQuantidade: "1",
      acoes: [{ nome: "Caridade — Impor Dificuldade", categoria: "Subclasse", alcance: "ilimitado", modoAlvo: "nenhum", gastosRecurso: [{ recurso: "destino", quantidade: "1", ativo: true, soSeAcertar: false }] }],
      descricao: naurenMontarDescricao({ regra: "Ativa, use a Ação quando um inimigo atacar você ou um aliado.", automatico: "quando um inimigo ataca você ou um aliado, antes da rolagem aparece \"Caridade: impor Dificuldade (custa 1 Dado de Destino)?\"; aceitando, o ataque dele sai com Dificuldade e o Dado é gasto.", manual: "" })
    }
  });

  return [
    {
      id: "toque-da-graca-bonus", x: 5.23, y: 1.05, largura: 7.28, altura: 5.02, nome: "Toque da Graça", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: toqueDaGracaBonus.uuid, prerequisitos: [],
      modificadores: [{ itemAlvoUuid: uuidSanatio, campo: "acoes.0.curas.0.formula", modo: "somar", valorPorRank: [{ rank: 1, valor: "2" }, { rank: 2, valor: "4" }, { rank: 3, valor: "6" }] }]
    },
    {
      id: "circulo-da-graca", x: 37.63, y: 1.09, largura: 7.20, altura: 4.98, nome: "Círculo da Graça", tipo: "Habilidade Passiva",
      rankMax: 3, apenasUpgrade: true, itemUuid: uuidSanatio,
      modificadores: [{ itemAlvoUuid: uuidSanatio, campo: "acoes.0.curas.0.formula", modo: "subirDado", valorPorRank: [
        { rank: 1, valor: "1" },
        { rank: 2, valor: "2" },
        { rank: 3, valor: "3" }
      ] }, { itemAlvoUuid: uuidSanatio, campo: "acoes.0.penitenciaBonusCuraDado", modo: "subirDado", valorPorRank: [
        { rank: 1, valor: "1" },
        { rank: 2, valor: "2" },
        { rank: 3, valor: "3" }
      ] }],
      prerequisitos: [{ id: "toque-da-graca-bonus", linhaVisivel: false }]
    },
    {
      id: "costurar-a-vida", x: 69.92, y: 1.07, largura: 7.07, altura: 5.07, nome: "Costurar a Vida", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: costurarAVida.uuid, prerequisitos: [{ id: "circulo-da-graca", linhaVisivel: false }],
      modificadores: [{ itemAlvoUuid: uuidSanatio, campo: "acoes.0.curaExcedenteCondicaoUuid", modo: "substituir", valorPorRank: [{ rank: 1, valor: uuidSobCosturarAVida }] }]
    },
    {
      id: "simbolo-sagrado", x: 5.27, y: 12.70, largura: 7.05, altura: 4.93, nome: "Símbolo Sagrado", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: simboloSagrado.uuid, prerequisitos: [],
      modificadores: [{ itemAlvoUuid: uuidSanatio, campo: "acoes.0.penitenciaRemocoesExtras", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1" }] }]
    },
    {
      id: "esfera-prismatica", x: 37.54, y: 12.66, largura: 7.24, altura: 5.02, nome: "Esfera Prismática", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: esferaPrismatica.uuid, prerequisitos: [{ id: "circulo-da-graca", linhaVisivel: false }, { id: "simbolo-sagrado", linhaVisivel: false }]
    },
    {
      id: "erradiar-luz-sagrada", x: 69.95, y: 12.69, largura: 7.16, altura: 4.99, nome: "Erradiar Luz Sagrada", tipo: "Habilidade Passiva",
      // Fase 6 (O): quando o Orbe de Luz esgota, cura 10/15/20 em 9m.
      modificadores: [
        { itemAlvoUuid: esferaPrismatica.uuid, campo: "acoes.0.entidadeAoEsgotarCura", modo: "substituir", valorPorRank: [{ rank: 1, valor: "10" }, { rank: 2, valor: "15" }, { rank: 3, valor: "20" }] },
        { itemAlvoUuid: esferaPrismatica.uuid, campo: "acoes.0.entidadeAoEsgotarRaio", modo: "substituir", valorPorRank: [{ rank: 1, valor: "9" }] }
      ],
      rankMax: 3, itemUuid: erradiarLuzSagrada.uuid, prerequisitos: [{ id: "esfera-prismatica", linhaVisivel: false }] // livro 0.9: sem a seta de Costurar a Vida
    },
    {
      id: "guiar-o-destino", x: 5.21, y: 23.74, largura: 7.12, altura: 5.02, nome: "Guiar o Destino", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: guiarODestino.uuid, prerequisitos: []
    },
    {
      id: "manutencao-do-prisma", x: 37.61, y: 23.73, largura: 6.90, altura: 5.03, nome: "Manutenção do Prisma", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: manutencaoDoPrisma.uuid, prerequisitos: [{ id: "guiar-o-destino", linhaVisivel: false }]
    },
    {
      id: "caridade", x: 69.85, y: 23.71, largura: 7.17, altura: 5.17, nome: "Caridade", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: caridade.uuid, prerequisitos: [{ id: "manutencao-do-prisma", linhaVisivel: false }, { id: "erradiar-luz-sagrada", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Agraciado" (Sacerdote) - 9 nós, grade 3x3 completa
 * (a reconstrução anterior tinha ficado com 8, faltando "Símbolo
 * Sagrado" por engano de leitura da imagem original). Serenidade e
 * graça: cura amplificada em múltiplas camadas, e uma relação especial
 * árvore atual - REMOVIDO nesta reconstrução). Serenidade e graça: cura
 * amplificada em múltiplas camadas, e uma relação especial com os Dados
 * de Destino.
 */
async function naurenSemearSubclasseSacerdotePenitente(pack, packHabilidades, packCondicoes, uuidCondemnatio, uuidFortitudoMagia = "", uuidSanatio = "") {
  const uuidEscriturasAtivas = (await naurenGarantirItemNoPack(packCondicoes, "condicao-escrituras-sagradas", {
    name: "Escrituras Sagradas (ativa)", type: "condicao", img: "icons/magic/light/beam-horizon-strike-yellow.webp",
    system: {
      duracaoRodadas: 1, duracaoModo: "rodadas",
      pagarCustoCom: [{ custo: "mana", recurso: "vida", tipoItem: "magia", multiplicador: "1" }],
      descricao: naurenMontarDescricao({
        regra: "Origem: Escrituras Sagradas. Durante 1 rodada, suas magias não custam Mana; em vez disso, custam Pontos de Vida.",
        automatico: "o custo de Mana das magias é descontado da Vida (o card mostra \"Custo pago com Vida\"); dura 1 rodada.", manual: ""
      })
    }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidAmedrontado = await buscarCondicaoUuid("condicao-amedrontado");
  const uuidVontadeFortalecida = (await naurenGarantirItemNoPack(packCondicoes, "condicao-vontade-fortalecida", {
    name: "Vontade Fortalecida", type: "condicao", img: "icons/magic/light/projectile-flare-blue.webp",
    system: {
      duracaoModo: "cena",
      acumulativel: true, acumulosMax: 99,
      modificadores: [{ campo: "poderMagia", valor: "1" }], negativa: "nao",
      descricao: naurenMontarDescricao({ regra: "Origem: Estigmas do Milagre (Sacerdote, Penitente). +1 Poder de Magia por acúmulo: um por penitência realizada nesta cena de combate, até o limite dos Estigmas (3, +1 por ponto além do 1º).", automatico: "sobe a cada penitência aceita e some no fim do combate.", manual: "" })
    }
  })).uuid;
  // Os 3 Milagres da Canonização (escolhidos ao se santificar).
  const uuidMilagreCuraDasChagas = (await naurenGarantirItemNoPack(packCondicoes, "condicao-milagre-cura-das-chagas", {
    name: "Milagre: A Cura das Chagas", type: "condicao", img: "icons/magic/light/explosion-star-glow-yellow.webp",
    system: {
      duracaoRodadas: 1, negativa: "nao",
      descricao: naurenMontarDescricao({ regra: "Origem: Canonização (Sacerdote, Penitente). Duração: 1 rodada. O poder da luz dourada do Prisma irradia de você: sua Palavra de Destino: Sanatio cura o dobro dos pontos de Vida.", automatico: "enquanto durar, a cura da Sanatio sai × 2 (o card mostra); some em 1 rodada.", manual: "" })
    }
  })).uuid;
  const uuidMilagreAnjoDaGuarda = (await naurenGarantirItemNoPack(packCondicoes, "condicao-milagre-anjo-da-guarda", {
    name: "Milagre: Anjo da Guarda", type: "condicao", img: "icons/magic/holy/angel-winged-humanoid-blue.webp",
    system: {
      duracaoRodadas: 1, negativa: "nao", repeteMagiasDoPortador: true,
      descricao: naurenMontarDescricao({ regra: "Origem: Canonização (Sacerdote, Penitente). Duração: 1 rodada. Um ser de luz repousa sobre suas costas e conjura as mesmas Palavras de Destino que você conjurar, contra alvos à sua escolha.", automatico: "depois de cada Palavra de Destino sua, aparece \"o ser de luz conjura também?\": marque o alvo dele e confirme; sai sem custo, com o bônus da penitência se você aceitou (sem sofrer de novo); some em 1 rodada.", manual: "" })
    }
  })).uuid;
  const uuidMilagreArrebatamento = (await naurenGarantirItemNoPack(packCondicoes, "condicao-milagre-arrebatamento", {
    name: "Milagre: Arrebatamento", type: "condicao", img: "icons/magic/light/beams-rays-orange-purple-small.webp",
    system: {
      duracaoRodadas: 3, duracaoModo: "turnosPortador", negativa: "nao", foraDeCena: true,
      descricao: naurenMontarDescricao({ regra: "Origem: Canonização (Sacerdote, Penitente). Um símbolo sagrado se forma em torno de você: você desaparece e retorna 3 turnos depois num espaço desocupado, com Vida, Mana, Dados de Destino e Estresse totalmente restaurados, além de perder todos os acúmulos de Condições que possua.", automatico: "o token some do mapa; quando a Condição acaba (3 turnos seus), ele volta com Vida, Mana e Dados de Destino cheios, Estresse 0 e sem Condições.", manual: "mover o token para um espaço desocupado na volta." })
    }
  })).uuid;
  const uuidSantificado = (await naurenGarantirItemNoPack(packCondicoes, "condicao-santificado", {
    name: "Santificado", type: "condicao", img: "icons/magic/light/orbs-hand-gray.webp",
    system: {
      negativa: "nao", duracaoModo: "cena",
      descricao: naurenMontarDescricao({ regra: `Origem: Canonização (Sacerdote, Penitente). Depois da 5ª penitência do combate você se santifica e pode realizar 1 dos 3 Milagres: <a href="@UUID[${uuidMilagreCuraDasChagas}]">A Cura das Chagas</a>, <a href="@UUID[${uuidMilagreAnjoDaGuarda}]">Anjo da Guarda</a> ou <a href="@UUID[${uuidMilagreArrebatamento}]">Arrebatamento</a>.`, automatico: "ao se santificar aparece a escolha do Milagre; se deixar para depois, use a Ação do Milagre na Canonização (ela gasta o Santificado).", manual: "" })
    }
  })).uuid;

  const penitenciaDesesperada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-penitencia-desesperada", {
    name: "Penitência Desesperada", type: "habilidade", img: "icons/magic/light/beams-strike-blue.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "penitenciaAceita", recurso: "oferecerAcaoDesteItem", quantidade: "1" }],
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      acoes: [{
        nome: "Penitência Desesperada", categoria: "Subclasse", custoEstamina: 0, alcance: "6m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 6, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "inimigos", areaExcluirEu: true,
        condicoesAplicadas: [{ uuid: uuidAmedrontado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: true, custoParaEvitarRecurso: "estresse", custoParaEvitarQuantidade: "1" }]
      }],
      descricao: naurenMontarDescricao({ regra: "Quando sofrer dano de uma penitência sua, os inimigos a até 6m ficam Amedrontados, a menos que sofram 1 de Estresse. Usos: 1 por cena.", automatico: "quando uma penitência sua causa dano (Sanatio, Condemnatio, Benedictio...), aparece \"Usar Penitência Desesperada agora?\"; aceitando, a área de 6m é colocada, cada inimigo escolhe entre ficar Amedrontado ou sofrer 1 Estresse, e o uso da cena é gasto.", manual: "" })
    }
  });
  const estigmasDoMilagre = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-estigmas-do-milagre", {
    name: "Estigmas do Milagre", type: "habilidade", img: "icons/magic/unholy/hand-light-green.webp",
    system: {
      usaGatilhos: true,
      rankMax: 3,
      // Livro 0.9: limite de 3 (antes sem limite), +1 no limite por ponto (3 / 4 / 5).
      gatilhos: [{ evento: "penitenciaAceita", recurso: `condicaoEmMim:${uuidVontadeFortalecida}`, quantidade: "1", acumulosMaxFormula: "2+@rank" }],
      descricao: naurenMontarDescricao({ regra: "Duração: cena. Sempre que você realizar uma Penitência, aumente seu Poder de Magia em 1, até o limite de 3. Para cada ponto além do 1º nesta habilidade, o limite aumenta em 1.", automatico: "cada penitência aceita soma +1 Poder de Magia (Condição acumulável), até 3 / 4 / 5 conforme os pontos; no limite, o card avisa. Sai sozinha no fim do combate.", manual: "" })
    }
  });
  const canonizacao = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-canonizacao", {
    name: "Canonização", type: "habilidade", img: "icons/magic/light/beam-rays-green.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [
        { evento: "penitenciaAceita", recurso: "recursoCustom:contadorpenitencias", quantidade: "1" },
        { evento: "entrouOuEvoluiuProfusao", recurso: "escolherAcaoDesteItem", quantidade: "1" }
      ],
      recursosDeclarados: [{ id: "contadorpenitencias", nome: "Penitências no Combate", maxFormula: "5", icone: "fa-fire", cor1: "#4a1a1a", cor2: "#cca162", condicaoAoAtingirMax: uuidSantificado, resetarNoEscopo: "combate" }],
      acoes: [
        { nome: "Milagre: A Cura das Chagas", categoria: "Subclasse", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", prioridadeIndicador: "NP",
          exigeCondicaoEmMimNome: "Santificado", consumirCondicaoExigida: true, condicaoEmMimUuid: uuidMilagreCuraDasChagas },
        { nome: "Milagre: Anjo da Guarda", categoria: "Subclasse", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", prioridadeIndicador: "NP",
          exigeCondicaoEmMimNome: "Santificado", consumirCondicaoExigida: true, condicaoEmMimUuid: uuidMilagreAnjoDaGuarda },
        { nome: "Milagre: Arrebatamento", categoria: "Subclasse", custoEstamina: 0, alcance: "pessoal", modoAlvo: "nenhum", prioridadeIndicador: "NP",
          exigeCondicaoEmMimNome: "Santificado", consumirCondicaoExigida: true, condicaoEmMimUuid: uuidMilagreArrebatamento }
      ],
      descricao: naurenMontarDescricao({ regra: "Passiva. Uso: 1 vez por cena. Após realizar sua 5ª penitência num combate, você se santifica, podendo realizar 1 dos 3 Milagres: A Cura das Chagas (1 rodada: sua Sanatio cura o dobro), Anjo da Guarda (1 rodada: um ser de luz conjura as mesmas Palavras de Destino que você, contra alvos à sua escolha) ou Arrebatamento (você desaparece e volta 3 turnos depois com Vida, Mana, Dados de Destino e Estresse restaurados e sem Condições).", automatico: "a barra \"Penitências no Combate\" sobe a cada penitência aceita; na 5ª você recebe \"Santificado\" e aparece a escolha do Milagre (cada Milagre também é uma Ação daqui, que só funciona com Santificado e gasta ele); a barra zera no fim do combate.", manual: "" })
    }
  });

  const fortalecerAPalavra = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-fortalecer-a-palavra", {
    name: "Fortalecer a Palavra", type: "habilidade", img: "icons/magic/symbols/rune-sigil-green.webp",
    system: {
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "vida", valor: "@destino" }] }],
      descricao: naurenMontarDescricao({ regra: "Adiciona seu atributo de Destino aos seus Pontos de Vida máximos. Além disso, o efeito de Palavra de Destino: Fortitudo também afeta você, caso a penitência tenha sido feita.", automatico: "Destino somado à Vida máxima; na Fortitudo com penitência, você também recebe a Condição Fortitudo (o card mostra \"Também em você\").", manual: "" })
    }
  });
  const escriturasSagradas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-escrituras-sagradas", {
    name: "Escrituras Sagradas", type: "habilidade", img: "icons/magic/light/beam-rays-green-small.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{
        nome: "Escrituras Sagradas", categoria: "Subclasse", custoEstamina: 1, custoMana: 1, alcance: "pessoal", modoAlvo: "nenhum",
        condicaoEmMimUuid: uuidEscriturasAtivas, condicaoEmMimAcumulos: "1",
        gastosRecurso: [{ recurso: "destino", quantidade: "1", ativo: true, soSeAcertar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Custo: 1 Estamina, 1 Mana, 1 Dado de Destino. Durante 1 rodada, suas magias de Sacerdote não custam Mana; ao invés disso, custam Pontos de Vida.", automatico: "custo; por 1 rodada, a Mana das suas magias é paga com Vida (o card mostra \"Custo pago com Vida\").", manual: "" })
    }
  });
  const halo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-halo", {
    name: "Halo", type: "habilidade", img: "icons/magic/light/swords-light-glowing-white.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "penitenciaAceita", recurso: "oferecerAcaoDesteItem", quantidade: "1" }],
      acoes: [{
        nome: "Halo — Espelhar Dano", categoria: "Subclasse", custoEstamina: 0, alcance: "4m",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 4, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true, modoAlvoTravado: true,
        naoGeraPrioridade: true, danoSemBonus: true, danos: [{ formula: "@danoPenitencia", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Um halo se forma atrás de sua cabeça, visível apenas para quem possui 4 ou mais de Destino. Sempre que você sofre dano de uma penitência, cada inimigo a até 4m sofre o mesmo dano. Não gera Prioridade.", automatico: "quando uma penitência sua causa dano, aparece \"Usar Halo agora?\"; aceitando, cada inimigo a até 4m sofre exatamente o valor da penitência (sem bônus nem penalidades), sem Prioridade.", manual: "" })
    }
  });

  const sombraELuz = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-sombra-e-luz", {
    name: "Sombra e Luz", type: "habilidade", img: "icons/magic/light/hand-sparks-smoke-teal.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Condições que você causar em seus inimigos custarão 1 de Estamina extra para serem removidas.", automatico: "ao remover (lixeira ou \"−\") uma Condição que você aplicou, o personagem paga 1 Estamina a mais (ou 1, se ela não tinha custo).", manual: "" })
    }
  });

  return [
    {
      id: "penitencia-desesperada", x: 5.22, y: 34.62, largura: 7.26, altura: 5.08, nome: "Penitência Desesperada", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: penitenciaDesesperada.uuid, prerequisitos: []
    },
    {
      id: "estigmas-do-milagre", x: 37.57, y: 34.57, largura: 7.20, altura: 5.06, nome: "Estigmas do Milagre", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: estigmasDoMilagre.uuid, prerequisitos: [{ id: "penitencia-desesperada", linhaVisivel: false }]
    },
    {
      id: "halo", x: 69.96, y: 34.62, largura: 7.19, altura: 5.01, nome: "Halo", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: halo.uuid, prerequisitos: [{ id: "estigmas-do-milagre", linhaVisivel: false }]
    },
    {
      id: "fortalecer-a-palavra", x: 5.28, y: 45.56, largura: 7.27, altura: 5.06, nome: "Fortalecer a Palavra", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: fortalecerAPalavra.uuid, prerequisitos: [],
      modificadores: uuidFortitudoMagia ? [{ itemAlvoUuid: uuidFortitudoMagia, campo: "acoes.0.penitenciaTambemEmMim", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] }] : []
    },
    {
      id: "escrituras-sagradas", x: 37.50, y: 45.49, largura: 7.30, altura: 5.02, nome: "Escrituras Sagradas", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: escriturasSagradas.uuid, prerequisitos: [{ id: "fortalecer-a-palavra", linhaVisivel: false }, { id: "estigmas-do-milagre", linhaVisivel: false }]
    },
    {
      id: "canonizacao", x: 69.93, y: 45.39, largura: 7.26, altura: 5.12, nome: "Canonização", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: canonizacao.uuid, prerequisitos: [{ id: "escrituras-sagradas", linhaVisivel: false }, { id: "halo", linhaVisivel: false }],
      modificadores: uuidSanatio ? [{ itemAlvoUuid: uuidSanatio, campo: "acoes.0.curaMultiplicador", modo: "substituir", valorPorRank: [{ rank: 1, valor: "2" }], condicaoNecessariaUuid: uuidMilagreCuraDasChagas }] : []
    },
    {
      id: "sombra-e-luz", x: 5.32, y: 56.90, largura: 7.31, altura: 5.00, nome: "Sombra e Luz", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: sombraELuz.uuid, prerequisitos: []
    },
    {
      id: "flash-de-luz", x: 37.65, y: 56.85, largura: 7.12, altura: 5.02, nome: "Flash de Luz", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidCondemnatio,
      modificadores: [{ itemAlvoUuid: uuidCondemnatio, campo: "acoes.0.condicoesAplicadas.1.ativo", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] }],
      prerequisitos: [{ id: "sombra-e-luz", linhaVisivel: false }]
    },
    {
      // "Toque Abrazador" trocou de subclasse nesta atualização - antes
      // era de Herege da Luz, agora é daqui (Penitente). "Romper o
      // Caminho" fez o caminho inverso (ver Herege da Luz mais abaixo).
      id: "toque-abrazador", x: 69.70, y: 56.85, largura: 7.23, altura: 5.07, nome: "Toque Abrazador", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidCondemnatio,
      modificadores: [{ itemAlvoUuid: uuidCondemnatio, campo: "acoes.0.condicoesAplicadas.0.ativo", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] }], prerequisitos: [{ id: "flash-de-luz", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Herege da Luz" (Sacerdote) - 9 nós (grade 3x3,
 * diferente da estrutura irregular anterior de 7 nós). Fé que se torna
 * combustão: agora com foco em acerto crítico compartilhado com o grupo
 * e uma segunda "ala" de suporte via cura em crítico.
 */
async function naurenSemearSubclasseSacerdoteHerege(pack, packHabilidades, packCondicoes, uuidCondemnatio, armasModelo = {}) {
  const uuidSemDestinoNaRodada = await naurenUuidPorSeed(packCondicoes, "condicao-sem-destino-na-rodada");
  const uuidAnjo = (await naurenGarantirItemNoPack(packCondicoes, "condicao-anjo-revelado", {
    name: "Anjo Revelado", type: "condicao", img: "icons/commodities/materials/feather-blue-glowing.webp",
    system: { duracaoRodadas: 2, negativa: "nao", acumulativel: true, acumulosMax: 999, modificadores: [{ campo: "poderMagia", valor: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Revelar o Anjo (Sacerdote). Transformado em anjo por 2 rodadas: +8m de movimento aéreo e Poder Mágico dobrado.", automatico: "os acúmulos são o seu Poder Mágico no momento (dobra ele); some em 2 rodadas.", manual: "" }) }
  })).uuid;
  const uuidAnjoVoo = (await naurenGarantirItemNoPack(packCondicoes, "condicao-anjo-revelado-voo", {
    name: "Anjo Revelado (voo)", type: "condicao", img: "icons/magic/earth/lava-stone-fire-eye.webp",
    system: { duracaoRodadas: 2, negativa: "nao", modificadores: [{ campo: "movimento", valor: "8" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Revelar o Anjo (Sacerdote). +8m de movimento aéreo.", automatico: "some em 2 rodadas.", manual: "" }) }
  })).uuid;
  const uuidArmaDivina = (await naurenGarantirItemNoPack(packCondicoes, "condicao-arma-divina", {
    name: "Arma Divina", type: "condicao", img: "icons/magic/holy/chalice-glowing-gold.webp",
    system: { duracaoRodadas: 1, negativa: "nao",
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", dadosExtrasDaArma: "1", criticoMaisFacil: "1" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Fogo Divino (Sacerdote). A arma coberta de cor dourada causa +1 dado extra de dano e tem o crítico 1 mais fácil, por 1 rodada.", automatico: "vale em qualquer arma que você use; some em 1 rodada.", manual: "" }) }
  })).uuid;
  const uuidJulgado = (await naurenGarantirItemNoPack(packCondicoes, "condicao-julgado-dourado", {
    name: "Julgado (Julgamento Dourado)", type: "condicao", img: "icons/magic/light/beam-strike-village-yellow.webp",
    system: {
      duracaoRodadas: 1,
      usaGatilhos: true,
      gatilhos: [{ evento: "euSofriDano", recurso: "estresse", quantidade: "1", tipoItemUsado: "magia", soDeQuemAplicou: true }],
      descricao: naurenMontarDescricao({ regra: "Origem: Julgamento Dourado (Sacerdote). Sempre que sofrer dano de uma magia de quem o julgou, recebe 1 ponto de Estresse. Dura 1 turno.", automatico: "+1 de Estresse a cada dano de magia de quem aplicou; some sozinha.", manual: "" })
    }
  })).uuid;
  const fogoDivino = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-fogo-divino", {
    name: "Fogo Divino", type: "habilidade", img: "icons/magic/fire/flame-burning-skeleton-explosion.webp",
    system: {
      prioridadeIndicador: "PA",
      acoes: [{ nome: "Fogo Divino", categoria: "Subclasse", custoEstamina: 1, custoMana: 1, alcance: "6m", modoAlvo: "selecionado", condicoesAplicadas: [{ uuid: uuidArmaDivina, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }],
      descricao: naurenMontarDescricao({ regra: "Ativa (✦). Custo: 1 Estamina, 1 Mana. Alcance: 6m. Duração: 1 rodada. Cobre uma arma com cor dourada divina: ela causa +1 dado extra de dano e tem seu limiar de acerto crítico aumentado em 1.", automatico: "marque você ou o aliado: ele recebe \"Arma Divina\" por 1 rodada; os ataques dele (com a arma que estiver usando) ganham +1 dado do mesmo tamanho e crítico 1 mais fácil.", manual: "" })
    }
  });
  const punicaoCelestial = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-punicao-celestial", {
    name: "Punição Celestial", type: "habilidade", img: "icons/magic/holy/projectiles-blades-salvo-yellow.webp",
    system: {
      rankMax: 1,
      usaGatilhos: true, gatilhos: [{ evento: "euAcerteiCritico", recurso: "oferecerAcaoDesteItem", quantidade: "1" }, { evento: "aliadoAcertouCritico", recurso: "oferecerAcaoDesteItem", quantidade: "1" }],
      acoes: [{
        nome: "Centelha Divina (após crítico)", categoria: "Subclasse", custoEstamina: 0, custoMana: 0,
        alcance: "ilimitado", modoAlvo: "selecionado", modoAlvoTravado: true,
        executarItemSeedId: "habilidade-sacerdote-condemnatio", executarItemNome: "Palavra de Destino: Condemnatio",
        executarComBonusPenitencia: true, executarAcertoAutomatico: true
      }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando você ou um aliado realiza um Acerto Crítico contra um alvo, uma centelha divina cai sobre ele, o acertando automaticamente e causando o efeito de sua Palavra de Destino: Condemnatio com o bônus de Penitência.", automatico: "quando você ou um aliado acerta um crítico, aparece \"Usar Centelha Divina agora?\" já com o alvo do crítico marcado; a sua Condemnatio sai sem teste de ataque, sem custo e sem você sofrer a penitência, com o dado do seu nível e o que a Subclasse soma nela (Toque Abrazador, Flash de Luz, Romper o Caminho); não gera Prioridade.", manual: "" })
    }
  });
  const protecaoCelestial = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-protecao-celestial", {
    name: "Proteção Celestial", type: "habilidade", img: "icons/magic/light/explosion-star-large-orange.webp",
    system: {
      rankMax: 3,
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "defesa", valor: "0", porRank: [{ rank: 2, valor: "1" }, { rank: 3, valor: "2" }] }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Você pode usar armadura de malha e 1 tipo de arma pesada à sua escolha. Para cada ponto além do 1º nesta habilidade, aumente sua Defesa em 1 (rank 1: +0, rank 2: +1, rank 3: +2).", automatico: "a Defesa entra na ficha e sobe com o rank.", manual: "a armadura de malha e a arma pesada escolhida (proficiência)." })
    }
  });

  await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-romper-o-caminho", {
    name: "Romper o Caminho", type: "habilidade", img: "icons/magic/light/orb-hands-humanoid-yellow.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Inimigos que sofrerem dano de uma magia de Sacerdote não podem usar Dados de Destino, a menos que sofram 1 ponto de Estresse.", automatico: "na Condemnatio (e na Centelha da Punição Celestial) e na Nova Sagrada, quem sofre dano fica com Caminho Rompido pelo resto da cena: para usar Dado de Destino sofre 1 Estresse uma vez e depois volta a usar normalmente.", manual: "" })
    }
  });
  const novaSagrada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-nova-sagrada", {
    name: "Nova Sagrada", type: "magia", img: "icons/magic/light/orbs-smoke-pink.webp",
    system: {
      ehMagiaDeSacerdote: true,
      prioridadeIndicador: "PI",
      acoes: [{
        nome: "Nova Sagrada", categoria: "Subclasse", custoEstamina: 2, custoMana: 4, alcance: "pessoal", prioridadeIndicador: "PI",
        usaTemplate: true, templateTipo: "circle", templateTamanho: 4, modoAlvo: "area", modoAlvoTravado: true, areaDisposicao: "inimigos",
        danos: [{ formula: "4d6+@poderMagia", aplicarNoAlvo: true }],
        usaPenitencia: true,
        penitenciaTesteDado: "1d6",
        penitenciaTesteContadorRecurso: "recursoCustom:provacaoentrelaco",
        penitenciaCustoRecurso: "vida",
        penitenciaCustoQuantidade: "1d6",
        curaAliadosFormula: "2d6", curaAliadosRaio: "4", curaAliadosSoComPenitencia: true,
        // Romper o Caminho liga esta entrada (magia de Sacerdote que causa dano).
        condicoesAplicadas: [{ uuid: uuidSemDestinoNaRodada, acumulos: 1, ativo: false, soSeAcertar: true, perguntarParaEvitar: false }]
      }],
      descricao: naurenMontarDescricao({ regra: "Magia (✦), Ação Anunciada (P/I). Custo: 2 Estamina, 4 Mana. Alcance: pessoal (4 metros de raio). Você explode em luz sagrada: inimigos na área sofrem 4d6 + Poder Mágico de dano. Bônus de Penitência: se aceitar receber 1d6 de dano verdadeiro, seus aliados recuperam 2d6 de Vida.", automatico: "passa pela Provação do Entrelaço (Evitar ou Aceitar) como as Palavras; aceitando, você sofre 1d6 e os aliados a até 4m curam 2d6 (o card lista quem curou); com Romper o Caminho, os inimigos atingidos ficam com Caminho Rompido.", manual: "" })
    }
  });
  const julgamentoDourado = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-julgamento-dourado", {
    name: "Julgamento Dourado", type: "habilidade", img: "icons/skills/social/orb-gold-claw-yellow.webp",
    system: {
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      acoes: [{ nome: "Julgamento Dourado", categoria: "Subclasse", custoEstamina: 0, alcance: "6m", modoAlvo: "selecionado", modoAlvoTravado: true,
        condicoesAplicadas: [{ uuid: uuidJulgado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }] }],
      descricao: naurenMontarDescricao({ regra: "Alcance: 6m. Duração: 1 turno. Uso: 1 por cena. Escolha um inimigo dentro do alcance: ele é condenado ao destino da dor. Sempre que esse inimigo sofrer dano de uma de suas magias durante a duração, ele recebe 1 ponto de Estresse.", automatico: "o alvo recebe \"Julgado\"; cada dano de magia sua nele dá +1 de Estresse (dano de outros não conta); 1 uso por cena (descontado ao usar).", manual: "" })
    }
  });

  const teomanina = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-teomanina", {
    name: "Teomanina", type: "habilidade", img: "icons/magic/light/beam-layered-teal.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Você e seus aliados aumentam seus limiares de acerto crítico num valor igual à metade do seu atributo de Destino.", automatico: "você e os aliados na cena (mesmo lado) passam a critar a partir de 20 − metade do seu Destino; o card mostra \"Crítico do grupo (Teomanina)\".", manual: "" })
    }
  });
  const banharSeEmGracas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-banhar-se-em-gracas", {
    name: "Banhar-se em Graças", type: "habilidade", img: "icons/magic/light/beam-rays-orange.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euAcerteiCritico", recurso: "oferecerAcaoDesteItem", quantidade: "1" }],
      acoes: [{
        nome: "Banhar-se em Graças (após crítico)", categoria: "Subclasse", custoEstamina: 0, custoMana: 0,
        alcance: "pessoal", modoAlvo: "selecionado", modoAlvoTravado: true,
        executarItemSeedId: "habilidade-sacerdote-sanatio", executarItemNome: "Palavra de Destino: Sanatio",
        executarComBonusPenitencia: true, executarEmMim: true
      }],
      descricao: naurenMontarDescricao({ regra: "Quando você realizar um Acerto Crítico contra um inimigo, você recebe o efeito de sua Palavra de Destino: Sanatio com o bônus de Penitência, em si mesmo, sem custo.", automatico: "quando você acerta um crítico, aparece \"Usar Banhar-se em Graças agora?\"; a sua Sanatio sai em você, sem custo e sem sofrer a penitência, com o dado extra da penitência e a remoção de 1 Condição ou 1 Estresse.", manual: "" })
    }
  });
  const revelarOAnjo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-sacerdote-revelar-o-anjo", {
    name: "Revelar o Anjo", type: "habilidade", img: "icons/creatures/abilities/wing-batlike-red-pink.webp",
    system: {
      prioridadeIndicador: "PA",
      usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
      acoes: [{ nome: "Revelar o Anjo", categoria: "Subclasse", custoEstamina: 2, custoMana: 3, alcance: "pessoal", modoAlvo: "nenhum", condicaoEmMimUuid: uuidAnjo, condicaoEmMimAcumulos: "@poderMagia", condicaoEmMimExtraUuid: uuidAnjoVoo }],
      efeitosVinculados: [],
      descricao: naurenMontarDescricao({ regra: "Ativa. Custo: 3 Mana, 2 Estamina. Uso: 1 vez por cena. Alcance: pessoal. Duração: 2 rodadas. Transforma-se em anjo, ganhando +8m de movimentação aérea e dobrando seu Poder Mágico atual.", automatico: "você recebe \"Anjo Revelado\" com acúmulos = seu Poder Mágico agora (dobra ele) e +8m de movimento; some em 2 rodadas; 1 uso por combate.", manual: "" })
    }
  });

  return [
    {
      id: "fogo-divino", x: 5.30, y: 67.98, largura: 7.17, altura: 5.08, nome: "Fogo Divino", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: fogoDivino.uuid,
      prerequisitos: []
    },
    {
      id: "punicao-celestial", x: 37.53, y: 67.96, largura: 7.26, altura: 5.06, nome: "Punição Celestial", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: punicaoCelestial.uuid, prerequisitos: [{ id: "fogo-divino", linhaVisivel: false }]
    },
    {
      id: "protecao-celestial", x: 69.83, y: 68.02, largura: 7.32, altura: 5.17, nome: "Proteção Celestial", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: protecaoCelestial.uuid, prerequisitos: [{ id: "punicao-celestial", linhaVisivel: false }]
    },
    {
      // "Romper o Caminho" trocou de subclasse nesta atualização - antes
      // era de Penitente, agora é daqui (Herege da Luz). "Toque Abrazador"
      // fez o caminho inverso (ver naurenSemearSubclasseSacerdotePenitente).
      id: "romper-o-caminho", x: 5.29, y: 79.49, largura: 7.29, altura: 5.19, nome: "Romper o Caminho", tipo: "Habilidade Passiva",
      rankMax: 1, apenasUpgrade: true, itemUuid: uuidCondemnatio,
      modificadores: [
        { itemAlvoUuid: uuidCondemnatio, campo: "acoes.0.condicoesAplicadas.2.ativo", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] },
        { itemAlvoUuid: novaSagrada.uuid, campo: "acoes.0.condicoesAplicadas.0.ativo", modo: "substituir", valorPorRank: [{ rank: 1, valor: "true" }] }
      ], prerequisitos: []
    },
    {
      id: "nova-sagrada", x: 37.69, y: 79.58, largura: 7.20, altura: 5.03, nome: "Nova Sagrada", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: novaSagrada.uuid, prerequisitos: [{ id: "romper-o-caminho", linhaVisivel: false }]
    },
    {
      id: "julgamento-dourado", x: 69.82, y: 79.43, largura: 7.04, altura: 4.98, nome: "Julgamento Dourado", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: julgamentoDourado.uuid, prerequisitos: [{ id: "nova-sagrada", linhaVisivel: false }]
    },
    {
      id: "teomanina", x: 5.38, y: 91.02, largura: 7.11, altura: 5.12, nome: "Teomanina", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: teomanina.uuid, prerequisitos: []
    },
    {
      id: "banhar-se-em-gracas", x: 37.69, y: 91.22, largura: 7.11, altura: 4.90, nome: "Banhar-se em Graças", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: banharSeEmGracas.uuid, prerequisitos: [{ id: "teomanina", linhaVisivel: false }, { id: "nova-sagrada", linhaVisivel: false }]
    },
    {
      id: "revelar-o-anjo", x: 69.82, y: 91.15, largura: 7.23, altura: 5.05, nome: "Revelar o Anjo", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: revelarOAnjo.uuid, prerequisitos: [{ id: "banhar-se-em-gracas", linhaVisivel: false }]
    }
  ];
}
/**
 * Junta as 3 Subclasses do Sacerdote (Agraciado, Penitente, Herege da
 * Luz) NUM ÚNICO item, mesmo padrão das outras classes - a árvore tem
 * 27 nós (9+9+9), 3 grades 3x3 completas, como o Ladino.
 */
async function naurenSemearSubclasseSacerdote(pack, packHabilidades, packCondicoes, h, armasModelo = {}) {
  const nosAgraciado = await naurenSemearSubclasseSacerdoteAgraciado(pack, packHabilidades, packCondicoes, h.sanatio);
  const nosPenitente = await naurenSemearSubclasseSacerdotePenitente(pack, packHabilidades, packCondicoes, h.condemnatio, h.fortitudo, h.sanatio);
  const nosHerege = await naurenSemearSubclasseSacerdoteHerege(pack, packHabilidades, packCondicoes, h.condemnatio, armasModelo);

  await naurenGarantirItemNoPack(pack, "subclasse-sacerdote", {
    name: "Sacerdote — Subclasses", type: "subclasse", img: "icons/magic/holy/prayer-hands-glowing-yellow-green.webp",
    system: {
      identifier: "sacerdote-subclasses", classeIdentifier: "sacerdote",
      descricao: "<p>As 3 vias do Sacerdote, sobre a mesma árvore: <b>Agraciado</b> (topo) - serenidade, cura amplificada em múltiplas camadas e uma relação especial com Dados de Destino. <b>Penitente</b> (meio) - o núcleo mecânico usa a Penitência já existente na classe base, culminando em Canonização e os 3 Milagres. <b>Herege da Luz</b> (base) - fé que vira acerto crítico compartilhado com o grupo, dano em área e uma segunda via de auto-cura.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("sacerdote"), zoomFundo: 100,
      nos: [...nosAgraciado, ...nosPenitente, ...nosHerege]
    }
  });
}
/**
 * Semeia a Subclasse "Batedor" (Caçador) - 10 nós (fileiras de 4/3/3,
 * estrutura irregular). Venenos, tiro à distância e precisão letal.
 */
async function naurenSemearSubclasseCacadorBatedor(pack, packHabilidades, packCondicoes, uuidArmaDistanciaDisparoCarregado) {
  const uuidGatilhoRapidoPronto = (await naurenGarantirItemNoPack(packCondicoes, "condicao-gatilho-rapido-pronto", {
    name: "Gatilho Rápido (pronto)", type: "condicao", img: "icons/magic/fire/projectile-wave-arrow.webp",
    system: { duracaoModo: "cena", negativa: "nao", acumulativel: true, acumulosMax: 99,
      usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoTipoAtaque: "basico", proximaAcaoSoContraAlvoGravado: true, proximaAcaoSemCusto: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Gatilho Rápido (Caçador). Seus próximos ataques básicos contra o alvo que você marcou não custam Estamina: um por acúmulo. Ataques pesados e especiais (habilidades como Ataque Múltiplo) e ataques contra outros alvos não contam. Marcar qualquer alvo encerra o saldo que sobrou.", automatico: "cada ataque gasta 1 acúmulo; sai ao acabar ou no fim do combate.", manual: "" }) }
  })).uuid;
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  const uuidAlvejado = await buscarCondicaoUuid("condicao-alvejado");

  const gatilhoRapido = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-gatilho-rapido", {
    name: "Gatilho Rápido", type: "habilidade", img: "icons/skills/ranged/arrow-flying-ornate-gold.webp",
    system: {
      usaGatilhos: true, gatilhos: [
        { evento: "useiHabilidade", itemNomeContem: "Marca do Caçador", recurso: `removerCondicaoEmMim:${uuidGatilhoRapidoPronto}`, quantidade: "1" },
        { evento: "useiHabilidade", itemNomeContem: "Marca do Caçador", recurso: `condicaoEmMim:${uuidGatilhoRapidoPronto}`, quantidade: "@rank", limiteUsos: "1", limiteEscopo: "cena", limitePorAlvo: true, gravarAlvoNaCondicao: true }
      ],
      rankMax: 2,
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao marcar um alvo com a Marca do Caçador, seu próximo ataque básico contra ele não custa Estamina. Para cada ponto além do 1º nesta habilidade, mais um ataque básico sem custo. Cada alvo só concede esse benefício uma vez por combate. Marcar outro alvo encerra o benefício que sobrou do anterior.", automatico: "ao usar a Marca, o saldo que sobrou de \"Gatilho Rápido (pronto)\" é encerrado; se o alvo marcado ainda não concedeu neste combate, você recebe um saldo novo com acúmulos = rank (nunca somados), preso a esse alvo; cada ataque básico seu contra ele sai sem Estamina e gasta 1 acúmulo; ataques contra outros alvos, Ataque Pesado e ataques especiais cobram normal e não gastam.", manual: "" })
    }
  });
  const ataqueMultiplo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-ataque-multiplo", {
    name: "Ataque Múltiplo", type: "habilidade", img: "icons/skills/ranged/person-archery-bow-attack-orange.webp",
    system: {
      acoes: [{
        nome: "Ataque Múltiplo", usaArmaEscolhida: true, armaEscolhidaTipos: ["Distância"], armaEscolhidaQualAtaque: "basico", usaArmaEscolhidaSomaCusto: true, usaArmaEscolhidaHerdarAlcance: true, categoria: "Subclasse", custoEstamina: 2, alcance: "9m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true, numeroAlvos: 3,
        danos: []
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa. Ataque especial com arma à distância. Custo adicional: 2 Estamina (junto do custo normal da arma). Dispara até 3 projéteis contra 3 alvos diferentes.", automatico: "marque até 3 alvos (T) e use: escolha a arma à distância equipada; custo da arma +2; o dano real da arma em cada alvo.", manual: "" })
    }
  });
  const mimicaDeLibelula = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-mimica-de-libelula", {
    name: "Mímica de Libélula", type: "habilidade", img: "icons/skills/ranged/target-bullseye-arrow-green.webp",
    system: {
      moverAposPrioridade: true,
      descricao: naurenMontarDescricao({ regra: "Passiva. Ao realizar uma Prioridade que não seja um movimento, pode se mover metade do seu deslocamento como parte dessa Prioridade; esse movimento ainda gasta Estamina.", automatico: "depois de qualquer Ação feita em Prioridade, aparece a prévia no mapa para mover até metade do seu movimento (gasta 1 Estamina; Esc = ficar).", manual: "" })
    }
  });
  const disparoQuimico = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-disparo-quimico", {
    name: "Disparo Quimérico", type: "habilidade", img: "icons/weapons/ammunition/arrow-broadhead.webp",
    system: {
      acoes: [{
        nome: "Disparo Quimérico", categoria: "Subclasse", custoEstamina: 2, alcance: "9m", ehAtaque: true, atributoAtaque: "poderAtaque",
        modoAlvo: "selecionado", modoAlvoTravado: true,
        usaCondicaoAlvo: true, condicaoAlvoUuid: uuidAlvejado,
        usaArmaEscolhida: true, armaEscolhidaTipos: ["Distância"], armaEscolhidaQualAtaque: "basico", usaArmaEscolhidaHerdarAlcance: true, armaEscolhidaDadoExtraFormula: "@alvoAcumulos", armaEscolhidaSomarDanoProprio: true,
        danos: [{ formula: "@alvoCondicoesDiferentes", aplicarNoAlvo: true }]
      }],
      descricao: naurenMontarDescricao({ regra: "Ativa. Ataque especial com arco. Custo: 2 Estamina. Causa 1 dado de dano extra para cada acúmulo de Alvejado no alvo, além de 1 de dano extra para cada condição DIFERENTE que o alvo possua.", automatico: "ao usar, escolha a arma à distância; dano da arma + 1 dado DA ARMA por Alvejado no alvo + 1 por Condição diferente nele.", manual: "" })
    }
  });

  const toxinaLaminar = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-toxina-laminar", {
    name: "Toxina Laminar", type: "habilidade", img: "icons/weapons/ammunition/arrow-broadhead-green.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. No início do combate, pode aplicar veneno numa arma sua sem gastar Estamina, mas consumindo o veneno. Estojo de flechas conta como 1 arma.", automatico: "na 1ª rodada do combate, o primeiro \"Aplicar veneno\" de um frasco sai sem Estamina (o card mostra \"Toxina Laminar\"); o frasco é gasto normalmente.", manual: "" })
    }
  });
  const venenoPotencializado = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-veneno-potencializado", {
    name: "Veneno Potencializado", type: "habilidade", img: "icons/skills/ranged/dart-thrown-poison-green.webp",
    system: {
      bonusDanoPeriodico: [{ soVenenos: true, condicaoNome: "", valor: "1", multiplicarPeloRank: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Seus venenos causam 1 a mais de dano (rank 1), +1 por rank (até 3).", automatico: "os venenos que VOCÊ aplicou causam +rank de dano por acúmulo a cada tique (o card mostra \"Veneno Potencializado +N\").", manual: "" })
    }
  });
  const ingredienteOfidico = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-ingrediente-ofidico", {
    name: "Ingrediente Ofídico", type: "habilidade", img: "icons/equipment/finger/ring-stone-snake-gold.webp",
    system: {
      bonusDanoPeriodico: [{ soVenenos: true, condicaoNome: "", valor: "0", multiplicarPeloRank: false, substituirFormula: "1d4" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Seus venenos passam a causar 1d4 de dano, ao invés do dano padrão, no início da rodada. Caso esteja em flechas ou lanças, o dano passa a ser causado por turno ao invés de por rodada.", automatico: "os venenos que você aplicou causam 1d4 por acúmulo a cada efeito (somando o Veneno Potencializado, se tiver); veneno aplicado por flecha (munição envenenada ou arma à distância com veneno carregado) ou por lança (arma de Alcance) passa a agir no início de cada turno, só naquele alvo; golpe corpo-a-corpo comum continua com o efeito único da rodada.", manual: "" })
    }
  });

  const miraAfiada = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-mira-afiada", {
    name: "Mira Afiada", type: "habilidade", img: "icons/weapons/ammunition/arrow-head-war.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "pesado", tipoArma: "", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", ignoraBloqueio: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Seu ataque carregado (Ataque Pesado) ignora o bloqueio dos alvos.", automatico: "nos seus Ataques Pesados (inclusive pelo Disparo Carregado), o alvo não tem a opção Bloquear no popup de reação.", manual: "" })
    }
  });

  const rastroDoVendaval = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-rastro-do-vendaval", {
    name: "Rastro do Vendaval", type: "habilidade", img: "icons/magic/air/wind-tornado-funnel-green.webp",
    system: {
      rankMax: 3,
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "pesado", tipoArma: "Distância,Alcance", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: false, danoExtraDado: "", empurrarMetros: "@rank", empurrarColisaoDano: "@dadoDano" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Seu disparo carregado também empurra o alvo 1m para trás (2m no rank 2, 3m no rank 3); caso ele colida com um objeto sólido, sofre 1 dado extra de dano.", automatico: "em todo Ataque Pesado com arma à distância ou de alcance (o disparo carregado), o acerto empurra o alvo rank metros para longe de você; colidindo, soma 1 dado da arma (já escalado pelo Disparo Carregado) ao dano. O card mostra a linha \"Rastro do Vendaval\".", manual: "" })
    }
  });
  const olharDeRapina = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-olhar-de-rapina", {
    name: "Olhar de Rapina", type: "habilidade", img: "icons/magic/perception/eye-slit-pink.webp",
    system: {
      efeitosEmAtaques: [{ ativo: true, tipoAtaque: "qualquer", tipoArma: "Distância", condicaoUuid: "", acumulos: "1", multiplicarPeloRank: true, danoExtraDado: "", alcanceExtra: "1" }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. O alcance de seus ataques com armas à distância aumenta em 1 (rank 1), +1 por rank (até 3).", automatico: "só nos ataques com arma à distância: +rank metros de alcance (o card mostra a linha \"Olhar de Rapina\").", manual: "" })
    }
  });

  return [
    {
      id: "gatilho-rapido", x: 16.99, y: 1.29, largura: 4.74, altura: 6.68, nome: "Gatilho Rápido", tipo: "Habilidade Passiva",
      rankMax: 2, itemUuid: gatilhoRapido.uuid, prerequisitos: []
    },
    {
      id: "ataque-multiplo", x: 39.65, y: 1.29, largura: 5.02, altura: 6.8, nome: "Ataque Múltiplo", tipo: "Habilidade Ativa",
      rankMax: 1, itemUuid: ataqueMultiplo.uuid, prerequisitos: [{ id: "gatilho-rapido", linhaVisivel: false }]
    },
    {
      id: "mimica-de-libelula", x: 60.74, y: 1.34, largura: 5.05, altura: 6.42, nome: "Mímica de Libélula", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: mimicaDeLibelula.uuid, prerequisitos: [{ id: "ataque-multiplo", linhaVisivel: false }]
    },
    {
      id: "disparo-quimico", x: 81.07, y: 1.45, largura: 4.69, altura: 6.3, nome: "Disparo Quimérico", tipo: "Ataque Especial",
      rankMax: 1, itemUuid: disparoQuimico.uuid, prerequisitos: [{ id: "mimica-de-libelula", linhaVisivel: false }]
    },
    {
      id: "toxina-laminar", x: 17.23, y: 11.83, largura: 4.72, altura: 6.66, nome: "Toxina Laminar", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: toxinaLaminar.uuid, prerequisitos: []
    },
    {
      id: "veneno-potencializado", x: 39.94, y: 11.66, largura: 4.63, altura: 6.54, nome: "Veneno Potencializado", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: venenoPotencializado.uuid, prerequisitos: [{ id: "toxina-laminar", linhaVisivel: false }, { id: "ataque-multiplo", linhaVisivel: false }]
    },
    {
      id: "ingrediente-ofidico", x: 60.66, y: 11.94, largura: 4.77, altura: 6.75, nome: "Ingrediente Ofídico", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: ingredienteOfidico.uuid, prerequisitos: [{ id: "veneno-potencializado", linhaVisivel: false }, { id: "mimica-de-libelula", linhaVisivel: false }]
    },
    {
      id: "mira-afiada", x: 17.09, y: 23.97, largura: 4.63, altura: 6.42, nome: "Mira Afiada", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: miraAfiada.uuid, prerequisitos: []
    },
    {
      id: "rastro-do-vendaval", x: 39.69, y: 23.25, largura: 4.9, altura: 6.78, nome: "Rastro do Vendaval", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: rastroDoVendaval.uuid,
      prerequisitos: [{ id: "mira-afiada", linhaVisivel: false }, { id: "veneno-potencializado", linhaVisivel: false }]
    },
    {
      id: "olhar-de-rapina", x: 60.5, y: 23.92, largura: 4.97, altura: 6.7, nome: "Olhar de Rapina", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: olharDeRapina.uuid, prerequisitos: [{ id: "rastro-do-vendaval", linhaVisivel: false }, { id: "ingrediente-ofidico", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Mestre das Bestas" (Caçador) - 8 nós (fileiras de
 * 4/2/2, estrutura irregular). Quase toda a via gira em torno do
 * MASCOTE (um Actor separado, tipo NPC) - uma limitação estrutural
 * genuína: minhas Habilidades vivem na ficha do Caçador, não na do
 * mascote, então "quando o mascote faz X" não tem gancho automático
 * sem construir uma ponte entre os dois Atores (fora do escopo desta
 * automação).
 */
async function naurenSemearSubclasseCacadorMestreDasBestas(pack, packHabilidades, packCondicoes) {
  const uuidErvaDeGato = (await naurenGarantirItemNoPack(packCondicoes, "condicao-erva-de-gato", {
    name: "Erva de Gato", type: "condicao", img: "icons/magic/nature/leaf-glow-orange-purple.webp",
    system: { duracaoRodadas: 1, modificadores: [{ campo: "poderAtaque", valor: "4", porRank: [{ rank: 2, valor: "5" }, { rank: 3, valor: "6" }] }],
      descricao: naurenMontarDescricao({ regra: "Origem: Erva de Gato (Caçador). O mascote tratado pelo Remédio do Caçador ganha +4 de Poder de Ataque por 1 rodada (+5 no rank 2, +6 no rank 3).", automatico: "+Poder de Ataque pelo rank de quem aplicou; some em 1 rodada.", manual: "" }) }
  })).uuid;
  const uuidVantagemProxAtaque = await naurenUuidPorSeed(packCondicoes, "condicao-vantagem-proximo-ataque");
  const domarBesta = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-domar-besta", {
    name: "Domar Besta", type: "habilidade", img: "icons/weapons/bows/bow-simple-small.webp",
    system: {
      acoes: [
        { nome: "Domar", categoria: "Subclasse", custoEstamina: 2, alcance: "1m", modoAlvo: "selecionado", modoAlvoTravado: true, usaDomar: true },
        { nome: "Besta Inicial", categoria: "Subclasse", custoEstamina: 0, modoAlvo: "nenhum", usaBestaInicial: true }
      ],
      descricao: naurenMontarDescricao({ regra: "Você aprende a domar feras. Alcance: 1m. Custo: 2 Estamina. Condição: fera de nível menor que o seu. Realize 3x esta habilidade (4x em combate) para domar uma besta; a besta pode gastar 1 de Estamina para resistir a cada uso. Você só pode ter uma besta como companheira: domar mais uma faz a outra fugir. Ao adquirir esta habilidade você pode escolher uma das três bestas: Urso Marrom, Cobra Branca ou Lobo Cinzento. O mascote sobe de nível junto com você; uma besta domada de nível menor se ajusta ao seu nível. Ele age no próprio turno, e comandá-lo não custa Estamina. Com 0 de Vida, ele morre.", automatico: "\"Besta Inicial\" (1 vez): escolha Urso, Cobra ou Lobo; a ficha entra na pasta \"Nauren — Mascotes\" no seu nível, controlada por você, e o token aparece ao seu lado. \"Domar\": marque a besta; o Mestre escolhe se ela resiste (−1 Estamina); sem resistir, a doma avança (1/3… ou 1/4 em combate); ao completar, ela vira seu mascote (fica do seu lado) e sobe para o seu nível. Recusa fera de nível igual ou maior. Você só pode ter 1 mascote (2 com Soberano das Feras): um novo mascote faz o mais antigo fugir (o card avisa durante a doma). Ao subir ou descer de nível, seus mascotes acompanham.", manual: "alimentar o mascote todos os dias, ou ele foge; colocar o mascote na iniciativa." })
    }
  });
  const conhecimentoDasSelvas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-conhecimento-das-selvas", {
    name: "Conhecimento das Selvas", type: "habilidade", img: "icons/skills/ranged/bow-arrows-red.webp",
    system: {
      acoes: [{ nome: "Conhecer", categoria: "Subclasse", custoEstamina: 1, alcance: "8m", modoAlvo: "selecionado", modoAlvoTravado: true, usaRevelarHabilidades: true }],
      descricao: naurenMontarDescricao({ regra: "Custo: 1 Estamina. Alcance: 8 metros. Você conhece todas as Habilidades de uma besta alvo.", automatico: "marque a besta e use \"Conhecer\": aparece só para você a lista das habilidades dela.", manual: "" })
    }
  });
  const parceriaDeBatalha = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-parceria-de-batalha", {
    name: "Parceria de Batalha", type: "habilidade", img: "icons/weapons/axes/axe-battle-worn.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "recebeuPrioridade", recurso: "prioridadeParaMascotes", quantidade: "1", limiteUsos: "@rank", limiteEscopo: "rodada", naoDoMeuMascote: true, soDeAliado: true }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Na 1ª vez em cada rodada que você recebe Prioridade de um aliado que não seja seu mascote, você E seu mascote ganham Prioridade (rank 1, mais 1 vez por rodada nos ranks 2/3).", automatico: "ao receber Prioridade de um aliado, seus mascotes também recebem (card do gatilho), até rank vezes por rodada. Prioridade vinda do seu mascote ou de um inimigo não conta.", manual: "" })
    }
  });
  const soberanoDasFeras = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-soberano-das-feras", {
    name: "Soberano das Feras", type: "habilidade", img: "icons/skills/ranged/arrow-barbed-flying-gray.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Você pode ter 2 mascotes ao mesmo tempo.", automatico: "o Domar Besta passa a aceitar um 2º mascote.", manual: "" })
    }
  });

  const treinamentoDeResistencia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-treinamento-de-resistencia", {
    name: "Treinamento de Resistência", type: "habilidade", img: "icons/skills/ranged/arrow-barbed-flying-poisoned-green.webp",
    system: {
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Sempre que seu mascote sobe de nível, ele ganha 1 de Vida extra (rank 1), +1 por rank (até 3), em níveis retroativos.", automatico: "o mascote ganha o Efeito \"Treinamento de Resistência\" com +rank × nível dele de Vida máxima, recalculado sempre que ele sobe de nível (e ao ser domado).", manual: "" })
    }
  });
  const treinamentoDeAtaque = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-treinamento-de-ataque", {
    name: "Treinamento de Ataque", type: "habilidade", img: "icons/skills/ranged/arrow-strike-glowing-teal.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euConcediPrioridade", recurso: "condicaoEmQuemRecebeu", efeitoUuid: uuidVantagemProxAtaque, quantidade: "1", paraMeuMascote: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando você gera Prioridade para seu mascote, ele terá Facilidade se realizar um ataque.", automatico: "ao conceder Prioridade ao seu mascote pelo card, ele recebe Facilidade no próximo ataque.", manual: "" })
    }
  });

  const ervaDeGato = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-erva-de-gato", {
    name: "Erva de Gato", type: "habilidade", img: "icons/magic/nature/leaf-glow-triple-orange.webp",
    system: {
      rankMax: 3,
      usaGatilhos: true, gatilhos: [{ evento: "euUseiCuraEm", recurso: "condicaoEmQuemRecebeu", efeitoUuid: uuidErvaDeGato, quantidade: "1", paraMeuMascote: true, itemNomeContem: "Remédio" }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando seu mascote é alvo do seu Remédio do Caçador, ele ganha +4 de Poder de Ataque por 1 rodada (+5 com 2 pontos, +6 com 3 pontos).", automatico: "usando o Remédio do Caçador no seu mascote (mesmo com a Vida cheia), ele recebe \"Erva de Gato\" (+4/+5/+6 de Poder de Ataque pelo rank, 1 rodada).", manual: "" })
    }
  });
  const aspectoAlfa = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-aspecto-alfa", {
    name: "Aspecto Alfa", type: "habilidade", img: "icons/skills/ranged/archery-bow-attack-yellow.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando uma criatura fica presa numa de suas armadilhas, seu(s) mascote(s) ganham Prioridade.", automatico: "quando uma armadilha sua dispara, seus mascotes recebem Prioridade (linha \"Aspecto Alfa\" no card da armadilha).", manual: "" })
    }
  });

  return [
    {
      id: "domar-besta", x: 16.95, y: 35.47, largura: 4.87, altura: 6.78, nome: "Domar Besta", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: domarBesta.uuid, prerequisitos: []
    },
    {
      id: "conhecimento-das-selvas", x: 39.85, y: 35.23, largura: 4.69, altura: 6.54, nome: "Conhecimento das Selvas", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: conhecimentoDasSelvas.uuid, prerequisitos: [{ id: "domar-besta", linhaVisivel: false }]
    },
    {
      id: "parceria-de-batalha", x: 60.86, y: 34.51, largura: 4.6, altura: 6.66, nome: "Parceria de Batalha", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: parceriaDeBatalha.uuid, prerequisitos: [{ id: "conhecimento-das-selvas", linhaVisivel: false }]
    },
    {
      id: "soberano-das-feras", x: 80.89, y: 34.96, largura: 4.96, altura: 6.54, nome: "Soberano das Feras", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: soberanoDasFeras.uuid, prerequisitos: [{ id: "parceria-de-batalha", linhaVisivel: false }]
    },
    {
      id: "treinamento-de-resistencia", x: 39.56, y: 48.18, largura: 4.81, altura: 6.3, nome: "Treinamento de Resistência", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: treinamentoDeResistencia.uuid, prerequisitos: [{ id: "conhecimento-das-selvas", linhaVisivel: false }]
    },
    {
      id: "treinamento-de-ataque", x: 60.57, y: 48.18, largura: 4.93, altura: 6.6, nome: "Treinamento de Ataque", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: treinamentoDeAtaque.uuid, prerequisitos: [{ id: "treinamento-de-resistencia", linhaVisivel: false }, { id: "parceria-de-batalha", linhaVisivel: false }]
    },
    {
      id: "erva-de-gato", x: 39.6, y: 59.78, largura: 5.01, altura: 6.9, nome: "Erva de Gato", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: ervaDeGato.uuid, prerequisitos: [{ id: "treinamento-de-resistencia", linhaVisivel: false }]
    },
    {
      id: "aspecto-alfa", x: 60.73, y: 59.93, largura: 4.92, altura: 6.29, nome: "Aspecto Alfa", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: aspectoAlfa.uuid, prerequisitos: [{ id: "erva-de-gato", linhaVisivel: false }, { id: "treinamento-de-ataque", linhaVisivel: false }]
    }
  ];
}
/**
 * Semeia a Subclasse "Sobrevivente" (Caçador) - 10 nós (fileiras de
 * 4/3/3, estrutura irregular). Armadilhas, resiliência e o corpo como
 * arma. Usa o "resetarNoEscopo: rodada" construído nesta sessão pra
 * automatizar Instinto de Sobrevivência de verdade.
 */
async function naurenSemearSubclasseCacadorSobrevivente(pack, packHabilidades, packCondicoes, uuidArmadilhaDeCaca, uuidRemediosDoCacador) {
  const packArmasRA = game.packs.find(pk => pk.metadata.label === "Nauren - Armas");
  const frascosRA = [];
  for (const sv of ["veneno-serpente-palida", "veneno-sangue-negro", "veneno-lotus-sombrio", "veneno-icor-acido", "veneno-fel-quimera", "veneno-tinta-vazio"]) {
    const u = packArmasRA ? await naurenUuidPorSeed(packArmasRA, `consumivel-frasco-${sv}`) : null;
    if (u) frascosRA.push(u);
  }
  const receitaAntiga = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-receita-antiga", {
    name: "Receita Antiga", type: "habilidade", img: "icons/equipment/neck/necklace-simple-carved-arrow.webp",
    system: { rankMax: 3, prioridadeIndicador: "PA",
      modificadores: [],
      usosExtrasEm: [{ itemNome: "Remédios do Caçador", valor: "@rank" }],
      acoes: [{ nome: "Preparar veneno", custoEstamina: 1, alcance: "pessoal", modoAlvo: "nenhum", usosDeOutroItemNome: "Remédios do Caçador",
        usaConjurarConsumivel: true, consumivelCriadoOpcoesUuids: frascosRA, consumivelCriadoQuantidade: 1 }],
      descricao: naurenMontarDescricao({ regra: "Passiva e Ativa. Seus Remédios do Caçador curam o máximo (6) em vez de 1d6, e você pode usar os usos do Remédios do Caçador para preparar 1 veneno à sua escolha. Cada ponto nesta habilidade dá mais um uso ao Remédios do Caçador (+3 no rank 3).",
        automatico: "os remédios que você criar já saem curando 6; o Remédios do Caçador ganha +1 uso por rank (+1, +2, +3); \"Preparar veneno\" abre a lista dos 6 venenos e cria 1 frasco, gastando um uso do MESMO contador do Remédios do Caçador (fazer remédio ou veneno sai do mesmo saldo).", manual: "" }) }
  });
  await naurenGarantirItemNoPack(packCondicoes, "condicao-ambidestria", {
    name: "Ambidestria: ataque no bloqueio", type: "condicao", img: "icons/magic/lightning/fist-unarmed-strike-blue-green.webp",
    system: { duracaoRodadas: 1, usaProximaAcao: true, proximaAcaoApenasAtaque: true, proximaAcaoSemCusto: true, proximaAcaoConsumir: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Ambidestria (Caçador). Depois de bloquear empunhando duas armas, você realiza um ataque básico como parte do bloqueio.", automatico: "o próximo ataque sai sem custo; some em 1 rodada.", manual: "" }) }
  });
  const trofeu = async (seed, nome, mod) => (await naurenGarantirItemNoPack(packCondicoes, seed, {
    name: nome, type: "condicao", img: "icons/magic/control/buff-flight-wings-purple.webp",
    system: { duracaoModo: "cena", acumulativel: true, acumulosMax: 99, modificadores: [mod],
      descricao: naurenMontarDescricao({ regra: `Origem: Troféu de Caça (Caçador). ${nome} até o fim do combate, por troféu.`, automatico: "soma por acúmulo; sai no fim do combate.", manual: "" }) }
  })).uuid;
  const uuidTrofeuDano = await trofeu("condicao-trofeu-dano", "Troféu: +1 de Dano", { campo: "dano", valor: "1" });
  const uuidTrofeuDefesa = await trofeu("condicao-trofeu-defesa", "Troféu: +1 de Defesa", { campo: "defesa", valor: "1" });
  const uuidTrofeuEstamina = await trofeu("condicao-trofeu-estamina", "Troféu: +1 de Estamina Máxima", { campo: "estamina", valor: "1" });
  const packArmasCac = game.packs.find(pk => pk.metadata.label === "Nauren - Armas");
  const uuidArmaImprovisada = await naurenUuidPorSeed(packArmasCac, "arma-improvisada");
  const uuidInstintoDeSobrevivencia = (await naurenGarantirItemNoPack(packCondicoes, "condicao-instinto-de-sobrevivencia", {
    name: "Instinto de Sobrevivência", type: "condicao", img: "icons/magic/fire/projectile-arrow-fire-purple.webp",
    system: { danoRecebidoPercentual: 50, reduzCustoEstamina: [{ quantidade: "1", tipoItem: "", soCura: false, minimo: "0", soItemNome: "", soCategoriaArma: "Pesada" }],
      duracaoRodadas: 1,
      descricao: naurenMontarDescricao({ regra: "Origem: Instinto de Sobrevivência (Caçador - Sobrevivente). Enquanto durar: recebe metade do dano de qualquer fonte, e ataques com armas pesadas custam 1 a menos de Estamina.", automatico: "aplicada ao sofrer dano 3 vezes na mesma rodada; todo dano que você recebe cai pela metade, inclusive o de Condições (linha \"Dano recebido −50%\"); ataques com arma de categoria Pesada custam 1 a menos; some na rodada seguinte.", manual: "" })
    }
  })).uuid;
  await naurenGarantirItemNoPack(packCondicoes, "condicao-trofeu-de-caca", {
    name: "Troféu de Caça", type: "condicao", img: "icons/magic/death/skull-flames-white-blue.webp",
    system: {
      modificadores: [],
      descricao: naurenMontarDescricao({ regra: "<p><b>Modelo antigo, não é mais usado.</b> O Troféu de Caça (Caçador, Sobrevivente) agora oferece 3 Condições prontas na hora em que você mata um inimigo com a sua Marca: Troféu de Caça: Dano, Defesa ou Estamina.</p>", manual: "pode apagar esta Condição das fichas." })
    }
  });

  const camuflagem = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-camuflagem", {
    name: "Camuflagem", type: "habilidade", img: "icons/magic/water/projectile-arrow-ice-gray-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Suas armadilhas de caça são invisíveis, e o custo para se soltar delas aumenta em 1.", automatico: "quem fica Preso por uma armadilha sua paga +1 para se soltar (o card mostra \"Camuflagem | soltar-se custa 2\").", manual: "a invisibilidade é narrativa: o Mestre decide quem percebe a armadilha." })
    }
  });

  const arsenalDeArmadilhas = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-arsenal-de-armadilhas", {
    name: "Arsenal de Armadilhas", type: "habilidade", img: "icons/weapons/bows/bow-ornamental-gold-blue.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Suas armadilhas de caça aplicam um dos efeitos ao serem ativadas: Explosiva (Queimando 1) ou Destrutiva (Fragmentado 1).", automatico: "ao montar a Armadilha de Caça, escolha Explosiva, Destrutiva ou nenhum; quem a ativar recebe também esse efeito.", manual: "" })
    }
  });
  const instintoDeSobrevivencia = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-instinto-de-sobrevivencia-subclasse", {
    name: "Instinto de Sobrevivência", type: "habilidade", img: "icons/weapons/ammunition/arrow-broadhead-glowing-orange.webp",
    system: {
      usaGatilhos: true,
      gatilhos: [{ evento: "euSofriDano", recurso: "recursoCustom:hitsnarodada", quantidade: "1" }],
      recursosDeclarados: [{ id: "hitsnarodada", nome: "Vezes que sofri dano (rodada)", maxFormula: "3", icone: "fa-heart-crack", cor1: "#3a1a1a", cor2: "#c24b4b", condicaoAoAtingirMax: uuidInstintoDeSobrevivencia, resetarNoEscopo: "rodada" }],
descricao: naurenMontarDescricao({ regra: "Passiva. Ao sofrer dano 3 vezes durante uma rodada, você entra em Instinto de Sobrevivência durante a rodada: recebe metade do dano de qualquer fonte e ataques com armas pesadas custam 1 a menos de Estamina.", automatico: "a barra \"Vezes que sofri dano (rodada)\" conta os golpes (zera a cada rodada); no 3º, você recebe a Condição \"Instinto de Sobrevivência\": todo dano que você recebe pela metade (ataques e Condições) e Arma Pesada −1 Estamina, até a rodada seguinte.", manual: "" })
    }
  });

  const ambidestria = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-ambidestria", {
    name: "Ambidestria", type: "habilidade", img: "icons/skills/ranged/daggers-thrown-salvo-orange.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euBloqueei", recurso: "ataqueBasicoNoAtacante", quantidade: "1", duasArmas: true }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Quando bloquear e estiver empunhando duas armas, pode realizar um ataque básico como parte do bloqueio.", automatico: "bloqueio bem-sucedido com duas armas equipadas: aparece uma janela pequena para atacar na hora quem te atacou, com a arma que você escolher (ataque básico, sem custo). Pode recusar.", manual: "" })
    }
  });
  const trofeuDeCaca = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-trofeu-de-caca", {
    name: "Troféu de Caça", type: "habilidade", img: "icons/magic/death/skull-horned-goat-pentagram-red.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "euMateiAlguem", recurso: "escolherCondicaoEmMim", quantidade: "1", alvoComMinhaCondicaoNome: "Marcado pelo Caçador", opcoesUuids: [uuidTrofeuDano, uuidTrofeuDefesa, uuidTrofeuEstamina] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Após matar um inimigo que esteja com sua Marca do Caçador, escolha 1 dos 3 troféus: +1 de dano, +1 de Defesa ou +1 de Estamina Máxima, durante o combate.", automatico: "ao matar um inimigo que tinha a SUA marca, aparece a escolha entre os 3 troféus; eles somam e saem no fim do combate.", manual: "" })
    }
  });
  const armasDaNatureza = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-armas-da-natureza", {
    name: "Armas da Natureza", type: "habilidade", img: "icons/magic/nature/root-vine-thorned-fire-purple.webp",
    system: {
      descricao: naurenMontarDescricao({ regra: "Passiva. Armas improvisadas para você causam 1d6 de dano ao invés de 1d4.", automatico: "a \"Arma Improvisada\" (compêndio de Armas) passa a causar 1d6 (Ataque Pesado 2d6) para você.", manual: "" })
    }
  });


  const metabolismoSelvagem = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-metabolismo-selvagem", {
    name: "Metabolismo Selvagem", type: "habilidade", img: "icons/magic/unholy/hand-claw-fog-green.webp",
    system: {
      usaGatilhos: true, gatilhos: [{ evento: "recebeuPrioridade", recurso: "removerCondicaoEscolhida", quantidade: "1" }],
      efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "curaBonus", valor: "1" }] }],
      descricao: naurenMontarDescricao({ regra: "Passiva. Curas que tenham você como alvo curam 1 a mais. Sempre que recebe Prioridade de um aliado, pode remover uma Condição que possua sem gastar Estamina.", automatico: "+1 nas curas recebidas; ao receber Prioridade, aparece a lista das suas Condições para remover 1 acúmulo (ou \"Nenhuma\").", manual: "" })
    }
  });
  const mimetismoDeBufalo = await naurenGarantirHabilidadeDeSubclasse(packHabilidades, "habilidade-cacador-mimetismo-de-bufalo", {
    name: "Mimetismo de Búfalo", type: "habilidade", img: "icons/weapons/ammunition/arrow-fletching.webp",
    system: {
      ativo: true, modificadores: [{ campo: "reducaoDano", valor: "2" }, { campo: "movimento", valor: "1", porRank: [{ rank: 2, valor: "2" }, { rank: 3, valor: "3" }] }],
      rankMax: 3,
      descricao: naurenMontarDescricao({ regra: "Passiva. Reduz todo dano sofrido em 2 e aumenta seu Movimento em 1m (rank 1), 2m (rank 2) ou 3m (rank 3).", automatico: "−2 em todo dano sofrido e +rank metros de Movimento na ficha.", manual: "" })
    }
  });

  return [
    {
      id: "camuflagem", x: 17.59, y: 68.79, largura: 4.9, altura: 6.57, nome: "Camuflagem", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: camuflagem.uuid, prerequisitos: []
    },
    {
      id: "destruidora-de-pes", x: 39.48, y: 68.86, largura: 4.95, altura: 6.43, nome: "Destruidora de Pés", tipo: "Habilidade Passiva",
      rankMax: 3, apenasUpgrade: true, itemUuid: uuidArmadilhaDeCaca,
      modificadores: [{ itemAlvoUuid: uuidArmadilhaDeCaca, campo: "acoes.0.templatePersistenteQuantidade", modo: "substituir", valorPorRank: [{ rank: 1, valor: "2d6" }, { rank: 2, valor: "3d6" }, { rank: 3, valor: "4d6" }] }],
      prerequisitos: [{ id: "camuflagem", linhaVisivel: false }]
    },
    {
      id: "arsenal-de-armadilhas", x: 60.94, y: 68.86, largura: 4.9, altura: 6.5, nome: "Arsenal de Armadilhas", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: arsenalDeArmadilhas.uuid, prerequisitos: [{ id: "destruidora-de-pes", linhaVisivel: false }]
    },
    {
      id: "instinto-de-sobrevivencia-subclasse", x: 80.69, y: 68.79, largura: 4.79, altura: 6.36, nome: "Instinto de Sobrevivência", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: instintoDeSobrevivencia.uuid, prerequisitos: [{ id: "arsenal-de-armadilhas", linhaVisivel: false }]
    },
    {
      id: "ambidestria", x: 17.62, y: 80.7, largura: 4.81, altura: 6.6, nome: "Ambidestria", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: ambidestria.uuid, prerequisitos: []
    },
    {
      id: "trofeu-de-caca", x: 39.55, y: 80.32, largura: 4.96, altura: 6.77, nome: "Troféu de Caça", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: trofeuDeCaca.uuid, prerequisitos: [{ id: "ambidestria", linhaVisivel: false }, { id: "destruidora-de-pes", linhaVisivel: false }]
    },
    {
      id: "armas-da-natureza", x: 61.0, y: 80.41, largura: 4.86, altura: 6.52, nome: "Armas da Natureza", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: armasDaNatureza.uuid,
      modificadores: uuidArmaImprovisada ? [
        { itemAlvoUuid: uuidArmaImprovisada, campo: "acoes.0.danos.0.formula", modo: "substituir", valorPorRank: [{ rank: 1, valor: "1d6+@poderAtaque" }] },
        { itemAlvoUuid: uuidArmaImprovisada, campo: "acoes.1.danos.0.formula", modo: "substituir", valorPorRank: [{ rank: 1, valor: "2d6+2*@poderAtaque" }] }
      ] : [], prerequisitos: [{ id: "trofeu-de-caca", linhaVisivel: false }, { id: "arsenal-de-armadilhas", linhaVisivel: false }]
    },
    {
      id: "receita-antiga", x: 17.69, y: 92.09, largura: 4.85, altura: 6.59, nome: "Receita Antiga", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: receitaAntiga.uuid,
      modificadores: [{ itemAlvoUuid: uuidRemediosDoCacador, campo: "acoes.0.consumivelCriadoCuraFormula", modo: "substituir", valorPorRank: [{ rank: 1, valor: "6" }, { rank: 2, valor: "6" }, { rank: 3, valor: "6" }] }],
      prerequisitos: []
    },
    {
      id: "metabolismo-selvagem", x: 39.57, y: 91.93, largura: 4.89, altura: 6.54, nome: "Metabolismo Selvagem", tipo: "Habilidade Passiva",
      rankMax: 1, itemUuid: metabolismoSelvagem.uuid, prerequisitos: [{ id: "receita-antiga", linhaVisivel: false }, { id: "trofeu-de-caca", linhaVisivel: false }]
    },
    {
      id: "mimetismo-de-bufalo", x: 61.09, y: 91.64, largura: 4.96, altura: 6.46, nome: "Mimetismo de Búfalo", tipo: "Habilidade Passiva",
      rankMax: 3, itemUuid: mimetismoDeBufalo.uuid, prerequisitos: [{ id: "metabolismo-selvagem", linhaVisivel: false }, { id: "armas-da-natureza", linhaVisivel: false }]
    }
  ];
}
/**
 * Junta as 3 Subclasses do Caçador (Batedor, Mestre das Bestas,
 * Sobrevivente) NUM ÚNICO item, mesmo padrão das outras classes - a
 * árvore tem estrutura IRREGULAR (10+8+10=28 nós), como Ladino e Sacerdote.
 */
async function naurenSemearSubclasseCacador(pack, packHabilidades, packCondicoes, h, armasDisparoCarregado) {
  const nosBatedor = await naurenSemearSubclasseCacadorBatedor(pack, packHabilidades, packCondicoes, armasDisparoCarregado.distancia);
  const nosMestreDasBestas = await naurenSemearSubclasseCacadorMestreDasBestas(pack, packHabilidades, packCondicoes);
  const nosSobrevivente = await naurenSemearSubclasseCacadorSobrevivente(pack, packHabilidades, packCondicoes, h.armadilhaDeCaca, h.remediosDoCacador);

  await naurenGarantirItemNoPack(pack, "subclasse-cacador", {
    name: "Caçador — Subclasses", type: "subclasse", img: "icons/skills/ranged/arrow-flying-broadhead-metal.webp",
    system: {
      identifier: "cacador-subclasses", classeIdentifier: "cacador",
      descricao: "<p>As 3 vias do Caçador, sobre a mesma árvore: <b>Batedor</b> (topo) - venenos, tiro à distância e precisão letal. <b>Mestre das Bestas</b> (meio) - luta lado a lado com um mascote (grande parte manual, já que o mascote é um Ator separado do Caçador). <b>Sobrevivente</b> (base) - armadilhas, resiliência e o corpo como arma.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("cacador"), zoomFundo: 100,
      nos: [...nosBatedor, ...nosMestreDasBestas, ...nosSobrevivente]
    }
  });
}
















/**
 * Junta as 3 Subclasses do Empíreo (Paixão, Virtude, Sombras) NUM ÚNICO
 * item, mesmo padrão do Druida/Guerreiro.
 */
async function naurenSemearSubclasseEmpireo(pack, packHabilidades, packCondicoes, uuidDarPrioridade) {
  const nosPaixao = await naurenSemearSubclasseEmpireoPaixao(pack, packHabilidades, packCondicoes, uuidDarPrioridade);
  const nosVirtude = await naurenSemearSubclasseEmpireoVirtude(pack, packHabilidades, packCondicoes);
  const nosSombras = await naurenSemearSubclasseEmpireoSombras(pack, packHabilidades, packCondicoes);

  await naurenGarantirItemNoPack(pack, "subclasse-empireo", {
    name: "Empíreo — Subclasses", type: "subclasse", img: "icons/magic/control/silhouette-aura-energy.webp",
    system: {
      identifier: "empireo-subclasses", classeIdentifier: "empireo",
      descricao: "<p>As 3 vias do Empíreo, sobre a mesma árvore: <b>Paixão</b> (topo) - ímpeto, fúria e velocidade em combate. <b>Virtude</b> (meio) - o núcleo da mecânica de Dualidade, incluindo Ambivalência e Elevar a Dualidade. <b>Sombras</b> (base) - medo, isolamento e drenagem emocional.</p>",
      imagemFundo: naurenCaminhoImagemSubclasse("empireo"), zoomFundo: 100,
      nos: [...nosPaixao, ...nosVirtude, ...nosSombras]
    }
  });
}








/**
 * Semeia os 3 Mascotes do Caçador (Cap. VII do manual - Urso Marrom,
 * Cobra Branca, Lobo Cinzento), como Actors do tipo "npc" (mesmo modelo
 * de dados de "personagem", reaproveitando 100% do motor de combate já
 * pronto - Ações, ataques, dano, tudo funciona igual).
 *
 * Os 3 compartilham os mesmos atributos base (For:4 Agi:4 Est:5 Int:2
 * Dest:2), mas os META atributos do manual (Vit:6, Pda:4, Pdm:3, Esp:4)
 * NÃO batem com a fórmula padrão calculada a partir desses atributos -
 * são valores de "bloco de monstro" customizados, então uso um Efeito
 * sempre-ativo com "=" (fixar) pra travar cada um no valor exato do
 * manual, incluindo Vida = Nível×8 como fórmula viva ("=@nivel*8") que
 * recalcula sozinha se o nível do mascote mudar.
 *
 * Fluxo de uso em mesa: quando um jogador usa "Domar Besta", o Mestre
 * arrasta o Actor correspondente deste compêndio pra pasta de Personagens
 * (ou direto pro mapa) e ajusta "Nível" pra bater com o dono - criar um
 * Actor por script a partir de uma Ação de Habilidade não é algo que o
 * sistema automatiza (não existe ainda um "clique aqui pra invocar").
 */
async function naurenSemearMascotes(packMascotes, packCondicoes) {
  const uuids = await naurenUuidsMascotes(packCondicoes);
  for (const def of NAUREN_MASCOTES_INICIAIS) {
    await packMascotes.getIndex({ fields: ["flags.nauren.seedId", "flags.nauren.versaoSeed"] });
    const existente = packMascotes.index.find(i => i.flags?.nauren?.seedId === def.seedId);
    if (existente) {
      const doc = await packMascotes.getDocument(existente._id);
      if ((doc.getFlag("nauren", "versaoSeed") ?? 1) < NAUREN_VERSAO_SEED_MASCOTES) await naurenReconciliarMascote(doc, uuids);
      continue;
    }
    const [ator] = await Actor.createDocuments([{
      name: def.nome, type: "npc", img: def.img,
      system: { nivel: 1, ...NAUREN_VIDA_MASCOTE, atributos: { forca: { value: 4 }, agilidade: { value: 4 }, estamina: { value: 5 }, inteligencia: { value: 2 }, destino: { value: 2 } } },
      prototypeToken: { texture: { src: def.img }, disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY, displayBars: CONST.TOKEN_DISPLAY_MODES.OWNER, bar1: { attribute: "vida" } },
      flags: { nauren: { seedId: def.seedId, versaoSeed: NAUREN_VERSAO_SEED_MASCOTES } }
    }], { pack: packMascotes.collection });
    await ator.createEmbeddedDocuments("Item", naurenItensDoMascote(def.seedId, uuids));
    await naurenPreencherRecursosNoMaximo(ator);
  }
}

/** Mascotes iniciais do Caçador (carta das bestas): Urso Marrom, Cobra Branca e Lobo Cinzento. */
const NAUREN_VERSAO_SEED_MASCOTES = 2;
// Vida = Nível × 8 pela fórmula da ficha (não travada), para o Treinamento de Resistência somar por cima.
const NAUREN_VIDA_MASCOTE = { calculoVida: "customizado", vidaFormula: "@nivel * 8" };
const NAUREN_MASCOTES_INICIAIS = [
  { seedId: "mascote-urso-marrom", nome: "Urso Marrom", img: "icons/creatures/abilities/bear-roar-bite-brown-green.webp" },
  { seedId: "mascote-cobra-branca", nome: "Cobra Branca", img: "icons/creatures/reptiles/serpent-horned-green.webp" },
  { seedId: "mascote-lobo-cinzento", nome: "Lobo Cinzento", img: "icons/creatures/abilities/wolf-heads-swirl-purple.webp" }
];

async function naurenUuidsMascotes(packCondicoes) {
  const bote = await naurenGarantirItemNoPack(packCondicoes, "condicao-bote", {
    name: "Bote", type: "condicao", img: "icons/creatures/reptiles/snake-fangs-bite-green-yellow.webp",
    system: { negativa: "nao", acumulativel: false, removerAoAtacar: true, modificadores: [{ campo: "alcanceBonus", valor: "2" }],
      descricao: naurenMontarDescricao({ regra: "Origem: Bote (Cobra Branca). O corpo retraído dá +2 metros de alcance no primeiro ataque do turno.", automatico: "+2m de alcance; some no primeiro ataque ou no fim do turno.", manual: "" }) }
  });
  return {
    caido: await naurenUuidPorSeed(packCondicoes, "condicao-caido"),
    envenenamento: await naurenUuidPorSeed(packCondicoes, "condicao-envenenamento"),
    fragmentado: await naurenUuidPorSeed(packCondicoes, "condicao-fragmentado"),
    bote: bote?.uuid ?? ""
  };
}

/** Itens (com seedItemMascote) de cada besta inicial. Vida = Nível × 8 e Resistir = nível ficam numa fórmula viva. */
function naurenItensDoMascote(seedId, u) {
  const ehUrso = seedId === "mascote-urso-marrom";
  const stats = { name: "Stats de Mascote", type: "efeito", img: "icons/creatures/abilities/paw-glowing-yellow.webp",
    system: { ativo: true, modificadores: [
      { campo: "defesa", valor: "=13" }, { campo: "movimento", valor: "=6" }, { campo: "estresse", valor: "=3" },
      { campo: "vitalidade", valor: "=6" }, { campo: "poderAtaque", valor: "=4" }, { campo: "poderMagia", valor: "=3" },
      { campo: "espirito", valor: "=4" },
      { campo: ehUrso ? "reducaoDanoAtaque" : "reducaoDano", valor: "=@nivel" }],
      descricao: naurenMontarDescricao({ regra: "Atributos da besta: Força 4, Agilidade 4, Estamina 5, Inteligência 2, Destino 2. Poder de Ataque 4, Poder de Magia 3, Vitalidade 6, Espírito 4. Vida = Nível × 8. Defesa 13, Movimento 6, Estresse 3, Categoria 1.", automatico: `valores travados na ficha; Vida e ${ehUrso ? "a redução de dano de ataques" : "a redução de dano"} sobem com o nível.`, manual: "" }) } };
  const resistir = { name: "Resistir", type: "habilidade", img: "icons/commodities/leather/fur-pelt-bear.webp",
    system: { descricao: naurenMontarDescricao({ regra: ehUrso ? "Passiva. Reduz todo dano sofrido por ataques igual ao nível da besta." : "Passiva. Reduz todo dano sofrido igual ao nível da besta.",
      automatico: ehUrso ? "o dano de ataques, magias e armadilhas cai pelo nível; o dano de Condições não." : "todo dano sofrido cai pelo nível, inclusive o de Condições (em cada acúmulo).", manual: "" }) } };
  const ataque = (nome, dado, cond, extra = {}) => ({ nome, custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
    modoAlvo: "selecionado", modoAlvoTravado: true, danos: [{ formula: `${dado}+@poderAtaque${extra.somaDano ?? ""}`, aplicarNoAlvo: true }],
    condicoesAplicadas: cond ? [{ uuid: cond, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }] : [], ...(extra.acao ?? {}) });
  let proprios = [];
  if (ehUrso) proprios = [
    { name: "Patada", type: "habilidade", img: "icons/creatures/abilities/paw-print-orange.webp",
      system: { acoes: [ataque("Patada", "1d6", u.caido)], descricao: naurenMontarDescricao({ regra: "Ataque básico. Alcance 1m. Custo: 1 Estamina. Causa 1d6 + Poder de Ataque e derruba o alvo (Caído).", automatico: "dano e Caído no acerto.", manual: "" }) } },
    { name: "Investida", type: "habilidade", img: "icons/creatures/abilities/cougar-roar-rush-orange.webp",
      system: { acoes: [{ ...ataque("Investida", "1d6", u.caido), custoEstamina: 2, alcance: "seu deslocamento", usaMoverEscolhendo: true, moverQuem: "eu", moverMetros: "4", moverMomento: "antes" }],
        descricao: naurenMontarDescricao({ regra: "Habilidade. Custo: 2 Estamina. Pode se mover até 4 metros e realizar um ataque de Patada.", automatico: "antes do ataque, clique no mapa onde parar (até 4m); depois sai a Patada (1d6 + Poder de Ataque e Caído).", manual: "" }) } }];
  else if (seedId === "mascote-cobra-branca") proprios = [
    { name: "Mordida", type: "habilidade", img: "icons/creatures/abilities/fangs-teeth-bite.webp",
      system: { acoes: [ataque("Mordida", "1d4", u.envenenamento)], descricao: naurenMontarDescricao({ regra: "Ataque básico. Alcance 1m. Custo: 1 Estamina. Causa 1d4 + Poder de Ataque e Envenenamento 1.", automatico: "dano e 1 acúmulo de Envenenamento no acerto.", manual: "" }) } },
    { name: "Bote", type: "habilidade", img: "icons/creatures/reptiles/snake-fangs-bite-green-yellow.webp",
      system: { usaGatilhos: true, gatilhos: [
        { evento: "inicioTurno", recurso: "condicaoEmMim", efeitoUuid: u.bote, quantidade: "1" },
        { evento: "fimTurno", recurso: "removerCondicaoEmMim", efeitoUuid: u.bote, quantidade: "1" }],
        descricao: naurenMontarDescricao({ regra: "Passiva. No início de cada turno a cobra fica com o corpo retraído: seu primeiro ataque no turno tem alcance aumentado em 2 metros.", automatico: "no início do turno dela entra a Condição \"Bote\" (+2m de alcance), que some no primeiro ataque ou no fim do turno.", manual: "" }) } }];
  else proprios = [
    { name: "Mordida", type: "habilidade", img: "icons/equipment/neck/collar-carved-bone-teeth-ring.webp",
      system: { acoes: [ataque("Mordida", "1d6", u.fragmentado, { somaDano: "+@aliados_6m", acao: { ataqueBonusExtra: "@aliados_6m" } })],
        descricao: naurenMontarDescricao({ regra: "Ataque básico. Alcance 1m. Custo: 1 Estamina. Causa 1d6 + Poder de Ataque e Fragmentado 1.", automatico: "dano e 1 acúmulo de Fragmentado no acerto; já soma a Matilha.", manual: "" }) } },
    { name: "Matilha", type: "habilidade", img: "icons/magic/nature/wolf-paw-glow-teal-blue.webp",
      system: { descricao: naurenMontarDescricao({ regra: "Passiva. O lobo recebe 1 de Poder de Ataque para cada outro aliado que esteja a até 6 metros dele.", automatico: "a Mordida soma +1 no teste de ataque e no dano por aliado a até 6m.", manual: "" }) } }];
  return [stats, resistir, ...proprios].map(i => {
    const d = naurenFixarTipoAlcanceSemeado(foundry.utils.deepClone(i));
    foundry.utils.setProperty(d, "flags.nauren.seedItemMascote", `${seedId}:${i.name}`);
    return d;
  });
}

/**
 * Atualiza um mascote (do compêndio ou já no mundo) para a versão atual da carta:
 * troca os itens da besta (por nome) e mantém o resto (Treinamento de Resistência, Condições...).
 */
async function naurenReconciliarMascote(ator, uuids) {
  const seedId = ator.getFlag("nauren", "seedId");
  if (!NAUREN_MASCOTES_INICIAIS.some(d => d.seedId === seedId)) return false;
  const novos = naurenItensDoMascote(seedId, uuids);
  const nomes = new Set(novos.map(i => i.name));
  const velhos = ator.items.filter(i => ["efeito", "habilidade"].includes(i.type) && nomes.has(i.name) && !i.getFlag("nauren", "treinoResistencia")).map(i => i.id);
  if (velhos.length) await ator.deleteEmbeddedDocuments("Item", velhos);
  await ator.createEmbeddedDocuments("Item", novos);
  await ator.update({ "flags.nauren.versaoSeed": NAUREN_VERSAO_SEED_MASCOTES, "system.calculoVida": NAUREN_VIDA_MASCOTE.calculoVida, "system.vidaFormula": NAUREN_VIDA_MASCOTE.vidaFormula });
  if (!ator.pack) await naurenClamparRecursosAoMaximo(ator);
  return true;
}
/**
 * Semeia "As Feras de Nauren" e demais criaturas do Codex Bestiariun
 * (Vol. 1, Elias Fanderburg) como Atores completos (type "npc"), cada
 * um já com Pigmentos, Ataques e Habilidades embutidos como itens -
 * pronto pra arrastar direto pro mapa. Segue o Sistema de lógica de
 * criação de inimigos (documento de balanceamento oficial) e o guia em
 * docs/criacao-ia/guia-criacao-ia.md, seção 4.9.
 *
 * Princípio importante: os 5 atributos base são copiados EXATAMENTE da
 * ficha do Codex; Vitalidade/Espírito/Poder de Ataque/Poder de Magia/
 * Vida são sempre DEIXADOS PRA O FOUNDRY CALCULAR sozinho (nunca
 * hard-codados) - por isso alguns números finais podem sair 1 ponto
 * diferentes dos que o Codex escreveu à mão pra cada criatura (o Codex
 * foi escrito manualmente, não gerado pela mesma fórmula exata do
 * motor). "Ponto Fraco" nunca vira campo mecânico - sempre uma nota
 * narrativa na descrição (ver guia, seção 4.7).
 */






















async function naurenGarantirAtorNoPack(pack, seedId, nome, img, dadosAtor, itens, categoria = 1, labelPack = "", folderId = null, versao = 0) {
  await pack.getIndex({ fields: ["flags.nauren.seedId", "flags.nauren.versao"] });
  const existente = pack.index.find(i => i.flags?.nauren?.seedId === seedId);
  if (existente && (existente.flags?.nauren?.versao ?? 0) >= versao) return pack.getDocument(existente._id);
  if (existente) { const velho = await pack.getDocument(existente._id); await velho.delete(); } // versão antiga: recria

  const dadosToken = categoria > 1 ? { prototypeToken: { width: categoria, height: categoria } } : {};

  const [ator] = await Actor.createDocuments([{
    name: nome, type: "npc", img,
    // Categoria vai para o campo da ficha (cabeçalho, @categoria/@danoCat...), além do item "Categoria N".
    system: { categoriaMonstro: Math.max(1, Math.min(4, categoria || 1)), ...dadosAtor },
    ...dadosToken,
    ...(folderId ? { folder: folderId } : {}),
    flags: { nauren: { seedId, versao } }
  }], { pack: pack.collection });

  await ator.createEmbeddedDocuments("Item", (itens ?? []).map(i => i ? naurenFixarTipoAlcanceSemeado(foundry.utils.deepClone(i)) : i));
  await naurenPreencherRecursosNoMaximo(ator);
  naurenLog(`Nauren RPG | ${labelPack || pack.metadata.label}: "${nome}" criado.`);
  return ator;
}

async function naurenSemearBestiario(packMonstros, packCondicoes, packPigmentos) {
  async function buscarCondicaoUuid(seedId) {
    await packCondicoes.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packCondicoes.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return "";
    const doc = await packCondicoes.getDocument(entrada._id);
    return doc.uuid;
  }
  async function buscarPigmentoDoc(seedId) {
    await packPigmentos.getIndex({ fields: ["flags.nauren.seedId"] });
    const entrada = packPigmentos.index.find(i => i.flags?.nauren?.seedId === seedId);
    if (!entrada) return null;
    return packPigmentos.getDocument(entrada._id);
  }
  // Copia o item de pigmento (não referencia por UUID - vira uma cópia de
  // verdade no inventário do monstro, igual arrastar da compêndio manualmente).
  async function copiarPigmento(seedId) {
    const doc = await buscarPigmentoDoc(seedId);
    if (!doc) return null;
    return { name: doc.name, type: "cor", img: doc.img, system: foundry.utils.deepClone(doc.system) };
  }

  // Mesma Habilidade universal "Dar Prioridade" que toda Classe recebe
  // (ver naurenSemearHabilidadeDarPrioridade) - copiada direto aqui em
  // vez de referenciada por UUID, já que é totalmente autocontida (não
  // depende de nenhuma Condição). Toda criatura do bestiário ganha isso,
  // igual qualquer personagem jogável desde o nível 1.
  function darPrioridadeParaMonstro() {
    return {
      name: "Dar Prioridade", type: "habilidade", img: "icons/magic/fire/flame-burning-hand-white.webp",
      system: {
        acoes: [{ nome: "Dar Prioridade", custoEstamina: 1, alcance: "9m", modoAlvo: "selecionado", modoAlvoTravado: true, usaDarPrioridade: true }],
        descricao: "<p>Habilidade universal (Cap. III do manual - \"Prioridade Estratégica\"). Concede Prioridade a um aliado à sua escolha - representa uma abertura estratégica, um momento de proteção, ou uma ação coordenada entre companheiros.</p>"
      }
    };
  }

  // Habilidade dedicada "Ponto Fraco", só pra descrição - nunca tem
  // mecânica própria (a regra em si é sempre narrativa, ver seção 4.7 do
  // guia de IA: o jogador declara o alvo antes de rolar, o Mestre soma o
  // número à Defesa daquele ataque específico). Existe só pra aparecer
  // na lista de Habilidades da ficha, pro Mestre consultar sem precisar
  // abrir a descrição de cada Ação de ataque.
  function pontoFracoParaMonstro(texto) {
    return {
      name: "Ponto Fraco", type: "habilidade", img: "icons/skills/targeting/crosshair-arrowhead-blue.webp",
      system: { descricao: texto }
    };
  }

  // Habilidade dedicada "Categoria N", só pra descrição/referência - pro
  // Mestre ver de cara qual Categoria a criatura é, sem precisar abrir a
  // aba Opções. "incluirBonusEstresse": true faz este item TAMBÉM somar
  // +N de Estresse Máximo de verdade (via Efeito Vinculado - "Estresse
  // Máximo" é travado em 2 pelo motor e só sobe por bônus de item, nunca
  // só escrevendo um número em "stress.max" no JSON) - use isso pra
  // criaturas ORIGINAIS onde a fórmula simples "2 + Categoria" já
  // resolve o Estresse Máximo certo. Nas 16 criaturas do Codex já
  // existentes, o Estresse Máximo de cada uma é alcançado por OUTRA
  // Habilidade específica (bate com o número exato do livro, que às
  // vezes diverge dessa fórmula simples) - por isso elas usam
  // "incluirBonusEstresse: false" (o padrão), evitando somar duas vezes.
  function categoriaParaMonstro(n, incluirBonusEstresse = false) {
    const bonusEstresse = incluirBonusEstresse
      ? `Estresse Máximo ${2 + n} (já automatizado: +${n} aqui, somado ao 2 padrão do sistema).`
      : `O Estresse Máximo desta criatura específica já está correto via outra Habilidade (bate com o número exato do Codex, que pode divergir da fórmula simples "2 + Categoria").`;
    return {
      name: `Categoria ${n}`, type: "habilidade", img: "icons/weapons/axes/axe-battle-simple-black.webp",
      system: {
        ativo: incluirBonusEstresse,
        ...(incluirBonusEstresse ? { efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "estresse", valor: String(n) }] }] } : {}),
        descricao: `<p><b>Categoria ${n}</b> (documento de balanceamento, seção 4.9 do guia de IA) - referência pro Mestre. Já usada nesta ficha pra determinar dado de dano, custo de Estamina extra por ataque, tamanho de Token e o multiplicador de Vida (Vitalidade × Categoria × Nível, quando aplicável). ${bonusEstresse}</p>`
      }
    };
  }

  const uuidEnvenenamento = await buscarCondicaoUuid("condicao-envenenamento");
  const uuidCaido = await buscarCondicaoUuid("condicao-caido");
  const uuidSangramento = await buscarCondicaoUuid("condicao-sangramento");
  const uuidCego = await buscarCondicaoUuid("condicao-cego");
  const uuidPreso = await buscarCondicaoUuid("condicao-preso");
  const uuidAmedrontado = await buscarCondicaoUuid("condicao-amedrontado");
  const uuidLoucura = await buscarCondicaoUuid("condicao-loucura");

  // Condição própria do Javatusco (não existe no conjunto universal do
  // Cap. V) - criada aqui, no mesmo compêndio "Nauren - Condições e
  // Venenos" que todas as outras, pra "Enfurecer" poder referenciá-la.
  const enfurecidoJavatusco = await naurenGarantirItemNoPack(packCondicoes, "condicao-enfurecido-javatusco", {
    name: "Enfurecido (Javatusco)", type: "condicao", img: "icons/magic/death/projectile-skull-fire-orange-red.webp",
    system: {
      modificadores: [{ campo: "defesa", valor: "-2" }, { campo: "poderAtaque", valor: "2" }],
      acumulativel: false,
      descricao: naurenMontarDescricao({ regra: "−2 de Defesa e +2 de Poder de Ataque. O Javatusco entra nesse estado ao chegar à metade da Vida (Habilidade Enfurecer).", automatico: "aplicada sozinha quando o Javatusco fica com metade da Vida; os valores entram na ficha." })
    }
  });
  const uuidJavatuscoEnfurecido = enfurecidoJavatusco.uuid;

  // ---- Bestiário v3: Plano de luta e Condições dentro da ficha (só o que está no Códex; nenhuma habilidade inventada)
  const naurenSeedsCondicoesDeMonstro = new Set(["condicao-enfurecido-javatusco", "condicao-preso-no-nariz-gilgash", "condicao-fome-saciada-gilgash", "condicao-brilhos-descontrolados-garuda", "condicao-maldicao-do-lobo", "condicao-uivo-do-bestial", "condicao-mancha-anomalia", "condicao-casulo-aranha", "condicao-veneno-enfraquecimento"]);
  const naurenExtrasDoBestiario = {
    "bestiario-capelia": { plano: "Rodada 1: Eletrificar no primeiro que a atingir e recua com Deslizar. Depois, Morder só em alvos isolados; com menos da metade da Vida, foge e deixa a Regeneração agir. Ponto Fraco 2: ela protege o dorso virando de lado." },
    "bestiario-javatusco": { plano: "Rodada 1: Investida no alvo mais afastado (Atropelador). Depois, Morder quem estiver Caído. Ao chegar à metade da Vida, entra em Enfurecer e só ataca quem o feriu por último. Ponto Fraco 4 na Cabeça: ele abaixa a cabeça ao investir, e esse é o momento de acertar." },
    "bestiario-mao-nyx": { plano: "Rodada 1: fica escondido (Espreitador) e cria a Bolha no ponto de fuga. Ataca com Rasgar sempre o alvo mais frágil e some de novo com o Movimento Ágil. Ponto Fraco 2 no Pescoço: só fica exposto no instante do salto." },
    "bestiario-gilgash": { plano: "Rodada 1: Predador Colossal para marcar a presa e investe (Atropelador, Imparável). Depois, Morder a mesma presa até ela cair; prende com o nariz quem tentar fugir. Ponto Fraco 4 nas Pernas: ele não protege as pernas ao atacar." },
    "bestiario-garuda": { plano: "Rodada 1: Alçar Voo e Queda Radiante no maior grupo. Depois, Garras no alvo que a atingiu e Recuo para ganhar altura. Com menos da metade da Vida, Brilhos Descontrolados e Bênção do Prisma. Ponto Fraco 3 nos Olhos, escondidos atrás das penas: só expostos quando ela mergulha." },
    "bestiario-fera-espiritual": { plano: "Rodada 1: Mimetismo para copiar a arma mais perigosa do grupo. Depois, alterna Agredir e Rajada Luminosa; o Corpo Espectral a deixa atravessar a linha de frente para chegar aos conjuradores. Sem Ponto Fraco: ela se refaz de luz." },
    "bestiario-manequim": { plano: "Fica Inativo até alguém se aproximar. Rodada 1: Realizar Performance para prender a atenção. Depois, Agredir; guarde o Ataque Fatal para o alvo com menos Vida e o Gran Finale para quando tiver três ou mais jogadores perto. Ponto Fraco 3 no Torso." },
    "bestiario-bestial": { plano: "Rodada 1: Vapor Pálido para cobrir a aproximação e Assustador nos mais fracos. Depois, Ataque Feral no alvo que sangra e Mordida Amaldiçoada em quem ainda não foi mordido. Sem Ponto Fraco definido." },
    "bestiario-vorax-famintus": { plano: "Rodada 1: investe no maior grupo (Atropelador, Alcance). Depois, Morder o alvo mais próximo e empurrar os outros; Vigilante impede surpresas. Regenera enquanto não estiver com a Vida baixa: pressione para impedir. Ponto Fraco 5 na Cabeça." },
    "bestiario-anomalia-da-arte": { plano: "Rodada 1: Surgir da Tinta atrás do conjurador. Depois, Pigmentar para manchar os alvos e Rasgar quem estiver mais manchado (o dano cresce por acúmulo). Imparável 8 e Vigilante: não perde tempo com reações. Sem Ponto Fraco." },
    "bestiario-o-orfao": { plano: "Rodada 1: Assustador e Enlouquecedor no grupo. Depois, ataca o alvo com mais Loucura; envenena os que resistirem. Vigilante: não é pego de surpresa. Ponto Fraco 5, sem parte nomeada: descreva como o lugar onde a voz dele falha." },
    "bestiario-quase-apagados": { plano: "Rodada 1: Caminhante do Vazio para se posicionar. Depois, Espada da Vigília no alvo com mais armadura e Apagar para tirar um aliado de vista. Converter ao Nada fica para o final, com o alvo fraco. Sem Ponto Fraco." },
    "bestiario-andarilho-obsidiano": { plano: "Rodada 1: Caminhante do Vazio e Apagar para separar o grupo. Depois, alterna os ataques pesados no alvo com menos Vida; Envenenador e Lacerador somam dano contínuo. Ponto Fraco 5 na Cauda: fica exposta quando ele gira para o ataque em área." },
    "bestiario-aranha-dente-de-leao": { plano: "Rodada 1: Liberar Esporos e Lançar Fio de Teia no mais rápido. Depois, Mordida em quem estiver Preso e Criar Casulo no alvo caído. Sem Ponto Fraco." },
    "bestiario-irma-parasita": { plano: "Rodada 1: Antenas Detectoras do Acaso para achar o alvo com menos Destino. Depois, Antena de Agulha nele e Simbiose Forçada; o Abraço Criptante fica para quem estiver sem Estamina. Ponto Fraco 7 na Cabeça: ela esconde a cabeça entre as antenas." },
    "bestiario-emissario-celestial": { plano: "Rodada 1: Canção do Arrebatamento em quem estiver mais perto. Depois, alterna o Agudo e os ataques de área; Acesso a Todas as Portas o leva para longe de quem o encurralar. Enlouquecedor 5 e Vigilante. Ponto Fraco 7 no Pescoço: ele o expõe ao cantar." }
  };
  async function prepararItensDoMonstro(itens) {
    // Condições próprias da criatura: viram modelo dentro da ficha, referenciado por "self:Nome".
    let texto = JSON.stringify(itens);
    const modelos = [];
    for (const u of [...new Set(texto.match(/Compendium\.[\w.-]+\.Item\.\w+/g) ?? [])]) {
      const d = await fromUuid(u).catch(() => null);
      if (!d || d.type !== "condicao" || !naurenSeedsCondicoesDeMonstro.has(d.getFlag("nauren", "seedId"))) continue;
      const o = d.toObject(); delete o._id;
      o.system.ativo = false;
      o.flags = { ...(o.flags ?? {}), nauren: { ...(o.flags?.nauren ?? {}), modelo: true } };
      modelos.push(o);
      texto = texto.split(JSON.stringify(u)).join(JSON.stringify(`self:${d.name}`));
    }
    const lista = JSON.parse(texto);
    // Áreas: só inimigos e sem atingir a própria criatura (curas: só aliados).
    for (const it of lista) for (const a of it.system?.acoes ?? []) {
      if (a.modoAlvo !== "area" || a.areaDisposicao) continue;
      const soCura = (a.curas ?? []).length && !(a.danos ?? []).length && !(a.condicoesAplicadas ?? []).length;
      a.areaDisposicao = soCura ? "aliados" : "inimigos";
      if (!soCura) a.areaExcluirEu = true;
    }
    return [...lista, ...modelos];
  }
  async function garantirMonstro(seedId, nome, img, dadosAtor, itens, categoria = 1) {
    const extra = naurenExtrasDoBestiario[seedId];
    let itensFinais = await prepararItensDoMonstro(itens);
    if (extra) dadosAtor = { ...dadosAtor, notas: `${dadosAtor.notas ?? ""}<p><b>Plano de luta:</b> ${extra.plano}</p>` };
    return naurenGarantirAtorNoPack(packMonstros, seedId, nome, img, dadosAtor, itensFinais, categoria, "Bestiário", null, 9); // 9: Espreitador automático (Fase 4)
  }

  // ===================== CAPÉLIA (As Feras de Nauren, pág. 19) =====================
  // Nível 1 a 5 (base=1), Categoria 1 a 2 (base=1). Atacante/Suporte
  // híbrido aquático. Atributos somam 16 (Valor Base 3 × 5 + Nível 1),
  // batendo com a fórmula do Passo 2 do guia.
  await garantirMonstro("bestiario-capelia", "Capélia", "icons/creatures/amphibians/frog-confused-green-blue.webp", {
    nivel: 1,
    notas: "<p><b>Descrição:</b> Pequenas criaturas anfíbias bioluminescentes, encontradas em cavernas e regiões alagadas escuras. Evoluem de ovos minúsculos até o tamanho de um Nauriano adulto quando erguidas sobre as patas traseiras. O corpo esguio pulsa em cores vibrantes, especialmente durante o acasalamento ou quando alertam intrusos perto de seus ovos.</p><p><b>Como luta:</b> Prefere fugir e se regenerar a se expor — solta um choque elétrico defensivo na primeira vez que é atingida em combate, e pode deslizar em linha reta derrubando quem estiver no caminho. Sua dieta é majoritariamente herbívora (fungos bioluminescentes e algas), mas possui todas as características físicas de um predador.</p><p><b>História/Origem:</b> Existem relatos dessas feras em cavernas antigas, datados de 500 a 800 anos atrás, ao lado de Naurianos primordiais como \"aliados\". Fêmeas podem gerar em seu corpo uma pedra preciosa (a partir de calcificação da própria alimentação) que vale 100 florins a cada 100 gramas nos mercados de joias.</p><p><b>Dicas para o Mestre:</b> Boa criatura de entrada (nível 1) — ensina o jogador sobre Ponto Fraco (torso, costelas frágeis) sem ser punitiva, já que ela prefere fugir/regenerar a lutar até a morte. Use a Regeneração dela pra criar combates mais longos sem letalidade excessiva.</p>",
    atributos: {
      forca: { value: 5 }, agilidade: { value: 4 }, estamina: { value: 4 },
      inteligencia: { value: 2 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "forca", tabela: [{ nivelMinimo: 1, valor: 5 }, { nivelMinimo: 6, valor: 7 }, { nivelMinimo: 11, valor: 9 }] }
    ],
    nivelBase: 1,
    defesa: 13,
    movimento: 7
    // Vida/Mana/Estamina de Combate/Dados de Destino NÃO são definidos
    // aqui de propósito - garantirMonstro já preenche isso sozinho no
    // máximo (incluindo os Pigmentos abaixo) via
    // naurenPreencherRecursosNoMaximo, depois que os itens forem
    // adicionados. Estresse fica de fora igual sempre (0 é o certo).
  }, [
    await copiarPigmento("pigmento-verde"),
    await copiarPigmento("pigmento-azul"),
    await copiarPigmento("pigmento-rosa"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "espirito", valor: "=4" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Espírito=4), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Ponto Fraco: 2 (sem parte do corpo nomeada na ficha original). Regra de mesa, não automatizada - o jogador declara antes de rolar que está mirando o ponto fraco, e o Mestre soma esse número à Defesa de Capélia só para aquele ataque específico (Cap. III do manual, ver guia de IA seção 4.7). A ficha original não descreve um efeito especial ao acertar.</p>"),
    {
      name: "Peculiaridade: Envenenador 2", type: "habilidade", img: "icons/skills/social/symbol-pyramid-eye.webp",
      system: {
        descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Sempre que Capélia causa dano com um ataque, aplica 2 acúmulos de Envenenamento no alvo - já automatizado (configurado na Ação \"Morder\", em Condições Aplicadas). Este item existe só pra deixar a Peculiaridade visível de cara na lista de Habilidades, pro Mestre saber o que a criatura tem sem precisar abrir cada Ação.</p>"
      }
    },
    {
      name: "Regeneração", type: "habilidade", img: "icons/magic/life/cross-area-circle-green-white.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "estresse", valor: "1" }] }],
        usaUsosPassiva: true, usosPassivaAtual: 3, usosPassivaMax: 3, usosPassivaReset: "cena",
        usaGatilhos: true,
        gatilhos: [
          { evento: "inicioRodada", recurso: "vida", quantidade: "@nivel" },
          { evento: "inicioRodada", recurso: "estresse", quantidade: "-1" }
        ],
        descricao: "<p><b>Passiva, sempre ativa.</b> +1 no limite de Estresse (já automatizado via Efeito Vinculado - some ao 2 padrão do sistema, resultando em 3).</p><p><b>Regeneração (já automatizada, 3x por combate):</b> no início de cada rodada, Capélia recupera seu nível em pontos de vida e perde 1 ponto de Estresse - os dois Gatilhos compartilham o mesmo contador de 3 usos por cena.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Morder", type: "habilidade", img: "icons/creatures/claws/claw-bear-paw-swipe-brown.webp",
      system: {
        acoes: [{
          nome: "Morder", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidEnvenenamento, acumulos: 2, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d6 + Poder de Ataque. Peculiaridade Envenenador 2 - aplica 2 acúmulos de Envenenamento em um acerto (já automatizado).</p>"
      }
    },
    {
      name: "Eletrificar", type: "habilidade", img: "icons/magic/lightning/bolt-strike-blue.webp",
      system: {
        acoes: [{ nome: "Eletrificar", categoria: "Classe", custoMana: 2, modoAlvo: "nenhum" }],
        descricao: "<p><b>Habilidade especial.</b> Custo: 2 Mana (já cobrado automaticamente ao usar). Cria raios rosados nos dentes de Capélia - seu próximo ataque causa +1d6 de dano extra, mas ela recebe 1 ponto de Estresse. <b>Totalmente manual daqui em diante</b> - o sistema não tem um jeito de \"o próprio usuário sofre um custo\" numa Ação sem alvo, nem um buff temporário de 1 uso só pro próximo ataque. Some manualmente +1d6 ao próximo Morder e aplique 1 de Estresse em Capélia.</p>"
      }
    },
    {
      name: "Deslizar", type: "habilidade", img: "icons/magic/water/wave-water-blue.webp",
      system: {
        acoes: [{
          nome: "Deslizar", categoria: "Classe", custoEstamina: 1, modoAlvo: "area",
          usaTemplate: true, templateTipo: "ray", templateTamanho: 6,
          condicoesAplicadas: [{ uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação anunciada.</b> Custo: 1 Estamina. Desliza em linha reta por 6 metros, derrubando (Caído) todos na área de efeito - já automatizado (área em linha, sem teste de ataque).</p>"
      }
    }
  ], 1); // Categoria 1 a 2 (base 1) - token 1x1, tamanho padrão do Foundry

  // ===================== JAVATUSCO (As Feras de Nauren, pág. 20-21) =====================
  // Nível 1 a 5 (base=1), Categoria 2 a 3 (base=2). Atacante bruto,
  // territorial. Atributos somam 16 (Valor Base 3 × 5 + Nível 1).
  // Atributos principais (marcados com * na ficha original): Força e
  // Estamina.
  await garantirMonstro("bestiario-javatusco", "Javatusco", "icons/creatures/mammals/livestock-pig-green.webp", {
    nivel: 1,
    notas: "<p><b>Descrição:</b> Também chamado de Javali das Chamas (Phaxx Dudu), vive em grandes bandos por toda a Casa Eisenlorg — centenas de indivíduos e um único macho, com o dobro do tamanho das fêmeas. Pelos superdesenvolvidos e extremamente inflamáveis; quando em chamas, ficam ainda mais furiosos e causam dano extra.</p><p><b>Como luta:</b> Defende-se principalmente contra ameaças vindas de cima (couraça natural nas costas) — abaixa a cabeça pra se proteger, expondo o focinho sensível. Fica enfurecido (perde Defesa, ganha Poder de Ataque) ao chegar à metade da vida. Ataca em investida e usa grunhidos pra causar Estresse em área.</p><p><b>História/Origem:</b> Comportamento de bando adquirido após séculos sendo caçados por Proto-Dragões, que os têm como uma das principais fontes de alimento — daí a agressividade extrema com qualquer aproximação. Crinas vendidas por até 25 florins cada em cidades comerciantes (setas/flechas flamejantes, armaduras de malha improvisada); a carne é imprópria pro consumo (exceto pelos próprios Proto-Dragões).</p><p><b>Dicas para o Mestre:</b> Funciona bem como encontro de \"manada\" — vários Javatuscos de uma vez, já que vivem em bando. A Peculiaridade Bando reforça isso mecanicamente. Bom gancho de aventura: soldados que tentaram enfrentar um macho e nunca voltaram (ver a citação de abertura do Lorde Eismond).</p>",
    calculoVida: "customizado",
    vidaFormula: "10",
    atributos: {
      forca: { value: 5 }, agilidade: { value: 3 }, estamina: { value: 6 },
      inteligencia: { value: 1 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "forca", tabela: [{ nivelMinimo: 1, valor: 5 }, { nivelMinimo: 6, valor: 7 }, { nivelMinimo: 11, valor: 9 }] },
      { atributo: "estamina", tabela: [{ nivelMinimo: 1, valor: 6 }, { nivelMinimo: 6, valor: 8 }, { nivelMinimo: 11, valor: 10 }] }
    ],
    nivelBase: 1,
    defesa: 13,
    movimento: 7
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-vermelho-poder-de-ataque"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=5" }, { campo: "estresse", valor: "=5" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=10, Poder de Ataque=5, Estresse Máximo=5), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(2),
    pontoFracoParaMonstro("<p>Ponto Fraco: 4, Cabeça. Regra de mesa, não automatizada - some +4 na Defesa do Javatusco só quando o jogador declarar que está mirando a cabeça antes de rolar. Se acertar mesmo assim, o Javatusco fica Atordoado por 1 turno - aplique a condição \"Atordoado\" manualmente.</p>"),
    {
      name: "Peculiaridade: Atropelador 2", type: "habilidade", img: "icons/skills/melee/strike-hammer-destructive-blue.webp",
      system: {
        descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao acertar um ataque, todo inimigo adjacente ao alvo sofre 2 de dano direto - já automatizado (configurado na Ação \"Morder\").</p>"
      }
    },
    {
      name: "Peculiaridade: Bando 1", type: "habilidade", img: "icons/environment/people/group.webp",
      system: {
        descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> +1 em testes de ataque para cada aliado a até 6 metros - já automatizado (configurado na Ação \"Morder\" via \"@aliados_6m\").</p>"
      }
    },
    {
      name: "Antigo e Resistente", type: "habilidade", img: "icons/magic/defensive/shield-barrier-flaming-diamond-teal.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "estresse", valor: "2" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> +2 no limite de Estresse (some ao +1 do Pigmento Preto e ao 2 padrão do sistema, resultando em 5, batendo com a ficha original).</p>"
      }
    },
    {
      name: "Defesa Espinhosa", type: "habilidade", img: "icons/creatures/abilities/stinger-spine-horn-blood.webp",
      system: {
        usaGatilhos: true,
        gatilhos: [{ evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "@nivel", filtroAlcanceAtaque: "corpoACorpo" }],
        descricao: naurenMontarDescricao({ regra: "Quando o Javatusco sofre dano de um ataque corpo a corpo, o atacante sofre o nível do Javatusco em dano.", automatico: "Gatilho \"Eu sofri dano\" filtrado para ataques corpo a corpo (campo Golpe da Ação do atacante); ataques à distância e dano de Condição não disparam.", manual: "" })
      }
    },
    {
      name: "Enfurecer", type: "habilidade", img: "icons/creatures/abilities/bear-roar-bite-brown.webp",
      system: {
        usaGatilhos: true,
        gatilhos: [{ evento: "metadeVida", recurso: `condicaoEmMim:${uuidJavatuscoEnfurecido}`, quantidade: "1" }],
        descricao: "<p><b>Passiva.</b> Ao atingir metade dos pontos de vida, fica Enfurecido (-2 Defesa, +2 Poder de Ataque) - já automatizado via Gatilho \"Fiquei com metade de Vida\". <b>Variante manual:</b> se a crina do Javatusco estiver em chamas (ver Curiosidade I), o bônus de Poder de Ataque sobe pra +4 em vez de +2 - ajuste manualmente nesse caso.</p>"
      }
    },
    {
      name: "Morder", type: "habilidade", img: "icons/skills/wounds/bone-broken-tooth-fang-red.webp",
      system: {
        acoes: [{
          nome: "Morder", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          ataqueBonusExtra: "1*@aliados_6m",
          danos: [{ formula: "1d8+@poderAtaque", aplicarNoAlvo: true }],
          usaAtropelador: true, atropeladorQuantidade: "2", atropeladorRaio: "1"
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d8 + Poder de Ataque. Peculiaridades Atropelador 2 e Bando 1 já automatizadas nesta Ação.</p><p><b>Variante manual:</b> com a crina em chamas (Curiosidade I), o dado de dano sobe pra 1d10 em vez de 1d8 - ajuste manualmente nesse caso.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Investida", type: "habilidade", img: "icons/creatures/abilities/cougar-roar-rush-orange.webp",
      system: {
        acoes: [{
          nome: "Investida", categoria: "Classe", custoEstamina: 2, ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "area", usaTemplate: true, templateTipo: "ray", templateTamanho: 6,
          danos: [{ formula: "1d8+@poderAtaque", aplicarNoAlvo: true }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada.</b> Custo: 2 Estamina. Percorre uma linha reta de 6 metros, realizando um ataque contra cada alvo na área - já automatizado (área em linha, mesmo dano de Morder).</p>"
      }
    },
    {
      name: "Grunhido Assustador", type: "habilidade", img: "icons/magic/control/fear-fright-monster-grin-purple-blue.webp",
      system: {
        acoes: [{
          nome: "Grunhido Assustador", categoria: "Classe", custoMana: 1, ehAtaque: false,
          modoAlvo: "area", usaTemplate: true, templateTipo: "circle", templateTamanho: 3,
          gastosRecurso: [{ recurso: "estresse", quantidade: "1", ativo: true, soSeAcertar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada.</b> Custo: 1 Mana. Causa 1 de Estresse em cada alvo a até 3 metros do Javatusco - já automatizado (área ao redor de si mesmo).</p>"
      }
    }
  ], 2); // Categoria 2 a 3 (base 2) - token 2x2

  // ===================== MAO NYX (As Feras de Nauren, pág. 22-23) =====================
  // Nível 1 a 5 (base=1), Categoria 1 a 2 (base=1). Suporte/esquivo.
  // Atributos principais (marcados com * na ficha original): Agilidade e Destino.
  await garantirMonstro("bestiario-mao-nyx", "Mao Nyx", "icons/creatures/mammals/humanoid-fox-cat-archer.webp", {
    nivel: 1,
    notas: "<p><b>Descrição:</b> Criatura elegante do Vale Lazuli, com juba majestosa que inspirou vestimentas de nobreza (incluindo o robe da rainha Ingrid Sternvaloir). Passa boa parte do dia construindo e descansando sobre bolhas resistentes, protegida de predadores — em especial as fêmeas, que dormem de 10 a 12 horas seguidas.</p><p><b>Como luta:</b> Extremamente ágil e esquiva (recebe metade do dano de queda). A mana acumulada na juba a protege — perder mana reduz dano recebido. Pode criar bolhas de mana que cegam o alvo e explodem se removidas ou se o alvo sofrer dano.</p><p><b>História/Origem:</b> Espécie em extinção por causa da caça às jubas (vendidas por até 300 florins). Curiosa e dócil por natureza, o que ironicamente facilita sua própria captura — se aproxima de estranhos com olhar curioso ao invés de fugir.</p><p><b>Dicas para o Mestre:</b> Ótima criatura pra uma cena que não é sobre matar — os jogadores podem se deparar com uma Mao Nyx dócil e ter que decidir se a caçam (pela juba valiosa) ou a deixam em paz. O Ponto Fraco (pescoço) é bem específico e conectado à mecânica de bolhas, dá pra narrar taticamente.</p>",
    atributos: {
      forca: { value: 2 }, agilidade: { value: 4 }, estamina: { value: 4 },
      inteligencia: { value: 2 }, destino: { value: 3 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "agilidade", tabela: [{ nivelMinimo: 1, valor: 4 }, { nivelMinimo: 6, valor: 6 }, { nivelMinimo: 11, valor: 8 }] },
      { atributo: "destino", tabela: [{ nivelMinimo: 1, valor: 3 }, { nivelMinimo: 6, valor: 5 }, { nivelMinimo: 11, valor: 7 }] }
    ],
    nivelBase: 1,
    defesa: 10,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-roxo"),
    await copiarPigmento("pigmento-azul"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=3" }, { campo: "espirito", valor: "=5" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Poder de Ataque=3, Espírito=5), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Ponto Fraco: 2, Pescoço. Regra de mesa, não automatizada - some +2 na Defesa só quando o jogador declarar que está mirando o pescoço. Se acertar, Mao Nyx fica incapaz de usar \"Criar Bolha\" - desative essa Habilidade manualmente até o fim do combate.</p>"),
    {
      name: "Peculiaridade: Lacerador 1", type: "habilidade", img: "icons/skills/wounds/injury-triple-slash-bleed.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 1 acúmulo de Sangramento no alvo - já automatizado (configurado na Ação \"Rasgar\").</p>" }
    },
    {
      name: "Peculiaridade: Espreitador 3", type: "habilidade", img: "icons/magic/perception/eye-slit-orange.webp",
      system: { ativo: true, movimentoSemPrioridadeMetros: "3", descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Se Mao Nyx se mover até 3 metros no turno, esse movimento não gera Prioridade. <b>Automático:</b> ao chegar perto de um inimigo dentro desses 3 m, o card de Aproximação diz que não gera Prioridade; acima disso, a Prioridade é oferecida normalmente.</p>" }
    },
    {
      name: "Movimento Ágil", type: "habilidade", img: "icons/creatures/abilities/wings-birdlike-blue.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "vantagemEsquiva", valor: "vantagem" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Facilidade em testes de Esquiva - já automatizado (rola 2d20, usa o maior). <b>Manual:</b> recebe metade do dano de queda (sem campo dedicado no sistema pra isso).</p>"
      }
    },
    {
      name: "Proteção Astral", type: "habilidade", img: "icons/magic/defensive/shield-barrier-glowing-triangle-blue.webp",
      system: {
        usaUsosPassiva: true, usosPassivaAtual: 2, usosPassivaMax: 2, usosPassivaReset: "cena",
        reducaoDanoPorUso: "4",
        descricao: "<p><b>Passiva.</b> Ao sofrer dano, reduz 4 (aproximadamente \"gasta 2 de Mana\" da ficha original, convertido pra um limite de 2 usos por combate, já que Espírito 5 ÷ 2 por uso ≈ 2 vezes) - já automatizado via \"Redução de Dano por Uso\".</p>"
      }
    },
    {
      name: "Rasgar", type: "habilidade", img: "icons/creatures/claws/claw-bear-paw-swipe-red.webp",
      system: {
        acoes: [{
          nome: "Rasgar", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidSangramento, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d6 + Poder de Ataque. Peculiaridade Lacerador 1 já automatizada nesta Ação.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Criar Bolha", type: "habilidade", img: "icons/magic/water/orb-water-bubbles.webp",
      system: {
        usaUsosPassiva: true, usosPassivaAtual: 3, usosPassivaMax: 3, usosPassivaReset: "cena",
        acoes: [{
          nome: "Criar Bolha", categoria: "Classe", custoEstamina: 1, custoMana: 1, alcance: "6m",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          condicoesAplicadas: [{ uuid: uuidCego, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial, 3 usos por combate (já automatizado via Usos Passivos - compartilha o limite com o custo da Ação abaixo).</b> Custo: 1 Estamina + 1 Mana. Aplica Cego num alvo a até 6m (já automatizado). <b>Manual:</b> a bolha explode causando 1d4+PdM de dano se a condição Cego for removida ou o alvo sofrer dano, e a condição some sozinha sem causar dano depois de 1 rodada se ninguém mexer nela - o sistema não tem um gatilho de \"quando esta condição específica é removida\", então acompanhe isso manualmente.</p>"
      }
    }
  ], 1); // Categoria 1 a 2 (base 1) - token 1x1

  // ===================== GILGASH (As Feras de Nauren, pág. 23-24) =====================
  // Nível 6 a 10 (base=4), Categoria 3 a 4 (base=3). Atacante colossal.
  // Atributos principais (marcados com * na ficha original): Força e Estamina.
  const presoNoNarizGilgash = await naurenGarantirItemNoPack(packCondicoes, "condicao-preso-no-nariz-gilgash", {
    name: "Preso no Nariz (Gilgash)", type: "condicao", img: "icons/magic/control/debuff-chains-ropes-net-red-orange.webp",
    system: {
      modificadores: [{ campo: "movimento", valor: "=0" }, { campo: "vantagemAtaque", valor: "desvantagem" }],
      efeitosPeriodicos: [{ recurso: "dano", formula: "1d6", aumentaPorAcumulo: false, porTurno: true }],
      acumulativel: false,
      descricao: naurenMontarDescricao({ regra: "Igual a Preso/Agarrado (Movimento 0 e ataques com Dificuldade), mais 1d6 de dano no início de cada turno. Não termina sozinha.", automatico: "Movimento 0, Dificuldade nos ataques e o dano de 1d6 no início de cada turno.", manual: "remover quando o alvo se soltar ou o Mestre decidir." })
    }
  });
  const uuidPresoNarizGilgash = presoNoNarizGilgash.uuid;
  const fomeSaciadaGilgash = await naurenGarantirItemNoPack(packCondicoes, "condicao-fome-saciada-gilgash", {
    name: "Fome Saciada (Gilgash)", type: "condicao", img: "icons/consumables/meat/drumstick-bone-pink.webp",
    system: {
      modificadores: [{ campo: "vida", valor: "10" }],
      acumulativel: true, acumulosMax: 99,
      descricao: naurenMontarDescricao({ regra: "+10 de Vida máxima por acúmulo. Gilgash ganha 1 acúmulo cada vez que mata uma criatura (Predador Colossal).", automatico: "o acúmulo entra sozinho quando Gilgash mata alguém; a Vida máxima sobe 10 por acúmulo." })
    }
  });
  const uuidFomeSaciadaGilgash = fomeSaciadaGilgash.uuid;

  await garantirMonstro("bestiario-gilgash", "Gilgash", "icons/creatures/mammals/beast-horned-scaled-glowing-orange.webp", {
    nivel: 6,
    notas: "<p><b>Descrição:</b> Apex Gilgash — \"Abençoado\" no idioma nativo — é uma das maiores feras já registradas, com narina superdesenvolvida e calcificada usada pra detectar e perfurar, e pernas fortes para grandes saltos. Cresce continuamente após cada refeição bem-sucedida, num ciclo aparentemente sem limite natural.</p><p><b>Como luta:</b> Reduz todo dano sofrido em um valor igual ao próprio nível (Apex). Tem facilidade em ataques contra alvos menores e dano extra contra alvos maiores — e cresce ainda mais (10 de vida máxima) ao matar uma presa. Pode prender vítimas no próprio nariz com Perfurar, ou saltar e cair sobre uma área com Pisar.</p><p><b>História/Origem:</b> Vive isolado a vida toda, salvo raros casos de comportamento de bando quando Proto-Dragões invadiram territórios de caça em Solaralto (cerca de 50 anos atrás). Emite um assobio agudo audível a centenas de metros — os habitantes das póleis o reconhecem como aviso pra recolher rebanhos. Seu couro é muito valorizado por coureiros (armaduras reforçadas).</p><p><b>Dicas para o Mestre:</b> Boa \"boss fight\" isolada de nível médio — sem aliados, então o combate é sobre attrition contra a redução de dano dele. O Ponto Fraco (pernas) é a única forma confiável de neutralizá-lo rápido, já que seu centro de equilíbrio depende delas.</p>",
    calculoVida: "customizado",
    vidaFormula: "135",
    atributos: {
      forca: { value: 7 }, agilidade: { value: 4 }, estamina: { value: 7 },
      inteligencia: { value: 1 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "forca", tabela: [{ nivelMinimo: 6, valor: 7 }, { nivelMinimo: 11, valor: 9 }, { nivelMinimo: 16, valor: 11 }] },
      { atributo: "estamina", tabela: [{ nivelMinimo: 6, valor: 7 }, { nivelMinimo: 11, valor: 9 }, { nivelMinimo: 16, valor: 11 }] }
    ],
    nivelBase: 6,
    defesa: 13,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-branco-vitalidade"),
    await copiarPigmento("pigmento-verde"),
    await copiarPigmento("pigmento-vermelho-poder-de-ataque"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=6" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=135, Poder de Ataque=6), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(3),
    pontoFracoParaMonstro("<p>Ponto Fraco: 4, Pernas. Regra de mesa, não automatizada - some +4 na Defesa de Gilgash só quando o jogador declarar que está mirando as pernas. Se acertar, Gilgash cai imediatamente - aplique a condição \"Caído\" manualmente, sem precisar de teste adicional.</p>"),
    {
      name: "Peculiaridade: Alcance 2", type: "habilidade", img: "icons/skills/melee/spear-tips-double-purple.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ataques de Gilgash têm alcance +2 metros - já automatizado (configurado na Ação \"Morder\").</p>" }
    },
    {
      name: "Peculiaridade: Atropelador 5", type: "habilidade", img: "icons/skills/melee/strike-hammer-destructive-blue.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao acertar um ataque, todo inimigo adjacente ao alvo sofre 5 de dano direto - já automatizado (configurado na Ação \"Morder\").</p>" }
    },
    {
      name: "Peculiaridade: Imparável 5", type: "habilidade", img: "icons/skills/melee/strike-blade-blood-red.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Causa 5 de dano mesmo se o alvo Bloquear com sucesso - já automatizado (configurado na Ação \"Morder\").</p>" }
    },
    {
      name: "Apex", type: "habilidade", img: "icons/magic/death/skeleton-dinosaur-skull-tan.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "reducaoDano", valor: "@nivel" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Reduz todo dano sofrido em um valor igual ao nível de Gilgash - já automatizado via Efeito Vinculado (\"@nivel\").</p>"
      }
    },
    {
      name: "Predador Colossal", type: "habilidade", img: "icons/creatures/mammals/cat-hunched-glowing-red.webp",
      system: {
        usaGatilhos: true,
        gatilhos: [{ evento: "euMateiAlguem", recurso: `condicaoEmMim:${uuidFomeSaciadaGilgash}`, quantidade: "1" }],
        descricao: "<p><b>Passiva.</b> Ao matar uma criatura, Gilgash ganha 10 de Vida Máxima (acumula indefinidamente) - já automatizado via Gatilho \"Eu matei alguém\". <b>Manual:</b> facilidade em ataques contra alvos MENORES que Gilgash, e +1 dado de dano contra alvos MAIORES - o sistema não compara tamanho de criaturas automaticamente, aplique manualmente (facilidade no ataque, ou um dado extra na fórmula de dano daquela rolagem).</p>"
      }
    },
    {
      name: "Morder", type: "habilidade", img: "icons/creatures/abilities/fang-tooth-venomous.webp",
      system: {
        acoes: [{
          nome: "Morder", custoEstamina: 3, alcance: "3m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d10+@poderAtaque", aplicarNoAlvo: true }],
          usaAtropelador: true, atropeladorQuantidade: "5", atropeladorRaio: "1",
          imparavelQuantidade: "5"
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d10 + Poder de Ataque. Alcance já +2m (Peculiaridade Alcance 2). Peculiaridades Atropelador 5 e Imparável 5 já automatizadas nesta Ação.</p>"
      }
    },
    {
      name: "Perfurar", type: "habilidade", img: "icons/weapons/fist/claw-tech-spike-red.webp",
      system: {
        acoes: [{
          nome: "Perfurar", categoria: "Classe", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "2d10+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidPresoNarizGilgash, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial.</b> Custo: 2 Estamina. 2d10 + Poder de Ataque, aplica \"Preso no Nariz (Gilgash)\" (Movimento 0, dificuldade em ataques, 1d6/turno) - já automatizado. <b>Restrição manual:</b> só pode ser usada se Gilgash tiver se movido em linha reta 3 metros antes - o sistema não verifica pré-condições de movimento, acompanhe isso na narração.</p>"
      }
    },
    {
      name: "Pisar", type: "habilidade", img: "icons/magic/earth/explosion-lava-stone-orange.webp",
      system: {
        acoes: [{
          nome: "Pisar", categoria: "Classe", custoEstamina: 1, usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "rodada",
          modoAlvo: "area", usaTemplate: true, templateTipo: "circle", templateTamanho: 4,
          danos: [{ formula: "2d10", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada, 1x por rodada (já automatizado via Usos).</b> Custo: 1 Estamina. Gilgash salta até 3m e causa 2d10 de dano + Caído em tudo num raio de 4m - já automatizado (área, sem teste de ataque). <b>Manual:</b> se Gilgash estiver com \"Preso no Nariz\", remove essa condição automaticamente ao usar Pisar - o sistema não remove condições de si mesmo como efeito colateral de uma Ação, remova manualmente.</p>"
      }
    }
  ], 3); // Categoria 3 a 4 (base 3) - token 3x3

  // ===================== GARUDA (As Feras de Nauren, pág. 25-26) =====================
  // Nível 6 a 10 (base=4), Categoria 1 a 2 (base=1). Suporte/voadora.
  // Atributos principais (marcados com * na ficha original): Agilidade e Destino.
  const brilhosDescontroladosGaruda = await naurenGarantirItemNoPack(packCondicoes, "condicao-brilhos-descontrolados-garuda", {
    name: "Brilhos Descontrolados (Garuda)", type: "condicao", img: "icons/magic/light/explosion-star-glow-orange.webp",
    system: {
      modificadores: [{ campo: "vantagemAtaqueRecebido", valor: "desvantagem" }],
      acumulativel: false, duracaoRodadas: 1,
      descricao: naurenMontarDescricao({ regra: "Ataques contra Garuda são feitos com Dificuldade, por 1 rodada.", automatico: "Dificuldade nos ataques contra ela; sai sozinha depois de 1 rodada." })
    }
  });
  const uuidBrilhosDescontroladosGaruda = brilhosDescontroladosGaruda.uuid;

  await garantirMonstro("bestiario-garuda", "Garuda", "icons/creatures/birds/corvid-call-sound-blue.webp", {
    nivel: 6,
    notas: "<p><b>Descrição:</b> Ave majestosa das Terras de Ouro, penas da cor de céu estrelado com marcas sagradas ligadas ao destino. Vista como símbolo religioso — penitentes oram ao vê-la cruzar os céus, e há relatos de punição divina contra quem tenta caçá-la.</p><p><b>Como luta:</b> Combate aéreo — levanta voo no início do combate e de cada rodada. Ataca com as garras (duas vezes por ataque básico) e pode recuar rapidamente em prioridade. Exala cores das penas pra dificultar ataques contra si, e pode forçar um sucesso ou falha automática no próximo Dado de Destino usado.</p><p><b>História/Origem:</b> Vive em famílias monogâmicas por até dois séculos, cuidando dos filhotes até a fase adulta. Fortemente ligada ao Prisma e ao destino, de forma que parece quase inconsciente disso — suas investidas são precisas demais, \"como se estivessem destinadas a acontecer\". Pés considerados um amuleto de sorte por caçadores (lendariamente).</p><p><b>Dicas para o Mestre:</b> Combate aéreo puro — force os jogadores a lidar com alcance e verticalidade. O Ponto Fraco (asas) reduz a movimentação/impede ataques aéreos, dando um alvo tático claro pra times sem meios de voar. Boa pra encontros com peso narrativo religioso/sagrado.</p>",
    atributos: {
      forca: { value: 2 }, agilidade: { value: 8 }, estamina: { value: 5 },
      inteligencia: { value: 2 }, destino: { value: 5 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "agilidade", tabela: [{ nivelMinimo: 6, valor: 8 }, { nivelMinimo: 11, valor: 10 }, { nivelMinimo: 16, valor: 12 }] },
      { atributo: "destino", tabela: [{ nivelMinimo: 6, valor: 5 }, { nivelMinimo: 11, valor: 7 }, { nivelMinimo: 16, valor: 9 }] }
    ],
    nivelBase: 6,
    defesa: 12,
    movimento: 8
  }, [
    await copiarPigmento("pigmento-branco-poder-de-ataque"),
    await copiarPigmento("pigmento-dourado"),
    await copiarPigmento("pigmento-azul"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=5" }, { campo: "poderMagia", valor: "=5" }, { campo: "espirito", valor: "=7" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Poder de Ataque=5, Poder de Magia=5, Espírito=7), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Ponto Fraco: 3, Olhos (escondidos atrás de uma fileira de penas azuis). Regra de mesa, não automatizada - some +3 na Defesa só quando o jogador declarar que está mirando os olhos. A ficha original não descreve um efeito especial ao acertar, além do bônus de Defesa em si.</p>"),
    {
      name: "Peculiaridade: Lacerador 2", type: "habilidade", img: "icons/skills/wounds/injury-triple-slash-bleed.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 2 acúmulos de Sangramento no alvo - já automatizado (configurado na Ação \"Garras\").</p>" }
    },
    {
      name: "Queda Radiante", type: "habilidade", img: "icons/magic/light/beams-rays-orange-purple.webp",
      system: { descricao: "<p><b>Passiva.</b> Enquanto estiver voando, o movimento de Garuda em direção a alvos não gera Prioridade. <b>Não automatizável</b> - o sistema não tem detecção automática de \"movimento gera Prioridade\" pra suprimir (julgamento do Mestre, Cap. III do manual).</p>" }
    },
    {
      name: "Alçar Voo", type: "habilidade", img: "icons/magic/control/buff-flight-wings-runes-purple.webp",
      system: { descricao: "<p><b>Passiva.</b> No início do combate e de cada rodada, Garuda pode levantar voo até 8 metros de altura, se possível. Puramente narrativo/posicional - sem efeito mecânico dedicado no sistema.</p>" }
    },
    {
      name: "Garras", type: "habilidade", img: "icons/weapons/fist/claw-straight-gold.webp",
      system: {
        acoes: [{
          nome: "Garras", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          usaMultiplosAtaques: true, quantidadeAtaques: "2",
          danos: [{ formula: "1d4+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidSangramento, acumulos: 2, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico.</b> Realiza 2 ataques (já automatizado via Múltiplos Ataques), cada um 1d4 + Poder de Ataque. Peculiaridade Lacerador 2 já automatizada.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Recuo", type: "habilidade", img: "icons/magic/unholy/energy-smoke-pink.webp",
      system: { descricao: "<p><b>Habilidade especial, somente em Prioridade.</b> Custo: 2 Estamina. Move-se até 12m em qualquer direção. Puramente narrativo/posicional - use a Ação de Movimento normal quando Garuda receber Prioridade.</p>" }
    },
    {
      name: "Brilhos Descontrolados", type: "habilidade", img: "icons/magic/light/explosion-glow-spiral-yellow.webp",
      system: {
        acoes: [{ nome: "Brilhos Descontrolados", categoria: "Classe", custoMana: 3, modoAlvo: "nenhum", condicaoEmMimUuid: uuidBrilhosDescontroladosGaruda, condicaoEmMimAcumulos: "1" }],
        descricao: "<p><b>Habilidade especial.</b> Custo: 3 Mana. Até a próxima rodada, ataques contra Garuda são feitos com dificuldade - já automatizado (aplica a condição \"Brilhos Descontrolados\" nela mesma).</p>"
      }
    },
    {
      name: "Bênção do Prisma", type: "habilidade", img: "icons/weapons/axes/axe-crooked-crystal-pink.webp",
      system: { descricao: "<p><b>Habilidade especial.</b> Custo: 1 Mana. O próximo Dado de Destino usado por Garuda garante um sucesso ou uma falha (escolha do jogador). Puramente narrativo - o sistema não modela \"forçar o resultado de uma próxima rerrolagem\", decida na hora com o Mestre.</p>" }
    }
  ], 1); // Categoria 1 a 2 (base 1) - token 1x1

  // ===================== FERA ESPIRITUAL (As Feras de Nauren, pág. 28-29) =====================
  // Nível 11 a 15 (base=5), Categoria 1 a 3 (base=1). Suporte/etéreo,
  // muito mais forte que as Feras anteriores. Atributo principal
  // (marcado com * na ficha original): Destino. Ficha original não
  // mostra "Ponto Fraco" pra esta criatura (único caso entre as Feras).
  await garantirMonstro("bestiario-fera-espiritual", "Fera Espiritual", "icons/creatures/magical/spirit-mischief-fire-ice-blue.webp", {
    nivel: 11,
    notas: "<p><b>Descrição:</b> Manifestação espiritual ligada a um caçador que \"dominou\" a fera em vida — sua forma pode ser qualquer animal (uma jaguar, um Proto-Dragão, etc), dependendo de quem a criou. Encontradas em qualquer região de Nauren, mas com mais frequência em Laguna.</p><p><b>Como luta:</b> Imune a veneno e sangramento, atravessa estruturas sólidas e nunca fica presa/agarrada. Ao sofrer dano, perde mana e se teleporta a curta distância. Pode mimetizar habilidades de outras feras por uma rodada, mudando parte da própria aparência.</p><p><b>História/Origem:</b> Ainda catalogada como \"natural\" de Nauren apesar da forma de vida intrigar os acadêmicos — comem e bebem pouco, sofrem ferimentos, mas não sangram nem são afetadas por veneno. Um filósofo de Laguna as descreveu como \"nem vivas nem mortas... a própria essência de Nauren\". Domá-las exige derrotá-las sem ajuda externa e oferecer vida em troca (cura mágica ou remédios).</p><p><b>Dicas para o Mestre:</b> Ótima pra representar o \"vínculo espiritual\" de um NPC caçador importante, ou como recompensa/desafio de domesticação em vez de simples combate letal. A imunidade a veneno/sangramento a torna interessante contra grupos focados nesses tipos de dano.</p>",
    atributos: {
      forca: { value: 5 }, agilidade: { value: 6 }, estamina: { value: 6 },
      inteligencia: { value: 2 }, destino: { value: 7 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "destino", tabela: [{ nivelMinimo: 11, valor: 7 }, { nivelMinimo: 16, valor: 9 }, { nivelMinimo: 21, valor: 11 }] }
    ],
    nivelBase: 11,
    defesa: 15,
    movimento: 7
  }, [
    await copiarPigmento("pigmento-roxo"),
    await copiarPigmento("pigmento-branco-espirito"),
    await copiarPigmento("pigmento-azul"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderMagia", valor: "=3" }, { campo: "espirito", valor: "=10" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Poder de Magia=3, Espírito=10), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Esta criatura não tem um Ponto Fraco definido na ficha original do Codex (único caso entre as Feras).</p>"),
    {
      name: "Peculiaridade: Imparável 10", type: "habilidade", img: "icons/skills/melee/strike-blade-blood-red.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Causa 10 de dano mesmo se o alvo Bloquear com sucesso - já automatizado (configurado na Ação \"Agredir\").</p>" }
    },
    {
      name: "Corpo Espectral", type: "habilidade", img: "icons/equipment/body/suit-medical-biohazard-protection.webp",
      system: {
        ativo: true,
        // Imunidades reais (M08): nem Preso/Agarrado, nem Sangramento (e Hemorragia), nem Envenenamento
        // entram - a tentativa aparece no card como "Imune a X (Corpo Espectral)".
        imunidadesCondicoes: [uuidPreso, uuidSangramento, "self:Hemorragia", uuidEnvenenamento, "Veneno de Serpente Pálida", "Sangue-Negro", "Lótus Sombrio", "Icor Ácido", "Fel de Quimera", "Tinta do Vazio", "Esporos Venenosos"],
        descricao: naurenMontarDescricao({ regra: "Imune a dano de Veneno e Sangramento, atravessa estruturas sólidas, e nunca recebe a condição Preso/Agarrado.", automatico: "Preso/Agarrado, Sangramento, Hemorragia e os venenos nunca são aplicados (o card avisa \"Imune\").", manual: "atravessar estruturas sólidas." })
      }
    },
    {
      name: "Incorpório", type: "habilidade", img: "icons/magic/movement/trail-streak-pink.webp",
      system: {
        usaGatilhos: true,
        gatilhos: [{ evento: "euSofriDano", recurso: "mana", quantidade: "-1" }],
        descricao: "<p><b>Passiva.</b> Ao receber dano, perde 1 de Mana - já automatizado via Gatilho (\"Eu sofri dano\", quantidade negativa). <b>Manual:</b> também se teleporta até 4 metros em qualquer direção - o sistema não move tokens automaticamente como reação a dano, mova manualmente.</p>"
      }
    },
    {
      name: "Agredir", type: "habilidade", img: "icons/creatures/magical/spirit-mischief-fire-blue.webp",
      system: {
        acoes: [{
          nome: "Agredir", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }],
          imparavelQuantidade: "10"
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d6 + Poder de Ataque (versão Categoria 1, base desta ficha). Peculiaridade Imparável 10 já automatizada.</p><p><b>Variantes manuais por Categoria</b> (se estiver usando uma versão mais forte desta criatura): Categoria 2 = custa 2 Estamina, dado sobe pra 1d8. Categoria 3 = custa 3 Estamina, dado sobe pra 1d10. Ajuste manualmente o custo e a fórmula da Ação se escalar a criatura.</p>"
      }
    },
    {
      name: "Rajada Luminosa", type: "habilidade", img: "icons/magic/light/beam-rays-green-large.webp",
      system: {
        acoes: [{
          nome: "Rajada Luminosa", categoria: "Classe", custoEstamina: 1, custoMana: 2, alcance: "4m",
          ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d10+3", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidCego, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial, somente no próprio turno.</b> Custo: 1 Estamina + 2 Mana. Ataque a até 4m: 1d10+3 de dano, aplica Cego em um acerto - já automatizado.</p>"
      }
    },
    {
      name: "Mimetismo", type: "habilidade", img: "icons/magic/control/energy-stream-link-blue.webp",
      system: {
        acoes: [{ nome: "Mimetismo", categoria: "Classe", custoMana: 3, modoAlvo: "nenhum" }],
        descricao: "<p><b>Habilidade especial.</b> Custo: 3 Mana (já cobrado automaticamente). Ganha uma habilidade de outra fera, mudando parte de sua aparência, por 1 rodada. Puramente narrativo - o sistema não pode \"emprestar\" uma Habilidade de outro Ator dinamicamente; escolha manualmente qual habilidade de qual criatura ela usa naquela rodada.</p>"
      }
    }
  ], 1); // Categoria 1 a 3 (base 1) - token 1x1

  // ===================== MANEQUIM (Os Monstros, pág. 37) =====================
  // Nível 5 (fixo), Categoria 1 (fixa). Defensor reativo, só age em Prioridade.
  await garantirMonstro("bestiario-manequim", "Manequim", "icons/creatures/magical/construct-golem-robot-blue.webp", {
    nivel: 5,
    notas: "<p><b>Descrição:</b> Surge em locais vazios ou pouco frequentados — casas abandonadas, hospitais desativados, tabernas esquecidas — sempre onde uma Anomalia da Arte está ativa por perto. Muitos \"manequins\" são pura pareidolia (a mente humana projetando formas familiares em objetos aleatórios), mas alguns se movem de verdade.</p><p><b>Como luta:</b> Só age em prioridade (é essencialmente inerte até ser provocado) e causa dano máximo quando ataca durante uma prioridade gerada por um inimigo. Sua performance amedronta a área ao redor, e seu golpe final (Gran Finale) derruba o alvo.</p><p><b>História/Origem:</b> Mais de 40 óbitos documentados envolvendo jovens que os atacaram diretamente. O que os torna perigosos é justamente o movimento súbito sempre que alguém se aproxima — o resto do tempo, parecem completamente estáticos.</p><p><b>Dicas para o Mestre:</b> Excelente pra tensão de horror — o Manequim \"não se mexe\" até que um jogador se aproxime, então a cena inteira deveria ser jogada como uma armadilha silenciosa, não um combate declarado desde o início. Ele reage à movimentação alheia, então recompensa jogadores cautelosos.</p>",
    atributos: {
      forca: { value: 6 }, agilidade: { value: 1 }, estamina: { value: 6 },
      inteligencia: { value: 2 }, destino: { value: 2 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "forca", tabela: [{ nivelMinimo: 5, valor: 6 }, { nivelMinimo: 10, valor: 8 }, { nivelMinimo: 15, valor: 10 }] },
      { atributo: "estamina", tabela: [{ nivelMinimo: 5, valor: 6 }, { nivelMinimo: 10, valor: 8 }, { nivelMinimo: 15, valor: 10 }] }
    ],
    nivelBase: 5,
    defesa: 13,
    movimento: 7
  }, [
    await copiarPigmento("pigmento-branco-espirito"),
    await copiarPigmento("pigmento-roxo"),
    await copiarPigmento("pigmento-preto"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=3" }, { campo: "poderMagia", valor: "=3" }, { campo: "espirito", valor: "=4" }, { campo: "estresse", valor: "=4" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Poder de Ataque=3, Poder de Magia=3, Espírito=4, Estresse Máximo=4), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Ponto Fraco: 3, Torso. Regra de mesa, não automatizada - some +3 na Defesa só quando o jogador declarar que está mirando o torso. Se acertar, aplique a condição \"Fragmentado\" com 3 acúmulos manualmente.</p>"),
    {
      name: "Inativo", type: "habilidade", img: "icons/magic/control/energy-stream-link-white.webp",
      system: { descricao: "<p><b>Passiva.</b> Manequim só pode agir em Prioridade (não age no próprio turno). Puramente narrativo/comportamental - nada no sistema impede o Mestre de usar as Ações dele em outro momento, siga essa regra manualmente.</p>" }
    },
    {
      name: "Ataque Fatal", type: "habilidade", img: "icons/skills/melee/strike-blade-hooked-orange-blue.webp",
      system: { descricao: "<p><b>Passiva.</b> Quando Manequim ataca numa Prioridade gerada por um INIMIGO especificamente, o dano é máximo (sem rolar dados). <b>Não automatizável</b> - o sistema não distingue quem gerou a Prioridade sendo usada; quando essa situação específica acontecer, trate o dano da Ação de Manequim como máximo manualmente.</p>" }
    },
    {
      name: "Agredir", type: "habilidade", img: "icons/skills/melee/hand-grip-sword-orange.webp",
      system: {
        acoes: [{
          nome: "Agredir", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }]
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d6 + Poder de Ataque.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Realizar Performance", type: "habilidade", img: "icons/equipment/head/mask-carved-wood-white.webp",
      system: {
        acoes: [{
          nome: "Realizar Performance", categoria: "Classe", custoMana: 2, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true,
          usaTemplate: true, templateTipo: "circle", templateTamanho: 6,
          condicoesAplicadas: [{ uuid: uuidAmedrontado, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada.</b> Custo: 2 Mana. Movimentos duros e erráticos - todo inimigo até 6m fica Amedrontado - já automatizado (área ao redor de si mesmo).</p>"
      }
    },
    {
      name: "Gran Finale", type: "habilidade", img: "icons/skills/melee/strike-slashes-red.webp",
      system: {
        acoes: [{
          nome: "Gran Finale", categoria: "Classe", custoEstamina: 2, custoMana: 1, alcance: "1m",
          ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "3d6+3", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidCaido, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial.</b> Custo: 2 Estamina + 1 Mana. 3d6+3 de dano, aplica Caído em um acerto - já automatizado.</p>"
      }
    }
  ], 1); // Categoria 1 - token 1x1

  // ===================== BESTIAL (Os Monstros, pág. 39-42) =====================
  // Nível 6 a 10 (base=4), Categoria 1 a 2 (base=1). Atacante amaldiçoado.
  // Atributos principais (marcados com * na ficha original): Força e Estamina.
  // Peculiaridade nova não presente no glossário original do Codex:
  // "Assustador N" - tratado da mesma forma que Lacerador/Venenoso (aplica
  // N acúmulos de uma condição ao causar dano), mas com Amedrontado.
  const maldicaoDoLobo = await naurenGarantirItemNoPack(packCondicoes, "condicao-maldicao-do-lobo", {
    name: "Maldição do Lobo", type: "condicao", img: "icons/magic/nature/wolf-paw-glow-purple-teal.webp",
    system: {
      acumulativel: false,
      descricao: naurenMontarDescricao({ regra: "Marca de quem foi mordido por um Bestial. Se a criatura terminar uma rodada com esta marca e 3 ou mais de Estresse, ela morre. Se a marca for removida por magia, o Bestial que a aplicou recupera 1 de Mana.", automatico: "a Mordida Amaldiçoada aplica a marca no acerto.", manual: "no fim de cada rodada, conferir quem tem a marca e 3+ de Estresse; devolver 1 de Mana ao Bestial se a marca sair por magia." })
    }
  });
  const uuidMaldicaoDoLobo = maldicaoDoLobo.uuid;
  const uivoDoBestial = await naurenGarantirItemNoPack(packCondicoes, "condicao-uivo-do-bestial", {
    name: "Uivo do Bestial", type: "condicao", img: "icons/creatures/abilities/wolf-howl-moon-white.webp",
    system: {
      modificadores: [{ campo: "vantagemAtaque", valor: "vantagem" }],
      acumulativel: false, duracaoRodadas: 1,
      descricao: naurenMontarDescricao({ regra: "Facilidade nos próprios ataques até o início da próxima rodada.", automatico: "Facilidade nos testes de ataque; sai sozinha depois de 1 rodada." })
    }
  });
  const uuidUivoDoBestial = uivoDoBestial.uuid;

  await garantirMonstro("bestiario-bestial", "Bestial", "icons/creatures/abilities/wolf-howl-moon-purple.webp", {
    nivel: 6,
    notas: "<p><b>Descrição:</b> Vítima transformada pela \"Maldição do Lobo\" — originada dos Vorax Famintus. Alterna entre forma Nauriana e forma monstruosa, mas cada transformação torna o retorno mais difícil, até restar só a fera faminta. Indivíduos com laços emocionais fortes resistem à perda de si até cinco vezes mais que aqueles com vidas miseráveis.</p><p><b>Como luta:</b> Recupera Estamina sempre que causa Estresse num inimigo. Alvos amaldiçoados com a Maldição do Lobo morrem se terminarem uma rodada com 3+ de Estresse. Uiva pra ganhar facilidade nos próprios ataques, e sua mordida amaldiçoada espalha a mesma maldição a outras vítimas.</p><p><b>História/Origem:</b> Nasceu da \"Praga das Bestas\" em Baristall, há 150 anos — uma cura mal-sucedida para a mordida de Vorax Famintus que, em vez de curar, transformou soldados em uma nova ameaça. A cidade perdeu entre 20 e 35 mil habitantes antes de ser isolada por três anéis mágicos protetores.</p><p><b>Dicas para o Mestre:</b> Ótima pra arco de \"maldição contagiosa\" — considere narrar a possibilidade de um PJ mordido eventualmente se tornar um Bestial também, criando tensão de longo prazo. O Ponto Fraco não está listado nesta ficha (verifique o item \"Ponto Fraco\" — ele aponta pra outras fraquezas conhecidas dos Vorax: fogo e cabeça).</p>",
    calculoVida: "customizado",
    vidaFormula: "42",
    atributos: {
      forca: { value: 8 }, agilidade: { value: 5 }, estamina: { value: 7 },
      inteligencia: { value: 3 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "forca", tabela: [{ nivelMinimo: 6, valor: 8 }, { nivelMinimo: 11, valor: 10 }, { nivelMinimo: 16, valor: 12 }] },
      { atributo: "estamina", tabela: [{ nivelMinimo: 6, valor: 7 }, { nivelMinimo: 11, valor: 9 }, { nivelMinimo: 16, valor: 11 }] }
    ],
    nivelBase: 6,
    defesa: 13,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-vermelho-poder-de-ataque"),
    await copiarPigmento("pigmento-branco-vitalidade"),
    await copiarPigmento("pigmento-preto"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=7" }, { campo: "poderMagia", valor: "=3" }, { campo: "estresse", valor: "=5" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=42, Poder de Ataque=7, Poder de Magia=3, Estresse Máximo=5), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Esta criatura não tem um Ponto Fraco definido na própria ficha do Codex (a fraqueza descrita no manuscrito - fogo e cabeça - pertence ao Vorax Famintus, a criatura que o originou, não ao Bestial em si).</p>"),
    {
      name: "Peculiaridade: Assustador 1", type: "habilidade", img: "icons/magic/control/fear-fright-monster-grin-red-orange.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 1 acúmulo de Amedrontado no alvo - já automatizado (configurado na Ação \"Ataque Feral\"). Peculiaridade sem definição explícita no glossário do Codex; tratada aqui pelo mesmo padrão de Lacerador/Venenoso.</p>" }
    },
    {
      name: "Peculiaridade: Lacerador 3", type: "habilidade", img: "icons/skills/wounds/injury-triple-slash-bleed.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 3 acúmulos de Sangramento no alvo - já automatizado (configurado na Ação \"Ataque Feral\").</p>" }
    },
    {
      name: "Vigor Voraz", type: "habilidade", img: "icons/commodities/biological/organ-heart-red.webp",
      system: { descricao: "<p><b>Passiva.</b> Sempre que um inimigo do Bestial recebe 1 de Estresse, o Bestial recupera 1 de Estamina. <b>Não automatizável</b> - o sistema não tem um Gatilho de \"alguém recebeu Estresse\" (só existe pra Condições e recursos). Aplique manualmente.</p>" }
    },
    {
      name: "Ataque Feral", type: "habilidade", img: "icons/creatures/claws/claw-scaled-red.webp",
      system: {
        acoes: [{
          nome: "Ataque Feral", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          usaMultiplosAtaques: true, quantidadeAtaques: "2",
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [
            { uuid: uuidSangramento, acumulos: 3, ativo: true, soSeAcertar: true, perguntarParaEvitar: false },
            { uuid: uuidAmedrontado, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }
          ]
        }],
        descricao: "<p><b>Ataque Básico.</b> Realiza 2 ataques (já automatizado via Múltiplos Ataques), cada um 1d6 + Poder de Ataque. Peculiaridades Assustador 1 e Lacerador 3 já automatizadas.</p>"
      }
    },
    {
      name: "Vapor Pálido", type: "habilidade", img: "icons/magic/air/wind-swirl-gray-blue.webp",
      system: {
        acoes: [{ nome: "Vapor Pálido", categoria: "Classe", custoMana: 2, custoEstamina: 1, modoAlvo: "nenhum", condicaoEmMimUuid: uuidUivoDoBestial, condicaoEmMimAcumulos: "1" }],
        descricao: "<p><b>Habilidade.</b> Custo: 2 Mana + 1 Estamina. Uiva alto - até o início da próxima rodada, seus ataques têm facilidade - já automatizado (aplica a condição \"Uivo do Bestial\" nele mesmo).</p>"
      }
    },
    {
      name: "Mordida Amaldiçoada", type: "habilidade", img: "icons/creatures/mammals/wolf-shadow-black.webp",
      system: {
        acoes: [{
          nome: "Mordida Amaldiçoada", categoria: "Classe", custoEstamina: 2, custoMana: 1, alcance: "1m",
          ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "2d6+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidMaldicaoDoLobo, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque especial.</b> Custo: 2 Estamina + 1 Mana. 2d6 + Poder de Ataque, aplica Maldição do Lobo em um acerto - já automatizado (a condição existe e é aplicada; o efeito de morte dela é manual, ver a própria Condição).</p>"
      }
    }
  ], 1); // Categoria 1 a 2 (base 1) - token 1x1

  // ===================== VORAX FAMINTUS (Os Monstros, pág. 38-41) =====================
  // Nível 15 a 18 (base=6), Categoria 2 (fixa). Atacante colossal e
  // ancestral. Atributos principais (marcados com * na ficha original):
  // Estamina e Inteligência.
  await garantirMonstro("bestiario-vorax-famintus", "Vorax Famintus", "icons/creatures/tentacles/tentacle-earth-green.webp", {
    nivel: 15,
    notas: "<p><b>Descrição:</b> Criatura nascida de um ritual druídico fracassado — estrangeiros tentando alcançar a transformação em \"Senhores das Flores\" sem possuir o dom necessário, ou druidas que a tentaram cedo demais. Não possuem gênero nem capacidade reprodutiva; sua \"prole\" só surge por contágio.</p><p><b>Como luta:</b> Regenera 10 de vida por turno (perdendo 1 de mana) se não estiver no máximo. Absorve mana de qualquer conjurador próximo. Pode criar cogumelos venenosos como armadilha de área, puxar vítimas pra perto com um chicote doloroso, e arrancar membros de alvos agarrados.</p><p><b>História/Origem:</b> Sua mordida transmite a maldição — a vítima pode virar outro Vorax Famintus ou um Bestial. Originou a \"Praga das Bestas\" de Baristall (ver Bestial). Demonstra preferência clara por atacar druidas e conjuradores, como se guardasse memórias antigas de ressentimento contra eles.</p><p><b>Dicas para o Mestre:</b> Combina naturalmente com Bestial no mesmo arco de campanha — há registros históricos de ataques conjuntos entre as duas espécies. Considere que o Ponto Fraco (cabeça) e a vulnerabilidade ao fogo tornam esse combate mais gerenciável se os jogadores identificarem isso a tempo.</p>",
    calculoVida: "customizado",
    vidaFormula: "360",
    atributos: {
      forca: { value: 10 }, agilidade: { value: 6 }, estamina: { value: 10 },
      inteligencia: { value: 3 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "estamina", tabela: [{ nivelMinimo: 15, valor: 10 }, { nivelMinimo: 20, valor: 12 }, { nivelMinimo: 25, valor: 14 }] },
      { atributo: "inteligencia", tabela: [{ nivelMinimo: 15, valor: 3 }, { nivelMinimo: 20, valor: 5 }, { nivelMinimo: 25, valor: 7 }] }
    ],
    nivelBase: 15,
    defesa: 15,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-vermelho-poder-de-ataque"),
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-branco-vitalidade"),
    await copiarPigmento("pigmento-verde"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=9" }, { campo: "estresse", valor: "=5" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=360, Poder de Ataque=9, Estresse Máximo=5), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(2),
    pontoFracoParaMonstro("<p>Ponto Fraco: 5, Cabeça. Regra de mesa, não automatizada - some +5 na Defesa só quando o jogador declarar que está mirando a cabeça. <b>Fraqueza adicional (também narrativa):</b> apesar do crânio exposto, ainda existe carne mole sob a estrutura óssea, tornando golpes ali capazes de deixá-lo atordoado; além disso, Vorax pega fogo com extrema facilidade - dano de fogo pode merecer bônus extra ou facilidade a critério do Mestre.</p>"),
    {
      name: "Peculiaridade: Atropelador 8", type: "habilidade", img: "icons/skills/melee/strike-hammer-destructive-blue.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao acertar um ataque, todo inimigo adjacente ao alvo sofre 8 de dano direto - já automatizado (configurado na Ação \"Lacerar\").</p>" }
    },
    {
      name: "Peculiaridade: Alcance 3", type: "habilidade", img: "icons/equipment/finger/ring-eye-silver-brown.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ataques de Vorax têm alcance +3 metros - já automatizado (configurado na Ação \"Lacerar\").</p>" }
    },
    {
      name: "Peculiaridade: Envenenador 4", type: "habilidade", img: "icons/magic/death/skeleton-eye-skull-glow-orange.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 4 acúmulos de Envenenamento no alvo - já automatizado (configurado na Ação \"Lacerar\").</p>" }
    },
    {
      name: "Peculiaridade: Vigilante", type: "habilidade", img: "icons/equipment/neck/necklace-eye-orange.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Sem indicador numérico - puramente narrativo (dificilmente é surpreendido). Sem efeito mecânico dedicado.</p>" }
    },
    {
      name: "Regenerar", type: "habilidade", img: "icons/magic/air/fog-gas-smoke-swirling-gray.webp",
      system: {
        usaGatilhos: true,
        gatilhos: [
          { evento: "inicioTurno", recurso: "vida", quantidade: "10" },
          { evento: "inicioTurno", recurso: "mana", quantidade: "-1" }
        ],
        descricao: "<p><b>Passiva.</b> Se Vorax não estiver com a vida cheia no início do turno, recupera 10 de vida e perde 1 de mana - já automatizado via Gatilho \"Início do meu turno\" (a cura naturalmente não faz nada se já estiver cheio, mas a perda de mana dispara sempre - pequena diferença da ficha original, que só perderia mana quando de fato curasse).</p>"
      }
    },
    {
      name: "Absorção de Energia", type: "habilidade", img: "icons/weapons/guns/pistol-energy-blaster.webp",
      system: { descricao: "<p><b>Passiva.</b> Sempre que QUALQUER criatura (incluindo inimigos) conjurar uma magia a até 9m de Vorax, ele recupera 1 de mana. <b>Não automatizável</b> - os Gatilhos do sistema só detectam eventos do próprio dono ou de aliados, não de qualquer criatura próxima incluindo inimigos. Aplique manualmente.</p>" }
    },
    {
      name: "Lacerar", type: "habilidade", img: "icons/skills/melee/blade-tip-chipped-blood-red.webp",
      system: {
        acoes: [{
          nome: "Lacerar", custoEstamina: 2, alcance: "4m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d12+@poderAtaque", aplicarNoAlvo: true }],
          usaAtropelador: true, atropeladorQuantidade: "8", atropeladorRaio: "1",
          condicoesAplicadas: [{ uuid: uuidEnvenenamento, acumulos: 4, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d12 + Poder de Ataque, alcance já +3m (Peculiaridade Alcance 3). Peculiaridades Atropelador 8 e Envenenador 4 já automatizadas.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Criar Cogumelos", type: "habilidade", img: "icons/magic/nature/vines-thorned-curled-glow-teal.webp",
      system: {
        acoes: [{
          nome: "Criar Cogumelos", categoria: "Classe", custoMana: 2, modoAlvo: "area", areaDisposicao: "inimigos", areaExcluirEu: true,
          usaTemplate: true, templateTipo: "circle", templateTamanho: 3,
          usaTemplatePersistente: true, templatePersistenteDuracaoRodadas: "0",
          templatePersistenteEventoPeriodico: "inicioTurno", templatePersistenteAoEntrar: true,
          templatePersistenteDisposicao: "inimigos", templatePersistenteEfeito: "dano", templatePersistenteQuantidade: "3d4"
        }],
        descricao: "<p><b>Ataque especial.</b> Custo: 2 Mana. Cria uma névoa persistente até 3m de distância que causa 3d4 de dano a inimigos que entrem nela ou iniciem o turno lá dentro - já automatizado (Template Persistente). <b>Manual:</b> a ficha original também descreve cogumelos físicos com 10 de vida e Defesa 5 guardando a área - o sistema não cria sub-criaturas automaticamente; represente isso manualmente (ex: um token decorativo) se quiser esse detalhe.</p>"
      }
    },
    {
      name: "Chicote Doloroso", type: "habilidade", img: "icons/weapons/misc/whip-red-yellow.webp",
      system: {
        usaUsosPassiva: true, usosPassivaAtual: 2, usosPassivaMax: 2, usosPassivaReset: "turno",
        acoes: [{
          nome: "Chicote Doloroso", categoria: "Classe", custoEstamina: 2, alcance: "6m",
          ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "3d12+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidPreso, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial, 2x por turno (já automatizado via Usos Passivos).</b> Custo: 2 Estamina. 3d12 + Poder de Ataque, aplica Agarrado em um acerto - já automatizado. <b>Manual:</b> também puxa o alvo pra perto de Vorax em linha reta, derrubando quem estiver no caminho - o sistema não move tokens em direção a quem os atacou, mova manualmente.</p>"
      }
    },
    {
      name: "Desmembrar", type: "habilidade", img: "icons/skills/melee/strike-blade-knife-white-red.webp",
      system: {
        acoes: [{
          nome: "Desmembrar", categoria: "Classe", custoEstamina: 1, modoAlvo: "selecionado", modoAlvoTravado: true,
          gastosRecurso: [{ recurso: "estresse", quantidade: "1", ativo: true, soSeAcertar: false }]
        }],
        descricao: "<p><b>Habilidade especial, exige alvo Agarrado por Vorax.</b> Custo: 1 Estamina. Causa 1 de Estresse no alvo - já automatizado (o requisito de \"alvo precisa estar Agarrado\" não é verificado automaticamente, use com bom senso). <b>Manual:</b> a condição Agarrado se encerra no alvo - remova manualmente.</p>"
      }
    }
  ], 2); // Categoria 2 (fixa) - token 2x2

  // ===================== ANOMALIA DA ARTE (Os Monstros, pág. 33-36) =====================
  // Nível 11 a 15 (base=5), Categoria 1 (fixa). Suporte/controle.
  // Atributos principais (marcados com * na ficha original): Estamina e Inteligência.
  // Ficha original não mostra "Ponto Fraco" pra esta criatura.
  const manchaAnomalia = await naurenGarantirItemNoPack(packCondicoes, "condicao-mancha-anomalia", {
    name: "Mancha", type: "condicao", img: "icons/magic/fire/blast-jet-stream-splash.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      descricao: naurenMontarDescricao({ regra: "Marca de tinta que acumula. Cada acúmulo soma +1 de dano nos ataques da Anomalia da Arte contra este alvo.", automatico: "o Rasgar da Anomalia aplica 1 acúmulo no acerto e já soma +1 de dano por acúmulo que o alvo tinha." })
    }
  });
  const uuidManchaAnomalia = manchaAnomalia.uuid;

  await garantirMonstro("bestiario-anomalia-da-arte", "Anomalia da Arte", "icons/creatures/slimes/slime-blob-pseudopods-green.webp", {
    nivel: 11,
    notas: "<p><b>Descrição:</b> Fenômeno ligado a desaparecimentos misteriosos — vítimas somem sem deixar rastro, exceto tinta gordurosa no local. Manifesta-se a partir de qualquer superfície tomada por tinta, surgindo e desaparecendo dela livremente.</p><p><b>Como luta:</b> Marca alvos com \"mancha\" a cada ataque básico, ganhando dano extra por acúmulo. Pode surgir de qualquer local com tinta próximo (até 8m) ao receber Prioridade, até 3 vezes por rodada, recuperando mana ao fazê-lo. Também marca pontos no chão que explodem em dano de área.</p><p><b>História/Origem:</b> Ligada à origem dos Manequins (que surgem em locais onde uma Anomalia está ativa). Casos documentados de desaparecimento se repetem ciclicamente na mesma região ao longo de décadas (ex: 33 anos de intervalo em Bristenwoods), sugerindo um padrão ainda não compreendido pelos estudiosos.</p><p><b>Dicas para o Mestre:</b> Ótimo gancho de investigação antes do combate — a Anomalia pode ser rastreada por padrões de desaparecimento e manchas de tinta antes de aparecer de fato. Combine com um ou mais Manequins na mesma cena pra reforçar a ligação temática entre as duas fichas.</p>",
    atributos: {
      forca: { value: 5 }, agilidade: { value: 6 }, estamina: { value: 8 },
      inteligencia: { value: 6 }, destino: { value: 5 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "estamina", tabela: [{ nivelMinimo: 11, valor: 8 }, { nivelMinimo: 16, valor: 10 }, { nivelMinimo: 21, valor: 12 }] },
      { atributo: "inteligencia", tabela: [{ nivelMinimo: 11, valor: 6 }, { nivelMinimo: 16, valor: 8 }, { nivelMinimo: 21, valor: 10 }] }
    ],
    nivelBase: 11,
    defesa: 15,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-branco-espirito"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=5" }, { campo: "espirito", valor: "=11" }, { campo: "estresse", valor: "=5" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Poder de Ataque=5, Espírito=11, Estresse Máximo=5), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Esta criatura não tem um Ponto Fraco definido na ficha original do Codex.</p>"),
    {
      name: "Peculiaridade: Assustador 1", type: "habilidade", img: "icons/magic/control/fear-fright-monster-grin-red-orange.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 1 acúmulo de Amedrontado no alvo - já automatizado (configurado na Ação \"Rasgar\").</p>" }
    },
    {
      name: "Peculiaridade: Vigilante", type: "habilidade", img: "icons/magic/perception/eye-ringed-green.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Sem indicador numérico - puramente narrativo. Sem efeito mecânico dedicado.</p>" }
    },
    {
      name: "Peculiaridade: Imparável 8", type: "habilidade", img: "icons/skills/melee/strike-blade-blood-red.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Causa 8 de dano mesmo se o alvo Bloquear com sucesso - já automatizado (configurado na Ação \"Rasgar\").</p>" }
    },
    {
      name: "Pigmentar", type: "habilidade", img: "icons/commodities/materials/bowl-powder-gold.webp",
      system: { descricao: "<p><b>Passiva.</b> Causa +1 de dano por acúmulo de Mancha que o alvo possua - já automatizado (ver \"usaCondicaoAlvo\" nas Ações de ataque). O ataque básico já aplica 1 acúmulo de Mancha por acerto.</p>" }
    },
    {
      name: "Surgir da Tinta", type: "habilidade", img: "icons/magic/control/debuff-chains-shackles-movement-blue.webp",
      system: {
        usaUsosPassiva: true, usosPassivaAtual: 3, usosPassivaMax: 3, usosPassivaReset: "rodada",
        usaGatilhos: true,
        gatilhos: [{ evento: "recebeuPrioridade", recurso: "mana", quantidade: "1" }],
        descricao: "<p><b>Passiva, 3x por rodada (já automatizado via Usos Passivos).</b> Ao receber Prioridade, recupera 1 de Mana - já automatizado via Gatilho. <b>Manual:</b> também pode surgir de qualquer local \"tomado por tinta\" até 8m dela - o sistema não teleporta tokens pra zonas marcadas automaticamente, mova manualmente.</p>"
      }
    },
    {
      name: "Rasgar", type: "habilidade", img: "icons/creatures/claws/claw-bear-paw-swipe-red.webp",
      system: {
        acoes: [{
          nome: "Rasgar", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          usaCondicaoAlvo: true, condicaoAlvoUuid: uuidManchaAnomalia,
          danos: [{ formula: "1d8+@poderAtaque+@alvoAcumulos", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidManchaAnomalia, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }],
          imparavelQuantidade: "8"
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d8 + Poder de Ataque + 1 por acúmulo de Mancha que o alvo já tenha, aplica mais 1 acúmulo de Mancha - já automatizado. Peculiaridades Assustador 1 e Imparável 8 já automatizadas.</p>"
      }
    },
    {
      name: "Lançar Tinta", type: "habilidade", img: "icons/tools/hand/brush-paint-brown-tan.webp",
      system: {
        acoes: [{
          nome: "Lançar Tinta", categoria: "Classe", custoMana: 3, modoAlvo: "area",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 2,
          danos: [{ formula: "3d6+7", aplicarNoAlvo: true }]
        }],
        descricao: "<p><b>Ataque especial - Ação Anunciada.</b> Custo: 3 Mana. 3d6+7 de dano numa área (simplificado pra 1 área de 2m de raio - já automatizado). <b>Manual:</b> a ficha original marca 3 pontos separados até 8m, e a área fica \"tomada por tinta\" permanentemente, aplicando 1d4 de Mancha em quem começar o turno lá - o sistema não cria múltiplas áreas persistentes distintas numa única Ação, monte isso manualmente se quiser o efeito completo.</p>"
      }
    },
    {
      name: "Eviar para Outro Mundo", type: "habilidade", img: "icons/equipment/neck/necklace-shells-blue.webp",
      system: {
        acoes: [{
          nome: "Eviar para Outro Mundo", categoria: "Classe", custoMana: 3, alcance: "6m",
          ehAtaque: true, atributoAtaque: "poderAtaque", ataqueBonusExtra: "13", modoAlvo: "selecionado", modoAlvoTravado: true
        }],
        descricao: "<p><b>Habilidade especial, exige alvo com 10+ acúmulos de Mancha.</b> Custo: 3 Mana. Teste de ataque 1d20+20 (=1d20+7 de Poder de Magia+13 fixo da ficha original). <b>Manual:</b> o requisito de 10+ Manchas não é verificado automaticamente; em um acerto, o alvo é enviado a um mundo colorido por 1d4 rodadas - o sistema não remove tokens temporariamente do combate, represente isso manualmente (ex: mova o token pra fora do mapa).</p>"
      }
    },
    {
      name: "Transformar", type: "habilidade", img: "icons/weapons/guns/shotgun-pump.webp",
      system: { descricao: "<p><b>Habilidade especial.</b> Custo: 1 Estamina + 2 Mana. Pode se tornar qualquer objeto por 1 rodada. Puramente narrativo/disfarce - sem efeito de combate dedicado no sistema.</p>" }
    }
  ], 1); // Categoria 1 (fixa) - token 1x1

  // ===================== O ÓRFÃO (Os Monstros, pág. 43) =====================
  // Nível 15 a 18 (base=6), Categoria 3 (fixa). Chefe colossal.
  // Atributos principais (marcados com * na ficha original): Estamina e
  // Inteligência. "Acaso: 5" da ficha original é convenção própria do
  // Codex (ver guia de IA, seção 4.9) - não existe no Nauren RPG base,
  // substituído aqui por um Destino baixo (a ficha não mostra esse atributo).
  await garantirMonstro("bestiario-o-orfao", "O Órfão", "icons/creatures/magical/spirit-undead-ghost-purple.webp", {
    nivel: 15,
    notas: "<p><b>Descrição:</b> Criatura feita de ausência — não invisível, mas literalmente \"Nada\" tentando existir dentro do mundo físico. Só pode ser percebido por mentes com inteligência suficiente (5+). Origina-se da lenda do \"Órfão de Wichenworf\": uma gravidez impossível, sem batimentos nem sinais de vida, que termina em um parto onde nasce apenas um choro, sem bebê algum.</p><p><b>Como luta:</b> Se teleporta ao sofrer 15+ de dano num único golpe. Chora ao final de cada rodada, invocando Aranhas Dente-de-Leão próximas e perdendo mana. Drena mana e estamina de todos ao redor periodicamente. Ataca com pinças afiadas e pode disparar uma massa deformada à distância contra quem não o vê.</p><p><b>História/Origem:</b> Desde o caso original, \"novas mães\" continuam relatando gestações impossíveis do mesmo bebê inexistente. Estudos de Fritzman sugerem que a criatura pode ser percebida através de sonhos por mentes excepcionais, num local chamado \"Ponto Pálido Boreal\". Alguns sacerdotes comparam o mito a uma versão distorcida e invertida de histórias sagradas — um \"milagre\" que só traz medo.</p><p><b>Dicas para o Mestre:</b> Excelente centro de uma campanha de horror psicológico — o \"choro\" que convoca Aranhas cria pressão constante durante o combate, empurrando os jogadores a agir rápido. Considere abrir o encontro com pistas indiretas (gestações impossíveis relatadas por NPCs da região) antes da revelação.</p>",
    calculoVida: "customizado",
    vidaFormula: "495",
    atributos: {
      forca: { value: 10 }, agilidade: { value: 4 }, estamina: { value: 12 },
      inteligencia: { value: 4 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "estamina", tabela: [{ nivelMinimo: 15, valor: 12 }, { nivelMinimo: 20, valor: 14 }, { nivelMinimo: 25, valor: 16 }] },
      { atributo: "inteligencia", tabela: [{ nivelMinimo: 15, valor: 4 }, { nivelMinimo: 20, valor: 6 }, { nivelMinimo: 25, valor: 8 }] }
    ],
    nivelBase: 15,
    defesa: 15,
    movimento: 3
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-branco-poder-de-ataque"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=7" }, { campo: "espirito", valor: "=9" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=495, Poder de Ataque=7, Espírito=9), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(3),
    pontoFracoParaMonstro("<p>Ponto Fraco: 5 (sem parte do corpo nomeada na ficha original). Regra de mesa, não automatizada - some +5 na Defesa de O Órfão só quando o jogador declarar o alvo específico antes de rolar.</p>"),
    {
      name: "Peculiaridade: Assustador 1", type: "habilidade", img: "icons/magic/control/fear-fright-monster-grin-red-orange.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 1 acúmulo de Amedrontado - já automatizado (configurado na Ação \"Cravar Pinça\").</p>" }
    },
    {
      name: "Peculiaridade: Enlouquecedor 1", type: "habilidade", img: "icons/magic/control/fear-fright-monster-purple-blue.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 1 acúmulo de Loucura - já automatizado (configurado na Ação \"Cravar Pinça\"). Peculiaridade sem definição explícita no glossário do Codex; tratada pelo mesmo padrão de Lacerador/Venenoso.</p>" }
    },
    {
      name: "Peculiaridade: Envenenador 6", type: "habilidade", img: "icons/weapons/fist/claw-gauntlet-poison-green.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano com um ataque, aplica 6 acúmulos de Envenenamento - já automatizado (configurado na Ação \"Cravar Pinça\").</p>" }
    },
    {
      name: "Peculiaridade: Vigilante", type: "habilidade", img: "icons/equipment/neck/amulet-carved-stone-eye.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Sem indicador numérico - puramente narrativo. Sem efeito mecânico dedicado.</p>" }
    },
    {
      name: "Imaginário", type: "habilidade", img: "icons/magic/defensive/illusion-evasion-echo-purple.webp",
      system: { descricao: "<p><b>Passiva.</b> Só pode ser visto por quem possui 5 ou mais de Inteligência. <b>Não automatizável</b> - o sistema não tem um conceito de \"visibilidade condicional por atributo\". O Mestre decide manualmente quem consegue vê-lo.</p>" }
    },
    {
      name: "Inconstância", type: "habilidade", img: "icons/magic/water/orb-water-bubbles-blue.webp",
      system: { descricao: "<p><b>Passiva.</b> Ao receber 15 ou mais de dano em um único ataque ou magia, se teleporta até 15m. <b>Não automatizável</b> - o sistema não verifica limiares de dano-por-golpe pra disparar reações. Mova manualmente quando isso acontecer.</p>" }
    },
    {
      name: "Choro", type: "habilidade", img: "icons/commodities/materials/liquid-droplet-blue.webp",
      system: {
        usaGatilhos: true,
        gatilhos: [{ evento: "fimRodada", recurso: "mana", quantidade: "-1" }],
        descricao: "<p><b>Passiva.</b> No final de cada rodada, perde 1 de Mana - já automatizado via Gatilho \"Fim de rodada\". <b>Manual:</b> também faz surgir 2 Aranhas Dente-de-Leão próximas, cada uma entrando na ordem de turnos de acordo com sua posição - o sistema não cria novos combatentes automaticamente, adicione manualmente.</p>"
      }
    },
    {
      name: "Cravar Pinça", type: "habilidade", img: "icons/creatures/claws/claw-straight-brown.webp",
      system: {
        acoes: [{
          nome: "Cravar Pinça", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d12+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [
            { uuid: uuidAmedrontado, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false },
            { uuid: uuidLoucura, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false },
            { uuid: uuidEnvenenamento, acumulos: 6, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }
          ]
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d12 + Poder de Ataque. Peculiaridades Assustador 1, Enlouquecedor 1 e Envenenador 6 já automatizadas nesta Ação.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Distorcer", type: "habilidade", img: "icons/equipment/head/cap-knit-winter.webp",
      system: {
        acoes: [{
          nome: "Distorcer", categoria: "Classe", custoMana: 3, ehAtaque: true, atributoAtaque: "poderAtaque",
          ataqueBonusExtra: "1", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "3d12+9", aplicarNoAlvo: true }]
        }],
        descricao: "<p><b>Ataque especial à distância.</b> Custo: 3 Mana. Teste 1d20+8 (=Poder de Magia+1), 3d12+9 de dano - já automatizado. <b>Manual:</b> atinge automaticamente (sem teste) criaturas que não conseguem ver O Órfão, e teleporta o alvo 9m - o sistema não distingue visibilidade condicional nem teleporta alvos, aplique manualmente.</p>"
      }
    },
    {
      name: "Drenar Vontade", type: "habilidade", img: "icons/equipment/back/cloak-simple-tan.webp",
      system: {
        usaUsos: true, usosAtual: 2, usosMax: 2, usosReset: "cena",
        acoes: [{
          nome: "Drenar Vontade", categoria: "Classe", custoEstamina: 2, modoAlvo: "area",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 12,
          gastosRecurso: [{ recurso: "mana", quantidade: "1d6", ativo: true, soSeAcertar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada, 2x por combate (já automatizado via Usos).</b> Custo: 2 Estamina. Drena 1d6 de Mana de cada criatura até 12m - já automatizado (simplificado pra Mana; a ficha original permite Mana e/ou Estamina, escolha manualmente). <b>Manual:</b> O Órfão recupera toda a Mana e Estamina drenada - o sistema não transfere o total drenado de volta pro conjurador, some manualmente.</p>"
      }
    }
  ], 3); // Categoria 3 (fixa) - token 3x3

  // ===================== QUASE APAGADOS (Os Vazios, pág. 51) =====================
  // Nível 10 (fixo), Categoria 1 (fixa). Sem Peculiaridades numéricas
  // nem Ponto Fraco na ficha original. Atributo principal (marcado com *
  // na ficha original): "Acaso" (convenção do Codex, ver guia de IA
  // seção 4.9 - não existe no Nauren RPG base, Destino escolhido à parte).
  await garantirMonstro("bestiario-quase-apagados", "Quase Apagados", "icons/creatures/eyes/void-single-black-purple.webp", {
    nivel: 10,
    notas: "<p><b>Descrição:</b> Não são feras nem monstros — parecem ter sido Naurianos, talvez heróis perdidos além-mar, cuja identidade foi corroída por algo indescritível. Encontrados em grandes números perto de embarcações com bandeiras sem símbolo algum, como se até a própria memória de quem eram tivesse sido apagada.</p><p><b>Como luta:</b> Seu movimento nunca gera Prioridade (aparecem e desaparecem constantemente). Fazem qualquer criatura sem Pigmentos (cores) próxima simplesmente deixar de existir. O ataque básico causa dano extra contra alvos com poucas cores, e a habilidade de área corrompe permanentemente o espaço, repetindo o efeito sempre que uma criatura colorida entra nele.</p><p><b>História/Origem:</b> Relatados só em registros militares apressados, sem revisão acadêmica — o autor do Codex optou por registrar apenas o que presenciou pessoalmente, dada a escassez de fontes confiáveis.</p><p><b>Dicas para o Mestre:</b> A regra \"Apagar\" (quem não tem Pigmentos deixa de existir) é extremamente letal para NPCs sem cor — use isso pra criar tensão real sobre civis/aliados desprotegidos na cena, não só contra os jogadores (que sempre têm Pigmentos).</p>",
    atributos: {
      forca: { value: 10 }, agilidade: { value: 6 }, estamina: { value: 9 },
      inteligencia: { value: 1 }, destino: { value: 2 }
    },
    usaEscalaPorNivel: true,
    nivelBase: 10,
    defesa: 20,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-roxo"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=8" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Poder de Ataque=8), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Esta criatura não tem um Ponto Fraco definido na ficha original do Codex.</p>"),
    {
      name: "Caminhante do Vazio", type: "habilidade", img: "icons/creatures/abilities/mouth-teeth-tongue-purple.webp",
      system: { descricao: "<p><b>Passiva.</b> O movimento de Quase Apagados não gera Prioridades (desaparece e aparece constantemente). <b>Não automatizável</b> - o sistema não tem detecção automática de \"movimento gera Prioridade\" pra suprimir (julgamento do Mestre).</p>" }
    },
    {
      name: "Apagar", type: "habilidade", img: "icons/magic/unholy/silhouette-evil-horned-giant.webp",
      system: { descricao: "<p><b>Passiva.</b> Uma criatura sem Pigmentos que esteja até 10m de Quase Apagados deixa de existir. <b>Não automatizável</b> - o sistema não verifica \"ausência de itens de Pigmento\" pra causar efeitos automáticos, e nunca deveria disparar contra um personagem/monstro construído corretamente (todo Ator neste sistema deve ter 2+ Pigmentos, ver guia de IA seção 4.8).</p>" }
    },
    {
      name: "Espada da Vigília", type: "habilidade", img: "icons/skills/melee/sword-damaged-broken-orange.webp",
      system: {
        acoes: [{
          nome: "Espada da Vigília", custoEstamina: 2, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d10+@poderAtaque", aplicarNoAlvo: true }]
        }],
        descricao: "<p><b>Ataque Básico com arma pesada.</b> 1d10 + Poder de Ataque. <b>Manual:</b> causa 10 de dano extra se o alvo tiver 2 ou menos Pigmentos - o sistema não conta Pigmentos do alvo numa fórmula automaticamente, some manualmente quando aplicável.</p>"
      }
    },
    {
      name: "Converter ao Nada", type: "habilidade", img: "icons/magic/unholy/orb-smoking-green.webp",
      system: {
        acoes: [{ nome: "Converter ao Nada", categoria: "Classe", custoEstamina: 2, custoMana: 1, modoAlvo: "area", usaTemplate: true, templateTipo: "cone", templateTamanho: 6 }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada.</b> Custo: 2 Estamina + 1 Mana. Dispara um cone de 6m (área já automatizada). <b>Manual:</b> cada criatura na área perde 1 Pigmento a menos que perca 1d4 de Estamina, e a área fica permanentemente distorcida repetindo o efeito em quem entrar depois - remover um item de Pigmento e criar uma zona permanente não são coisas que o sistema faz sozinho, resolva manualmente.</p>"
      }
    }
  ], 1); // Categoria 1 (fixa) - token 1x1

  // ===================== ANDARILHO OBSIDIANO (Os Vazios, pág. 52-53) =====================
  // Nível 20 (fixo, máximo), Categoria 3 (fixa). Chefe final, colossal.
  // Atributo principal (marcado com * na ficha original): "Acaso"
  // (convenção do Codex - Destino escolhido à parte, ver nota acima).
  await garantirMonstro("bestiario-andarilho-obsidiano", "Andarilho Obsidiano", "icons/creatures/tentacles/tentacles-octopus-black-pink.webp", {
    nivel: 20,
    notas: "<p><b>Descrição:</b> Um dia foi um Nauriano. Hoje se arrasta pelo chão enquanto enormes traças emergem de sua coluna, arrastando o que resta de um corpo quase sem pele — uma lembrança distante de quem já foi. Vaga sem parar pelas praias dos antigos reinos destruídos, cortando o que encontra sem qualquer explicação aparente.</p><p><b>Como luta:</b> Seu movimento nunca gera Prioridade. Faz criaturas sem herança de cor próximas deixarem de existir. Escolhe aleatoriamente uma \"maior ameaça\" a cada rodada. Seu veneno remove experiência (memórias) além de causar dano, podendo enlouquecer permanentemente a vítima. Recupera recursos sempre que alguém sofre um Perjúrio do Acaso nas proximidades. Seu ataque \"Separar em Partes\" corta linhas retas de área devastadoras.</p><p><b>História/Origem:</b> Revela o quão terrível é ceder aos horrores além da Névoa — um reino inteiro, capaz de dominar os Pigmentos Divinos, caiu de forma inexplicável e virou isso. A parte humanoide do corpo pode ser só um \"chamariz\" com vontade própria, menor que a das duas traças reais que o guiam — como um cabo de guerra entre elas. Se derrotado sem que o Ponto Fraco (cauda) seja atingido, as traças abandonam o corpo em busca de um novo hospedeiro.</p><p><b>Dicas para o Mestre:</b> Boss de altíssimo nível — trate como um evento de campanha, não um combate casual. O gancho de \"as traças procuram outro hospedeiro\" pode virar uma sequência narrativa inteira se o Ponto Fraco não for atingido.</p>",
    calculoVida: "customizado",
    vidaFormula: "900",
    atributos: {
      forca: { value: 14 }, agilidade: { value: 10 }, estamina: { value: 16 },
      inteligencia: { value: 2 }, destino: { value: 3 }
    },
    usaEscalaPorNivel: true,
    nivelBase: 20,
    defesa: 20,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-branco-vitalidade"),
    await copiarPigmento("pigmento-roxo"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=12" }, { campo: "estresse", valor: "=3" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=900, Poder de Ataque=12, Estresse Máximo=3), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(3),
    pontoFracoParaMonstro("<p>Ponto Fraco: 5, Cauda. Regra de mesa, não automatizada - some +5 na Defesa só quando o jogador declarar que está mirando a cauda. Se acertar, o Andarilho fica Atordoado por 1 rodada - aplique manualmente.</p>"),
    {
      name: "Peculiaridade: Envenenador 5", type: "habilidade", img: "icons/magic/perception/hand-eye-fire-blue.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano, aplica 5 acúmulos de Envenenamento - já automatizado (configurado na Ação \"Estraçalhar\").</p>" }
    },
    {
      name: "Peculiaridade: Lacerador 5", type: "habilidade", img: "icons/skills/wounds/injury-triple-slash-bleed.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano, aplica 5 acúmulos de Sangramento - já automatizado (configurado na Ação \"Estraçalhar\").</p>" }
    },
    {
      name: "Peculiaridade: Vigilante", type: "habilidade", img: "icons/weapons/wands/wand-simple-eye.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Sem indicador numérico - puramente narrativo. Sem efeito mecânico dedicado.</p>" }
    },
    {
      name: "Caminhante do Vazio", type: "habilidade", img: "icons/equipment/head/helm-norman-horned-blue.webp",
      system: { descricao: "<p><b>Passiva.</b> O movimento do Andarilho não gera Prioridades. <b>Não automatizável</b> - mesma ressalva de todo Vazio (julgamento do Mestre).</p>" }
    },
    {
      name: "Apagar", type: "habilidade", img: "icons/magic/unholy/silhouette-evil-horned-giant.webp",
      system: { descricao: "<p><b>Passiva.</b> Uma criatura sem Pigmentos que esteja até 10m deixa de existir. <b>Não automatizável</b> - mesma ressalva de Quase Apagados; nunca deveria disparar contra um Ator construído corretamente.</p>" }
    },
    {
      name: "Desejo Estranho", type: "habilidade", img: "icons/magic/control/hypnosis-mesmerism-eye.webp",
      system: { descricao: "<p><b>Passiva.</b> No início da rodada, escolhe aleatoriamente um alvo e o trata como maior ameaça durante ela. Puramente narrativo/comportamental - decida manualmente (ou role um dado) a cada rodada.</p>" }
    },
    {
      name: "Veneno de Esquecimento", type: "habilidade", img: "icons/skills/melee/strike-dagger-poison-dripping-green.webp",
      system: { descricao: "<p><b>Passiva.</b> O veneno do Andarilho também remove 100 pontos de XP por acúmulo (perda de memórias); ao perder 1000 XP por esse veneno, o alvo fica permanentemente enlouquecido. <b>Não automatizável</b> - XP não é um recurso que Gastos de Recurso ou Gatilhos conseguem drenar. Acompanhe manualmente.</p>" }
    },
    {
      name: "Antenas Detectoras do Acaso", type: "habilidade", img: "icons/magic/perception/orb-crystal-ball-scrying.webp",
      system: { descricao: "<p><b>Passiva.</b> Sempre que uma criatura realiza um Perjúrio do Acaso (tira 1 natural), o Andarilho recupera 6 de Estamina e 20 de Vida. <b>Não automatizável</b> - o sistema não detecta resultados naturais de 1 em rolagens de outros Atores como um evento de Gatilho. Aplique manualmente quando acontecer.</p>" }
    },
    {
      name: "Estraçalhar", type: "habilidade", img: "icons/skills/melee/strike-blade-knife-green-purple.webp",
      system: {
        acoes: [{
          nome: "Estraçalhar", custoEstamina: 3, alcance: "3m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "3d12+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [
            { uuid: uuidEnvenenamento, acumulos: 5, ativo: true, soSeAcertar: true, perguntarParaEvitar: false },
            { uuid: uuidSangramento, acumulos: 5, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }
          ]
        }],
        descricao: "<p><b>Ataque Básico.</b> 3d12 + Poder de Ataque. Peculiaridades Envenenador 5 e Lacerador 5 já automatizadas.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Centenas de Abraços", type: "habilidade", img: "icons/equipment/chest/robe-layered-blue.webp",
      system: {
        acoes: [{
          nome: "Centenas de Abraços", categoria: "Classe", custoEstamina: 3, alcance: "3m",
          ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d12+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidPreso, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque especial.</b> Custo: 3 Estamina. 1d12 + Poder de Ataque, aplica Agarrado em um acerto - já automatizado. <b>Manual:</b> enquanto agarrado, o alvo sofre 3 acúmulos de Veneno no início de cada turno - o sistema não aplica Condições periodicamente enquanto outra Condição estiver ativa, aplique manualmente a cada turno do alvo.</p>"
      }
    },
    {
      name: "Separar em Partes", type: "habilidade", img: "icons/magic/unholy/silhouette-robe-evil-power.webp",
      system: {
        usaUsos: true, usosAtual: 1, usosMax: 1, usosReset: "rodada",
        acoes: [{
          nome: "Separar em Partes", categoria: "Classe", modoAlvo: "area",
          usaTemplate: true, templateTipo: "ray", templateTamanho: 9,
          danos: [{ formula: "6d10+12", aplicarNoAlvo: true }],
          gastosRecurso: [{ recurso: "estresse", quantidade: "1", ativo: true, soSeAcertar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada, 1x por rodada (já automatizado via Usos).</b> Corte em linha de 9m: 6d10+12 de dano + 1 de Estresse em quem estiver na área - já automatizado (primeira das 3 variantes da ficha original).</p><p><b>Variantes manuais adicionais</b> (custo extra, escolha do Mestre): uma 2ª linha de 12m causando 6d10+12 + Fragmentado 5; e, gastando 1 Ponto de Perjúrio do Acaso, 4 linhas de 8m causando 2d10+12 cada e removendo 1 Pigmento de quem for atingido. Nenhuma dessas duas variantes está automatizada - use a Ação acima como base e aplique o resto manualmente se quiser o efeito completo.</p>"
      }
    }
  ], 3); // Categoria 3 (fixa) - token 3x3

  // ===================== ARANHA DENTE DE LEÃO (Os Monstros, pág. 47) =====================
  // Nível 5 (fixo), Categoria 1 (fixa).
  // Atributos principais (marcados com * na ficha original): Força e Estamina.
  const casuloAranha = await naurenGarantirItemNoPack(packCondicoes, "condicao-casulo-aranha", {
    name: "Casulo (Aranha Dente de Leão)", type: "condicao", img: "icons/creatures/abilities/fang-tooth-poison-green.webp",
    system: {
      modificadores: [{ campo: "vantagemAtaqueRecebido", valor: "vantagem" }, { campo: "vantagemAtaque", valor: "desvantagem" }, { campo: "vantagemEsquiva", valor: "desvantagem" }, { campo: "movimento", valor: "=0" }],
      travaAtaques: true, travaHabilidades: true, naoRecebePrioridade: "todos",
      efeitosPeriodicos: [{ recurso: "dano", formula: "4", aumentaPorAcumulo: false, porTurno: true }],
      acumulativel: false,
      descricao: naurenMontarDescricao({ regra: "Preso num casulo: fica Cego, não pode agir nem receber Prioridades e perde 4 de Vida de forma permanente a cada turno dentro do casulo. Só pode ser aplicada em alvo Preso.", automatico: "Cego (Facilidade contra ele, Dificuldade nos ataques e na Esquiva), Movimento 0, sem ataques, Habilidades ou Magias, sem receber Prioridade, e 4 de dano no início de cada turno.", manual: "a perda é permanente (baixe a Vida máxima à mão); conferir se o alvo estava Preso antes de criar o casulo." })
    }
  });
  const uuidCasuloAranha = casuloAranha.uuid;

  await garantirMonstro("bestiario-aranha-dente-de-leao", "Aranha Dente de Leão", "icons/creatures/webs/web-spider-caught-hand-purple.webp", {
    nivel: 5,
    notas: "<p><b>Descrição:</b> Aranhas maiores que cães adultos, com antenas espiraladas extremamente sensíveis, capazes de lançar ovos pelo vento. Quase sempre precedem o aparecimento do Órfão — reagem ao choro dele, indo em sua direção e afastando agressivamente qualquer um que se aproxime das \"mães\" que produzem.</p><p><b>Como luta:</b> Solta esporos cegantes na primeira vez que sofre dano num combate. Pode prender vítimas com fio de teia à distância e envolvê-las num casulo — o alvo preso fica cego, incapaz de agir ou receber prioridades, e perde vida permanente a cada turno enrolado.</p><p><b>História/Origem:</b> Não se sabe se existem machos e fêmeas entre elas — talvez se reproduzam sozinhas, como certos crustáceos. O mais perturbador é que não parecem predar por fome: suas vítimas simplesmente desaparecem dentro dos casulos, e as próprias aranhas parecem ser fecundadas por \"algo invisível e inalcançável\".</p><p><b>Dicas para o Mestre:</b> Use como presságio antes de um encontro com o Órfão — aparições dessas aranhas são um bom gancho pra avisar os jogadores de que algo maior está por perto. O casulo (perda de vida permanente por turno) cria urgência real pra resgatar aliados capturados.</p>",
    calculoVida: "customizado",
    vidaFormula: "30",
    atributos: {
      forca: { value: 6 }, agilidade: { value: 4 }, estamina: { value: 7 },
      inteligencia: { value: 2 }, destino: { value: 1 }
    },
    usaEscalaPorNivel: true,
    escalaAtributos: [
      { atributo: "forca", tabela: [{ nivelMinimo: 5, valor: 6 }, { nivelMinimo: 10, valor: 8 }, { nivelMinimo: 15, valor: 10 }] },
      { atributo: "estamina", tabela: [{ nivelMinimo: 5, valor: 7 }, { nivelMinimo: 10, valor: 9 }, { nivelMinimo: 15, valor: 11 }] }
    ],
    nivelBase: 5,
    defesa: 13,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-branco-vitalidade"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "poderAtaque", valor: "=5" }, { campo: "estresse", valor: "=5" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=30, Poder de Ataque=5, Estresse Máximo=5), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(1),
    pontoFracoParaMonstro("<p>Esta criatura não tem um Ponto Fraco definido na ficha original do Codex.</p>"),
    {
      name: "Peculiaridade: Envenenador 2", type: "habilidade", img: "icons/magic/perception/eye-ringed-glow-angry-small-teal.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano, aplica 2 acúmulos de Envenenamento - já automatizado (configurado na Ação \"Mordida\").</p>" }
    },
    {
      name: "Liberar Esporos", type: "habilidade", img: "icons/magic/nature/root-vine-entwined-thorns.webp",
      system: {
        usaUsosPassiva: true, usosPassivaAtual: 1, usosPassivaMax: 1, usosPassivaReset: "cena",
        descricao: "<p><b>Passiva, 1x por combate.</b> Quando sofre dano pela primeira vez, solta esporos e um alvo até 1m fica Cego. <b>Não automatizável</b> - Gatilhos só concedem efeitos a si mesma, não a um alvo próximo escolhido. Aplique Cego manualmente no alvo mais próximo quando isso acontecer (o limite de 1x por combate já está marcado acima pra controle manual).</p>"
      }
    },
    {
      name: "Mordida", type: "habilidade", img: "icons/creatures/abilities/mouth-teeth-rows-needles-purple.webp",
      system: {
        acoes: [{
          nome: "Mordida", custoEstamina: 1, alcance: "1m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidEnvenenamento, acumulos: 2, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico.</b> 1d6 + Poder de Ataque. Peculiaridade Envenenador 2 já automatizada.</p>"
      }
    },
    {
      name: "Lançar Fio de Teia", type: "habilidade", img: "icons/magic/water/orb-ice-web.webp",
      system: {
        acoes: [{
          nome: "Lançar Fio de Teia", categoria: "Classe", custoEstamina: 1, custoMana: 1, alcance: "4m",
          ehAtaque: true, atributoAtaque: "poderAtaque", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "1d4+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidPreso, acumulos: 1, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque especial.</b> Custo: 1 Estamina + 1 Mana. 1d4 + Poder de Ataque, aplica Preso em um acerto - já automatizado.</p>"
      }
    },
    {
      name: "Criar Casulo", type: "habilidade", img: "icons/magic/control/orb-web-hold.webp",
      system: {
        acoes: [{
          nome: "Criar Casulo", categoria: "Classe", custoMana: 2, custoEstamina: 1, alcance: "4m",
          modoAlvo: "selecionado", modoAlvoTravado: true,
          condicoesAplicadas: [{ uuid: uuidCasuloAranha, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial, exige alvo Preso.</b> Custo: 2 Mana + 1 Estamina. Aplica a condição \"Casulo\" no alvo (até 4m) - já automatizado (o requisito de estar Preso não é verificado, use com bom senso).</p>"
      }
    }
  ], 1); // Categoria 1 (fixa) - token 1x1

  // ===================== IRMÃ PARASITA (Os Vazios, pág. 54) =====================
  // Nível 10 (fixo), Categoria 2 (fixa). Atributo principal (marcado com
  // * na ficha original): "Acaso" (convenção do Codex - Destino escolhido
  // à parte, ver nota nas criaturas anteriores dos Vazios).
  const venenoEnfraquecimento = await naurenGarantirItemNoPack(packCondicoes, "condicao-veneno-enfraquecimento", {
    name: "Veneno de Enfraquecimento", type: "condicao", img: "icons/magic/nature/plant-poison-spit-green.webp",
    system: {
      acumulativel: true, acumulosMax: 99,
      custoParaRemoverRecurso: "estamina", custoParaRemoverQuantidade: "2",
      efeitosPeriodicos: [{ recurso: "dano", formula: "1d4", aumentaPorAcumulo: true, porTurno: false }],
      descricao: naurenMontarDescricao({ regra: "1d4 de dano por acúmulo no início de cada rodada, como o Envenenamento comum. Não pode ser removido por magia e custa 1 Estamina a mais para remover.", automatico: "o dano sai sozinho no início da rodada; remover pela ficha custa 2 de Estamina.", manual: "impedir que magias de cura de Condição o removam." })
    }
  });
  const uuidVenenoEnfraquecimento = venenoEnfraquecimento.uuid;

  await garantirMonstro("bestiario-irma-parasita", "Irmã Parasita", "icons/creatures/invertebrates/spider-beetle-runed-green.webp", {
    nivel: 10,
    notas: "<p><b>Descrição:</b> Criaturas longas o suficiente pra rivalizar com remos de embarcações, com caudas cheias de nervos e veias capazes de se conectar à coluna de um hospedeiro. Extremamente fascinadas por cores — partem imediatamente na direção de qualquer Pigmento visível.</p><p><b>Como luta:</b> Drena Estamina de alvos agarrados a cada rodada. Recupera recursos quando alguém nas proximidades sofre um Perjúrio do Acaso. Seu veneno de enfraquecimento não pode ser removido por magia comum. O ataque em área \"Abraço Criptante\" pode matar um alvo e transformá-lo diretamente em um Andarilho Obsidiano.</p><p><b>História/Origem:</b> Não está claro se controlavam o hospedeiro desde o início ou se \"surgiram\" a partir dele. Ligadas tematicamente ao Andarilho Obsidiano — matar alguém com o Abraço Criptante literalmente cria um novo Andarilho.</p><p><b>Dicas para o Mestre:</b> A capacidade de criar um Andarilho Obsidiano a partir de uma morte torna esse combate genuinamente arriscado além do dano em si — deixe os jogadores saberem (por pista narrativa ou teste de Inteligência) que perder alguém aqui tem consequências piores que a morte comum.</p>",
    calculoVida: "customizado",
    vidaFormula: "140",
    atributos: {
      forca: { value: 7 }, agilidade: { value: 5 }, estamina: { value: 8 },
      inteligencia: { value: 1 }, destino: { value: 2 }
    },
    usaEscalaPorNivel: true,
    nivelBase: 10,
    defesa: 15,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-preto"),
    await copiarPigmento("pigmento-branco-vitalidade"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "espirito", valor: "=5" }, { campo: "estresse", valor: "=3" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=140, Espírito=5, Estresse Máximo=3), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(2),
    pontoFracoParaMonstro("<p>Ponto Fraco: 7, Cabeça. Regra de mesa, não automatizada - some +7 na Defesa só quando o jogador declarar que está mirando a cabeça. Se acertar, as antenas da Irmã Parasita ficam desativadas (não pode usar as Habilidades que dependem delas) até o ponto fraco se restabelecer - desative manualmente as Habilidades relevantes.</p>"),
    {
      name: "Peculiaridade: Envenenador 2", type: "habilidade", img: "icons/equipment/finger/ring-eye-purple-yellow.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano, aplica 2 acúmulos de Veneno de Enfraquecimento - já automatizado (configurado na Ação \"Antena de Agulha\").</p>" }
    },
    {
      name: "Simbiose Forçada", type: "habilidade", img: "icons/weapons/staves/staff-ornate-red.webp",
      system: { descricao: "<p><b>Passiva.</b> No início da rodada, se estiver agarrando um alvo, transfere 3 de Estamina do alvo pra ela. <b>Não automatizável</b> - Gatilhos não roubam recurso de um alvo específico agarrado, só concedem à própria dona. Aplique manualmente.</p>" }
    },
    {
      name: "Antenas Detectoras do Acaso", type: "habilidade", img: "icons/magic/perception/orb-crystal-ball-scrying.webp",
      system: { descricao: "<p><b>Passiva.</b> Sempre que uma criatura realiza um Perjúrio do Acaso, recupera 3 de Estamina e 10 de Vida. <b>Não automatizável</b> - o sistema não detecta resultados naturais de 1 de outros Atores. Aplique manualmente.</p>" }
    },
    {
      name: "Antena de Agulha", type: "habilidade", img: "icons/magic/fire/projectile-bolts-salvo-red.webp",
      system: {
        acoes: [{
          nome: "Antena de Agulha", custoEstamina: 2, alcance: "3m", ehAtaque: true, atributoAtaque: "poderAtaque",
          modoAlvo: "selecionado", numeroAlvos: 2, modoAlvoTravado: true,
          danos: [{ formula: "1d6+@poderAtaque", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidVenenoEnfraquecimento, acumulos: 2, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico.</b> Ataca até 2 alvos diferentes (já automatizado via Número de Alvos), 1d6 + Poder de Ataque cada, Peculiaridade Envenenador 2 já automatizada.</p><p><b>Manual:</b> contra alvos Agarrados, o dano é máximo e acerta sem teste de ataque - ajuste manualmente nesse caso.</p>"
      }
    },
    {
      name: "Abraço Criptante", type: "habilidade", img: "icons/magic/control/silhouette-grow-shrink-tan.webp",
      system: {
        acoes: [{
          nome: "Abraço Criptante", categoria: "Classe", custoEstamina: 4, custoMana: 1, modoAlvo: "area",
          usaTemplate: true, templateTipo: "ray", templateTamanho: 3,
          danos: [{ formula: "10d4", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidPreso, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada.</b> Custo: 4 Estamina + 1 Mana. Linha de 3m: 10d4 de dano + Agarrado em todos na área - já automatizado (simplificado de 3x2m pra uma linha de 3m).</p><p><b>Manual:</b> se uma criatura morrer pelo dano desta Habilidade, a Irmã Parasita assume o corpo e o transforma num Andarilho Obsidiano - o sistema não transforma Atores automaticamente ao matar, resolva narrativamente.</p>"
      }
    }
  ], 2); // Categoria 2 (fixa) - token 2x2

  // ===================== EMISSÁRIO CELESTIAL (Os Vazios, pág. 55-57) =====================
  // Nível 20 (fixo, máximo), Categoria 2 (fixa). Chefe final do bestiário.
  // Atributo principal (marcado com * na ficha original): "Acaso"
  // (convenção do Codex - Destino escolhido à parte).
  await garantirMonstro("bestiario-emissario-celestial", "Emissário Celestial", "icons/creatures/unholy/demon-fire-horned-mask.webp", {
    nivel: 20,
    notas: "<p><b>Descrição:</b> A menos agressiva das criaturas registradas nas ruínas de Revanthal — curiosa em relação aos Naurianos, em vez de hostil. Possui dois pares de cabeças femininas presas ao pescoço, de onde saem as vozes que compõem suas canções incompreensíveis. Atravessa \"portas negras\" que distorcem a realidade ao seu redor.</p><p><b>Como luta:</b> Sua \"Canção do Arrebatamento\" afeta todos com Pigmentos num raio de 18m, progredindo verso a verso: loucura, depois Estresse, depois atordoamento, e por fim transporte pro mundo onírico. Pode criar pares de portas teleportadoras uma vez por turno. Tem um \"Dueto\" — uma cópia translúcida de si mesma com vida reduzida, que compartilha a Canção do Arrebatamento mas não o Dueto.</p><p><b>História/Origem:</b> O primeiro registrado se chamava Embrietas, vindo de \"Terras Superiores\" através de portas. Sua canção em Forte Lamúria fez desaparecer parte da guarnição — quem ouvia a canção inteira desaparecia para sempre; quem ouvia parte, retornava vazio e sem vontade própria. Representa algo ou alguém maior, possivelmente ligado às profundezas da própria Névoa.</p><p><b>Dicas para o Mestre:</b> A Canção do Arrebatamento pune permanência na área — jogadores devem ser incentivados a atacar as cabeças (Ponto Fraco) ou sair do raio, não simplesmente tanque-lo. Interromper um \"verso\" específico (atingindo uma cabeça) impede o avanço da canção na rodada seguinte, dando ferramentas táticas reais contra o efeito.</p>",
    calculoVida: "customizado",
    vidaFormula: "440",
    atributos: {
      forca: { value: 6 }, agilidade: { value: 10 }, estamina: { value: 16 },
      inteligencia: { value: 10 }, destino: { value: 3 }
    },
    usaEscalaPorNivel: true,
    nivelBase: 20,
    defesa: 20,
    movimento: 6
  }, [
    await copiarPigmento("pigmento-branco-espirito"),
    await copiarPigmento("pigmento-dourado"),
    await copiarPigmento("pigmento-azul"),
    {
      name: "Estatísticas Originais (Codex)", type: "habilidade", img: "icons/sundries/books/book-worn-brown.webp",
      system: {
        ativo: true,
        efeitosVinculados: [{ ativo: true, modificadores: [{ campo: "espirito", valor: "=18" }] }],
        descricao: "<p><b>Passiva, sempre ativa.</b> Trava esta ficha nos valores EXATOS do Codex Bestiariun original (Vida Máxima=440, Espírito=18), já que o cálculo padrão do sistema (a partir dos atributos + Pigmentos) diverge um pouco dos números escritos à mão na ficha do livro. Edite ou remova este item se quiser usar o cálculo padrão em vez do valor fixo do livro.</p>"
      }
    },
    darPrioridadeParaMonstro(),
    categoriaParaMonstro(2),
    pontoFracoParaMonstro("<p>Ponto Fraco: 7, Pescoço. Regra de mesa, não automatizada - some +7 na Defesa só quando o jogador declarar que está mirando o pescoço. Se acertar uma das 4 cabeças femininas presas ao pescoço, causa Estresse permanente no Emissário e impede a Canção do Arrebatamento de avançar de verso na rodada seguinte - aplique manualmente.</p>"),
    {
      name: "Peculiaridade: Enlouquecedor 5", type: "habilidade", img: "icons/magic/control/fear-fright-monster-purple-blue.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Ao causar dano, aplica 5 acúmulos de Loucura - já automatizado (configurado na Ação \"Agudo\").</p>" }
    },
    {
      name: "Peculiaridade: Vigilante", type: "habilidade", img: "icons/equipment/neck/necklace-eye-purple-green.webp",
      system: { descricao: "<p><b>Peculiaridade de monstro (Codex Bestiariun).</b> Sem indicador numérico - puramente narrativo. Sem efeito mecânico dedicado.</p>" }
    },
    {
      name: "Canção do Arrebatamento", type: "habilidade", img: "icons/skills/trades/music-notes-sound-blue.webp",
      system: {
        ativo: false,
        usaEmanacao: true, emanacaoEvento: "inicioRodada", emanacaoRaio: "18", emanacaoDisposicao: "inimigos",
        emanacaoEfeito: "condicao", emanacaoCondicaoUuid: uuidLoucura, emanacaoCondicaoAcumulos: "2",
        descricao: "<p><b>Passiva, desligada por padrão (ative na ficha ao usar em combate).</b> No início de cada rodada, canta um verso - todo inimigo com herança de cores até 18m sofre 2 acúmulos de Loucura (simplificado pro efeito do 1º verso, já automatizado via Emanação). <b>Manual - versos progressivos:</b> a ficha original evolui a cada rodada consecutiva cantando (2º verso: +2 de Estresse; 3º verso: fica Atordoado; 4º verso: teleportado pro mundo onírico). Nenhum desses 3 estágios seguintes está automatizado - acompanhe manualmente quantas rodadas consecutivas se passaram.</p>"
      }
    },
    {
      name: "Acesso a Todas as Portas", type: "habilidade", img: "icons/weapons/fist/claws-gloves.webp",
      system: { descricao: "<p><b>Passiva.</b> No início do turno, pode colocar uma porta escura até 1m dele e outra até 18m; quem entrar numa é teleportado pra outra. Ao usar, recupera 1 de mana (1x por turno). Puramente manual - o sistema não cria portais interativos que teleportam quem entra neles.</p>" }
    },
    {
      name: "Agudo", type: "habilidade", img: "icons/magic/sonic/scream-wail-shout-teal.webp",
      system: {
        acoes: [{
          nome: "Agudo", categoria: "Classe", custoMana: 2, custoEstamina: 1, alcance: "9m",
          ehAtaque: true, atributoAtaque: "poderMagia", modoAlvo: "selecionado", modoAlvoTravado: true,
          danos: [{ formula: "3d8+@poderMagia", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidLoucura, acumulos: 5, ativo: true, soSeAcertar: true, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Ataque Básico com Poder Mágico.</b> Custo: 2 Mana + 1 Estamina. 3d8 + Poder de Magia, Peculiaridade Enlouquecedor 5 já automatizada.</p><p><b>Manual:</b> facilidade contra alvos que já possuam acúmulo de Loucura - aplique facilidade manualmente nesse caso.</p><p><b>Ponto Fraco:</b> ver Habilidade dedicada \"Ponto Fraco\" na lista.</p>"
      }
    },
    {
      name: "Badalar do Sino", type: "habilidade", img: "icons/magic/sonic/bell-alarm-red-purple.webp",
      system: {
        acoes: [{
          nome: "Badalar do Sino", categoria: "Classe", custoEstamina: 3, custoMana: 2, modoAlvo: "area",
          usaTemplate: true, templateTipo: "circle", templateTamanho: 8,
          danos: [{ formula: "6d8+9", aplicarNoAlvo: true }],
          condicoesAplicadas: [{ uuid: uuidLoucura, acumulos: 1, ativo: true, soSeAcertar: false, perguntarParaEvitar: false }]
        }],
        descricao: "<p><b>Habilidade especial - Ação Anunciada.</b> Custo: 3 Estamina + 2 Mana. 6d8+9 de dano + 1 acúmulo de Loucura (simplificado de \"1d8\") em toda criatura até 8m - já automatizado.</p><p><b>Manual:</b> alvos com 5+ acúmulos de Loucura ficam Atordoados e sofrem dano máximo - aplique manualmente quando aplicável.</p>"
      }
    },
    {
      name: "Melodia Restauradora", type: "habilidade", img: "icons/skills/trades/music-singing-voice-blue.webp",
      system: {
        acoes: [{ nome: "Melodia Restauradora", categoria: "Classe", custoEstamina: 2, custoMana: 2, modoAlvo: "nenhum" }],
        descricao: "<p><b>Habilidade especial.</b> Custo: 2 Estamina + 2 Mana (já cobrado automaticamente). Restaura 1 de Estresse e 30 de Vida em si mesmo. <b>Manual:</b> a cura não é aplicada automaticamente por esta Ação (o sistema não tem \"cura em mim mesmo\" fora de um bloco de Cura direcionado a um alvo selecionado) - aplique manualmente +30 Vida e -1 Estresse no Emissário ao usar. Gastando 1 Ponto de Perjúrio do Acaso, cura tudo em vez de 30 - também manual.</p>"
      }
    },
    {
      name: "Dueto", type: "habilidade", img: "icons/magic/air/air-burst-spiral-large-yellow.webp",
      system: {
        usaUsos: true, usosAtual: 2, usosMax: 2, usosReset: "cena",
        acoes: [{ nome: "Dueto", categoria: "Classe", custoEstamina: 4, custoMana: 4, modoAlvo: "nenhum" }],
        descricao: "<p><b>Habilidade especial, 2x por combate (já automatizado via Usos).</b> Custo: 4 Estamina + 4 Mana (já cobrado automaticamente). Cria uma cópia translúcida com 20 de vida, que restaura 1 de mana ao Emissário por turno vivo e possui Canção do Arrebatamento (mas não Dueto). Puramente manual - o sistema não cria sub-Atores automaticamente; se quiser esse efeito, crie um segundo token/Ator manualmente com essas características.</p>"
      }
    }
  ], 2); // Categoria 2 (fixa) - token 2x2
}



/**
 * Roda a semeadura OFICIAL inteira do sistema (todos os compêndios:
 * Armas, Armaduras, Habilidades, Condições, Magias, Classes, Subclasses,
 * Pigmentos, Mascotes, Bestiário, NPCs de Classe, migrações...) - extraído
 * pra uma função nomeada, separada do hook "ready", justamente pra poder
 * ser chamada de novo sob demanda (ver naurenResetarCompendios) sem
 * precisar recarregar a página inteira. Idempotente por natureza (todo
 * "naurenGarantirX" já confere se o item existe antes de criar), então
 * rodar de novo em compêndios que JÁ têm conteúdo simplesmente atualiza
 * cada item no lugar - só em compêndios VAZIOS (ver naurenResetarCompendios)
 * é que ela recria tudo do zero, na prática.
 */
/**
 * Diário de consulta rápida das regras do livro (Nauren v0.7.1), uma página por capítulo/classe.
 * Recriado só quando NAUREN_REGRAS_VERSAO muda - edite o texto aqui, não no compêndio.
 */
const NAUREN_REGRAS_VERSAO = 5; // 5 (0.122.2): "Regras do Livro" com o texto inteiro do livro 0.9.1; +1 na 0.94.32: Análise Paciente no texto do livro (Conheço onde dói = +1 dado da arma)
// 0.122.2: as páginas do "Regras do Livro" vêm do livro inteiro (data/livro-regras.mjs, gerado por tools/livro/gerar_diario.py).
const NAUREN_DIARIOS = NAUREN_DIARIOS_BASE.map(d => d.nome === "Nauren — Regras do Livro" ? { ...d, paginas: NAUREN_LIVRO_PAGINAS } : d); // textos: data/diarios.mjs

async function naurenSemearRegras(pack) {
  if (!pack) return;
  const Journal = getDocumentClass("JournalEntry");
  const indice = await pack.getIndex();
  for (const [ordem, diario] of NAUREN_DIARIOS.entries()) {
    const existente = indice.find(e => e.name === diario.nome);
    if (existente) {
      const doc = await pack.getDocument(existente._id);
      if (doc?.getFlag("nauren", "regrasVersao") === NAUREN_REGRAS_VERSAO) continue;
      await doc.delete();
    }
    await Journal.create({
      name: diario.nome, sort: (ordem + 1) * 100000,
      flags: { nauren: { regrasVersao: NAUREN_REGRAS_VERSAO } },
      pages: diario.paginas.map((pg, i) => ({
        name: pg.nome, type: "text", sort: (i + 1) * 100000,
        title: { show: false, level: 1 }, // o título vem no próprio conteúdo
        text: { content: pg.html, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS?.HTML ?? 1 }
      }))
    }, { pack: pack.collection });
    naurenLog(`Nauren RPG | Diário "${diario.nome}" criado (versão ${NAUREN_REGRAS_VERSAO}, ${diario.paginas.length} páginas).`);
  }
}

/**
 * Compêndio "Itens da Torre Infinita" (campanha no Discord com o bot O Curador).
 * Cada item nasce de uma base do sistema (arma/armadura) ou do zero (acessórios, poções),
 * com flags.nauren.torre = { chave, tier, raridade, preco, pigmento, loja } exatamente como
 * no catálogo do bot. A chave identifica o item: novas versões atualizam, não duplicam.
 */
const NAUREN_TORRE_VERSAO = 14; // 14: "Item Pigmentado" no lugar de "mágico" e rótulos no rodapé; 13: 40 mágicos antigos refeitos com os módulos genéricos; 12: Refinados retirados, descrições sem preço; 11: 11: óleos sem preço (o bot define); 10: Óleos de Lâmina; mágicos Bronze e Prata sem atributo permanente (9: Leva 1, "Como usar", Efeitos ao equipar)
// NAUREN_TORRE (itens e Condições da Torre Infinita): data/torre.mjs.
// 0.94.27: itens que saíram da loja (os Refinados). O compêndio apaga; as cópias nas fichas ficam e o Export Data
// continua reconhecendo a chave (retiradoDoCatalogo: true).
// NAUREN_TORRE_RETIRADOS: data/torre.mjs.
const NAUREN_TORRE_NOTAS = {
  tonico: "Máximo 1 Tônico por rodada: o limite automático é por item; confira se nenhum outro Tônico foi usado na mesma rodada."
};

// Valores EXATOS do bot O Curador (o rótulo é só o que aparece na tela).
const NAUREN_TORRE_TIERS = { "": "Sem tier (qualquer um usa)", Bronze: "Bronze", Prata: "Prata", Ouro: "Ouro", Diamante: "Diamante", Prismatico: "Prismático" };
const NAUREN_TORRE_RARIDADES = { basico: "Básico (comum)", consumivel: "Consumível", refinado: "Refinado", magico: "Item Pigmentado", falsario: "Falsário" };
const NAUREN_TORRE_LOJAS = { galeria: "Galeria", falsarios: "Falsários" };
const NAUREN_TORRE_PIGMENTOS = { "": "Sem pigmento", Vermelho: "Vermelho", Azul: "Azul", Verde: "Verde", Roxo: "Roxo", Preto: "Preto", Branco: "Branco", Rosa: "Rosa", Dourado: "Dourado" };
/** Selo do tier de um item da Torre: { rotulo, classe } ou null. */
function naurenTierTorre(item) {
  const t = item?.flags?.nauren?.torre ?? item?.getFlag?.("nauren", "torre");
  if (!t) return null;
  const tier = t.tier || "";
  return { rotulo: tier ? (NAUREN_TORRE_TIERS[tier] ?? tier) : "Sem tier", classe: tier ? String(tier).toLowerCase() : "sem" };
}
// Sem tier / sem pigmento são gravados como null (o que o bot espera); preço sempre número.
Hooks.on("preUpdateItem", (item, changes) => {
  const t = changes?.flags?.nauren?.torre;
  if (!t || typeof t !== "object") return;
  if ("tier" in t && !t.tier) t.tier = null;
  if ("pigmento" in t && !t.pigmento) t.pigmento = null;
  if ("preco" in t) t.preco = Math.max(0, Math.round(Number(t.preco) || 0));
  if ("chave" in t) t.chave = String(t.chave ?? "").trim();
});

function naurenTorreTransformarAcao(a, t) {
  if (!t) return a;
  const n = foundry.utils.deepClone(a);
  const mexerDanos = fn => { n.danos = (n.danos ?? []).map(d => ({ ...d, formula: fn(String(d.formula ?? "")) })); };
  if (t.dadoGariart && /gariart/i.test(n.nome ?? "")) mexerDanos(f => f.replace(/\d+d4/, t.dadoGariart));
  if (t.maisDado && n.ehAtaque) mexerDanos(f => f.replace(/(\d+)d(\d+)/, (m, q, d) => `${Number(q) + 1}d${d}`));
  if (t.dadoFixo && n.ehAtaque) { const lado = t.dadoFixo.split("d")[1]; mexerDanos(f => f.replace(/(\d+)d\d+/, (m, q) => `${q}d${lado}`)); }
  if (t.critMinAjuste && n.ehAtaque) n.critMinAjuste = t.critMinAjuste;
  return n;
}

/**
 * 0.94.24: parágrafo "Como usar" de todo item da Torre, montado das próprias Ações (custo, limite,
 * alcance, quando dá para usar) - o jogador não precisa adivinhar onde clicar.
 */
function naurenTorreComoUsar(spec) {
  const partes = [];
  const equipa = spec.tipo === "arma" || spec.tipo === "armadura";
  if (equipa) partes.push("Equipe o item na ficha (Inventário). Os atributos e as passivas valem enquanto ele estiver equipado.");
  if (spec.tipo === "consumivel") partes.push("Use pelo Inventário ou pelo HUD de combate: cada uso gasta 1 unidade.");
  const usosTxt = { cena: "1 vez por cena", rodada: "1 vez por rodada", turno: "1 vez por turno", combate: "1 vez por combate", descanso: "1 vez por descanso" };
  for (const a of spec.acoes ?? []) {
    const custo = [a.custoEstamina ? `${a.custoEstamina} Estamina` : "", a.custoMana ? `${a.custoMana} Mana` : ""].filter(Boolean).join(" + ") || "sem custo";
    const lim = a.usosMax ? (a.usosMax === 1 ? usosTxt[a.usosReset] ?? `1 vez (${a.usosReset})` : `${a.usosMax} vezes (${a.usosReset})`) : "";
    const alvo = a.modoAlvo === "area" ? (a.areaDisposicao === "aliados" ? "coloque a área no mapa (atinge você e aliados)" : "coloque a área no mapa (atinge só inimigos; cada um pode reagir)")
      : a.modoAlvo === "selecionado" ? `marque o alvo com T${a.alcance && a.alcance !== "pessoal" ? ` (até ${a.alcance})` : ""}` : "";
    const prio = a.prioridadeUso === "tambem" || a._naPrioridade ? " Pode ser usada na sua Prioridade (junto da reação)." : "";
    partes.push(`<b>${a.nome}</b>: clique na Ação no item (ou no HUD de combate)${alvo ? ` e ${alvo}` : ""}. Custa ${custo}${lim ? `, ${lim}` : ""}.${prio}`);
  }
  if (spec.comoUsarExtra) partes.push(spec.comoUsarExtra);
  if (!partes.length) return "";
  return `<p><b>Como usar</b></p><ul>${partes.map(x => `<li>${x}</li>`).join("")}</ul><p><i>Tudo é automático: custo, limite de usos, dano, cura, Condições e duração aparecem no card do chat.</i></p>`;
}

async function naurenSemearTorre(packs) {
  const pack = packs.torre;
  if (!pack) return;
  const existentes = await pack.getDocuments();
  const porChave = k => existentes.find(d => d.getFlag("nauren", "torre")?.chave === k);
  const porCond = k => existentes.find(d => d.getFlag("nauren", "torreCond") === k);
  const retiradosNoPack = existentes.filter(d => NAUREN_TORRE_RETIRADOS[d.getFlag("nauren", "torre")?.chave]);
  if (retiradosNoPack.length) await getDocumentClass("Item").deleteDocuments(retiradosNoPack.map(d => d.id), { pack: pack.collection }).catch(err => console.warn("Nauren RPG | Torre: falha ao tirar itens retirados.", err));
  const tudoEmDia = NAUREN_TORRE.itens.every(i => porChave(i.chave)?.getFlag("nauren", "torreVersao") === NAUREN_TORRE_VERSAO)
    && Object.keys(NAUREN_TORRE.conds).every(k => porCond(k)?.getFlag("nauren", "torreVersao") === NAUREN_TORRE_VERSAO);
  if (tudoEmDia) return;

  // Pastas (as do catálogo + uma para as Condições usadas pelos itens).
  const PASTA_CONDICOES = "Efeitos dos itens (Condições)";
  const pastas = {};
  for (const nome of [...new Set(NAUREN_TORRE.itens.map(i => i.pasta)), PASTA_CONDICOES]) {
    let f = pack.folders.find(x => x.name === nome);
    if (!f) f = await getDocumentClass("Folder").create({ name: nome, type: "Item", sorting: "a" }, { pack: pack.collection });
    pastas[nome] = f.id;
  }
  const Item = getDocumentClass("Item");
  const packCond = packs.condicoes; await packCond.getIndex();
  const uuidSistema = nome => { const e = packCond.index.find(x => x.name === nome); return e ? `Compendium.${packCond.collection}.Item.${e._id}` : ""; };
  const uuidTorre = {};
  const resolver = v => {
    if (typeof v === "string") {
      if (v.startsWith("sys:")) return uuidSistema(v.slice(4));
      if (v.startsWith("torre:")) return uuidTorre[v.slice(6)] ?? "";
      return v;
    }
    if (Array.isArray(v)) return v.map(resolver);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolver(x)]));
    return v;
  };

  // 1) Condições
  for (const [chave, dadosOrig] of Object.entries(NAUREN_TORRE.conds)) {
    const d = foundry.utils.deepClone(dadosOrig);
    const clonar = d.system._clonarSistema; delete d.system._clonarSistema;
    if (clonar) {
      const e = packCond.index.find(x => x.name === clonar);
      if (e) d.system = foundry.utils.mergeObject((await packCond.getDocument(e._id)).toObject().system, d.system, { inplace: false });
    }
    d.system = resolver(d.system);
    const dadosDoc = { name: d.name, type: d.type === "efeito" ? "efeito" : "condicao", img: d.img, system: d.system, folder: pastas[PASTA_CONDICOES],
      flags: { nauren: { torreCond: chave, torreVersao: NAUREN_TORRE_VERSAO } } };
    const ex = porCond(chave);
    const doc = ex ? (await ex.update(dadosDoc), ex) : await Item.create(dadosDoc, { pack: pack.collection });
    uuidTorre[chave] = doc.uuid;
  }

  // 2) Itens
  for (const spec of NAUREN_TORRE.itens) {
    let base = null;
    if (spec.base) {
      const pk = packs[spec.base[0]];
      await pk.getIndex();
      const e = pk.index.find(x => x.name === spec.base[1]);
      if (e) base = (await pk.getDocument(e._id)).toObject();
      else console.warn(`Nauren RPG | Torre: base "${spec.base[1]}" não encontrada para "${spec.nome}".`);
    }
    const system = base ? foundry.utils.deepClone(base.system) : {};
    Object.assign(system, spec.sistema);
    if (spec.efeitos?.length) system.efeitosVinculados = [...(system.efeitosVinculados ?? []), ...spec.efeitos];
    // 0.94.24: limite de usos de verdade - "usosMax" sem "usaUsos" não travava nada (o item dizia 1/cena e deixava usar à vontade).
    system.acoes = [...(system.acoes ?? []).map(a => naurenTorreTransformarAcao(a, spec.transformar)), ...spec.acoes.map(a => (a.usosMax > 0 && a.usaUsos === undefined) ? { ...a, usaUsos: true } : a)];
    if ("equipado" in system || spec.tipo !== "consumivel") system.equipado = false;
    if (spec.tipo === "consumivel" && !base) Object.assign(system, { quantidade: 1, quantidadeMax: 99, efeito: "", prioridadeIndicador: "PA" });
    const t = spec.flags?.nauren?.torre ?? {};
    const escolha = (spec.efeitos ?? []).filter(e => e.ativo === false).length > 0;
    const notas = (spec.nota ?? "").split(" ").map(k => NAUREN_TORRE_NOTAS[k]).filter(Boolean);
    if (spec.efeitosAoEquipar?.length) system.efeitosAoEquipar = [...(system.efeitosAoEquipar ?? []), ...spec.efeitosAoEquipar];
    // Preço 0 = o bot da Torre ainda vai definir: não aparece na descrição.
    // 0.94.27: sem preço na descrição - quem define o preço é o bot da Torre (O Curador).
    system.descricao = `<p><b>Torre Infinita</b> · ${NAUREN_TORRE_TIERS[t.tier ?? ""] ?? t.tier ?? "sem tier"} · ${NAUREN_TORRE_RARIDADES[t.raridade] ?? t.raridade ?? ""}</p>${spec.html ?? `<p>${spec.texto}</p>`}`
      + naurenTorreComoUsar(spec)
      + (escolha ? "<p><i>Bônus escolhido ao receber: ao colocar o item na ficha, uma janela pergunta qual. Para trocar depois: ficha do item → Efeitos vinculados (deixe só uma opção marcada).</i></p>" : "")
      + notas.map(n => `<p>${n}</p>`).join("");
    const flagsNauren = { torreVersao: NAUREN_TORRE_VERSAO };
    if (spec.escolha?.length) flagsNauren.escolhaAoReceber = { rotulos: spec.escolha, inicio: (system.efeitosVinculados?.length ?? 0) - spec.escolha.length };
    naurenFixarTipoAlcanceSemeado({ name: spec.nome, type: spec.tipo, system });
    const dadosDoc = {
      name: spec.nome, type: spec.tipo, img: spec.img || base?.img || "icons/svg/item-bag.svg",
      system: resolver(system), folder: pastas[spec.pasta],
      flags: foundry.utils.mergeObject(foundry.utils.deepClone(spec.flags), { nauren: flagsNauren })
    };
    const ex = porChave(spec.chave);
    if (ex) await ex.update(dadosDoc);
    else await Item.create(dadosDoc, { pack: pack.collection });
  }
  naurenLog(`Nauren RPG | Itens da Torre Infinita prontos (versão ${NAUREN_TORRE_VERSAO}, ${NAUREN_TORRE.itens.length} itens).`);
}

/** Escudo com duração ("até o fim da rodada", "N rodadas"): some quando a rodada passa ou o combate acaba. */
async function naurenExpirarEscudo(actor, combat, forcar = false) {
  const e = actor?.getFlag?.("nauren", "escudoExpira");
  if (!e) return;
  // 0.94.24: "até o início do próximo turno de quem usou" (turnoDe = combatente de quem usou).
  const venceu = forcar || !combat || e.combate !== combat.id || (e.turnoDe && combat.combatants?.get?.(e.turnoDe)
    ? (combat.combatant?.id === e.turnoDe && ((combat.round ?? 0) > (e.rodada ?? 0) || ((combat.round ?? 0) === (e.rodada ?? 0) && (combat.turn ?? 0) > (e.turno ?? 0))))
    : (combat.round ?? 0) > (e.rodada ?? 0));
  if (!venceu) return;
  const tinha = actor.system.escudo?.value ?? 0;
  // Sustentar (Escudo de Mana: "pode ser sustentada com 1 Mana no início de cada rodada"): pergunta ao dono.
  if (!forcar && combat && e.combate === combat.id && e.sustentar?.recurso && tinha > 0) {
    const qtd = Math.round(naurenInterpretarModificador(String(e.sustentar.quantidade || "1"), actor)?.valor ?? 1);
    const nomeRec = naurenNomeDoRecurso(null, e.sustentar.recurso);
    const tem = naurenAtorTemRecurso(actor, e.sustentar.recurso, qtd);
    const sustentou = tem && await NaurenAlvoHelper.perguntarSustentar(actor, { nomeRegiao: `${e.sustentar.nome} (escudo: ${tinha})`, recurso: e.sustentar.recurso, quantidade: qtd });
    if (sustentou) {
      await NaurenAlvoHelper._aplicarRecursoNoAlvo(actor, e.sustentar.recurso, qtd);
      await actor.setFlag("nauren", "escudoExpira", { ...e, rodada: combat.round });
      naurenPostarCard({ ator: actor, titulo: e.sustentar.nome, icone: "icons/magic/defensive/shield-barrier-blue.webp", fonte: "Sustentar",
        linhas: [{ label: "Escudo mantido", value: `${tinha}`, breakdown: `−${qtd} ${nomeRec} • até o fim da rodada ${combat.round}` }] });
      return;
    }
    if (!tem) {
      await actor.update({ "system.escudo.value": 0, "system.escudo.max": 0 });
      await actor.unsetFlag("nauren", "escudoExpira");
      naurenPostarCard({ ator: actor, titulo: "Escudo terminou", icone: "icons/magic/defensive/shield-barrier-blue.webp", linhas: [{ label: actor.name, value: `−${tinha} de escudo`, breakdown: `${e.sustentar.nome}: faltou ${qtd} de ${nomeRec} para sustentar` }] });
      return;
    }
  }
  await actor.update({ "system.escudo.value": 0, "system.escudo.max": 0 });
  await actor.unsetFlag("nauren", "escudoExpira");
  if (tinha > 0) naurenPostarCard({ ator: actor, titulo: "Escudo terminou", icone: "icons/magic/defensive/shield-barrier-blue.webp", linhas: [{ label: actor.name, value: `−${tinha} de escudo`, breakdown: "a duração acabou" }] });
}

/**
 * Item com bônus "escolhido ao receber" (flags.nauren.escolhaAoReceber = { rotulos, inicio }):
 * as opções são efeitos vinculados consecutivos a partir de "inicio"; a escolhida fica ativa, as outras não.
 * Genérico - qualquer item pode declarar opções assim.
 */
async function naurenPerguntarEscolhaAoReceber(item) {
  const esc = item.getFlag("nauren", "escolhaAoReceber");
  if (!esc?.rotulos?.length) return null;
  const escH = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let escolhido = null;
  await foundry.applications.api.DialogV2.wait({ ...NAUREN_KIT_JANELA,
    window: { title: `${item.name} · escolha o bônus` }, classes: ["nauren-janela-movimento", "nauren-kit"], position: { width: 380 },
    content: `<div class="nauren-mov"><p class="nauren-mov-aviso" style="margin:0;">Este item dá um bônus à sua escolha. Ele fica valendo enquanto o item estiver equipado.</p>
      <div class="nauren-mov-opcoes">${esc.rotulos.map((r, k) => `<button type="button" class="nauren-mov-opcao" data-escolha="${k}"><i class="fas fa-star"></i><span class="nauren-mov-titulo">${escH(r)}</span><span class="nauren-mov-custo"></span></button>`).join("")}</div></div>`,
    buttons: [{ action: "depois", label: "Escolher depois" }], rejectClose: false,
    render: (ev, dialog) => dialog.element.querySelectorAll(".nauren-mov-opcao").forEach(b => b.addEventListener("click", () => { escolhido = Number(b.dataset.escolha); dialog.close(); }))
  }).catch(() => null);
  if (escolhido === null) return null;
  const lista = foundry.utils.deepClone(item.system.efeitosVinculados ?? []);
  esc.rotulos.forEach((r, k) => { const e = lista[(esc.inicio ?? 0) + k]; if (e) e.ativo = k === escolhido; });
  await item.update({ "system.efeitosVinculados": lista, "flags.nauren.escolhaFeita": escolhido });
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: item.actor }), content: `<p><b>${escH(item.name)}</b>: bônus escolhido — ${escH(esc.rotulos[escolhido])}.</p>` });
  return escolhido;
}
Hooks.on("createItem", (item, options, userId) => {
  if (userId !== game.user.id || item.parent?.documentName !== "Actor") return;
  if (!item.getFlag("nauren", "escolhaAoReceber")?.rotulos?.length || item.getFlag("nauren", "escolhaFeita") !== undefined) return;
  naurenPerguntarEscolhaAoReceber(item).catch(err => console.warn("Nauren RPG | Falha na escolha ao receber.", err));
});

const naurenConsumiveisSaindo = new Set();
/**
 * Consumível que chegou a 0 sai da ficha - roda só na máquina de quem fez a mudança.
 * Fica se: configuração desligada, "Manter na ficha ao acabar", ou outro item o usa como
 * fonte de cargas/veneno (apagar quebraria a arma ou a Ação).
 */
Hooks.on("updateItem", (item, changes, options, userId) => {
  if (userId !== game.user.id || item.type !== "consumivel" || item.parent?.documentName !== "Actor") return;
  if ((item.system.categoria || "consumivel") !== "consumivel") return; // 0.98.7: só o Consumível sai ao zerar
  if (!foundry.utils.hasProperty(changes, "system.quantidade") || (item.system.quantidade ?? 0) > 0) return;
  if (!game.settings.get("nauren", "removerConsumivelZerado") || item.system.manterAoZerar) return;
  const actor = item.parent;
  const usadoPorOutro = actor.items.some(o => o.id !== item.id && (
    o.system?.venenoCargasConsumivelId === item.id
    || (o.system?.acoes ?? []).some(a => a.cargasFonte === "consumivel" && a.cargasConsumivelId === item.id)
  ));
  if (usadoPorOutro) return;
  // Duas atualizações seguidas a 0 (ex.: beber o último Frasco) não podem apagar e avisar duas vezes.
  if (naurenConsumiveisSaindo.has(item.uuid) || !actor.items.get(item.id)) return;
  naurenConsumiveisSaindo.add(item.uuid);
  const nome = item.name;
  actor.deleteEmbeddedDocuments("Item", [item.id]).finally(() => setTimeout(() => naurenConsumiveisSaindo.delete(item.uuid), 2000)).then(() => {
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p class="nauren-aviso-chat"><i class="fas fa-box-open"></i> <b>${foundry.utils.escapeHTML?.(nome) ?? nome}</b> acabou e saiu da ficha.</p>`, whisper: [] });
  }).catch(err => console.warn("Nauren RPG | Falha ao remover consumível zerado.", err));
});

/** Dano de área persistente conta como "Eu dei dano" de quem criou a área (com o nome do item, para filtros). */
function naurenGatilhoDanoDeArea(atorOrigem, config, alvoActor) {
  if (!atorOrigem) return;
  let itemNome = "";
  try { itemNome = config?.origemItemUuid ? (fromUuidSync(config.origemItemUuid)?.name ?? "") : ""; } catch (err) { itemNome = ""; }
  naurenProcessarGatilhos("euDeiDano", atorOrigem, { itemUsadoUuid: config?.origemItemUuid ?? "", itemNome, alvoUuid: alvoActor?.uuid ?? "", origem: "areaPersistente" })
    .catch(err => console.warn("Nauren RPG | Falha ao processar gatilhos (dano de área).", err));
}

/** Campo numérico da janela de confirmação que aceita fórmula ("2", "1d4", "1d6+2", "-1d4"): rola e devolve o total. */
async function naurenRolarAjustePopup(texto, rotulo = "") {
  const t = String(texto ?? "").trim();
  if (!t || t === "0") return 0;
  if (!/\d*d\d+/i.test(t)) return Number(t) || 0;
  try {
    const roll = await new Roll(t).evaluate();
    if (game.dice3d) await game.dice3d.showForRoll(roll, game.user, true);
    if (rotulo) ui.notifications.info(`${rotulo}: ${t} = ${roll.total}`);
    return Math.round(roll.total);
  } catch (err) { console.warn("Nauren RPG | fórmula inválida na janela de confirmação", t, err); return Number(t) || 0; }
}

/** Loucura passou a ser manual: tira os modificadores das cópias já nas fichas (uma vez, no Mestre principal). */
async function naurenMigrarLoucuraManual() {
  if (game.users.activeGM !== game.user || game.settings.get("nauren", "migracaoLoucuraManualV1")) return;
  const atores = [...game.actors];
  for (const cena of game.scenes) for (const t of cena.tokens) if (!t.actorLink && t.actor) atores.push(t.actor);
  let n = 0;
  for (const a of atores) {
    const loucuras = a.items.filter(i => i.type === "condicao" && i.name === "Loucura" && (i.system.modificadores ?? []).length);
    if (!loucuras.length) continue;
    await a.updateEmbeddedDocuments("Item", loucuras.map(i => ({ _id: i.id, "system.modificadores": [] }))).catch(err => console.warn("Nauren RPG | Loucura manual", a.name, err));
    n += loucuras.length;
  }
  await game.settings.set("nauren", "migracaoLoucuraManualV1", true);
  if (n) naurenLog(`Nauren RPG | Loucura agora é manual: ${n} cópia(s) nas fichas sem os −1.`);
}
// 0.94.22: roda na lista de migrações, depois dos compêndios (ver "naurenPassosDeMigracao").

/** Canalizar o Espírito: a Energia passa a escalar com o NÍVEL (cópias antigas dependiam do rank, que às vezes não subia). */
async function naurenMigrarCanalizarPorNivel() {
  if (game.users.activeGM !== game.user || game.settings.get("nauren", "migracaoCanalizarNivelV1")) return;
  const FORM = "-(1+min(1,max(0,@nivel-3))+min(1,max(0,@nivel-8))+min(1,max(0,@nivel-15))+@atacouNesteTurno)";
  const atores = [...game.actors];
  for (const cena of game.scenes) for (const t of cena.tokens) if (!t.actorLink && t.actor) atores.push(t.actor);
  let n = 0;
  for (const a of atores) {
    const itens = a.items.filter(i => i.type === "habilidade" && i.name === "Canalizar o Espírito");
    for (const it of itens) {
      const acoes = foundry.utils.deepClone(it.system.acoes ?? []);
      let mudou = false;
      for (const ac of acoes) for (const g of (ac.gastosRecurso ?? [])) {
        if (g.recurso === "recursoCustom:energia" && g.quantidade !== FORM) { g.quantidade = FORM; g.quantidadePorRank = []; mudou = true; }
      }
      if (mudou) { await it.update({ "system.acoes": acoes }).catch(err => console.warn("Nauren RPG | Canalizar por nível", a.name, err)); n++; }
    }
  }
  await game.settings.set("nauren", "migracaoCanalizarNivelV1", true);
  if (n) naurenLog(`Nauren RPG | Canalizar o Espírito agora escala com o nível: ${n} cópia(s) atualizada(s).`);
}
// 0.94.22: roda na lista de migrações, depois dos compêndios (ver "naurenPassosDeMigracao").

/** Duas armas: o 1º Ataque Básico pago no turno fica guardado aqui (por personagem), para o 2º sair sem custo. */
const naurenDuasArmasPendente = new Map();
/** Extra de Estamina das Condições (Amedrontado/Pânico/Pavor): vale o maior estágio. { extra, nomes } */
function naurenExtraEstaminaCondicoes(actor) {
  const cond = (actor?.items ?? []).filter(i => i.type === "condicao" && i.system.ativo !== false && !naurenEhCondicaoModelo(i) && (i.system.custoEstaminaExtraAcoes || 0) > 0);
  const extra = cond.reduce((t, i) => Math.max(t, i.system.custoEstaminaExtraAcoes || 0), 0);
  return { extra, nomes: cond.filter(i => (i.system.custoEstaminaExtraAcoes || 0) === extra).map(i => i.name) };
}
/** Este Ataque Básico seria o 2º com duas armas (sem custo)? Só prevê, não muda nada. */
function naurenPreverDuasArmasGratis(actor, item, acao) {
  const combate = game.combat?.started ? game.combat : null;
  if (!combate || item?.type !== "arma" || !acao?.ehAtaque || /pesad/i.test(String(acao.nome ?? ""))) return null;
  if (!["Leve", "Média"].includes(item.system.categoria)) return null;
  if (actor.items.filter(i => i.type === "arma" && i.system.equipado && ["Leve", "Média"].includes(i.system.categoria)).length < 2) return null;
  const ant = naurenDuasArmasPendente.get(actor.uuid);
  return (ant && ant.turno === `${combate.id}:${combate.round}:${combate.turn}` && ant.armaId !== item.id) ? ant.armaNome : null;
}

/**
 * Quem conta como "do grupo" de um personagem (para bênçãos como o Druidismo): só quem tem token
 * na MESMA cena e do mesmo lado. Não usa o ator Grupo (as mesas mudam de grupo) e fichas paradas
 * só na aba Atores nunca contam (servidor com muitas fichas).
 */
function naurenAliadosDoGrupo(actor) {
  const aliados = new Set();
  if (!actor) return aliados;
  for (const cena of game.scenes) {
    const meus = cena.tokens.filter(t => t.actor && (t.actor === actor || (t.actorLink && t.actorId === actor.id)));
    if (!meus.length) continue;
    const lado = meus[0].disposition;
    for (const t of cena.tokens) if (t.actor && t.disposition === lado) aliados.add(t.actor);
  }
  return aliados;
}


export { NAUREN_TORRE_RETIRADOS, NAUREN_ALVEJADO_NO_ACERTO, NAUREN_ARMAS_COM_ALVEJADO, NAUREN_DIARIOS, NAUREN_ICONES_AUTOMATICOS, NAUREN_ICONES_INEXISTENTES, NAUREN_ICONES_SEMEADOS, NAUREN_ICONE_FRASCO, NAUREN_ICONE_MAGIA, NAUREN_MASCOTES_INICIAIS, NAUREN_OWNERSHIP_APENAS_MESTRE, NAUREN_PACKS_DEFINICAO, NAUREN_REGRAS_VERSAO, NAUREN_SEED_IDS_EQUIPAMENTO_INICIAL, NAUREN_SEED_IDS_INICIAIS_PADRAO, NAUREN_TORRE, NAUREN_TORRE_LOJAS, NAUREN_TORRE_NOTAS, NAUREN_TORRE_PIGMENTOS, NAUREN_TORRE_RARIDADES, NAUREN_TORRE_TIERS, NAUREN_TORRE_VERSAO, NAUREN_VERSAO_SEED_MASCOTES, NAUREN_VIDA_MASCOTE, naurenAliadosDoGrupo, naurenCaminhoImagemSubclasse, naurenConsumiveisSaindo, naurenCorrigirIconesSemeados, naurenDisponivelNoInicio, naurenDuasArmasPendente, naurenExpirarEscudo, naurenExtraEstaminaCondicoes, naurenFundoPersonalizado, naurenGarantirAtorNoPack, naurenGarantirEfeitoDeClasse, naurenGarantirEfeitoDeSubclasse, naurenGarantirHabilidadeDeClasse, naurenGarantirHabilidadeDeSubclasse, naurenGarantirItemNoPack, naurenGatilhoDanoDeArea, naurenItensDoMascote, naurenMigrarAlvejadoArcos, naurenMigrarCanalizarPorNivel, naurenMigrarLoucuraManual, naurenObterOuCriarPacks, naurenPerguntarEscolhaAoReceber, naurenPreverDuasArmasGratis, naurenReconciliarMascote, naurenRolarAjustePopup, naurenSemearArmaduras, naurenSemearArmas, naurenSemearArmasDisparoCarregado, naurenSemearArmasModeloSubclasse, naurenSemearBestiario, naurenSemearClasseCacador, naurenSemearClasseDruida, naurenSemearClasseEmpireo, naurenSemearClasseGuerreiro, naurenSemearClasseLadino, naurenSemearClasseMago, naurenSemearClasseMistico, naurenSemearClasseSacerdote, naurenSemearCondicoes, naurenSemearEfeitosGuardas, naurenSemearHabilidadeCondensarMagia, naurenSemearHabilidadeDarPrioridade, naurenSemearHabilidadeGrimorio, naurenSemearHabilidadeSendoUmMago, naurenSemearHabilidadesCacador, naurenSemearHabilidadesDruida, naurenSemearHabilidadesEmpireo, naurenSemearHabilidadesGuerreiro, naurenSemearHabilidadesLadino, naurenSemearHabilidadesMistico, naurenSemearHabilidadesSacerdote, naurenSemearMagias, naurenSemearMascotes, naurenSemearMunicoes, naurenSemearPeculiaridades, naurenSemearEquipamentos, naurenSemearEscritos, naurenSemearPigmentos, naurenSemearRegras, naurenSemearRemedioEFrascos, naurenSemearSubclasseCacador, naurenSemearSubclasseCacadorBatedor, naurenSemearSubclasseCacadorMestreDasBestas, naurenSemearSubclasseCacadorSobrevivente, naurenSemearSubclasseDruida, naurenSemearSubclasseDruidaAndarilhosDasPeles, naurenSemearSubclasseDruidaCrescimento, naurenSemearSubclasseDruidaRestauradores, naurenSemearSubclasseEmpireo, naurenSemearSubclasseEmpireoPaixao, naurenSemearSubclasseEmpireoSombras, naurenSemearSubclasseEmpireoVirtude, naurenSemearSubclasseGuerreiro, naurenSemearSubclasseGuerreiroBerserker, naurenSemearSubclasseGuerreiroGuardiao, naurenSemearSubclasseGuerreiroJuramentado, naurenSemearSubclasseLadino, naurenSemearSubclasseLadinoArdiloso, naurenSemearSubclasseLadinoEgoista, naurenSemearSubclasseLadinoOportunista, naurenSemearSubclasseMago, naurenSemearSubclasseMagoNova, naurenSemearSubclasseMistico, naurenSemearSubclasseMisticoCaligrafia, naurenSemearSubclasseMisticoPintura, naurenSemearSubclasseMisticoPoesia, naurenSemearSubclasseSacerdote, naurenSemearSubclasseSacerdoteAgraciado, naurenSemearSubclasseSacerdoteHerege, naurenSemearSubclasseSacerdotePenitente, naurenSemearTorre, naurenTierTorre, naurenTorreTransformarAcao, naurenUuidsMascotes };
