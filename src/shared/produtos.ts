// Regras puras do produto (etapa 10): o custo detalhado reutiliza a mesma
// conta da calculadora (insumo, peso, horas e configurações). É informativo:
// não entra no lucro mensal.
import { CONFIGURACOES_PADRAO, calcularComTexto } from './calculadora'
import type { ConfiguracoesCalculadora } from './tipos'

export type CustoProduto = {
  materialCentavos: number
  energiaCentavos: number
  embalagemCentavos: number
  perdasCentavos: number
  custoTotalCentavos: number
  precoSugeridoCentavos: number
}

/**
 * Custo de produção estimado do produto com as configurações atuais.
 * Devolve `null` se os dados não formarem uma conta válida.
 */
export function calcularCustoProduto(
  custoPorGrama: number,
  pesoGramas: number,
  horasImpressao: number,
  configuracoes: ConfiguracoesCalculadora
): CustoProduto | null {
  const entrada = {
    pesoPeca: String(pesoGramas),
    horas: String(horasImpressao),
    ...configuracoes
  }

  let resultado = calcularComTexto(custoPorGrama, entrada)
  if (!resultado.ok) {
    // Configuração salva com texto inválido não pode esconder a lista:
    // a estimativa cai nos padrões da calculadora.
    resultado = calcularComTexto(custoPorGrama, {
      pesoPeca: entrada.pesoPeca,
      horas: entrada.horas,
      ...CONFIGURACOES_PADRAO
    })
  }
  if (!resultado.ok) return null

  return {
    materialCentavos: resultado.dados.materialCentavos,
    energiaCentavos: resultado.dados.energiaCentavos,
    embalagemCentavos: resultado.dados.embalagemCentavos,
    perdasCentavos: resultado.dados.perdasCentavos,
    custoTotalCentavos: resultado.dados.custoTotalCentavos,
    precoSugeridoCentavos: resultado.dados.precoSugeridoCentavos
  }
}

/** Lucro ÷ preço em %, com uma casa decimal. Preço zero devolve 0. */
export function margemDoProduto(precoCentavos: number, custoCentavos: number): number {
  if (!Number.isFinite(precoCentavos) || precoCentavos <= 0) return 0
  return Math.round(((precoCentavos - custoCentavos) / precoCentavos) * 1000) / 10
}
