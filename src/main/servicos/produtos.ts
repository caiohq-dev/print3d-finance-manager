// Serviço de produtos: custo detalhado (insumo, peso e tempo) calculado com as
// configurações da calculadora. É informativo: não entra no lucro mensal.
import type { DatabaseSync } from 'node:sqlite'
import { CONFIGURACOES_PADRAO, paraNumero } from '../../shared/calculadora'
import { custoPorGrama } from '../../shared/insumos'
import { calcularCustoProduto, margemDoProduto } from '../../shared/produtos'
import type {
  ConfiguracoesCalculadora,
  EntradaProduto,
  Produto,
  Resultado
} from '../../shared/tipos'
import { valorPositivo, type ErrosPorCampo } from '../../shared/validacao'
import { obterConfiguracoes } from './configuracoes'

const MENSAGEM_NAO_ENCONTRADO = 'Produto não encontrado.'
const MENSAGEM_CARREGAR = 'Não foi possível carregar os produtos.'
const MENSAGEM_SALVAR = 'Não foi possível salvar o produto.'
const MENSAGEM_EXCLUIR = 'Não foi possível excluir o produto.'
const MENSAGEM_CAMPOS = 'Confira os campos destacados.'

/** Linha crua do banco, já com os dados do insumo usados no custo. */
type LinhaProduto = {
  id: number
  nome: string
  insumo_id: number
  peso_gramas: number
  horas_impressao: number
  preco_centavos: number
  ativo: number
  insumo_nome: string
  insumo_preco_centavos: number
  insumo_peso_total_gramas: number
}

const SQL_SELECT = `
  SELECT p.id, p.nome, p.insumo_id, p.peso_gramas, p.horas_impressao,
         p.preco_centavos, p.ativo,
         i.nome AS insumo_nome,
         i.preco_centavos AS insumo_preco_centavos,
         i.peso_total_gramas AS insumo_peso_total_gramas
  FROM produtos p
  JOIN insumos i ON i.id = p.insumo_id`

/** Todos os produtos, ativos primeiro e depois por nome. */
export function listarProdutos(banco: DatabaseSync): Resultado<Produto[]> {
  return listar(banco, false)
}

/** Só os ativos: é o que o formulário de venda oferece. */
export function listarProdutosAtivos(banco: DatabaseSync): Resultado<Produto[]> {
  return listar(banco, true)
}

function listar(banco: DatabaseSync, somenteAtivos: boolean): Resultado<Produto[]> {
  try {
    const filtro = somenteAtivos ? 'WHERE p.ativo = 1' : ''
    const ordem = somenteAtivos ? 'p.nome COLLATE NOCASE' : 'p.ativo DESC, p.nome COLLATE NOCASE'
    const linhas = banco
      .prepare(`${SQL_SELECT} ${filtro} ORDER BY ${ordem}`)
      .all() as unknown as LinhaProduto[]

    const configuracoes = configuracoesAtuais(banco)
    return { ok: true, dados: linhas.map((linha) => paraProduto(linha, configuracoes)) }
  } catch {
    return { ok: false, erro: MENSAGEM_CARREGAR }
  }
}

export function obterProduto(banco: DatabaseSync, id: number): Resultado<Produto> {
  try {
    const linha = banco.prepare(`${SQL_SELECT} WHERE p.id = ?`).get(id) as LinhaProduto | undefined
    if (!linha) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return { ok: true, dados: paraProduto(linha, configuracoesAtuais(banco)) }
  } catch {
    return { ok: false, erro: MENSAGEM_CARREGAR }
  }
}

export function criarProduto(banco: DatabaseSync, entrada: EntradaProduto): Resultado<Produto> {
  const validacao = validarEntrada(banco, entrada)
  if (!validacao.ok) return validacao

  try {
    const dados = validacao.dados
    const resultado = banco
      .prepare(
        `INSERT INTO produtos (nome, insumo_id, peso_gramas, horas_impressao, preco_centavos)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(dados.nome, dados.insumoId, dados.pesoGramas, dados.horasImpressao, dados.precoCentavos)
    return obterProduto(banco, Number(resultado.lastInsertRowid))
  } catch {
    return { ok: false, erro: MENSAGEM_SALVAR }
  }
}

export function atualizarProduto(
  banco: DatabaseSync,
  entrada: EntradaProduto & { id: number }
): Resultado<Produto> {
  const validacao = validarEntrada(banco, entrada)
  if (!validacao.ok) return validacao

  try {
    const dados = validacao.dados
    const resultado = banco
      .prepare(
        `UPDATE produtos
         SET nome = ?, insumo_id = ?, peso_gramas = ?, horas_impressao = ?, preco_centavos = ?
         WHERE id = ?`
      )
      .run(
        dados.nome,
        dados.insumoId,
        dados.pesoGramas,
        dados.horasImpressao,
        dados.precoCentavos,
        entrada.id
      )
    if (Number(resultado.changes) === 0) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return obterProduto(banco, entrada.id)
  } catch {
    return { ok: false, erro: MENSAGEM_SALVAR }
  }
}

/** Ativa/desativa; o inativo some do formulário de venda, mas continua na lista. */
export function definirAtivoProduto(
  banco: DatabaseSync,
  id: number,
  ativo: boolean
): Resultado<Produto> {
  try {
    const resultado = banco
      .prepare('UPDATE produtos SET ativo = ? WHERE id = ?')
      .run(ativo ? 1 : 0, id)
    if (Number(resultado.changes) === 0) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return obterProduto(banco, id)
  } catch {
    return { ok: false, erro: MENSAGEM_SALVAR }
  }
}

/** Excluir não apaga vendas antigas: o vínculo delas fica nulo (ON DELETE SET NULL). */
export function excluirProduto(banco: DatabaseSync, id: number): Resultado<null> {
  try {
    const resultado = banco.prepare('DELETE FROM produtos WHERE id = ?').run(id)
    if (Number(resultado.changes) === 0) return { ok: false, erro: MENSAGEM_NAO_ENCONTRADO }
    return { ok: true, dados: null }
  } catch {
    return { ok: false, erro: MENSAGEM_EXCLUIR }
  }
}

/** Configurações salvas ou, se a leitura falhar, os padrões. */
function configuracoesAtuais(banco: DatabaseSync): ConfiguracoesCalculadora {
  const resultado = obterConfiguracoes(banco)
  return resultado.ok ? resultado.dados : CONFIGURACOES_PADRAO
}

type EntradaValidada = {
  ok: true
  dados: {
    nome: string
    insumoId: number
    pesoGramas: number
    horasImpressao: number
    precoCentavos: number
  }
}
type ResultadoValidacao = EntradaValidada | { ok: false; erro: string; campos: ErrosPorCampo }

function validarEntrada(banco: DatabaseSync, entrada: EntradaProduto): ResultadoValidacao {
  const campos: ErrosPorCampo = {}

  const nome = typeof entrada?.nome === 'string' ? entrada.nome.trim() : ''
  if (nome === '') campos.nome = 'Informe o nome do produto.'

  const insumoId = entrada?.insumoId
  if (!Number.isInteger(insumoId) || insumoId <= 0) {
    campos.insumoId = 'Escolha o insumo do produto.'
  } else if (!insumoExiste(banco, insumoId)) {
    campos.insumoId = 'O insumo escolhido não existe.'
  }

  const peso = lerPositivo(entrada?.pesoGramas, 'Informe o peso da peça em gramas.')
  if (!peso.ok) campos.pesoGramas = peso.erro

  const horas = lerPositivo(entrada?.horas, 'Informe o tempo de impressão em horas.')
  if (!horas.ok) campos.horas = horas.erro

  const preco = valorPositivo(entrada?.preco)
  if (!preco.ok) campos.preco = preco.erro

  if (!peso.ok || !horas.ok || !preco.ok || Object.keys(campos).length > 0) {
    return { ok: false, erro: MENSAGEM_CAMPOS, campos }
  }

  return {
    ok: true,
    dados: {
      nome,
      insumoId,
      pesoGramas: peso.valor,
      horasImpressao: horas.valor,
      precoCentavos: preco.valorCentavos
    }
  }
}

function insumoExiste(banco: DatabaseSync, id: number): boolean {
  try {
    return banco.prepare('SELECT id FROM insumos WHERE id = ?').get(id) !== undefined
  } catch {
    return false
  }
}

/** Converte texto decimal e exige valor maior que zero. */
function lerPositivo(
  texto: unknown,
  mensagemVazio: string
): { ok: true; valor: number } | { ok: false; erro: string } {
  const resultado = paraNumero(typeof texto === 'string' ? texto : '')
  if (!resultado.ok) {
    return {
      ok: false,
      erro: resultado.erro === 'Informe um valor.' ? mensagemVazio : resultado.erro
    }
  }
  if (resultado.valor <= 0) return { ok: false, erro: mensagemVazio }
  return { ok: true, valor: resultado.valor }
}

function paraProduto(linha: LinhaProduto, configuracoes: ConfiguracoesCalculadora): Produto {
  const custo = calcularCustoProduto(
    custoPorGrama(linha.insumo_preco_centavos, linha.insumo_peso_total_gramas),
    linha.peso_gramas,
    linha.horas_impressao,
    configuracoes
  )
  const custoCentavos = custo?.custoTotalCentavos ?? 0

  return {
    id: linha.id,
    nome: linha.nome,
    insumoId: linha.insumo_id,
    insumoNome: linha.insumo_nome,
    pesoGramas: linha.peso_gramas,
    horasImpressao: linha.horas_impressao,
    precoCentavos: linha.preco_centavos,
    ativo: linha.ativo === 1,
    custoCentavos,
    lucroCentavos: linha.preco_centavos - custoCentavos,
    margemPercentual: margemDoProduto(linha.preco_centavos, custoCentavos),
    precoSugeridoCentavos: custo?.precoSugeridoCentavos ?? 0
  }
}
