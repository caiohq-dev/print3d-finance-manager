import { describe, expect, it } from 'vitest'
import { CONFIGURACOES_PADRAO } from './calculadora'
import { calcularCustoProduto, margemDoProduto } from './produtos'

// Exemplo do prompt: PLA a R$ 0,0899/g, peça de 120 g, 3,5 h, com os padrões
// da calculadora (tarifa 0,95, 150 W, embalagem 0,50, perdas 10%, margem 50%,
// taxa 10%). Custo total 1297 e preço sugerido 3241 centavos.

const CUSTO_POR_GRAMA = 0.0899

describe('calcularCustoProduto', () => {
  it('reproduz a conta da calculadora para a peça do exemplo', () => {
    const resultado = calcularCustoProduto(CUSTO_POR_GRAMA, 120, 3.5, CONFIGURACOES_PADRAO)

    expect(resultado).toEqual({
      materialCentavos: 1079,
      energiaCentavos: 50,
      embalagemCentavos: 50,
      perdasCentavos: 118,
      custoTotalCentavos: 1297,
      precoSugeridoCentavos: 3241
    })
  })

  it('usa os padrões quando a configuração salva tem texto inválido', () => {
    const resultado = calcularCustoProduto(CUSTO_POR_GRAMA, 120, 3.5, {
      ...CONFIGURACOES_PADRAO,
      margem: 'abc'
    })

    expect(resultado?.custoTotalCentavos).toBe(1297)
    expect(resultado?.precoSugeridoCentavos).toBe(3241)
  })

  it('devolve null quando nem os padrões formam uma conta válida', () => {
    // Peso zero não tem custo de produção.
    expect(calcularCustoProduto(CUSTO_POR_GRAMA, 0, 3.5, CONFIGURACOES_PADRAO)).toBeNull()
    expect(calcularCustoProduto(CUSTO_POR_GRAMA, 120, 0, CONFIGURACOES_PADRAO)).toBeNull()
  })
})

describe('margemDoProduto', () => {
  it('é lucro ÷ preço, com uma casa decimal', () => {
    expect(margemDoProduto(3241, 1297)).toBe(60)
    expect(margemDoProduto(1000, 750)).toBe(25)
  })

  it('mostra margem negativa quando o preço não cobre o custo', () => {
    expect(margemDoProduto(1000, 1500)).toBe(-50)
  })

  it('preço zero ou inválido devolve 0', () => {
    expect(margemDoProduto(0, 100)).toBe(0)
    expect(margemDoProduto(Number.NaN, 100)).toBe(0)
  })
})
