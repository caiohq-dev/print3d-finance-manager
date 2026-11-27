// Utilitários de CSV puros (sem Electron, sem DOM, sem Node): usados pelo main
// para gerar e ler os arquivos de exportação/importação. O formato é o que o
// Excel em português abre direto: `;` como separador, UTF-8 com BOM (o BOM é
// acrescentado na montagem do arquivo) e datas `dd/mm/aaaa`.
import { dataValida } from './datas'

/** Marca de ordem de bytes (UTF-8) que faz o Excel reconhecer os acentos. */
export const BOM = '\uFEFF'

export type Separador = ';' | ','

/** Um registro lido do CSV, com a linha física em que ele começa. */
export type RegistroCsv = {
  /** Linha física no arquivo (1 = primeira linha), para mensagens "linha N". */
  numero: number
  campos: string[]
}

/** Escapa um campo: usa aspas quando há separador, aspas ou quebra de linha. */
export function escaparCampo(valor: string, separador: Separador = ';'): string {
  if (valor.includes(separador) || /["\r\n]/.test(valor)) {
    return `"${valor.replace(/"/g, '""')}"`
  }
  return valor
}

/** Junta os campos de uma linha. O padrão `;` é o do Excel em português. */
export function juntarLinhaCsv(campos: string[], separador: Separador = ';'): string {
  return campos.map((campo) => escaparCampo(campo, separador)).join(separador)
}

/**
 * Detecta o separador pela primeira linha, contando `;` e `,` fora das aspas.
 * Empate (ou nenhum dos dois) fica com `;`, o padrão do Excel em português.
 */
export function detectarSeparador(texto: string): Separador {
  let dentroAspas = false
  let pontoEVirgula = 0
  let virgula = 0

  for (let i = 0; i < texto.length; i++) {
    const caractere = texto[i]

    if (caractere === '"') {
      if (dentroAspas && texto[i + 1] === '"') {
        i++
        continue
      }
      dentroAspas = !dentroAspas
      continue
    }
    if (dentroAspas) continue

    if (caractere === ';') pontoEVirgula++
    else if (caractere === ',') virgula++
    else if (caractere === '\n' || caractere === '\r') break
  }

  return pontoEVirgula >= virgula ? ';' : ','
}

/**
 * Lê o texto CSV em registros. Aceita separador, quebra de linha e aspas
 * duplicadas (`""`) dentro de campos entre aspas. CRLF e LF funcionam.
 */
export function analisarCsv(texto: string, separador: Separador = ';'): RegistroCsv[] {
  const registros: RegistroCsv[] = []
  let campos: string[] = []
  let campo = ''
  let dentroAspas = false
  let numeroLinha = 1
  let inicioRegistro = 1

  for (let i = 0; i < texto.length; i++) {
    const caractere = texto[i]

    if (dentroAspas) {
      if (caractere === '"') {
        if (texto[i + 1] === '"') {
          campo += '"'
          i++
        } else {
          dentroAspas = false
        }
      } else {
        if (caractere === '\n') numeroLinha++
        campo += caractere
      }
      continue
    }

    if (caractere === '"') {
      dentroAspas = true
      continue
    }

    if (caractere === separador) {
      campos.push(campo)
      campo = ''
      continue
    }

    if (caractere === '\r' || caractere === '\n') {
      if (caractere === '\r' && texto[i + 1] === '\n') i++
      campos.push(campo)
      registros.push({ numero: inicioRegistro, campos })
      campos = []
      campo = ''
      numeroLinha++
      inicioRegistro = numeroLinha
      continue
    }

    campo += caractere
  }

  // Último registro, quando o arquivo não termina em quebra de linha.
  if (campo !== '' || campos.length > 0) {
    campos.push(campo)
    registros.push({ numero: inicioRegistro, campos })
  }

  return registros
}

/** Nome de coluna sem BOM, espaços nas pontas, acentos nem maiúsculas. */
export function normalizarCabecalho(texto: string): string {
  return texto
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/**
 * Aceita `dd/mm/aaaa` (também `d/m/aaaa`, como o Excel às vezes exporta) e
 * `AAAA-MM-DD`. Devolve a data no formato do banco ou `null` se for inválida.
 */
export function dataDaPlanilha(texto: string): string | null {
  const limpo = texto.trim()
  if (dataValida(limpo)) return limpo

  const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(limpo)
  if (!partes) return null

  const [, dia, mes, ano] = partes
  const iso = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`
  return dataValida(iso) ? iso : null
}
