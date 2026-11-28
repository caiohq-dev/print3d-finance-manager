// Regras puras de insumos: conversão do peso digitado e custo por grama.
// Usadas pelo formulário, pela lista e pelos testes, sem banco nem Electron.
import type { TipoInsumo } from './tipos'

export const TIPOS_INSUMO: ReadonlyArray<{ valor: TipoInsumo; rotulo: string }> = [
  { valor: 'filamento', rotulo: 'Filamento' },
  { valor: 'resina', rotulo: 'Resina' },
  { valor: 'outro', rotulo: 'Outro' }
]

export function ehTipoInsumo(valor: unknown): valor is TipoInsumo {
  return valor === 'filamento' || valor === 'resina' || valor === 'outro'
}

export function rotuloTipoInsumo(tipo: TipoInsumo): string {
  return TIPOS_INSUMO.find((item) => item.valor === tipo)?.rotulo ?? 'Outro'
}

export type ResultadoGramas = { ok: true; gramas: number } | { ok: false; erro: string }

const ERRO_GRAMAS = 'Use apenas números inteiros de gramas, com ponto de milhar (ex.: 1.000).'

/** Peso total do rolo em gramas: inteiro maior que zero. */
export function paraGramas(texto: string): ResultadoGramas {
  if (typeof texto !== 'string') return { ok: false, erro: ERRO_GRAMAS }

  const entrada = texto.trim()
  if (entrada === '') return { ok: false, erro: 'Informe o peso total em gramas.' }
  if (!/^\d+$/.test(entrada) && !/^\d{1,3}(\.\d{3})+$/.test(entrada)) {
    return { ok: false, erro: ERRO_GRAMAS }
  }

  const gramas = Number(entrada.replace(/\./g, ''))
  if (!Number.isSafeInteger(gramas) || gramas <= 0) {
    return { ok: false, erro: 'Informe um peso maior que zero.' }
  }
  return { ok: true, gramas }
}

/**
 * Custo por grama em reais: preço pago (centavos) ÷ peso do rolo (gramas).
 * R$ 89,90 por 1.000 g → 0,0899. Não arredonda: a calculadora usa a precisão
 * toda e só arredonda o resultado final.
 */
export function custoPorGrama(precoCentavos: number, pesoTotalGramas: number): number {
  if (!Number.isFinite(precoCentavos) || !Number.isFinite(pesoTotalGramas)) return 0
  if (pesoTotalGramas <= 0) return 0
  return precoCentavos / 100 / pesoTotalGramas
}

const formatadorCusto = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 4,
  maximumFractionDigits: 4
})

/** `8990` centavos e `1000` g → `R$ 0,0899/g` (4 casas decimais). */
export function formatarCustoPorGrama(precoCentavos: number, pesoTotalGramas: number): string {
  return `${formatadorCusto.format(custoPorGrama(precoCentavos, pesoTotalGramas))}/g`
}
