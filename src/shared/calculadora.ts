// Calculadora de custo e preço sugerido por peça (etapa 09).
// Código puro, sem banco: as contas intermediárias usam a precisão total e só
// os resultados finais são arredondados para centavos. É uma ferramenta
// informativa — não cria despesas/vendas nem entra no resumo mensal.
import type { ConfiguracoesCalculadora } from './tipos'

/** Padrões razoáveis; o usuário pode editar e salvar em /insumos/configuracoes. */
export const CONFIGURACOES_PADRAO: ConfiguracoesCalculadora = {
  tarifaKwh: '0,95',
  potenciaW: '150',
  embalagem: '0,50',
  perdas: '10',
  margem: '50',
  taxaPlataforma: '10'
}

export const MENSAGEM_MARGEM_TAXA =
  'A soma da margem com a taxa da plataforma precisa ser menor que 100%.'

export type ResultadoNumero = { ok: true; valor: number } | { ok: false; erro: string }

const ERRO_NUMERO = 'Use apenas números, com vírgula decimal (ex.: 0,95).'

/**
 * Converte texto decimal em número. Aceita `0,95`, `0.95`, `R$ 1,50` e
 * `1.234,56` (pontos de milhar quando há vírgula). Rejeita vazio, negativo e
 * texto. É a exceção à regra de centavos: só a calculadora usa números.
 */
export function paraNumero(texto: string): ResultadoNumero {
  if (typeof texto !== 'string') return { ok: false, erro: ERRO_NUMERO }

  let entrada = texto.trim().replace(/^R\$\s*/i, '')
  if (entrada === '') return { ok: false, erro: 'Informe um valor.' }
  if (entrada.includes('-')) return { ok: false, erro: 'Informe um valor positivo ou zero.' }

  // Com vírgula, os pontos são separadores de milhar: 1.234,56 → 1234.56.
  if (entrada.includes(',')) entrada = entrada.replace(/\./g, '').replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(entrada)) return { ok: false, erro: ERRO_NUMERO }

  const valor = Number(entrada)
  if (!Number.isFinite(valor) || valor < 0) return { ok: false, erro: ERRO_NUMERO }
  return { ok: true, valor }
}

export type EntradaCalculo = {
  /** Custo do insumo em reais por grama. */
  custoPorGrama: number
  pesoPecaGramas: number
  horasImpressao: number
  tarifaKwh: number
  potenciaW: number
  embalagem: number
  perdasPercentual: number
  margemPercentual: number
  taxaPercentual: number
}

/** Resultados já em centavos, prontos para `formatarBRL`. */
export type CalculoPeca = {
  materialCentavos: number
  energiaCentavos: number
  embalagemCentavos: number
  subtotalCentavos: number
  perdasCentavos: number
  custoTotalCentavos: number
  taxaPlataformaCentavos: number
  precoSugeridoCentavos: number
  lucroCentavos: number
}

export type ResultadoCalculo = { ok: true; dados: CalculoPeca } | { ok: false; erro: string }

const paraCentavos = (valor: number): number => Math.round(valor * 100)

/**
 * Regra do prompt:
 * - material = peso × custo/g
 * - energia = horas × (W ÷ 1000) × tarifa
 * - subtotal = material + energia + embalagem
 * - custo total = subtotal × (1 + perdas%)
 * - preço sugerido = custo total ÷ (1 − margem% − taxa%)
 * - lucro = preço sugerido − custo total − taxa
 * Arredonda só os resultados finais para centavos; o lucro usa os valores já
 * arredondados para bater com o que aparece na tabela.
 */
export function calcularPeca(entrada: EntradaCalculo): ResultadoCalculo {
  const valores = [
    entrada.custoPorGrama,
    entrada.pesoPecaGramas,
    entrada.horasImpressao,
    entrada.tarifaKwh,
    entrada.potenciaW,
    entrada.embalagem,
    entrada.perdasPercentual,
    entrada.margemPercentual,
    entrada.taxaPercentual
  ]
  if (valores.some((valor) => !Number.isFinite(valor) || valor < 0)) {
    return { ok: false, erro: 'Confira os valores informados.' }
  }
  if (entrada.pesoPecaGramas <= 0) {
    return { ok: false, erro: 'Informe um peso de peça maior que zero.' }
  }
  if (entrada.horasImpressao <= 0) {
    return { ok: false, erro: 'Informe um tempo de impressão maior que zero.' }
  }
  if (entrada.margemPercentual + entrada.taxaPercentual >= 100) {
    return { ok: false, erro: MENSAGEM_MARGEM_TAXA }
  }

  const material = entrada.pesoPecaGramas * entrada.custoPorGrama
  const energia = entrada.horasImpressao * (entrada.potenciaW / 1000) * entrada.tarifaKwh
  const subtotal = material + energia + entrada.embalagem
  const custoTotal = subtotal * (1 + entrada.perdasPercentual / 100)
  const divisor = 1 - (entrada.margemPercentual + entrada.taxaPercentual) / 100
  const precoSugerido = custoTotal / divisor
  const taxaPlataforma = precoSugerido * (entrada.taxaPercentual / 100)

  const custoTotalCentavos = paraCentavos(custoTotal)
  const precoSugeridoCentavos = paraCentavos(precoSugerido)
  const taxaPlataformaCentavos = paraCentavos(taxaPlataforma)

  return {
    ok: true,
    dados: {
      materialCentavos: paraCentavos(material),
      energiaCentavos: paraCentavos(energia),
      embalagemCentavos: paraCentavos(entrada.embalagem),
      subtotalCentavos: paraCentavos(subtotal),
      perdasCentavos: paraCentavos(custoTotal - subtotal),
      custoTotalCentavos,
      taxaPlataformaCentavos,
      precoSugeridoCentavos,
      lucroCentavos: precoSugeridoCentavos - custoTotalCentavos - taxaPlataformaCentavos
    }
  }
}

/** Entradas da tela, como texto digitado (aceita vírgula). */
export type EntradaCalculoTexto = {
  pesoPeca: string
  horas: string
  tarifaKwh: string
  potenciaW: string
  embalagem: string
  perdas: string
  margem: string
  taxaPlataforma: string
}

export type ResultadoCalculoTexto =
  { ok: true; dados: CalculoPeca } | { ok: false; erro: string; campos?: Record<string, string> }

/** Converte os campos de texto e chama `calcularPeca`, com erros por campo. */
export function calcularComTexto(
  custoPorGrama: number,
  entrada: EntradaCalculoTexto
): ResultadoCalculoTexto {
  const campos: Record<string, string> = {}

  const ler = (chave: keyof EntradaCalculoTexto, mensagemVazio: string): number => {
    const resultado = paraNumero(entrada[chave])
    if (!resultado.ok) {
      campos[chave] = resultado.erro === 'Informe um valor.' ? mensagemVazio : resultado.erro
      return Number.NaN
    }
    return resultado.valor
  }

  const pesoPeca = ler('pesoPeca', 'Informe o peso da peça em gramas.')
  const horas = ler('horas', 'Informe o tempo de impressão em horas.')
  const tarifaKwh = ler('tarifaKwh', 'Informe a tarifa de energia (R$/kWh).')
  const potenciaW = ler('potenciaW', 'Informe a potência da impressora (W).')
  const embalagem = ler('embalagem', 'Informe o custo de embalagem (R$).')
  const perdas = ler('perdas', 'Informe o percentual de perdas.')
  const margem = ler('margem', 'Informe a margem desejada (%).')
  const taxaPlataforma = ler('taxaPlataforma', 'Informe a taxa da plataforma (%).')

  if (Object.keys(campos).length > 0) {
    return { ok: false, erro: 'Confira os campos destacados.', campos }
  }

  if (pesoPeca <= 0) campos.pesoPeca = 'Informe um peso maior que zero.'
  if (horas <= 0) campos.horas = 'Informe um tempo maior que zero.'
  if (Object.keys(campos).length > 0) {
    return { ok: false, erro: 'Confira os campos destacados.', campos }
  }

  const resultado = calcularPeca({
    custoPorGrama,
    pesoPecaGramas: pesoPeca,
    horasImpressao: horas,
    tarifaKwh,
    potenciaW,
    embalagem,
    perdasPercentual: perdas,
    margemPercentual: margem,
    taxaPercentual: taxaPlataforma
  })

  if (!resultado.ok) {
    return {
      ok: false,
      erro: resultado.erro,
      campos: { margem: resultado.erro, taxaPlataforma: resultado.erro }
    }
  }
  return resultado
}
