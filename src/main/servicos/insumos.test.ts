import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { EntradaInsumo, Insumo } from '../../shared/tipos'
import { migrar } from '../db/migrar'
import {
  atualizarInsumo,
  criarInsumo,
  definirAtivoInsumo,
  excluirInsumo,
  listarInsumos,
  listarInsumosAtivos,
  obterInsumo
} from './insumos'
import { criarProduto } from './produtos'

// Serviço de insumos com as migrations reais em `:memory:`.

let banco: DatabaseSync

beforeEach(() => {
  banco = new DatabaseSync(':memory:')
  banco.exec('PRAGMA foreign_keys = ON')
  migrar(banco)
})

const ENTRADA: EntradaInsumo = {
  nome: 'PLA preto 1 kg',
  tipo: 'filamento',
  material: 'PLA',
  cor: 'Preto',
  marca: 'Voolt3D',
  pesoGramas: '1000',
  preco: '89,90'
}

function criar(dados: Partial<EntradaInsumo> = {}): Insumo {
  const resultado = criarInsumo(banco, { ...ENTRADA, ...dados })
  if (!resultado.ok) throw new Error(`falhou criar: ${resultado.erro}`)
  return resultado.dados
}

function nomes(): string[] {
  const resultado = listarInsumos(banco)
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.dados.map((insumo) => insumo.nome)
}

describe('criar insumo', () => {
  it('grava com preço em centavos, peso em gramas e ativo', () => {
    const insumo = criar()

    expect(insumo).toEqual({
      id: expect.any(Number),
      nome: 'PLA preto 1 kg',
      tipo: 'filamento',
      material: 'PLA',
      cor: 'Preto',
      marca: 'Voolt3D',
      pesoTotalGramas: 1000,
      precoCentavos: 8990,
      ativo: true
    })
  })

  it('aceita ponto de milhar no peso e vírgula no preço', () => {
    const insumo = criar({ pesoGramas: '1.000', preco: 'R$ 1.234,56' })
    expect(insumo.pesoTotalGramas).toBe(1000)
    expect(insumo.precoCentavos).toBe(123456)
  })

  it('guarda campos opcionais vazios como null', () => {
    const insumo = criar({ material: '  ', cor: '', marca: '' })
    expect(insumo.material).toBeNull()
    expect(insumo.cor).toBeNull()
    expect(insumo.marca).toBeNull()
  })

  it('recusa nome vazio, tipo inválido, peso zero e preço zero', () => {
    const nome = criarInsumo(banco, { ...ENTRADA, nome: '   ' })
    expect(nome.ok).toBe(false)
    if (!nome.ok) expect(nome.campos?.nome).toBe('Informe o nome do insumo.')

    const tipo = criarInsumo(banco, { ...ENTRADA, tipo: 'plastico' as never })
    expect(tipo.ok).toBe(false)
    if (!tipo.ok) expect(tipo.campos?.tipo).toBe('Escolha o tipo do insumo.')

    const peso = criarInsumo(banco, { ...ENTRADA, pesoGramas: '0' })
    expect(peso.ok).toBe(false)
    if (!peso.ok) expect(peso.campos?.pesoGramas).toBeDefined()

    const preco = criarInsumo(banco, { ...ENTRADA, preco: '0' })
    expect(preco.ok).toBe(false)
    if (!preco.ok) expect(preco.campos?.preco).toBe('Informe um valor maior que zero.')

    // Nada foi gravado.
    expect(nomes()).toEqual([])
  })
})

describe('editar insumo', () => {
  it('atualiza todos os campos', () => {
    const insumo = criar()
    const resultado = atualizarInsumo(banco, {
      id: insumo.id,
      nome: '  PETG azul ',
      tipo: 'outro',
      material: 'PETG',
      cor: 'Azul',
      marca: '3DFila',
      pesoGramas: '750',
      preco: '120,00'
    })

    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados).toMatchObject({
        nome: 'PETG azul',
        tipo: 'outro',
        material: 'PETG',
        cor: 'Azul',
        marca: '3DFila',
        pesoTotalGramas: 750,
        precoCentavos: 12000,
        ativo: true
      })
    }
  })

  it('recusa id inexistente', () => {
    const resultado = atualizarInsumo(banco, { ...ENTRADA, id: 999999 })
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Insumo não encontrado.')
  })
})

describe('desativar e reativar', () => {
  it('o inativo some da calculadora mas continua na lista', () => {
    const ativo = criar({ nome: 'Ativo' })
    const inativo = criar({ nome: 'Inativo' })

    const desativado = definirAtivoInsumo(banco, inativo.id, false)
    expect(desativado.ok).toBe(true)
    if (desativado.ok) expect(desativado.dados.ativo).toBe(false)

    const todos = listarInsumos(banco)
    expect(todos.ok).toBe(true)
    if (todos.ok) {
      expect(todos.dados.map((item) => item.nome).sort()).toEqual(['Ativo', 'Inativo'])
    }

    const ativos = listarInsumosAtivos(banco)
    expect(ativos.ok).toBe(true)
    if (ativos.ok) {
      expect(ativos.dados.map((item) => item.id)).toEqual([ativo.id])
    }

    const reativado = definirAtivoInsumo(banco, inativo.id, true)
    expect(reativado.ok).toBe(true)
    if (reativado.ok) expect(reativado.dados.ativo).toBe(true)
  })

  it('recusa id inexistente', () => {
    const resultado = definirAtivoInsumo(banco, 999999, false)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Insumo não encontrado.')
  })
})

describe('excluir insumo', () => {
  it('apaga de vez', () => {
    const insumo = criar()
    expect(excluirInsumo(banco, insumo.id)).toEqual({ ok: true, dados: null })
    expect(obterInsumo(banco, insumo.id).ok).toBe(false)
    expect(nomes()).toEqual([])
  })

  it('recusa id inexistente', () => {
    const resultado = excluirInsumo(banco, 999999)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Insumo não encontrado.')
  })

  it('recusa insumo usado por produto e pede para desativar', () => {
    const insumo = criar()
    const produto = criarProduto(banco, {
      nome: 'Suporte',
      insumoId: insumo.id,
      pesoGramas: '120',
      horas: '3,5',
      preco: '32,41'
    })
    expect(produto.ok).toBe(true)

    const resultado = excluirInsumo(banco, insumo.id)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.erro).toBe(
        'Este insumo está sendo usado por um produto. Desative-o em vez de excluir.'
      )
    }
    expect(obterInsumo(banco, insumo.id).ok).toBe(true)
  })
})

describe('listar insumos', () => {
  it('mostra ativos primeiro e depois por nome, sem diferenciar maiúsculas', () => {
    const b = criar({ nome: 'beta' })
    const a = criar({ nome: 'Alfa' })
    const z = criar({ nome: 'zeta' })
    definirAtivoInsumo(banco, z.id, false)

    const resultado = listarInsumos(banco)
    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return
    expect(resultado.dados.map((item) => item.nome)).toEqual(['Alfa', 'beta', 'zeta'])
    expect(resultado.dados.map((item) => item.id)).toEqual([a.id, b.id, z.id])
  })
})
