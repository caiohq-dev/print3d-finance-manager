// Serviço de insumos: SQL e regra de negócio, sempre devolvendo `Resultado<T>`
// em camelCase. Recebe a conexão para poder ser testado com banco `:memory:`.
import type { DatabaseSync } from 'node:sqlite'
import { ehTipoInsumo, paraGramas } from '../../shared/insumos'
import type { EntradaInsumo, Insumo, Resultado, TipoInsumo } from '../../shared/tipos'
import { valorPositivo, type ErrosPorCampo } from '../../shared/validacao'

const MENSAGEM_NAO_ENCONTRADO = 'Insumo não encontrado.'
const MENSAGEM_CARREGAR = 'Não foi possível carregar os insumos.'
const MENSAGEM_SALVAR = 'Não foi possível salvar o insumo.'
const MENSAGEM_EXCLUIR = 'Não foi possível excluir o insumo.'
const MENSAGEM_CAMPOS = 'Confira os campos destacados.'

/** Linha crua do banco. */
type LinhaInsumo = {
  id: number
  nome: string
  tipo: string
  material: string | null
  cor: string | null
  marca: string | null
  peso_total_gramas: number
  preco_centavos: number
  ativo: number
}

const SQL_SELECT = `
  SELECT id, nome, tipo, material, cor, marca, peso_total_gramas, preco_centavos, ativo
  FROM insumos`

/** Lista todos os insumos, ativos primeiro e depois por nome. */
export function listarInsumos(banco: DatabaseSync): Resultado<Insumo[]> {
  try {
    const linhas = banco
      .prepare(`${SQL_SELECT} ORDER BY ativo DESC, nome COLLATE NOCASE`)
      .all() as unknown as LinhaInsumo[]
    return { ok: true, dados: linhas.map(paraInsumo) }
  } catch {
    return { ok: false, erro: MENSAGEM_CARREGAR }
  }
}

/** Só os ativos: é o que a calculadora oferece. */
export function listarInsumosAtivos(banco: DatabaseSync): Resultado<Insumo[]> {
  try {
    const linhas = banco
      .prepare(`${SQL_SELECT} WHERE ativo = 1 ORDER BY nome COLLATE NOCASE`)
      .all() as unknown as LinhaInsumo[]
    return { ok: true, dados: linhas.map(paraInsumo) }
  } catch {
    return { ok: false, erro: MENSAGEM_CARREGAR }
  }
}

export function obterInsumo(banco: DatabaseSync, id: number): Resultado<Insumo> {
  try {
    const linha = banco.prepare(`${SQL_SELECT} WHERE id = ?`).get(id) as LinhaInsumo | undefined
    if (!linha) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return { ok: true, dados: paraInsumo(linha) }
  } catch {
    return { ok: false, erro: MENSAGEM_CARREGAR }
  }
}

export function criarInsumo(banco: DatabaseSync, entrada: EntradaInsumo): Resultado<Insumo> {
  const validacao = validarEntrada(entrada)
  if (!validacao.ok) return validacao

  try {
    const resultado = banco
      .prepare(
        `INSERT INTO insumos
           (nome, tipo, material, cor, marca, peso_total_gramas, preco_centavos)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        validacao.nome,
        validacao.tipo,
        validacao.material,
        validacao.cor,
        validacao.marca,
        validacao.pesoTotalGramas,
        validacao.precoCentavos
      )
    return obterInsumo(banco, Number(resultado.lastInsertRowid))
  } catch {
    return { ok: false, erro: MENSAGEM_SALVAR }
  }
}

export function atualizarInsumo(
  banco: DatabaseSync,
  entrada: EntradaInsumo & { id: number }
): Resultado<Insumo> {
  const validacao = validarEntrada(entrada)
  if (!validacao.ok) return validacao

  try {
    const resultado = banco
      .prepare(
        `UPDATE insumos
         SET nome = ?, tipo = ?, material = ?, cor = ?, marca = ?,
             peso_total_gramas = ?, preco_centavos = ?
         WHERE id = ?`
      )
      .run(
        validacao.nome,
        validacao.tipo,
        validacao.material,
        validacao.cor,
        validacao.marca,
        validacao.pesoTotalGramas,
        validacao.precoCentavos,
        entrada.id
      )
    if (Number(resultado.changes) === 0) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return obterInsumo(banco, entrada.id)
  } catch {
    return { ok: false, erro: MENSAGEM_SALVAR }
  }
}

/** Ativa/desativa; o inativo some da calculadora, mas continua na lista. */
export function definirAtivoInsumo(
  banco: DatabaseSync,
  id: number,
  ativo: boolean
): Resultado<Insumo> {
  try {
    const resultado = banco
      .prepare('UPDATE insumos SET ativo = ? WHERE id = ?')
      .run(ativo ? 1 : 0, id)
    if (Number(resultado.changes) === 0) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return obterInsumo(banco, id)
  } catch {
    return { ok: false, erro: MENSAGEM_SALVAR }
  }
}

export function excluirInsumo(banco: DatabaseSync, id: number): Resultado<null> {
  try {
    // Produto usa o insumo para calcular o custo: desativar preserva o histórico.
    const usado = banco.prepare('SELECT COUNT(*) AS n FROM produtos WHERE insumo_id = ?').get(id)
    if (Number(usado?.['n'] ?? 0) > 0) {
      return {
        ok: false,
        erro: 'Este insumo está sendo usado por um produto. Desative-o em vez de excluir.'
      }
    }

    const resultado = banco.prepare('DELETE FROM insumos WHERE id = ?').run(id)
    if (Number(resultado.changes) === 0) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return { ok: true, dados: null }
  } catch {
    return { ok: false, erro: MENSAGEM_EXCLUIR }
  }
}

type EntradaValida =
  | {
      ok: true
      nome: string
      tipo: TipoInsumo
      material: string | null
      cor: string | null
      marca: string | null
      pesoTotalGramas: number
      precoCentavos: number
    }
  | { ok: false; erro: string; campos: ErrosPorCampo }

function validarEntrada(entrada: EntradaInsumo): EntradaValida {
  const campos: ErrosPorCampo = {}

  const nome = typeof entrada?.nome === 'string' ? entrada.nome.trim() : ''
  if (nome === '') campos.nome = 'Informe o nome do insumo.'
  if (!ehTipoInsumo(entrada?.tipo)) campos.tipo = 'Escolha o tipo do insumo.'

  const peso = paraGramas(entrada?.pesoGramas)
  if (!peso.ok) campos.pesoGramas = peso.erro

  const preco = valorPositivo(entrada?.preco)
  if (!preco.ok) campos.preco = preco.erro

  if (!peso.ok || !preco.ok || Object.keys(campos).length > 0) {
    return { ok: false, erro: MENSAGEM_CAMPOS, campos }
  }

  return {
    ok: true,
    nome,
    tipo: entrada.tipo,
    material: textoOpcional(entrada.material),
    cor: textoOpcional(entrada.cor),
    marca: textoOpcional(entrada.marca),
    pesoTotalGramas: peso.gramas,
    precoCentavos: preco.valorCentavos
  }
}

/** Texto opcional vazio vira `NULL`, como no resto do banco. */
function textoOpcional(valor: unknown): string | null {
  if (typeof valor !== 'string') return null
  const texto = valor.trim()
  return texto === '' ? null : texto
}

function paraInsumo(linha: LinhaInsumo): Insumo {
  return {
    id: linha.id,
    nome: linha.nome,
    tipo: ehTipoInsumo(linha.tipo) ? linha.tipo : 'outro',
    material: linha.material,
    cor: linha.cor,
    marca: linha.marca,
    pesoTotalGramas: linha.peso_total_gramas,
    precoCentavos: linha.preco_centavos,
    ativo: linha.ativo === 1
  }
}
