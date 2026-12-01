// Validação de formato dos dados que chegam pela API (renderer → main).
// Os handlers IPC usam estas funções antes de chamar o serviço: o renderer
// não é confiável, então nada de `as` no main. Código puro, testável.
import { ehTipoInsumo } from './insumos'
import type {
  ConfiguracoesCalculadora,
  EntradaCategoria,
  EntradaDespesa,
  EntradaInsumo,
  EntradaProduto,
  EntradaVenda,
  FiltroDespesas,
  FiltroVendas,
  PeriodoExportacao,
  TipoDados
} from './tipos'

/** Id positivo e inteiro (o que o banco aceita como chave). */
export function ehId(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0
}

/** Texto de verdade (nunca número, objeto, array ou `null`). */
export function ehTexto(valor: unknown): valor is string {
  return typeof valor === 'string'
}

/** Objeto simples: descarta `null` e arrays. */
function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

export function ehEntradaVenda(valor: unknown): valor is EntradaVenda {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.data) &&
    ehTexto(valor.cliente) &&
    ehTexto(valor.descricao) &&
    ehTexto(valor.canal) &&
    ehTexto(valor.valor) &&
    ehTexto(valor.taxas) &&
    ehTexto(valor.observacao) &&
    // Opcional: ausente e `null` significam "sem produto".
    (valor.produtoId === undefined || valor.produtoId === null || ehId(valor.produtoId))
  )
}

export function ehEntradaVendaComId(valor: unknown): valor is EntradaVenda & { id: number } {
  return ehEntradaVenda(valor) && ehId((valor as { id?: unknown }).id)
}

export function ehEntradaDespesa(valor: unknown): valor is EntradaDespesa {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.data) &&
    ehId(valor.categoriaId) &&
    ehTexto(valor.descricao) &&
    ehTexto(valor.fornecedor) &&
    ehTexto(valor.valor) &&
    ehTexto(valor.observacao)
  )
}

export function ehEntradaDespesaComId(valor: unknown): valor is EntradaDespesa & { id: number } {
  return ehEntradaDespesa(valor) && ehId((valor as { id?: unknown }).id)
}

export function ehEntradaCategoria(valor: unknown): valor is EntradaCategoria {
  if (!ehObjeto(valor)) return false
  return ehTexto(valor.nome) && typeof valor.contaNoLucro === 'boolean'
}

export function ehEntradaCategoriaComId(
  valor: unknown
): valor is EntradaCategoria & { id: number } {
  return ehEntradaCategoria(valor) && ehId((valor as { id?: unknown }).id)
}

export function ehEntradaAtiva(valor: unknown): valor is { id: number; ativa: boolean } {
  if (!ehObjeto(valor)) return false
  return ehId(valor.id) && typeof valor.ativa === 'boolean'
}

export function ehFiltroVendas(valor: unknown): valor is FiltroVendas {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.mes) &&
    (valor.q === undefined || ehTexto(valor.q)) &&
    (valor.canal === undefined || ehTexto(valor.canal))
  )
}

export function ehFiltroDespesas(valor: unknown): valor is FiltroDespesas {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.mes) &&
    (valor.q === undefined || ehTexto(valor.q)) &&
    (valor.categoriaId === undefined || valor.categoriaId === null || ehId(valor.categoriaId))
  )
}

export function ehTipoDados(valor: unknown): valor is TipoDados {
  return valor === 'vendas' || valor === 'despesas'
}

export function ehPeriodoExportacao(valor: unknown): valor is PeriodoExportacao {
  if (!ehObjeto(valor)) return false
  return (
    (valor.de === undefined || ehTexto(valor.de)) && (valor.ate === undefined || ehTexto(valor.ate))
  )
}

/** Entrada de `dados:exportar`: tipo obrigatório e período opcional. */
export function ehEntradaExportacao(
  valor: unknown
): valor is { tipo: TipoDados } & PeriodoExportacao {
  return ehObjeto(valor) && ehTipoDados(valor.tipo) && ehPeriodoExportacao(valor)
}

/** Entrada de `dados:escolherImportacao`: tipo + opção de criar categorias. */
export function ehEntradaImportacao(
  valor: unknown
): valor is { tipo: TipoDados; criarCategorias: boolean } {
  return ehObjeto(valor) && ehTipoDados(valor.tipo) && typeof valor.criarCategorias === 'boolean'
}

/** Opções da pré-visualização/confirmação da importação. */
export function ehOpcoesImportacao(valor: unknown): valor is { criarCategorias: boolean } {
  return ehObjeto(valor) && typeof valor.criarCategorias === 'boolean'
}

export function ehEntradaInsumo(valor: unknown): valor is EntradaInsumo {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.nome) &&
    ehTipoInsumo(valor.tipo) &&
    ehTexto(valor.material) &&
    ehTexto(valor.cor) &&
    ehTexto(valor.marca) &&
    ehTexto(valor.pesoGramas) &&
    ehTexto(valor.preco)
  )
}

export function ehEntradaInsumoComId(valor: unknown): valor is EntradaInsumo & { id: number } {
  return ehEntradaInsumo(valor) && ehId((valor as { id?: unknown }).id)
}

export function ehEntradaAtivoInsumo(valor: unknown): valor is { id: number; ativo: boolean } {
  if (!ehObjeto(valor)) return false
  return ehId(valor.id) && typeof valor.ativo === 'boolean'
}

export function ehEntradaProduto(valor: unknown): valor is EntradaProduto {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.nome) &&
    ehId(valor.insumoId) &&
    ehTexto(valor.pesoGramas) &&
    ehTexto(valor.horas) &&
    ehTexto(valor.preco)
  )
}

export function ehEntradaProdutoComId(valor: unknown): valor is EntradaProduto & { id: number } {
  return ehEntradaProduto(valor) && ehId((valor as { id?: unknown }).id)
}

export function ehEntradaAtivoProduto(valor: unknown): valor is { id: number; ativo: boolean } {
  if (!ehObjeto(valor)) return false
  return ehId(valor.id) && typeof valor.ativo === 'boolean'
}

export function ehConfiguracoesCalculadora(valor: unknown): valor is ConfiguracoesCalculadora {
  if (!ehObjeto(valor)) return false
  return (
    ehTexto(valor.tarifaKwh) &&
    ehTexto(valor.potenciaW) &&
    ehTexto(valor.embalagem) &&
    ehTexto(valor.perdas) &&
    ehTexto(valor.margem) &&
    ehTexto(valor.taxaPlataforma)
  )
}
