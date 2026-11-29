// Fichas de mentira para testar o cálculo da ficha (NaurenActor#prepareDerivedData) no Node.
// Cobrem os caminhos principais: Bônus Manual (formato antigo e lista), Efeitos (acumulável, escolha de atributo,
// guarda + Estilo das Marés), Habilidades com modificador por rank e "só com estado", itens com Efeito Vinculado
// (equipado / guardado, armas iguais que não acumulam, itens mágicos), bônus contra Condição, Armadura com Defesa
// por rank, Pigmentos (dobrado, menor atributo) e pigmentos aplicados, Condições (acúmulos, fixar, "exceto contra
// quem aplicou"), Estresse (com permanente e com quem ignora), "sem Mana", monstros por Categoria e fórmula de Vida.
// Mudou algo aqui? Gere de novo a foto em tools/testes/antigo/ficha-0.125.1.json SÓ se o cálculo mudou de propósito.

let seq = 0;
const comFlags = (o, flags = {}) => Object.assign(o, {
  flags,
  getFlag(scope, chave) { return this.flags?.[scope]?.[chave]; }
});
export function item(type, name, system = {}, flags = {}) {
  return comFlags({ id: `it${++seq}`, type, name, system: { ...system } }, flags);
}
const mod = (campo, valor, extra = {}) => ({ campo, valor, porRank: [], ...extra });

function sistemaBase(extra = {}) {
  const s = {
    bonus: { modificadores: [] },
    atributos: { forca: { value: 2 }, agilidade: { value: 3 }, estamina: { value: 2 }, inteligencia: { value: 1 }, destino: { value: 2 } },
    espirito: { max: 0 }, vitalidade: { max: 0 }, poderMagia: { value: 0 }, poderAtaque: { value: 0 },
    vida: { value: 10, max: 0 }, mana: { value: 3, max: 0 }, estaminaCombate: { value: 2, max: 0 }, dadosDestino: { value: 1, max: 0 },
    stress: { value: 0, max: 2 }, pontosSubclasse: { value: 0, max: 0 },
    defesa: 10, movimento: 6, nivel: 3, critMin: 20, critFailMax: 1, limiarDeflexao: 0, reducaoDano: 0,
    calculoVida: "vitalidadeNivel", recursosCustom: []
  };
  for (const [k, v] of Object.entries(extra)) s[k] = (v && typeof v === "object" && !Array.isArray(v) && s[k] && typeof s[k] === "object") ? { ...s[k], ...v } : v;
  return s;
}
export function ator(nome, { type = "personagem", system = {}, items = [], flags = {}, isToken = false } = {}) {
  const a = comFlags({ name: nome, type, isToken, system: sistemaBase(system), items }, flags);
  a.system.parent = a;
  for (const i of items) i.parent = a;
  return a;
}

export function fichasFalsas() {
  seq = 0;
  const lista = [];

  // 1) Personagem sem nada
  lista.push(ator("Vazio"));

  // 2) Bônus Manual no formato antigo (campo a campo) + Efeitos
  lista.push(ator("Bônus antigo e Efeitos", {
    system: { bonus: { ataque: "+2", defesa: "1", forca: "+1", vida: "@nivel", danoBonus: 2, danoDado: "1d4", curaBonus: 1, curaDado: "1d6", ataqueDado: "1d4" } },
    items: [
      item("efeito", "Bênção", { ativo: true, modificadores: [mod("ataque", "+1"), mod("vantagemAtaque", "vantagem"), mod("danoDado", "1d6")] }),
      item("efeito", "Fúria Acumulada", { ativo: true, acumulativel: true, acumulos: 3, modificadores: [mod("danoBonus", "+1"), mod("defesa", "-@acumulos")] }),
      item("efeito", "Desligado", { ativo: false, modificadores: [mod("defesa", "+50")] }),
      item("efeito", "Escolha", { ativo: true, usaEscolhaAtributo: true, atributoEscolhido: "agilidade", escolhaAtributoValor: "+2", modificadores: [] }),
      item("efeito", "Antigo sem lista", { ativo: true, movimento: "+3", esquiva: "1", modificadores: [] })
    ]
  }));

  // 3) Guarda com Estilo das Marés (os negativos da guarda somem) + Habilidades por rank e só com estado
  lista.push(ator("Guarda e Habilidades", {
    system: { nivel: 8, atributos: { forca: { value: 4 }, estamina: { value: 3 } } },
    items: [
      item("habilidade", "Estilo das Marés", { ativo: true }),
      item("efeito", "Guarda Alta", { ativo: true, grupoExclusivo: "guarda", modificadores: [mod("defesa", "+3"), mod("ataque", "-2"), mod("movimento", "-1")] }),
      item("habilidade", "Treino", { ativo: true, rankAtual: 3, modificadores: [mod("bloqueio", "+1", { porRank: [{ rank: 2, valor: "+2" }, { rank: 3, valor: "+@rank" }] }), mod("critMin", "-1")] }),
      item("habilidade", "Fúria Condicional", { ativo: true, modificadoresSoComEstado: "furioso", modificadores: [mod("forca", "+5")] }),
      item("habilidade", "Fúria Ativa", { ativo: true, modificadoresSoComEstado: "enraivecido", modificadores: [mod("poderAtaque", "+2")] }),
      item("efeito", "Enraivecido", { ativo: true, modificadores: [] }),
      item("magia", "Magia Passiva", { ativo: true, modificadores: [mod("poderMagia", "+1"), mod("danoBonus", "+2", { restringirTipoItem: "magia" }), mod("vantagemAtaque", "desvantagem", { restringirTipoItem: "arma" })] }),
      item("habilidade", "Desligada", { ativo: false, modificadores: [mod("vida", "+99")] })
    ]
  }));

  // 4) Equipamento: Efeitos Vinculados, armas iguais (não acumulam), itens mágicos, armadura por rank, pigmentos
  lista.push(ator("Equipamento", {
    system: { nivel: 6 },
    items: [
      item("arma", "Espada A", { equipado: true, efeitosVinculados: [{ id: "x1", ativo: true, modificadores: [mod("ataque", "+2"), mod("danoBonus", "+1")] }] }, { nauren: { projeto: { fonte: "inv:espada" } } }),
      item("arma", "Espada B", { equipado: true, efeitosVinculados: [{ id: "x2", ativo: true, modificadores: [mod("ataque", "+3"), mod("danoBonus", "+1")] }] }, { nauren: { projeto: { fonte: "inv:espada" } } }),
      item("arma", "Guardada", { equipado: false, efeitosVinculados: [{ id: "x3", ativo: true, modificadores: [mod("ataque", "+9")] }] }),
      item("armadura", "Anel Mágico", { equipado: true, tipo: "Acessório", efeitosVinculados: [{ id: "x4", ativo: true, modificadores: [mod("defesa", "+2"), mod("forca", "+1"), mod("critMin", "-1")] }] }, { nauren: { torre: { raridade: "magico" } } }),
      item("armadura", "Colar Mágico", { equipado: true, tipo: "Acessório", efeitosVinculados: [{ id: "x5", ativo: true, modificadores: [mod("defesa", "+1"), mod("forca", "+1"), mod("critMin", "-2")] }] }, { nauren: { torre: { raridade: "magico" } } }),
      item("armadura", "Placa", { equipado: true, tipo: "Placa", defesaBonus: 3, rankAtual: 2, defesaBonusPorRank: [{ rank: 2, valor: 4 }],
        pigmentosAplicados: [{ cor: "Vermelho", qualidade: 2 }, { cor: "Roxo", qualidade: 1 }, { cor: "Inexistente", qualidade: 1 }] }),
      item("armadura", "Capa", { equipado: true, tipo: "Capa", defesaBonus: 1 }),
      item("armadura", "Bota guardada", { equipado: false, tipo: "Bota", defesaBonus: 5 }),
      item("cor", "Pigmento Azul", { ativo: true, modificadores: [mod("mana", "+2")], bonusMenorAtributo: true, bonusMenorAtributoValor: 1 }, { nauren: { dobrada: true } }),
      item("cor", "Pigmento Verde", { ativo: true, modificadores: [mod("vida", "+3")] }),
      item("efeito", "Vinculado", { ativo: false, acumulativel: true, acumulos: 2, modificadores: [mod("movimento", "+1")] }),
      item("habilidade", "Com vínculo", { ativo: true, efeitosVinculados: [{ id: "PLACEHOLDER", ativo: true }] })
    ]
  }));
  { const a = lista.at(-1); const ef = a.items.find(i => i.name === "Vinculado"); a.items.find(i => i.name === "Com vínculo").system.efeitosVinculados[0].id = ef.id; }

  // 5) Condições: acúmulos, fixar (com Condição somando), exceto contra quem aplicou, bônus contra Condição
  lista.push(ator("Condições", {
    system: { stress: { value: 1, max: 2 } },
    items: [
      item("condicao", "Veneno", { ativo: true, acumulativel: true, acumulos: 2, modificadores: [mod("defesa", "-@acumulos"), mod("movimento", "-1")] }),
      item("condicao", "Paralisado", { ativo: true, modificadores: [mod("movimento", "=0")] }),
      item("efeito", "Pé Firme", { ativo: true, modificadores: [mod("movimento", "=10"), mod("esquiva", "=4")] }),
      item("condicao", "Provocado", { ativo: true, acumulativel: true, acumulos: 2, modificadoresExcetoOrigem: true, conjuradorUuid: "Actor.x",
        modificadores: [mod("vantagemAtaque", "desvantagem"), mod("ataque", "-1"), mod("danoBonus", "-@acumulos")] }),
      item("condicao", "Inativa", { ativo: false, modificadores: [mod("defesa", "-20")] }),
      item("habilidade", "Caçador", { ativo: true, bonusCondicionalAoAlvo: [{ ativo: true, condicaoUuid: "Item.marca", campo: "dano", valor: "+2", porAcumulo: true }, { ativo: true, condicaoUuid: "Item.y", valor: "0" }, { ativo: false, condicaoUuid: "Item.z", valor: "5" }] })
    ]
  }));

  // 6) Estresse: penalidade, permanente, e quem ignora
  lista.push(ator("Estresse", { system: { stress: { value: 1, max: 2 }, estressePermanente: 2 } }));
  lista.push(ator("Estresse ignorado", { system: { stress: { value: 2, max: 2 } }, items: [item("habilidade", "Mente de Aço", { ativo: true, ignoraPenalidadeEstresse: true })] }));

  // 7) Sem Mana, nível 5 (Pontos de Subclasse), crítico no limite, Redução de Dano, vantagens contadas
  lista.push(ator("Sem Mana", {
    system: { nivel: 5, critMin: 3, reducaoDano: 1 },
    items: [
      item("habilidade", "Sem Magia", { ativo: true, capacidades: ["semMana"] }),
      item("efeito", "Tudo", { ativo: true, modificadores: [mod("critMin", "-5"), mod("critFailMax", "+30"), mod("reducaoDano", "+2"), mod("reducaoDanoAtaque", "+1"),
        mod("reducaoDanoPercentual", "+150"), mod("curaRecebidaPercentual", "-30"), mod("limiarDeflexao", "+2"), mod("perjurioLimiar", "+1"), mod("gracaLimiar", "-3"),
        mod("pontosSubclasse", "+1"), mod("alcanceBonus", "+1.5"), mod("limiteOfensivo", "+1"), mod("danoRecebido", "+1"), mod("vidaBonusPorNivel", "+1"),
        mod("vantagemEsquiva", "vantagem"), mod("vantagemTeste", "desvantagem"), mod("vantagemAtaqueRecebido", "vantagem"), mod("vantagemAtaqueRecebidoPrioridade", "vantagem"),
        mod("estresse", "+1"), mod("dadosDestino", "+1"), mod("estaminaCombate", "+1"), mod("espirito", "+1"), mod("vitalidade", "+1"), mod("curaDado", "1d4"),
        mod("contraAtaque", "1d6"), mod("campoInvalido", "+3")] })
    ]
  }));

  // 8) Monstros: Categoria pelo item, Categoria pelo campo + bônus, Vida por categoria, fórmula de Vida, nível alto
  lista.push(ator("Monstro Categoria item", { type: "npc", system: { nivel: 12, calculoVida: "categoria", categoriaMonstro: 1 }, items: [item("habilidade", "Categoria 3", {})] }));
  lista.push(ator("Monstro fórmula", {
    type: "npc", system: { nivel: 22, calculoVida: "customizado", vidaFormula: "@vitalidade * @nivel + @categoria * 2 + @forca", categoriaMonstro: 2 },
    items: [item("efeito", "Maior", { ativo: true, modificadores: [mod("categoria", "+1"), mod("vida", "+5")] })]
  }));
  lista.push(ator("Monstro em Bando", { type: "npc", system: { nivel: 9, calculoVida: "vitalidade", categoriaMonstro: 4 }, flags: { nauren: { bando: { ativo: true } } } }));
  lista.push(ator("Vida só Vitalidade fixada", { system: { calculoVida: "vitalidade" }, items: [item("efeito", "Trava", { ativo: true, modificadores: [mod("vitalidade", "=7"), mod("forca", "=1"), mod("vida", "-99")] })] }));

  // 9) Recursos customizados
  lista.push(ator("Recursos", { system: { recursosCustom: [{ id: "furia", nome: "Fúria", valor: 2, max: 5 }, { id: "foco", valor: 3 }, { nome: "sem id" }] } }));

  return lista;
}

/** O que o cálculo da ficha produz (sem o "parent", que é o próprio Ator). */
export function fotoDaFicha(a) {
  const { parent, ...resto } = a.system;
  return JSON.parse(JSON.stringify(resto));
}
