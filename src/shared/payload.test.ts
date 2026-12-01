import { describe, expect, it } from 'vitest'
import {
  ehEntradaAtiva,
  ehEntradaAtivoProduto,
  ehEntradaCategoria,
  ehEntradaCategoriaComId,
  ehEntradaDespesa,
  ehEntradaDespesaComId,
  ehEntradaProduto,
  ehEntradaProdutoComId,
  ehEntradaVenda,
  ehEntradaVendaComId,
  ehFiltroDespesas,
  ehFiltroVendas,
  ehId,
  ehTexto
} from './payload'

// Formatos aceitos pelos handlers IPC: o renderer não é confiável.

const venda = {
  data: '2026-11-06',
  cliente: 'Maria',
  descricao: 'Suporte',
  canal: 'Shopee',
  valor: '150,00',
  taxas: '12,50',
  observacao: ''
}

const despesa = {
  data: '2026-11-06',
  categoriaId: 1,
  descricao: 'Filamento',
  fornecedor: 'Loja X',
  valor: '99,90',
  observacao: ''
}

const categoria = { nome: 'Embalagem', contaNoLucro: true }

const produto = {
  nome: 'Suporte de headset',
  insumoId: 1,
  pesoGramas: '120',
  horas: '3,5',
  preco: '32,41'
}

describe('ehId', () => {
  it('aceita inteiro positivo', () => {
    expect(ehId(1)).toBe(true)
    expect(ehId(999)).toBe(true)
  })

  it('recusa zero, negativo, fração, texto e ausência', () => {
    expect(ehId(0)).toBe(false)
    expect(ehId(-1)).toBe(false)
    expect(ehId(1.5)).toBe(false)
    expect(ehId('1')).toBe(false)
    expect(ehId(null)).toBe(false)
    expect(ehId(undefined)).toBe(false)
  })
})

describe('ehTexto', () => {
  it('só aceita string (inclusive vazia)', () => {
    expect(ehTexto('')).toBe(true)
    expect(ehTexto('texto')).toBe(true)
    expect(ehTexto(123)).toBe(false)
    expect(ehTexto(null)).toBe(false)
    expect(ehTexto({})).toBe(false)
  })
})

describe('entradas de venda', () => {
  it('aceita o formato completo', () => {
    expect(ehEntradaVenda(venda)).toBe(true)
    expect(ehEntradaVendaComId({ ...venda, id: 3 })).toBe(true)
  })

  it('aceita produto ausente, nulo ou com id válido', () => {
    expect(ehEntradaVenda({ ...venda, produtoId: undefined })).toBe(true)
    expect(ehEntradaVenda({ ...venda, produtoId: null })).toBe(true)
    expect(ehEntradaVenda({ ...venda, produtoId: 5 })).toBe(true)
  })

  it('recusa campo faltando, tipo errado, array e null', () => {
    expect(ehEntradaVenda({ ...venda, descricao: undefined })).toBe(false)
    expect(ehEntradaVenda({ ...venda, cliente: 42 })).toBe(false)
    expect(ehEntradaVenda({ ...venda, valor: {} })).toBe(false)
    expect(ehEntradaVenda({ ...venda, taxas: null })).toBe(false)
    expect(ehEntradaVenda({ ...venda, produtoId: 0 })).toBe(false)
    expect(ehEntradaVenda({ ...venda, produtoId: '5' })).toBe(false)
    expect(ehEntradaVenda([venda])).toBe(false)
    expect(ehEntradaVenda(null)).toBe(false)
    expect(ehEntradaVendaComId({ ...venda, id: '3' })).toBe(false)
  })
})

describe('entradas de produto', () => {
  it('aceita o formato completo', () => {
    expect(ehEntradaProduto(produto)).toBe(true)
    expect(ehEntradaProdutoComId({ ...produto, id: 3 })).toBe(true)
    expect(ehEntradaAtivoProduto({ id: 3, ativo: false })).toBe(true)
  })

  it('recusa insumo em texto, campo faltando e ativo em texto', () => {
    expect(ehEntradaProduto({ ...produto, insumoId: '1' })).toBe(false)
    expect(ehEntradaProduto({ ...produto, insumoId: 0 })).toBe(false)
    expect(ehEntradaProduto({ ...produto, pesoGramas: undefined })).toBe(false)
    expect(ehEntradaProduto({ ...produto, preco: {} })).toBe(false)
    expect(ehEntradaProduto(null)).toBe(false)
    expect(ehEntradaProdutoComId({ ...produto, id: -1 })).toBe(false)
    expect(ehEntradaAtivoProduto({ id: 3, ativo: 'sim' })).toBe(false)
    expect(ehEntradaAtivoProduto({ id: 0, ativo: true })).toBe(false)
  })
})

describe('entradas de despesa', () => {
  it('aceita o formato completo', () => {
    expect(ehEntradaDespesa(despesa)).toBe(true)
    expect(ehEntradaDespesaComId({ ...despesa, id: 3 })).toBe(true)
  })

  it('recusa categoria em texto, campo faltando e objeto no lugar de texto', () => {
    expect(ehEntradaDespesa({ ...despesa, categoriaId: '1' })).toBe(false)
    expect(ehEntradaDespesa({ ...despesa, categoriaId: 0 })).toBe(false)
    expect(ehEntradaDespesa({ ...despesa, fornecedor: undefined })).toBe(false)
    expect(ehEntradaDespesa({ ...despesa, valor: ['10'] })).toBe(false)
    expect(ehEntradaDespesa(null)).toBe(false)
    expect(ehEntradaDespesaComId({ ...despesa, id: -1 })).toBe(false)
  })
})

describe('entradas de categoria', () => {
  it('aceita nome e booleano', () => {
    expect(ehEntradaCategoria(categoria)).toBe(true)
    expect(ehEntradaCategoriaComId({ ...categoria, id: 7 })).toBe(true)
    expect(ehEntradaAtiva({ id: 7, ativa: false })).toBe(true)
  })

  it('recusa contaNoLucro em texto, nome número e ativa em texto', () => {
    expect(ehEntradaCategoria({ ...categoria, contaNoLucro: 'sim' })).toBe(false)
    expect(ehEntradaCategoria({ ...categoria, nome: 10 })).toBe(false)
    expect(ehEntradaCategoriaComId({ ...categoria, id: 0 })).toBe(false)
    expect(ehEntradaAtiva({ id: 7, ativa: 'nao' })).toBe(false)
    expect(ehEntradaAtiva({ id: 0, ativa: true })).toBe(false)
  })
})

describe('filtros das listas', () => {
  it('aceita mês, busca e filtro opcionais', () => {
    expect(ehFiltroVendas({ mes: '2026-11' })).toBe(true)
    expect(ehFiltroVendas({ mes: 'todos', q: 'maria', canal: 'Shopee' })).toBe(true)
    expect(ehFiltroDespesas({ mes: 'todos' })).toBe(true)
    expect(ehFiltroDespesas({ mes: '2026-11', q: '', categoriaId: null })).toBe(true)
    expect(ehFiltroDespesas({ mes: '2026-11', categoriaId: 3 })).toBe(true)
  })

  it('recusa mês que não é texto, busca de tipo errado e categoria inválida', () => {
    expect(ehFiltroVendas({ mes: 202611 })).toBe(false)
    expect(ehFiltroVendas({ mes: '2026-11', q: 10 })).toBe(false)
    expect(ehFiltroVendas({ mes: '2026-11', canal: {} })).toBe(false)
    expect(ehFiltroVendas([])).toBe(false)
    expect(ehFiltroDespesas({ mes: '2026-11', categoriaId: '3' })).toBe(false)
    expect(ehFiltroDespesas({ mes: '2026-11', categoriaId: 0 })).toBe(false)
    expect(ehFiltroDespesas(null)).toBe(false)
  })
})
