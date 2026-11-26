import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ipcMain } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ERRO_INESPERADO, registrarHandler } from './registrar'

// O `electron` não existe no Vitest: o handler é capturado pelo mock e a pasta
// de dados do app é um diretório temporário, para conferir o log de erros.
const estado = vi.hoisted(() => ({ pasta: '' }))

vi.mock('electron', () => ({
  ipcMain: { handle: vi.fn() },
  app: { getPath: () => estado.pasta }
}))

type Handler = (evento: unknown, ...argumentos: unknown[]) => unknown

function ultimoHandler(): Handler {
  const chamadas = (ipcMain.handle as unknown as { mock: { calls: Array<[string, Handler]> } }).mock
    .calls
  const ultima = chamadas[chamadas.length - 1]
  if (!ultima) throw new Error('nenhum handler registrado')
  return ultima[1]
}

describe('registrarHandler', () => {
  beforeEach(() => {
    estado.pasta = mkdtempSync(join(tmpdir(), 'financeiro-ipc-'))
    vi.mocked(ipcMain.handle).mockClear()
  })

  afterEach(() => {
    rmSync(estado.pasta, { recursive: true, force: true })
  })

  it('devolve o resultado do handler quando dá tudo certo', () => {
    registrarHandler('teste:ok', (valor) => ({ ok: true, dados: valor }))

    expect(ultimoHandler()({}, 'resposta')).toEqual({ ok: true, dados: 'resposta' })
  })

  it('troca exceção inesperada por mensagem amigável e registra no log', () => {
    registrarHandler('teste:falha', () => {
      throw new Error('banco explodiu')
    })

    const resultado = ultimoHandler()({})

    expect(resultado).toEqual({ ok: false, erro: ERRO_INESPERADO })
    expect(ERRO_INESPERADO).toBe('Algo deu errado. Tente de novo.')

    const log = readFileSync(join(estado.pasta, 'logs', 'erro.log'), 'utf8')
    expect(log).toContain('teste:falha')
    expect(log).toContain('banco explodiu')
    expect(log).toMatch(/^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\]/m)
  })

  it('registra também valor lançado que não é Error', () => {
    registrarHandler('teste:texto', () => {
      throw 'falha estranha'
    })

    expect(ultimoHandler()({})).toEqual({ ok: false, erro: ERRO_INESPERADO })
    expect(readFileSync(join(estado.pasta, 'logs', 'erro.log'), 'utf8')).toContain('falha estranha')
  })
})
