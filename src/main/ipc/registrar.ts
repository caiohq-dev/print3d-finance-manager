// Registro central dos handlers IPC: valida o formato na camada de cada área,
// mas qualquer exceção inesperada é capturada aqui, registrada em
// `<userData>/logs/erro.log` e trocada por uma mensagem amigável.
import { app, ipcMain } from 'electron'
import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Resultado } from '../../shared/tipos'

export const ERRO_DADOS = 'Não foi possível entender os dados enviados. Tente de novo.'
export const ERRO_INESPERADO = 'Algo deu errado. Tente de novo.'

/**
 * Registra um canal `area:acao` com tratamento de erro central. A maioria dos
 * serviços é síncrona; os poucos handlers assíncronos (backup, diálogos) também
 * têm a rejeição capturada e viram a mesma mensagem amigável.
 */
export function registrarHandler<T>(
  canal: string,
  tratar: (...argumentos: unknown[]) => Resultado<T> | Promise<Resultado<T>>
): void {
  ipcMain.handle(canal, (_evento, ...argumentos: unknown[]) => {
    try {
      const resultado = tratar(...argumentos)
      if (ehPromessa(resultado)) {
        return resultado.catch((erro: unknown) => {
          registrarErro(canal, erro)
          return { ok: false, erro: ERRO_INESPERADO }
        })
      }
      return resultado
    } catch (erro) {
      registrarErro(canal, erro)
      return { ok: false, erro: ERRO_INESPERADO }
    }
  })
}

function ehPromessa<T>(
  valor: Resultado<T> | Promise<Resultado<T>>
): valor is Promise<Resultado<T>> {
  return typeof (valor as Promise<Resultado<T>>).then === 'function'
}

/** Acrescenta uma linha com data e hora locais ao log de erros. */
export function registrarErro(canal: string, erro: unknown): void {
  try {
    const pasta = join(app.getPath('userData'), 'logs')
    mkdirSync(pasta, { recursive: true })

    const detalhe =
      erro instanceof Error ? `${erro.name}: ${erro.message}\n${erro.stack ?? ''}` : String(erro)

    appendFileSync(join(pasta, 'erro.log'), `[${dataHoraLocal()}] ${canal}\n${detalhe}\n\n`, 'utf8')
  } catch {
    // Falha ao registrar não pode derrubar o app.
  }
}

function dataHoraLocal(): string {
  const agora = new Date()
  const dois = (numero: number): string => String(numero).padStart(2, '0')
  return (
    `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())} ` +
    `${dois(agora.getHours())}:${dois(agora.getMinutes())}:${dois(agora.getSeconds())}`
  )
}
