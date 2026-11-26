// Lembra tamanho, posição e estado maximizado da janela entre sessões.
// Arquivo simples em `<userData>/janela.json`; nada de dependência nova.
import { app, screen, type BrowserWindow } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export type EstadoJanela = {
  width: number
  height: number
  x?: number
  y?: number
  maximizado: boolean
}

const LARGURA_PADRAO = 1024
const ALTURA_PADRAO = 700
const LARGURA_MINIMA = 720
const ALTURA_MINIMA = 500

/** Lê o estado salvo; arquivo ausente ou inválido vira `{}` (usa o padrão). */
export function carregarEstadoJanela(): Partial<EstadoJanela> {
  try {
    const bruto = JSON.parse(readFileSync(arquivo(), 'utf8')) as unknown
    if (typeof bruto !== 'object' || bruto === null) return {}

    const dados = bruto as Record<string, unknown>
    const larguraLida = inteiroPositivo(dados.width)
    const alturaLida = inteiroPositivo(dados.height)
    if (larguraLida === null || alturaLida === null) return {}

    const width = Math.max(larguraLida, LARGURA_MINIMA)
    const height = Math.max(alturaLida, ALTURA_MINIMA)
    const estado: Partial<EstadoJanela> = { width, height, maximizado: dados.maximizado === true }

    const x = inteiro(dados.x)
    const y = inteiro(dados.y)
    // Se a posição salva não aparece em nenhum monitor, deixa o sistema centralizar.
    if (x !== null && y !== null && visivelNaTela({ x, y, width, height })) {
      estado.x = x
      estado.y = y
    }
    return estado
  } catch {
    return {}
  }
}

/** Salva os limites normais (sem contar maximizado) e o estado da janela. */
export function salvarEstadoJanela(janela: BrowserWindow): void {
  try {
    const { x, y, width, height } = janela.getNormalBounds()
    const estado: EstadoJanela = { x, y, width, height, maximizado: janela.isMaximized() }
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(arquivo(), JSON.stringify(estado), 'utf8')
  } catch {
    // Não impedir o fechamento por causa do estado da janela.
  }
}

/** Tamanho inicial, usado quando não há estado salvo. */
export const TAMANHO_PADRAO_JANELA = { width: LARGURA_PADRAO, height: ALTURA_PADRAO }

/** Tamanho mínimo aceito pela janela. */
export const TAMANHO_MINIMO_JANELA = { minWidth: LARGURA_MINIMA, minHeight: ALTURA_MINIMA }

function arquivo(): string {
  return join(app.getPath('userData'), 'janela.json')
}

function visivelNaTela(bounds: { x: number; y: number; width: number; height: number }): boolean {
  return screen.getAllDisplays().some(({ workArea }) => {
    const largura =
      Math.min(bounds.x + bounds.width, workArea.x + workArea.width) -
      Math.max(bounds.x, workArea.x)
    const altura =
      Math.min(bounds.y + bounds.height, workArea.y + workArea.height) -
      Math.max(bounds.y, workArea.y)
    return largura >= 80 && altura >= 80
  })
}

function inteiro(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.round(valor) : null
}

function inteiroPositivo(valor: unknown): number | null {
  const numero = inteiro(valor)
  return numero !== null && numero > 0 ? numero : null
}
