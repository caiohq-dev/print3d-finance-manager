import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { EntradaVenda, FiltroVendas, Venda } from '../../shared/tipos'
import { migrar } from '../db/migrar'
import { criarInsumo } from './insumos'
import { criarProduto } from './produtos'
import {
  atualizarVenda,
  criarVenda,
  excluirVenda,
  listarCanais,
  listarVendas,
  obterVenda
} from './vendas'

// Serviço de vendas testado com as migrations reais em `:memory:`.

let banco: DatabaseSync

beforeEach(() => {
  banco = new DatabaseSync(':memory:')
  banco.exec('PRAGMA foreign_keys = ON')
  migrar(banco)
})

function criar(dados: Partial<EntradaVenda> = {}): Venda {
  const resultado = criarVenda(banco, {
    data: '2026-11-06',
    cliente: 'Maria',
    descricao: 'Venda de teste',
    canal: 'Shopee',
    valor: '10',
    taxas: '',
    observacao: '',
    ...dados
  })
  if (!resultado.ok) throw new Error(`falhou criar: ${resultado.erro}`)
  return resultado.dados
}

function contar(): number {
  const linha = banco.prepare('SELECT COUNT(*) AS n FROM vendas').get() as { n: number }
  return Number(linha.n)
}

/** Insumo + produto para as vendas com vínculo. */
function criarProdutoTeste(): number {
  const insumo = criarInsumo(banco, {
    nome: 'PLA preto 1 kg',
    tipo: 'filamento',
    material: 'PLA',
    cor: 'Preto',
    marca: '',
    pesoGramas: '1000',
    preco: '89,90'
  })
  if (!insumo.ok) throw new Error(`falhou criar insumo: ${insumo.erro}`)

  const produto = criarProduto(banco, {
    nome: 'Suporte de headset',
    insumoId: insumo.dados.id,
    pesoGramas: '120',
    horas: '3,5',
    preco: '32,41'
  })
  if (!produto.ok) throw new Error(`falhou criar produto: ${produto.erro}`)

  return produto.dados.id
}

describe('criar venda', () => {
  it('converte valor e taxas em centavos e calcula o líquido', () => {
    const venda = criar({ valor: '150,00', taxas: '12,50' })

    expect(venda).toMatchObject({
      data: '2026-11-06',
      cliente: 'Maria',
      descricao: 'Venda de teste',
      canal: 'Shopee',
      valorCentavos: 15000,
      taxasCentavos: 1250,
      liquidoCentavos: 13750,
      observacao: null
    })
    expect(venda.criadoEm).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    expect(obterVenda(banco, venda.id).ok).toBe(true)
  })

  it('taxas vazias valem 0', () => {
    const venda = criar({ valor: '20,00', taxas: '   ' })
    expect(venda.taxasCentavos).toBe(0)
    expect(venda.liquidoCentavos).toBe(2000)
  })

  it('recusa taxas maiores que o valor, com erro no campo taxas, sem gravar', () => {
    const resultado = criarVenda(banco, {
      data: '2026-11-06',
      cliente: '',
      descricao: 'Taxa absurda',
      canal: '',
      valor: '100,00',
      taxas: '100,01',
      observacao: ''
    })

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.campos?.taxas).toBe('As taxas não podem ser maiores que o valor cobrado.')
    }
    expect(contar()).toBe(0)
  })

  it('salva campos opcionais vazios como NULL', () => {
    const venda = criar({ cliente: '   ', canal: '', observacao: '  ' })

    expect(venda.cliente).toBeNull()
    expect(venda.canal).toBeNull()
    expect(venda.observacao).toBeNull()

    const linha = banco
      .prepare('SELECT cliente, canal, observacao FROM vendas WHERE id = ?')
      .get(venda.id) as { cliente: string | null; canal: string | null; observacao: string | null }
    expect(linha).toEqual({ cliente: null, canal: null, observacao: null })
  })

  it('recusa data inválida, descrição vazia e valor zero sem gravar', () => {
    const resultado = criarVenda(banco, {
      data: '2026-02-30',
      cliente: '',
      descricao: '  ',
      canal: '',
      valor: '0,00',
      taxas: '',
      observacao: ''
    })

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.campos?.data).toBeTruthy()
      expect(resultado.campos?.descricao).toBeTruthy()
      expect(resultado.campos?.valor).toBe('Informe um valor maior que zero.')
    }
    expect(contar()).toBe(0)
  })
})

describe('editar venda', () => {
  it('altera o registro, recalcula o líquido e atualiza atualizado_em', () => {
    const venda = criar({ valor: '10,00', taxas: '0,00' })
    banco
      .prepare("UPDATE vendas SET atualizado_em = '2000-01-01 00:00:00' WHERE id = ?")
      .run(venda.id)

    const resultado = atualizarVenda(banco, {
      id: venda.id,
      data: '2026-12-01',
      cliente: '  João  ',
      descricao: '  Peça nova  ',
      canal: 'Mercado Livre',
      valor: '250,00',
      taxas: '25,00',
      observacao: 'Entrega combinada'
    })

    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return

    expect(resultado.dados).toMatchObject({
      id: venda.id,
      data: '2026-12-01',
      cliente: 'João',
      descricao: 'Peça nova',
      canal: 'Mercado Livre',
      valorCentavos: 25000,
      taxasCentavos: 2500,
      liquidoCentavos: 22500,
      observacao: 'Entrega combinada'
    })
    expect(resultado.dados.atualizadoEm).not.toBe('2000-01-01 00:00:00')
    expect(resultado.dados.atualizadoEm).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)

    const obtida = obterVenda(banco, venda.id)
    if (obtida.ok) expect(obtida.dados.descricao).toBe('Peça nova')
  })

  it('id inexistente devolve erro "não encontrada", não exceção', () => {
    const resultado = atualizarVenda(banco, {
      id: 999999,
      data: '2026-11-01',
      cliente: '',
      descricao: 'Qualquer',
      canal: '',
      valor: '10',
      taxas: '',
      observacao: ''
    })

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toContain('não encontrada')
  })
})

describe('excluir venda', () => {
  it('remove o registro', () => {
    const venda = criar()

    expect(excluirVenda(banco, venda.id)).toEqual({ ok: true, dados: null })
    expect(obterVenda(banco, venda.id).ok).toBe(false)
    expect(contar()).toBe(0)
  })

  it('id inexistente devolve erro "não encontrada", não exceção', () => {
    const resultado = excluirVenda(banco, 999999)

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toContain('não encontrada')
  })

  it('obter id inexistente devolve erro "não encontrada"', () => {
    const resultado = obterVenda(banco, 999999)

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toContain('não encontrada')
  })
})

describe('listar vendas do mês', () => {
  it('traz só as vendas do mês pedido, com faturamento, taxas e receita líquida', () => {
    criar({ data: '2026-10-31', valor: '10,00', taxas: '1,00' }) // borda anterior
    const inicioNovembro = criar({ data: '2026-11-01', valor: '20,00', taxas: '2,00' })
    criar({ data: '2026-11-30', valor: '30,00', taxas: '3,00' })
    criar({ data: '2026-12-01', valor: '40,00', taxas: '4,00' }) // borda seguinte

    const novembro = listarVendas(banco, { mes: '2026-11' })
    expect(novembro.ok).toBe(true)
    if (!novembro.ok) return

    expect(novembro.dados.mes).toBe('2026-11')
    expect(novembro.dados.vendas).toHaveLength(2)
    expect(novembro.dados.vendas[0].data).toBe('2026-11-30')
    expect(novembro.dados.vendas[1].id).toBe(inicioNovembro.id)
    expect(novembro.dados.totalCentavos).toBe(5000)
    expect(novembro.dados.totalTaxasCentavos).toBe(500)
    expect(novembro.dados.totalLiquidoCentavos).toBe(4500)

    const outubro = listarVendas(banco, { mes: '2026-10' })
    expect(outubro.ok).toBe(true)
    if (outubro.ok) {
      expect(outubro.dados.vendas).toHaveLength(1)
      expect(outubro.dados.vendas[0].data).toBe('2026-10-31')
      expect(outubro.dados.totalLiquidoCentavos).toBe(900)
    }

    const dezembro = listarVendas(banco, { mes: '2026-12' })
    expect(dezembro.ok).toBe(true)
    if (dezembro.ok) {
      expect(dezembro.dados.vendas).toHaveLength(1)
      expect(dezembro.dados.totalCentavos).toBe(4000)
    }

    const vazio = listarVendas(banco, { mes: '2027-01' })
    expect(vazio.ok).toBe(true)
    if (vazio.ok) {
      expect(vazio.dados.vendas).toEqual([])
      expect(vazio.dados.totalCentavos).toBe(0)
      expect(vazio.dados.totalTaxasCentavos).toBe(0)
      expect(vazio.dados.totalLiquidoCentavos).toBe(0)
    }
  })

  it('no mesmo dia ordena pelo id decrescente', () => {
    const primeira = criar({ data: '2026-11-10', descricao: 'Primeira' })
    const segunda = criar({ data: '2026-11-10', descricao: 'Segunda' })

    const resultado = listarVendas(banco, { mes: '2026-11' })
    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados.vendas.map((venda) => venda.id)).toEqual([segunda.id, primeira.id])
    }
  })

  it('mês inválido devolve erro', () => {
    const resultado = listarVendas(banco, { mes: '2026-13' })
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toBe('Mês inválido.')
  })
})

describe('busca e filtros', () => {
  it('busca em cliente e descrição sem diferenciar maiúsculas/minúsculas, com totais filtrados', () => {
    criar({
      data: '2026-11-02',
      cliente: 'Maria',
      descricao: 'Suporte de headset',
      canal: 'Shopee',
      valor: '100,00',
      taxas: '10,00'
    })
    criar({
      data: '2026-11-03',
      cliente: 'João',
      descricao: 'Peça grande',
      canal: 'Mercado Livre',
      valor: '50,00',
      taxas: '0,00'
    })
    criar({
      data: '2026-10-05',
      cliente: 'Maria',
      descricao: 'Venda antiga',
      canal: 'Shopee',
      valor: '30,00',
      taxas: '3,00'
    })

    const porCliente = listarVendas(banco, { mes: '2026-11', q: 'MARIA' })
    expect(porCliente.ok).toBe(true)
    if (porCliente.ok) {
      expect(porCliente.dados.vendas).toHaveLength(1)
      expect(porCliente.dados.totalCentavos).toBe(10000)
      expect(porCliente.dados.totalTaxasCentavos).toBe(1000)
      expect(porCliente.dados.totalLiquidoCentavos).toBe(9000)
    }

    const porDescricao = listarVendas(banco, { mes: '2026-11', q: 'HEADSET' })
    expect(porDescricao.ok).toBe(true)
    if (porDescricao.ok) {
      expect(porDescricao.dados.vendas).toHaveLength(1)
      expect(porDescricao.dados.vendas[0].cliente).toBe('Maria')
    }
  })

  it('combina busca, canal e mês; e "todos" busca no histórico', () => {
    criar({
      data: '2026-11-02',
      cliente: 'Maria',
      descricao: 'Suporte',
      canal: 'Shopee',
      valor: '100,00'
    })
    criar({
      data: '2026-11-03',
      cliente: 'Maria',
      descricao: 'Peça grande',
      canal: 'Mercado Livre',
      valor: '50,00'
    })
    criar({
      data: '2026-10-05',
      cliente: 'Maria',
      descricao: 'Venda antiga',
      canal: 'Shopee',
      valor: '30,00'
    })

    const combinado = listarVendas(banco, { mes: '2026-11', q: 'maria', canal: 'shopee' })
    expect(combinado.ok).toBe(true)
    if (combinado.ok) {
      expect(combinado.dados.vendas).toHaveLength(1)
      expect(combinado.dados.vendas[0].descricao).toBe('Suporte')
      expect(combinado.dados.totalCentavos).toBe(10000)
    }

    const todos = listarVendas(banco, { mes: 'todos', q: 'maria', canal: 'shopee' })
    expect(todos.ok).toBe(true)
    if (todos.ok) {
      expect(todos.dados.mes).toBe('todos')
      expect(todos.dados.vendas).toHaveLength(2)
      expect(todos.dados.totalCentavos).toBe(13000)
    }
  })

  it('trata % e _ da busca como texto literal', () => {
    criar({ descricao: '100% algodão', cliente: 'Ana' })
    criar({ descricao: 'Outra venda', cliente: 'Bia' })
    criar({ descricao: 'medida_especial', cliente: 'Caio' })

    const porcentagem = listarVendas(banco, { mes: '2026-11', q: '100%' })
    expect(porcentagem.ok).toBe(true)
    if (porcentagem.ok) {
      expect(porcentagem.dados.vendas).toHaveLength(1)
      expect(porcentagem.dados.vendas[0].descricao).toBe('100% algodão')
    }

    const sublinhado = listarVendas(banco, { mes: '2026-11', q: 'medida_especial' })
    expect(sublinhado.ok).toBe(true)
    if (sublinhado.ok) expect(sublinhado.dados.vendas).toHaveLength(1)
  })

  it('filtro nulo devolve erro, não exceção', () => {
    const resultado = listarVendas(banco, null as unknown as FiltroVendas)
    expect(resultado.ok).toBe(false)
  })
})

describe('casos de borda', () => {
  it('grava HTML como texto literal (nunca interpretado)', () => {
    const venda = criar({
      cliente: '<b>Maria</b>',
      descricao: '<script>alert(1)</script>'
    })

    expect(venda.cliente).toBe('<b>Maria</b>')
    expect(venda.descricao).toBe('<script>alert(1)</script>')

    const obtida = obterVenda(banco, venda.id)
    if (obtida.ok) {
      expect(obtida.dados.cliente).toBe('<b>Maria</b>')
      expect(obtida.dados.descricao).toBe('<script>alert(1)</script>')
    }
  })

  it('aceita valor grande (9.999.999,99)', () => {
    const venda = criar({ valor: '9.999.999,99' })
    expect(venda.valorCentavos).toBe(999999999)
  })

  it('excluir duas vezes: a segunda devolve erro amigável', () => {
    const venda = criar()

    expect(excluirVenda(banco, venda.id).ok).toBe(true)
    const segunda = excluirVenda(banco, venda.id)
    expect(segunda.ok).toBe(false)
    if (!segunda.ok) expect(segunda.erro).toContain('não encontrada')
  })

  it('payload com tipos errados devolve erro, não exceção', () => {
    const resultado = criarVenda(banco, {
      data: 123,
      cliente: {},
      descricao: null,
      canal: [],
      valor: false,
      taxas: {},
      observacao: 9
    } as unknown as EntradaVenda)

    expect(resultado.ok).toBe(false)
    expect(contar()).toBe(0)
  })
})

describe('venda com produto', () => {
  it('sem produto, grava o vínculo como nulo', () => {
    const venda = criar()
    expect(venda.produtoId).toBeNull()
    expect(venda.produtoNome).toBeNull()
  })

  it('guarda o produto escolhido e devolve o nome na consulta', () => {
    const produtoId = criarProdutoTeste()
    const venda = criar({ produtoId, valor: '32,41' })

    expect(venda.produtoId).toBe(produtoId)
    expect(venda.produtoNome).toBe('Suporte de headset')

    const lista = listarVendas(banco, { mes: '2026-11' })
    expect(lista.ok).toBe(true)
    if (lista.ok) {
      expect(lista.dados.vendas[0].produtoId).toBe(produtoId)
      expect(lista.dados.vendas[0].produtoNome).toBe('Suporte de headset')
    }
  })

  it('recusa produto inexistente, com erro no campo, sem gravar', () => {
    const resultado = criarVenda(banco, {
      data: '2026-11-06',
      cliente: '',
      descricao: 'Venda',
      canal: '',
      valor: '10',
      taxas: '',
      observacao: '',
      produtoId: 999999
    })

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.campos?.produtoId).toBe(
        'O produto escolhido não existe mais. Escolha outro ou nenhum.'
      )
    }
    expect(contar()).toBe(0)
  })

  it('editar troca ou remove o vínculo', () => {
    const produtoId = criarProdutoTeste()
    const venda = criar({ produtoId })

    const semProduto = atualizarVenda(banco, {
      id: venda.id,
      data: venda.data,
      cliente: 'Maria',
      descricao: venda.descricao,
      canal: 'Shopee',
      valor: '10',
      taxas: '',
      observacao: '',
      produtoId: null
    })
    expect(semProduto.ok).toBe(true)
    if (semProduto.ok) {
      expect(semProduto.dados.produtoId).toBeNull()
      expect(semProduto.dados.produtoNome).toBeNull()
    }

    const comProduto = atualizarVenda(banco, {
      id: venda.id,
      data: venda.data,
      cliente: 'Maria',
      descricao: venda.descricao,
      canal: 'Shopee',
      valor: '10',
      taxas: '',
      observacao: '',
      produtoId
    })
    expect(comProduto.ok).toBe(true)
    if (comProduto.ok) expect(comProduto.dados.produtoNome).toBe('Suporte de headset')
  })
})

describe('listar canais', () => {
  it('inclui os canais já usados e os sugeridos, sem repetir', () => {
    criar({ canal: 'Feira' })
    criar({ canal: '  feira  ' })
    criar({ canal: 'Shopee' })
    criar({ canal: '' })

    const resultado = listarCanais(banco)
    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return

    expect(resultado.dados).toContain('Feira')
    expect(resultado.dados).toContain('Shopee')
    expect(resultado.dados).toEqual(
      expect.arrayContaining(['Shopee', 'Mercado Livre', 'Instagram', 'WhatsApp', 'Presencial'])
    )

    const emMinusculas = resultado.dados.map((canal) => canal.toLowerCase())
    expect(new Set(emMinusculas).size).toBe(resultado.dados.length)
    expect(emMinusculas.filter((canal) => canal === 'feira')).toHaveLength(1)
  })

  it('sem vendas devolve só os canais sugeridos', () => {
    const resultado = listarCanais(banco)
    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados).toEqual([
        'Shopee',
        'Mercado Livre',
        'Instagram',
        'WhatsApp',
        'Presencial'
      ])
    }
  })
})
