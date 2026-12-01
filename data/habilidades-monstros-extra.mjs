// Habilidades de Monstros acrescentadas à mão (0.126.0): monstros que lidam com Condições e agem sem Prioridade.
// Entram no mesmo compêndio "Nauren - Habilidades de Monstros" (modulos/criador-monstros.mjs junta as duas listas).
// Mesmo formato do gerador: "cond:<seedId>" = Condição do sistema, "hm:<chave>" = estado do catálogo.

const desc = (resumo, auto, manual, mestre) => `<p>${resumo}</p><p class="nauren-desc-automacao"><b>Automático:</b> ${auto}${manual ? `<br><b>Manual:</b> ${manual}` : ""}</p><p class="nauren-desc-mestre"><b>Para o Mestre:</b> ${mestre}</p>`;
const meta = (id, familia, funcao, nivelMinimo) => ({ id, familia, funcao, nivelMinimo, elemento: "", forma: "", catalogo: id });

export const NAUREN_HAB_MONSTROS_EXTRA = [
  {
    chave: "couro-escorregadio", pasta: "Defesas", nome: "Couro Escorregadio", img: "icons/magic/water/water-drop-swirl-blue.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", usaGatilhos: true,
      gatilhos: [{ evento: "euRecebiCondicao", recurso: "removerCondicaoRecebida", quantidade: "todos", aPartirDaVez: "3", contagemEscopo: "rodada" }],
      descricao: desc("<b>Passiva.</b> As duas primeiras Condições novas de cada rodada pegam normalmente; da terceira em diante, escorregam.",
        "Gatilho 'Eu recebi uma Condição' → a partir da 3ª vez na rodada, anula a Condição recebida (só Condições negativas).", "",
        "Defensor · a partir do nível 4. Responde ao grupo que empilha Caído, Cego e Preso no mesmo alvo sem tornar o monstro imune: as duas primeiras ainda funcionam.") },
    meta: meta("couro-escorregadio", "Defesas", ["Defensor"], 4)
  },
  {
    chave: "reflexo-amaldicoado", pasta: "Chefes e Vilões", nome: "Reflexo Amaldiçoado", img: "icons/magic/defensive/shield-barrier-deflect-teal.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", usaGatilhos: true,
      gatilhos: [{ evento: "euRecebiCondicao", recurso: "devolverCondicaoRecebida", quantidade: "todos", limiteUsos: "1", limiteEscopo: "cena" }],
      descricao: desc("<b>Reação · uma vez por combate.</b> A primeira Condição negativa que a criatura recebe volta para quem a aplicou.",
        "Gatilho 'Eu recebi uma Condição' → tira a Condição da criatura e aplica em quem a aplicou, com os mesmos acúmulos; uma vez por combate.",
        "Condições de área ou de Emanação, sem alguém que as aplicou, não voltam.",
        "Defensor · a partir do nível 5. Avise pela narração (um brilho de espelho) para o grupo aprender a abrir com algo fraco.") },
    meta: meta("reflexo-amaldicoado", "Chefes e Vilões", ["Defensor"], 5)
  },
  {
    chave: "ferida-contagiosa", pasta: "Natureza da Criatura", nome: "Ferida Contagiosa", img: "icons/magic/unholy/strike-body-life-soul-green.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", usaGatilhos: true,
      gatilhos: [{ evento: "euRecebiCondicao", recurso: "copiarCondicaoRecebida", quantidade: "1", limiteUsos: "1", limiteEscopo: "rodada" }],
      descricao: desc("<b>Passiva · uma vez por rodada.</b> Quando a criatura recebe uma Condição negativa, ela também passa 1 acúmulo para um inimigo a até 3 m.",
        "Gatilho 'Eu recebi uma Condição' → escolhe um inimigo a até 3 m e aplica 1 acúmulo da mesma Condição nele (a criatura continua com ela); uma vez por rodada.", "",
        "Suporte · a partir do nível 3. Quem aplica Sangramento ou Queimando colado nela paga junto.") },
    meta: meta("ferida-contagiosa", "Natureza da Criatura", ["Suporte"], 3)
  },
  {
    chave: "dor-que-alimenta", pasta: "Passivas de Combate", nome: "Dor que Alimenta", img: "icons/magic/life/heart-cross-strong-flame-purple-orange.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", usaGatilhos: true,
      gatilhos: [{ evento: "euRecebiCondicao", recurso: "estaminaCombate", quantidade: "1", limiteUsos: "2", limiteEscopo: "rodada" }],
      descricao: desc("<b>Passiva.</b> Cada Condição nova que a criatura recebe lhe dá 1 Estamina (até 2 por rodada): quanto mais o grupo a amarra, mais ela age no próprio turno.",
        "Gatilho 'Eu recebi uma Condição' → +1 Estamina, no máximo 2 por rodada.", "",
        "Atacante · a partir do nível 3. Bom em chefe que nunca recebe Prioridade: o turno dele fica mais cheio.") },
    meta: meta("dor-que-alimenta", "Passivas de Combate", ["Atacante"], 3)
  },
  {
    chave: "furia-acorrentada", pasta: "Passivas de Combate", nome: "Fúria Acorrentada", img: "icons/magic/control/debuff-chains-shackle-movement-red.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", modificadores: [{ campo: "poderAtaque", valor: "+@condicoesEmMim", porRank: [] }],
      descricao: desc("<b>Passiva.</b> A criatura bate mais forte quanto mais presa estiver: +1 de Poder de Ataque por Condição negativa diferente que tiver.",
        "Modificador Poder de Ataque +@condicoesEmMim (conta Condições negativas diferentes, não acúmulos).", "",
        "Atacante · a partir do nível 2. As Condições continuam valendo: o grupo decide se vale a pena.") },
    meta: meta("furia-acorrentada", "Passivas de Combate", ["Atacante"], 2)
  },
  {
    chave: "ira-contida", pasta: "Reações", nome: "Ira Contida", img: "icons/magic/fire/explosion-embers-evade-silhouette.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", usaGatilhos: true,
      gatilhos: [{ evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "@meioCat", danoMinimo: "@vb*3", limiteUsos: "1", limiteEscopo: "rodada" }],
      descricao: desc("<b>Reação · uma vez por rodada.</b> Um golpe grande desperta a fúria: quando sofre de uma vez dano igual ou maior que 3 × o Valor Base, quem bateu sofre o dano da metade da Categoria.",
        "Gatilho 'Eu sofri dano' com dano mínimo @vb*3 → dano @meioCat em quem atacou; uma vez por rodada.", "",
        "Atacante · a partir do nível 4. Pune o golpe pesado da corrente de Prioridade, não os golpes pequenos.") },
    meta: meta("ira-contida", "Reações", ["Atacante"], 4)
  },
  {
    chave: "contragolpe-de-casco", pasta: "Reações", nome: "Contragolpe de Casco", img: "icons/skills/melee/strike-hammer-destructive-orange.webp",
    system: { ativo: true, prioridadeIndicador: "NP", origem: "", usaGatilhos: true,
      gatilhos: [{ evento: "euSofriDano", recurso: "danoNoAtacante", quantidade: "@danoCat", aCadaVezes: "3", contagemEscopo: "rodada", filtroAlcanceAtaque: "corpoACorpo" }],
      descricao: desc("<b>Reação.</b> A cada 3 golpes corpo a corpo que a criatura sofre na mesma rodada, quem deu o 3º leva um golpe de volta.",
        "Gatilho 'Eu sofri dano' (só corpo a corpo) → a cada 3 vezes na rodada, dano @danoCat em quem atacou.", "",
        "Defensor · a partir do nível 4. Faz o grupo pensar na ordem da corrente: o 3º golpe é o arriscado.") },
    meta: meta("contragolpe-de-casco", "Reações", ["Defensor"], 4)
  }
];
