import { describe, expect, it } from 'vitest'
import {
  custoPorGrama,
  ehTipoInsumo,
  formatarCustoPorGrama,
  paraGramas,
  rotuloTipoInsumo,
  TIPOS_INSUMO
} from './insumos'

// Regras puras de insumos: nenhum banco, nenhum Electron.

/** O `Intl` separa `R$` do número com espaço não separável (U+00A0). */
function semEspacoEspecial(texto: string): string {
  return texto.replace(/\u00a0/g, ' ')
}

describe('paraGramas', () => {
  it('aceita inteiro puro e inteiro com ponto de milhar', () => {
    expect(paraGramas('1000')).toEqual({ ok: true, gramas: 1000 })
    expect(paraGramas(' 1.000 ')).toEqual({ ok: true, gramas: 1000 })
    expect(paraGramas('1.000.000')).toEqual({ ok: true, gramas: 1_000_000 })
  })

  it('recusa vazio, zero, negativo e decimal', () => {
    for (const texto of ['', '   ', '0', '-100', '1,5', '1.5', '10.00', '1.2345']) {
      expect(paraGramas(texto).ok, texto).toBe(false)
    }
  })

  it('recusa texto que não é número', () => {
    expect(paraGramas('abc').ok).toBe(false)
    expect(paraGramas('1 kg').ok).toBe(false)
  })

  it('recusa valor que não é string', () => {
    expect(paraGramas(1000 as unknown as string).ok).toBe(false)
  })
})

describe('custoPorGrama', () => {
  it('R$ 89,90 por 1.000 g dá R$ 0,0899 por grama', () => {
    expect(custoPorGrama(8990, 1000)).toBeCloseTo(0.0899, 10)
  })

  it('divide preço em centavos pelo peso em gramas', () => {
    // R$ 120,00 por 750 g = 120 / 750 = 0,16 por grama.
    expect(custoPorGrama(12000, 750)).toBeCloseTo(0.16, 10)
  })

  it('devolve 0 para peso zero/negativo ou valor não finito', () => {
    expect(custoPorGrama(8990, 0)).toBe(0)
    expect(custoPorGrama(8990, -100)).toBe(0)
    expect(custoPorGrama(Number.NaN, 1000)).toBe(0)
    expect(custoPorGrama(8990, Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('formatarCustoPorGrama', () => {
  it('mostra 4 casas decimais com R$ e /g', () => {
    expect(semEspacoEspecial(formatarCustoPorGrama(8990, 1000))).toBe('R$ 0,0899/g')
  })

  it('arredonda para 4 casas decimais', () => {
    // 10000 / 100 / 3000 = 0,033333... → 0,0333.
    expect(semEspacoEspecial(formatarCustoPorGrama(10000, 3000))).toBe('R$ 0,0333/g')
  })
})

describe('tipos de insumo', () => {
  it('reconhece só os três tipos válidos', () => {
    expect(ehTipoInsumo('filamento')).toBe(true)
    expect(ehTipoInsumo('resina')).toBe(true)
    expect(ehTipoInsumo('outro')).toBe(true)
    expect(ehTipoInsumo('plastico')).toBe(false)
    expect(ehTipoInsumo(null)).toBe(false)
  })

  it('tem rótulo em português para cada tipo', () => {
    expect(TIPOS_INSUMO.map((item) => item.rotulo)).toEqual(['Filamento', 'Resina', 'Outro'])
    expect(rotuloTipoInsumo('filamento')).toBe('Filamento')
    expect(rotuloTipoInsumo('resina')).toBe('Resina')
    expect(rotuloTipoInsumo('outro')).toBe('Outro')
  })
})
