import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { EntradaProduto, Insumo, Produto } from '../../shared/tipos'
import { migrar } from '../db/migrar'
import { salvarConfiguracoes } from './configuracoes'
import { atualizarInsumo, criarInsumo, excluirInsumo } from './insumos'
import {
  atualizarProduto,
  criarProduto,
  definirAtivoProduto,
  excluirProduto,
  listarProdutos,
  listarProdutosAtivos,
  obterProduto
} from './produtos'
import { criarVenda, obterVenda } from './vendas'

// Serviço de produtos com as migrations reais em `:memory:`.

let banco: DatabaseSync
let insumo: Insumo

beforeEach(() => {
  banco = new DatabaseSync(':memory:')
  banco.exec('PRAGMA foreign_keys = ON')
  migrar(banco)

  // PLA a R$ 89,90 o quilo = R$ 0,0899/g.
  const resultado = criarInsumo(banco, {
    nome: 'PLA preto 1 kg',
    tipo: 'filamento',
    material: 'PLA',
    cor: 'Preto',
    marca: 'Voolt3D',
    pesoGramas: '1000',
    preco: '89,90'
  })
  if (!resultado.ok) throw new Error(`falhou criar insumo: ${resultado.erro}`)
  insumo = resultado.dados
})

function entrada(dados: Partial<EntradaProduto> = {}): EntradaProduto {
  return {
    nome: 'Suporte de headset',
    insumoId: insumo.id,
    pesoGramas: '120',
    horas: '3,5',
    preco: '32,41',
    ...dados
  }
}

function criar(dados: Partial<EntradaProduto> = {}): Produto {
  const resultado = criarProduto(banco, entrada(dados))
  if (!resultado.ok) throw new Error(`falhou criar: ${resultado.erro}`)
  return resultado.dados
}

function nomes(): string[] {
  const resultado = listarProdutos(banco)
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.dados.map((produto) => produto.nome)
}

describe('criar produto', () => {
  it('grava os dados e calcula custo, lucro e margem com os padrões', () => {
    const produto = criar()

    expect(produto).toMatchObject({
      id: expect.any(Number),
      nome: 'Suporte de headset',
      insumoId: insumo.id,
      insumoNome: 'PLA preto 1 kg',
      pesoGramas: 120,
      horasImpressao: 3.5,
      precoCentavos: 3241,
      ativo: true,
      custoCentavos: 1297,
      lucroCentavos: 1944,
      margemPercentual: 60,
      precoSugeridoCentavos: 3241
    })
  })

  it('aceita vírgula no peso e no tempo e ponto de milhar no preço', () => {
    const produto = criar({ pesoGramas: '1250,5', horas: '12,25', preco: 'R$ 1.234,56' })
    expect(produto.pesoGramas).toBe(1250.5)
    expect(produto.horasImpressao).toBe(12.25)
    expect(produto.precoCentavos).toBe(123456)
  })

  it('recusa nome vazio, insumo inexistente, peso, tempo e preço inválidos', () => {
    const nome = criarProduto(banco, entrada({ nome: '   ' }))
    expect(nome.ok).toBe(false)
    if (!nome.ok) expect(nome.campos?.nome).toBe('Informe o nome do produto.')

    const insumoInexistente = criarProduto(banco, entrada({ insumoId: 999999 }))
    expect(insumoInexistente.ok).toBe(false)
    if (!insumoInexistente.ok) {
      expect(insumoInexistente.campos?.insumoId).toBe('O insumo escolhido não existe.')
    }

    for (const peso of ['0', '-1', 'abc']) {
      const resultado = criarProduto(banco, entrada({ pesoGramas: peso }))
      expect(resultado.ok).toBe(false)
      if (!resultado.ok) expect(resultado.campos?.pesoGramas).toBeDefined()
    }

    for (const horas of ['0', '-2', '']) {
      const resultado = criarProduto(banco, entrada({ horas }))
      expect(resultado.ok).toBe(false)
      if (!resultado.ok) expect(resultado.campos?.horas).toBeDefined()
    }

    const preco = criarProduto(banco, entrada({ preco: '0' }))
    expect(preco.ok).toBe(false)
    if (!preco.ok) expect(preco.campos?.preco).toBe('Informe um valor maior que zero.')

    // Nada foi gravado.
    expect(nomes()).toEqual([])
  })

  it('acompanha o preço atual do insumo e as configurações salvas', () => {
    const produto = criar()

    // Insumo mais caro: R$ 120,00 por quilo → R$ 0,12/g.
    const insumoAtualizado = atualizarInsumo(banco, {
      id: insumo.id,
      nome: insumo.nome,
      tipo: insumo.tipo,
      material: insumo.material ?? '',
      cor: insumo.cor ?? '',
      marca: insumo.marca ?? '',
      pesoGramas: '1000',
      preco: '120,00'
    })
    expect(insumoAtualizado.ok).toBe(true)

    const atualizado = obterProduto(banco, produto.id)
    expect(atualizado.ok).toBe(true)
    if (atualizado.ok) {
      // material = 120 g × R$ 0,12 = R$ 14,40; energia 0,50; embalagem 0,50.
      expect(atualizado.dados.custoCentavos).toBe(1694)
    }

    // Sem perdas, o custo cai.
    const configuracoes = salvarConfiguracoes(banco, {
      tarifaKwh: '0,95',
      potenciaW: '150',
      embalagem: '0,50',
      perdas: '0',
      margem: '50',
      taxaPlataforma: '10'
    })
    expect(configuracoes.ok).toBe(true)

    const semPerdas = obterProduto(banco, produto.id)
    expect(semPerdas.ok).toBe(true)
    if (semPerdas.ok) expect(semPerdas.dados.custoCentavos).toBe(1540)
  })
})

describe('editar produto', () => {
  it('atualiza todos os campos e recalcula', () => {
    const produto = criar()
    const resultado = atualizarProduto(banco, {
      id: produto.id,
      nome: '  Suporte grande ',
      insumoId: insumo.id,
      pesoGramas: '240',
      horas: '7',
      preco: '100,00'
    })

    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados).toMatchObject({
        nome: 'Suporte grande',
        pesoGramas: 240,
        horasImpressao: 7,
        precoCentavos: 10000,
        custoCentavos: 2538,
        lucroCentavos: 7462,
        margemPercentual: 74.6
      })
    }
  })

  it('recusa id inexistente', () => {
    const resultado = atualizarProduto(banco, { ...entrada(), id: 999999 })
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Produto não encontrado.')
  })
})

describe('desativar e reativar', () => {
  it('o inativo some do formulário de venda mas continua na lista', () => {
    const ativo = criar({ nome: 'Ativo' })
    const inativo = criar({ nome: 'Inativo' })

    const desativado = definirAtivoProduto(banco, inativo.id, false)
    expect(desativado.ok).toBe(true)
    if (desativado.ok) expect(desativado.dados.ativo).toBe(false)

    const todos = listarProdutos(banco)
    expect(todos.ok).toBe(true)
    if (todos.ok) {
      expect(todos.dados.map((item) => item.nome)).toEqual(['Ativo', 'Inativo'])
    }

    const ativos = listarProdutosAtivos(banco)
    expect(ativos.ok).toBe(true)
    if (ativos.ok) expect(ativos.dados.map((item) => item.id)).toEqual([ativo.id])

    const reativado = definirAtivoProduto(banco, inativo.id, true)
    expect(reativado.ok).toBe(true)
    if (reativado.ok) expect(reativado.dados.ativo).toBe(true)
  })

  it('recusa id inexistente', () => {
    const resultado = definirAtivoProduto(banco, 999999, false)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Produto não encontrado.')
  })
})

describe('excluir produto', () => {
  it('apaga o produto e mantém a venda antiga sem vínculo', () => {
    const produto = criar()
    const venda = criarVenda(banco, {
      data: '2026-11-06',
      cliente: 'Maria',
      descricao: produto.nome,
      canal: 'Shopee',
      valor: '32,41',
      taxas: '0',
      observacao: '',
      produtoId: produto.id
    })
    expect(venda.ok).toBe(true)

    expect(excluirProduto(banco, produto.id)).toEqual({ ok: true, dados: null })
    expect(obterProduto(banco, produto.id).ok).toBe(false)
    expect(nomes()).toEqual([])

    if (venda.ok) {
      const antiga = obterVenda(banco, venda.dados.id)
      expect(antiga.ok).toBe(true)
      if (antiga.ok) {
        expect(antiga.dados.descricao).toBe('Suporte de headset')
        expect(antiga.dados.produtoId).toBeNull()
        expect(antiga.dados.produtoNome).toBeNull()
      }
    }
  })

  it('recusa id inexistente', () => {
    const resultado = excluirProduto(banco, 999999)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Produto não encontrado.')
  })
})

describe('insumo usado por produto', () => {
  it('não pode ser excluído: pede para desativar', () => {
    criar()
    const resultado = excluirInsumo(banco, insumo.id)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.erro).toBe(
        'Este insumo está sendo usado por um produto. Desative-o em vez de excluir.'
      )
    }
  })
})

describe('listar produtos', () => {
  it('mostra ativos primeiro e depois por nome, sem diferenciar maiúsculas', () => {
    const b = criar({ nome: 'beta' })
    const a = criar({ nome: 'Alfa' })
    const z = criar({ nome: 'zeta' })
    definirAtivoProduto(banco, z.id, false)

    const resultado = listarProdutos(banco)
    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return
    expect(resultado.dados.map((item) => item.nome)).toEqual(['Alfa', 'beta', 'zeta'])
    expect(resultado.dados.map((item) => item.id)).toEqual([a.id, b.id, z.id])
  })
})
