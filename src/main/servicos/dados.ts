// Serviço de dados: backup do banco, exportação CSV e importação CSV.
// Recebe a conexão e a pasta de backups como parâmetros para poder ser testado
// com banco `:memory:` e pasta temporária. Não importa `electron`.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs'
import { basename, join } from 'node:path'
import { backup, type DatabaseSync } from 'node:sqlite'
import { TextDecoder } from 'node:util'
import {
  analisarCsv,
  BOM,
  dataDaPlanilha,
  detectarSeparador,
  juntarLinhaCsv,
  normalizarCabecalho,
  type RegistroCsv
} from '../../shared/csv'
import { dataBR, dataValida } from '../../shared/datas'
import { centavosParaCampo, paraCentavos } from '../../shared/dinheiro'
import type {
  BackupInfo,
  LinhaPreviaImportacao,
  PeriodoExportacao,
  PreviaImportacao,
  Resultado,
  ResultadoImportacao,
  TipoDados
} from '../../shared/tipos'
import { taxasOpcionais } from '../../shared/validacao'

// ---------- Backup ----------

/** Quantos backups são mantidos; os mais antigos são removidos. */
export const LIMITE_BACKUPS = 30

const PADRAO_BACKUP = /^financeiro-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})\.db$/

const MENSAGEM_BACKUP = 'Não foi possível fazer o backup.'
const MENSAGEM_LISTAR_BACKUPS = 'Não foi possível listar os backups.'

/**
 * Cria um backup do banco aberto em `pasta/financeiro-AAAAMMDD-HHMMSS.db`
 * usando a função `backup` do `node:sqlite` (cópia consistente com o app
 * aberto). Depois de criar, remove os backups além dos 30 mais recentes.
 */
export async function fazerBackup(
  banco: DatabaseSync,
  pasta: string,
  agora: Date = new Date()
): Promise<Resultado<BackupInfo>> {
  try {
    mkdirSync(pasta, { recursive: true })

    const nome = `financeiro-${carimbo(agora)}.db`
    const caminho = join(pasta, nome)
    if (existsSync(caminho)) {
      return { ok: false, erro: 'Já existe um backup com esse nome. Tente de novo em instantes.' }
    }

    await backup(banco, caminho)

    const info = infoDoArquivo(nome)
    if (info === null) return { ok: false, erro: MENSAGEM_BACKUP }

    rotacionarBackups(pasta)
    return { ok: true, dados: { ...info, tamanhoBytes: statSync(caminho).size } }
  } catch {
    return { ok: false, erro: MENSAGEM_BACKUP }
  }
}

/**
 * Backup automático: cria um por dia, se ainda não existir um com a data de
 * `agora`. Devolve `dados: null` quando o backup do dia já estava lá.
 */
export async function backupAutomatico(
  banco: DatabaseSync,
  pasta: string,
  agora: Date = new Date()
): Promise<Resultado<BackupInfo | null>> {
  const backups = listarBackups(pasta)
  if (!backups.ok) return backups

  const dia = carimbo(agora).slice(0, 8)
  const jaExiste = backups.dados.some((item) => item.nome.startsWith(`financeiro-${dia}-`))
  if (jaExiste) return { ok: true, dados: null }

  return fazerBackup(banco, pasta, agora)
}

/** Lista os backups do mais novo para o mais antigo. Pasta ausente = lista vazia. */
export function listarBackups(pasta: string): Resultado<BackupInfo[]> {
  try {
    if (!existsSync(pasta)) return { ok: true, dados: [] }

    const backups: BackupInfo[] = []
    for (const item of readdirSync(pasta, { withFileTypes: true })) {
      if (!item.isFile()) continue
      const info = infoDoArquivo(item.name)
      if (info === null) continue

      let tamanhoBytes = 0
      try {
        tamanhoBytes = statSync(join(pasta, item.name)).size
      } catch {
        // Arquivo sumiu no meio da leitura: simplesmente não lista.
        continue
      }
      backups.push({ ...info, tamanhoBytes })
    }

    // O nome tem data e hora em ordem lexicográfica, então basta ordenar por ele.
    backups.sort((a, b) => b.nome.localeCompare(a.nome))
    return { ok: true, dados: backups }
  } catch {
    return { ok: false, erro: MENSAGEM_LISTAR_BACKUPS }
  }
}

/** Remove os backups além dos `manter` mais recentes. Devolve os nomes removidos. */
export function rotacionarBackups(pasta: string, manter = LIMITE_BACKUPS): string[] {
  const backups = listarBackups(pasta)
  if (!backups.ok) return []

  const removidos: string[] = []
  for (const backup of backups.dados.slice(manter)) {
    try {
      unlinkSync(join(pasta, backup.nome))
      removidos.push(backup.nome)
    } catch {
      // Falha ao apagar um backup antigo não pode atrapalhar o uso do app.
    }
  }
  return removidos
}

/** `2026-11-26 10:05:09` → `20261126-100509`. */
function carimbo(data: Date): string {
  const dois = (numero: number): string => String(numero).padStart(2, '0')
  return (
    `${data.getFullYear()}${dois(data.getMonth() + 1)}${dois(data.getDate())}-` +
    `${dois(data.getHours())}${dois(data.getMinutes())}${dois(data.getSeconds())}`
  )
}

/** Nome no padrão `financeiro-AAAAMMDD-HHMMSS.db` → dados de exibição. */
function infoDoArquivo(nome: string): { nome: string; criadoEm: string } | null {
  const partes = PADRAO_BACKUP.exec(nome)
  if (!partes) return null
  return {
    nome,
    criadoEm: `${partes[1]}-${partes[2]}-${partes[3]} ` + `${partes[4]}:${partes[5]}:${partes[6]}`
  }
}

// ---------- Exportação CSV ----------

const COLUNAS_VENDAS = ['data', 'cliente', 'descricao', 'canal', 'valor', 'taxas', 'observacao']
const COLUNAS_DESPESAS = ['data', 'categoria', 'descricao', 'fornecedor', 'valor', 'observacao']

const OBRIGATORIAS: Record<TipoDados, string[]> = {
  vendas: ['data', 'descricao', 'valor'],
  despesas: ['data', 'categoria', 'descricao', 'valor']
}

type CsvGerado = { texto: string; linhas: number }

/** Vendas em CSV (BOM, `;`, datas `dd/mm/aaaa`, valores `1234,56`). */
export function gerarCsvVendas(
  banco: DatabaseSync,
  periodo: PeriodoExportacao
): Resultado<CsvGerado> {
  const intervalo = montarIntervalo(periodo)
  if (!intervalo.ok) return intervalo

  try {
    const linhas = banco
      .prepare(
        `SELECT data, cliente, descricao, canal, valor_centavos, taxas_centavos, observacao
         FROM vendas${intervalo.where}
         ORDER BY data ASC, id ASC`
      )
      .all(...intervalo.parametros) as unknown as LinhaCsvVenda[]

    const registros: string[][] = [[...COLUNAS_VENDAS]]
    for (const linha of linhas) {
      registros.push([
        dataBR(linha.data),
        linha.cliente ?? '',
        linha.descricao,
        linha.canal ?? '',
        centavosParaCampo(linha.valor_centavos),
        centavosParaCampo(linha.taxas_centavos),
        linha.observacao ?? ''
      ])
    }

    return { ok: true, dados: { texto: montarTexto(registros), linhas: linhas.length } }
  } catch {
    return { ok: false, erro: 'Não foi possível gerar o arquivo de vendas.' }
  }
}

/** Despesas em CSV, com o nome da categoria. */
export function gerarCsvDespesas(
  banco: DatabaseSync,
  periodo: PeriodoExportacao
): Resultado<CsvGerado> {
  const intervalo = montarIntervalo(periodo, 'd.')
  if (!intervalo.ok) return intervalo

  try {
    const linhas = banco
      .prepare(
        `SELECT d.data, c.nome AS categoria, d.descricao, d.fornecedor,
                d.valor_centavos, d.observacao
         FROM despesas d
         JOIN categorias c ON c.id = d.categoria_id${intervalo.where}
         ORDER BY d.data ASC, d.id ASC`
      )
      .all(...intervalo.parametros) as unknown as LinhaCsvDespesa[]

    const registros: string[][] = [[...COLUNAS_DESPESAS]]
    for (const linha of linhas) {
      registros.push([
        dataBR(linha.data),
        linha.categoria,
        linha.descricao,
        linha.fornecedor ?? '',
        centavosParaCampo(linha.valor_centavos),
        linha.observacao ?? ''
      ])
    }

    return { ok: true, dados: { texto: montarTexto(registros), linhas: linhas.length } }
  } catch {
    return { ok: false, erro: 'Não foi possível gerar o arquivo de despesas.' }
  }
}

/** Modelo CSV com cabeçalho e uma linha de exemplo. */
export function gerarModelo(tipo: TipoDados): string {
  if (tipo === 'vendas') {
    return montarTexto([
      [...COLUNAS_VENDAS],
      [
        '06/11/2026',
        'Maria',
        'Suporte de headset, PLA preto',
        'Shopee',
        '150,00',
        '12,50',
        'Cliente novo'
      ]
    ])
  }

  return montarTexto([
    [...COLUNAS_DESPESAS],
    [
      '06/11/2026',
      'Filamento / Resina',
      'PLA preto 1 kg',
      'Loja do Filamento',
      '120,00',
      'Compra do mês'
    ]
  ])
}

type LinhaCsvVenda = {
  data: string
  cliente: string | null
  descricao: string
  canal: string | null
  valor_centavos: number
  taxas_centavos: number
  observacao: string | null
}

type LinhaCsvDespesa = {
  data: string
  categoria: string
  descricao: string
  fornecedor: string | null
  valor_centavos: number
  observacao: string | null
}

type Intervalo = { ok: true; where: string; parametros: string[] } | { ok: false; erro: string }

/** Valida `de`/`ate` (opcionais) e monta o `WHERE` do intervalo, inclusivo. */
function montarIntervalo(periodo: PeriodoExportacao, prefixo = ''): Intervalo {
  const de = typeof periodo?.de === 'string' ? periodo.de.trim() : ''
  const ate = typeof periodo?.ate === 'string' ? periodo.ate.trim() : ''

  if (de !== '' && !dataValida(de)) return { ok: false, erro: 'A data inicial é inválida.' }
  if (ate !== '' && !dataValida(ate)) return { ok: false, erro: 'A data final é inválida.' }
  if (de !== '' && ate !== '' && de > ate) {
    return { ok: false, erro: 'A data inicial não pode ser depois da data final.' }
  }

  const condicoes: string[] = []
  const parametros: string[] = []
  if (de !== '') {
    condicoes.push(`${prefixo}data >= ?`)
    parametros.push(de)
  }
  if (ate !== '') {
    condicoes.push(`${prefixo}data <= ?`)
    parametros.push(ate)
  }

  return {
    ok: true,
    where: condicoes.length > 0 ? ` WHERE ${condicoes.join(' AND ')}` : '',
    parametros
  }
}

/** BOM + linhas separadas por CRLF (o que o Excel espera). */
function montarTexto(registros: string[][]): string {
  return `${BOM}${registros.map((campos) => juntarLinhaCsv(campos)).join('\r\n')}\r\n`
}

// ---------- Importação CSV ----------

type LinhaVendaImportada = {
  tipo: 'vendas'
  data: string
  cliente: string | null
  descricao: string
  canal: string | null
  valorCentavos: number
  taxasCentavos: number
  observacao: string | null
}

type LinhaDespesaImportada = {
  tipo: 'despesas'
  data: string
  categoriaNome: string
  descricao: string
  fornecedor: string | null
  valorCentavos: number
  observacao: string | null
}

type LinhaImportada = LinhaVendaImportada | LinhaDespesaImportada

type Analise = {
  linhas: LinhaImportada[]
  erros: string[]
  previa: LinhaPreviaImportacao[]
  totalLinhas: number
  totalValorCentavos: number
  duplicatas: number
}

type ResultadoLinha = { linha?: LinhaImportada; erros: string[] }

/**
 * Lê e valida o arquivo inteiro, sem gravar nada. É usada tanto pela
 * pré-visualização quanto pela confirmação (que relê o mesmo arquivo).
 */
function analisarArquivo(
  banco: DatabaseSync,
  caminho: string,
  tipo: TipoDados,
  criarCategorias: boolean
): Resultado<Analise> {
  let texto: string
  try {
    texto = decodificar(readFileSync(caminho))
  } catch {
    return { ok: false, erro: 'Não foi possível ler o arquivo escolhido.' }
  }

  const semBom = texto.replace(/^\uFEFF/, '')
  if (semBom.trim() === '') return { ok: false, erro: 'O arquivo está vazio.' }

  const registros = analisarCsv(semBom, detectarSeparador(semBom))
  if (registros.length === 0) return { ok: false, erro: 'O arquivo está vazio.' }

  const colunas = mapearColunas(registros[0].campos, tipo)
  if (!colunas.ok) return colunas

  const categorias = tipo === 'despesas' ? carregarCategorias(banco) : new Map<string, number>()
  const consultaDuplicata = banco.prepare(
    `SELECT 1 FROM ${tipo === 'vendas' ? 'vendas' : 'despesas'}
     WHERE data = ? AND TRIM(descricao) = ? COLLATE NOCASE AND valor_centavos = ?
     LIMIT 1`
  )

  const linhas: LinhaImportada[] = []
  const erros: string[] = []
  const previa: LinhaPreviaImportacao[] = []
  let totalLinhas = 0
  let totalValorCentavos = 0
  let duplicatas = 0

  for (const registro of registros.slice(1)) {
    if (registro.campos.every((campo) => campo.trim() === '')) continue
    totalLinhas++

    const resultado =
      tipo === 'vendas'
        ? validarLinhaVenda(registro, colunas.dados)
        : validarLinhaDespesa(registro, colunas.dados, categorias, criarCategorias)

    erros.push(...resultado.erros)
    if (resultado.linha === undefined) continue

    const linha = resultado.linha
    linhas.push(linha)
    totalValorCentavos += linha.valorCentavos
    if (previa.length < 5) previa.push(paraPrevia(linha, registro.numero))

    const duplicada = consultaDuplicata.get(linha.data, linha.descricao, linha.valorCentavos)
    if (duplicada !== undefined) duplicatas++
  }

  return {
    ok: true,
    dados: { linhas, erros, previa, totalLinhas, totalValorCentavos, duplicatas }
  }
}

/** Pré-visualização: lê o arquivo, valida e devolve tudo o que a tela mostra. */
export function previsualizarImportacao(
  banco: DatabaseSync,
  caminho: string,
  tipo: TipoDados,
  criarCategorias: boolean
): Resultado<PreviaImportacao> {
  const analise = analisarArquivo(banco, caminho, tipo, criarCategorias)
  if (!analise.ok) return analise

  return {
    ok: true,
    dados: {
      tipo,
      nomeArquivo: basename(caminho),
      totalLinhas: analise.dados.totalLinhas,
      totalValorCentavos: analise.dados.totalValorCentavos,
      previa: analise.dados.previa,
      erros: analise.dados.erros,
      duplicatas: analise.dados.duplicatas
    }
  }
}

/**
 * Relê o arquivo, valida de novo e grava tudo em uma única transação.
 * Qualquer erro de linha impede a gravação do arquivo inteiro.
 */
export function importarCsv(
  banco: DatabaseSync,
  caminho: string,
  tipo: TipoDados,
  criarCategorias: boolean
): Resultado<ResultadoImportacao> {
  const analise = analisarArquivo(banco, caminho, tipo, criarCategorias)
  if (!analise.ok) return analise

  const { linhas, erros } = analise.dados
  if (erros.length > 0) {
    const restantes = erros.length - 1
    return {
      ok: false,
      erro:
        `Nada foi importado. ${erros[0]}` + (restantes > 0 ? ` (e mais ${restantes} erro(s))` : '')
    }
  }
  if (linhas.length === 0) return { ok: false, erro: 'O arquivo não tem linhas para importar.' }

  try {
    banco.exec('BEGIN')
    try {
      const categorias = carregarCategorias(banco)
      const inserirVenda = banco.prepare(
        `INSERT INTO vendas (data, cliente, descricao, canal, valor_centavos, taxas_centavos, observacao)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      const inserirDespesa = banco.prepare(
        `INSERT INTO despesas (data, categoria_id, descricao, fornecedor, valor_centavos, observacao)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      const inserirCategoria = banco.prepare(
        'INSERT INTO categorias (nome, conta_no_lucro) VALUES (?, 1)'
      )

      let categoriasCriadas = 0
      for (const linha of linhas) {
        if (linha.tipo === 'vendas') {
          inserirVenda.run(
            linha.data,
            linha.cliente,
            linha.descricao,
            linha.canal,
            linha.valorCentavos,
            linha.taxasCentavos,
            linha.observacao
          )
          continue
        }

        let categoriaId = categorias.get(chaveNome(linha.categoriaNome))
        if (categoriaId === undefined) {
          if (!criarCategorias) throw new Error('categoria não cadastrada')
          const criada = inserirCategoria.run(linha.categoriaNome)
          categoriaId = Number(criada.lastInsertRowid)
          categorias.set(chaveNome(linha.categoriaNome), categoriaId)
          categoriasCriadas++
        }

        inserirDespesa.run(
          linha.data,
          categoriaId,
          linha.descricao,
          linha.fornecedor,
          linha.valorCentavos,
          linha.observacao
        )
      }

      banco.exec('COMMIT')
      return { ok: true, dados: { gravadas: linhas.length, categoriasCriadas } }
    } catch (erro) {
      banco.exec('ROLLBACK')
      throw erro
    }
  } catch {
    return { ok: false, erro: 'Nada foi importado. Não foi possível gravar os dados.' }
  }
}

type Colunas = Map<string, number>

function mapearColunas(
  campos: string[],
  tipo: TipoDados
): { ok: true; dados: Colunas } | { ok: false; erro: string } {
  const mapa: Colunas = new Map()
  campos.forEach((campo, indice) => {
    const nome = normalizarCabecalho(campo)
    if (nome !== '' && !mapa.has(nome)) mapa.set(nome, indice)
  })

  const faltando = OBRIGATORIAS[tipo].filter((nome) => !mapa.has(nome))
  if (faltando.length > 0) {
    return { ok: false, erro: `O arquivo precisa ter as colunas: ${faltando.join(', ')}.` }
  }
  return { ok: true, dados: mapa }
}

function campoDe(registro: RegistroCsv, colunas: Colunas, nome: string): string {
  const indice = colunas.get(nome)
  if (indice === undefined) return ''
  return (registro.campos[indice] ?? '').trim()
}

function validarLinhaVenda(registro: RegistroCsv, colunas: Colunas): ResultadoLinha {
  const erros: string[] = []
  const inicio = `linha ${registro.numero}: `

  const dataTexto = campoDe(registro, colunas, 'data')
  const data = dataDaPlanilha(dataTexto)
  if (data === null) {
    erros.push(`${inicio}data inválida ("${dataTexto}"). Use dd/mm/aaaa ou AAAA-MM-DD.`)
  }

  const descricao = campoDe(registro, colunas, 'descricao')
  if (descricao === '') erros.push(`${inicio}informe a descrição.`)

  const valorTexto = campoDe(registro, colunas, 'valor')
  const valor = paraCentavos(valorTexto)
  if (!valor.ok) erros.push(`${inicio}${valor.erro}`)
  else if (valor.valor <= 0) erros.push(`${inicio}informe um valor maior que zero.`)

  const taxas = taxasOpcionais(valorTexto, campoDe(registro, colunas, 'taxas'))
  if (!taxas.ok) erros.push(`${inicio}${taxas.erro}`)

  if (erros.length > 0 || data === null || !valor.ok || !taxas.ok) return { erros }

  return {
    erros,
    linha: {
      tipo: 'vendas',
      data,
      cliente: textoOpcional(campoDe(registro, colunas, 'cliente')),
      descricao,
      canal: textoOpcional(campoDe(registro, colunas, 'canal')),
      valorCentavos: valor.valor,
      taxasCentavos: taxas.valorCentavos,
      observacao: textoOpcional(campoDe(registro, colunas, 'observacao'))
    }
  }
}

function validarLinhaDespesa(
  registro: RegistroCsv,
  colunas: Colunas,
  categorias: Map<string, number>,
  criarCategorias: boolean
): ResultadoLinha {
  const erros: string[] = []
  const inicio = `linha ${registro.numero}: `

  const dataTexto = campoDe(registro, colunas, 'data')
  const data = dataDaPlanilha(dataTexto)
  if (data === null) {
    erros.push(`${inicio}data inválida ("${dataTexto}"). Use dd/mm/aaaa ou AAAA-MM-DD.`)
  }

  const descricao = campoDe(registro, colunas, 'descricao')
  if (descricao === '') erros.push(`${inicio}informe a descrição.`)

  const valorTexto = campoDe(registro, colunas, 'valor')
  const valor = paraCentavos(valorTexto)
  if (!valor.ok) erros.push(`${inicio}${valor.erro}`)
  else if (valor.valor <= 0) erros.push(`${inicio}informe um valor maior que zero.`)

  const categoriaNome = campoDe(registro, colunas, 'categoria')
  if (categoriaNome === '') {
    erros.push(`${inicio}informe a categoria.`)
  } else if (!criarCategorias && !categorias.has(chaveNome(categoriaNome))) {
    erros.push(
      `${inicio}a categoria "${categoriaNome}" não existe. ` +
        'Cadastre-a antes ou marque "Criar categorias que não existem".'
    )
  }

  if (erros.length > 0 || data === null || !valor.ok) return { erros }

  return {
    erros,
    linha: {
      tipo: 'despesas',
      data,
      categoriaNome,
      descricao,
      fornecedor: textoOpcional(campoDe(registro, colunas, 'fornecedor')),
      valorCentavos: valor.valor,
      observacao: textoOpcional(campoDe(registro, colunas, 'observacao'))
    }
  }
}

function paraPrevia(linha: LinhaImportada, numero: number): LinhaPreviaImportacao {
  const detalhe =
    linha.tipo === 'vendas' ? [linha.cliente, linha.canal] : [linha.categoriaNome, linha.fornecedor]

  return {
    linha: numero,
    data: dataBR(linha.data),
    descricao: linha.descricao,
    detalhe: detalhe.filter((texto): texto is string => texto !== null).join(' · ') || '—',
    valorCentavos: linha.valorCentavos
  }
}

function carregarCategorias(banco: DatabaseSync): Map<string, number> {
  const mapa = new Map<string, number>()
  const linhas = banco.prepare('SELECT id, nome FROM categorias').all() as unknown as {
    id: number
    nome: string
  }[]
  for (const linha of linhas) mapa.set(chaveNome(linha.nome), linha.id)
  return mapa
}

/** Mesma regra do app: sem diferenciar maiúsculas/minúsculas e sem espaços nas pontas. */
function chaveNome(nome: string): string {
  return nome.trim().toLowerCase()
}

function textoOpcional(texto: string): string | null {
  const limpo = texto.trim()
  return limpo === '' ? null : limpo
}

/** UTF-8 estrito; se não for UTF-8 válido, cai para windows-1252 (Excel antigo). */
function decodificar(conteudo: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(conteudo)
  } catch {
    return new TextDecoder('windows-1252').decode(conteudo)
  }
}
