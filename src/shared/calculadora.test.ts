import { describe, expect, it } from 'vitest'
import {
  CONFIGURACOES_PADRAO,
  calcularComTexto,
  calcularPeca,
  MENSAGEM_MARGEM_TAXA,
  paraNumero
} from './calculadora'

// Contas puras da calculadora: nenhum banco, nenhum Electron.

const ENTRADA_EXEMPLO = {
  custoPorGrama: 0.0899,
  pesoPecaGramas: 120,
  horasImpressao: 3.5,
  tarifaKwh: 0.95,
  potenciaW: 150,
  embalagem: 0.5,
  perdasPercentual: 10,
  margemPercentual: 50,
  taxaPercentual: 10
}

describe('paraNumero', () => {
  it('aceita vírgula, ponto, R$ e ponto de milhar', () => {
    expect(paraNumero('0,95')).toEqual({ ok: true, valor: 0.95 })
    expect(paraNumero('0.95')).toEqual({ ok: true, valor: 0.95 })
    expect(paraNumero('R$ 1,50')).toEqual({ ok: true, valor: 1.5 })
    expect(paraNumero('1.234,56')).toEqual({ ok: true, valor: 1234.56 })
    expect(paraNumero(' 150 ')).toEqual({ ok: true, valor: 150 })
  })

  it('aceita zero', () => {
    expect(paraNumero('0')).toEqual({ ok: true, valor: 0 })
  })

  it('recusa vazio, negativo, texto e formato estranho', () => {
    for (const texto of ['', '   ', '-1', 'abc', '1,2,3', '1.23.4', 'R$']) {
      expect(paraNumero(texto).ok, texto).toBe(false)
    }
  })

  it('recusa valor que não é string', () => {
    expect(paraNumero(10 as unknown as string).ok).toBe(false)
  })
})

describe('calcularPeca', () => {
  it('confere o exemplo feito à mão, centavo por centavo', () => {
    // material  = 120 × 0,0899            = 10,788
    // energia   = 3,5 × 0,150 × 0,95      = 0,49875
    // subtotal  = 10,788 + 0,49875 + 0,50 = 11,78675
    // perdas    = 10% do subtotal         = 1,178675
    // custo     = 12,965425               → R$ 12,97
    // preço     = 12,965425 ÷ 0,40        = 32,4135625 → R$ 32,41
    // taxa      = 10% do preço            = 3,24135625 → R$ 3,24
    // lucro     = 32,41 − 12,97 − 3,24    = 16,20
    const resultado = calcularPeca(ENTRADA_EXEMPLO)

    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return
    expect(resultado.dados).toEqual({
      materialCentavos: 1079,
      energiaCentavos: 50,
      embalagemCentavos: 50,
      subtotalCentavos: 1179,
      perdasCentavos: 118,
      custoTotalCentavos: 1297,
      taxaPlataformaCentavos: 324,
      precoSugeridoCentavos: 3241,
      lucroCentavos: 1620
    })
  })

  it('sem perdas, margem ou taxa a conta fica direta', () => {
    const resultado = calcularPeca({
      custoPorGrama: 0.1,
      pesoPecaGramas: 100,
      horasImpressao: 1,
      tarifaKwh: 1,
      potenciaW: 1000,
      embalagem: 0,
      perdasPercentual: 0,
      margemPercentual: 0,
      taxaPercentual: 0
    })

    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return
    // material 10 + energia 1 = 11; preço = custo; lucro 0.
    expect(resultado.dados.subtotalCentavos).toBe(1100)
    expect(resultado.dados.custoTotalCentavos).toBe(1100)
    expect(resultado.dados.precoSugeridoCentavos).toBe(1100)
    expect(resultado.dados.lucroCentavos).toBe(0)
  })

  it('recusa margem + taxa igual ou acima de 100% com mensagem clara', () => {
    for (const [margem, taxa] of [
      [90, 10],
      [100, 0],
      [50, 60]
    ]) {
      const resultado = calcularPeca({
        ...ENTRADA_EXEMPLO,
        margemPercentual: margem,
        taxaPercentual: taxa
      })
      expect(resultado.ok).toBe(false)
      if (!resultado.ok) expect(resultado.erro).toBe(MENSAGEM_MARGEM_TAXA)
    }
  })

  it('recusa peso ou tempo zerados e valores inválidos', () => {
    expect(calcularPeca({ ...ENTRADA_EXEMPLO, pesoPecaGramas: 0 }).ok).toBe(false)
    expect(calcularPeca({ ...ENTRADA_EXEMPLO, horasImpressao: 0 }).ok).toBe(false)
    expect(calcularPeca({ ...ENTRADA_EXEMPLO, tarifaKwh: -1 }).ok).toBe(false)
    expect(calcularPeca({ ...ENTRADA_EXEMPLO, custoPorGrama: Number.NaN }).ok).toBe(false)
  })
})

describe('calcularComTexto', () => {
  const texto = {
    pesoPeca: '120',
    horas: '3,5',
    tarifaKwh: '0,95',
    potenciaW: '150',
    embalagem: '0,50',
    perdas: '10',
    margem: '50',
    taxaPlataforma: '10'
  }

  it('converte os campos digitados e devolve o mesmo resultado', () => {
    const resultado = calcularComTexto(0.0899, texto)
    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados.precoSugeridoCentavos).toBe(3241)
      expect(resultado.dados.lucroCentavos).toBe(1620)
    }
  })

  it('aponta o campo vazio e o inválido', () => {
    const vazio = calcularComTexto(0.0899, { ...texto, pesoPeca: '' })
    expect(vazio.ok).toBe(false)
    if (!vazio.ok) {
      expect(vazio.campos?.pesoPeca).toBe('Informe o peso da peça em gramas.')
    }

    const invalido = calcularComTexto(0.0899, { ...texto, horas: 'abc' })
    expect(invalido.ok).toBe(false)
    if (!invalido.ok) expect(invalido.campos?.horas).toBeDefined()
  })

  it('recusa peso/tempo zero e margem + taxa ≥ 100% nos campos certos', () => {
    const zero = calcularComTexto(0.0899, { ...texto, pesoPeca: '0' })
    expect(zero.ok).toBe(false)
    if (!zero.ok) expect(zero.campos?.pesoPeca).toBe('Informe um peso maior que zero.')

    const margem = calcularComTexto(0.0899, { ...texto, margem: '95', taxaPlataforma: '5' })
    expect(margem.ok).toBe(false)
    if (!margem.ok) {
      expect(margem.erro).toBe(MENSAGEM_MARGEM_TAXA)
      expect(margem.campos?.margem).toBe(MENSAGEM_MARGEM_TAXA)
      expect(margem.campos?.taxaPlataforma).toBe(MENSAGEM_MARGEM_TAXA)
    }
  })
})

describe('configurações padrão', () => {
  it('trazem estimativas razoáveis e todos os campos como texto', () => {
    expect(CONFIGURACOES_PADRAO).toEqual({
      tarifaKwh: '0,95',
      potenciaW: '150',
      embalagem: '0,50',
      perdas: '10',
      margem: '50',
      taxaPlataforma: '10'
    })
    for (const valor of Object.values(CONFIGURACOES_PADRAO)) {
      expect(typeof valor).toBe('string')
    }
  })
})
