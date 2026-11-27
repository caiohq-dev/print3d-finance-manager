// Handlers IPC de dados: finos, abrem os diálogos no main (nunca no renderer),
// validam o formato da entrada e chamam o serviço. O caminho do arquivo de
// importação fica guardado aqui, para o renderer nunca mandar caminho nenhum.
import {
  app,
  BrowserWindow,
  dialog,
  shell,
  type OpenDialogOptions,
  type SaveDialogOptions
} from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import {
  ehEntradaExportacao,
  ehEntradaImportacao,
  ehOpcoesImportacao,
  ehTipoDados
} from '../../shared/payload'
import type {
  ArquivoGerado,
  BackupInfo,
  PreviaImportacao,
  Resultado,
  ResultadoImportacao,
  TipoDados
} from '../../shared/tipos'
import {
  fazerBackup,
  gerarCsvDespesas,
  gerarCsvVendas,
  gerarModelo,
  importarCsv,
  listarBackups,
  previsualizarImportacao as previsualizarArquivo
} from '../servicos/dados'
import { ERRO_DADOS, registrarHandler } from './registrar'

/** Último arquivo escolhido para importar (caminho nunca vem do renderer). */
let importacaoAtual: { caminho: string; tipo: TipoDados } | null = null

export function registrarIpcDados(banco: DatabaseSync): void {
  registrarHandler('dados:listarBackups', (): Resultado<BackupInfo[]> => {
    return listarBackups(pastaBackups())
  })

  registrarHandler('dados:fazerBackup', async (): Promise<Resultado<BackupInfo>> => {
    return fazerBackup(banco, pastaBackups())
  })

  registrarHandler('dados:abrirPastaBackups', async (): Promise<Resultado<null>> => {
    try {
      const pasta = pastaBackups()
      mkdirSync(pasta, { recursive: true })
      const erro = await shell.openPath(pasta)
      if (erro !== '') return { ok: false, erro: 'Não foi possível abrir a pasta de backups.' }
      return { ok: true, dados: null }
    } catch {
      return { ok: false, erro: 'Não foi possível abrir a pasta de backups.' }
    }
  })

  registrarHandler('dados:exportar', async (entrada): Promise<Resultado<ArquivoGerado | null>> => {
    if (!ehEntradaExportacao(entrada)) return { ok: false, erro: ERRO_DADOS }

    const gerado =
      entrada.tipo === 'vendas' ? gerarCsvVendas(banco, entrada) : gerarCsvDespesas(banco, entrada)
    if (!gerado.ok) return gerado

    const caminho = await escolherSalvar(`Exportar ${entrada.tipo}`, `${entrada.tipo}.csv`)
    if (caminho === null) return { ok: true, dados: null }

    try {
      writeFileSync(caminho, gerado.dados.texto, 'utf8')
    } catch {
      return { ok: false, erro: 'Não foi possível gravar o arquivo.' }
    }
    return { ok: true, dados: { caminho, linhas: gerado.dados.linhas } }
  })

  registrarHandler('dados:baixarModelo', async (tipo): Promise<Resultado<ArquivoGerado | null>> => {
    if (!ehTipoDados(tipo)) return { ok: false, erro: ERRO_DADOS }

    const caminho = await escolherSalvar(`Salvar modelo de ${tipo}`, `modelo-${tipo}.csv`)
    if (caminho === null) return { ok: true, dados: null }

    try {
      writeFileSync(caminho, gerarModelo(tipo), 'utf8')
    } catch {
      return { ok: false, erro: 'Não foi possível gravar o arquivo.' }
    }
    return { ok: true, dados: { caminho, linhas: 1 } }
  })

  registrarHandler(
    'dados:escolherImportacao',
    async (entrada): Promise<Resultado<PreviaImportacao | null>> => {
      if (!ehEntradaImportacao(entrada)) return { ok: false, erro: ERRO_DADOS }

      const caminho = await escolherAbrir()
      if (caminho === null) return { ok: true, dados: null }

      importacaoAtual = { caminho, tipo: entrada.tipo }
      return previsualizarArquivo(banco, caminho, entrada.tipo, entrada.criarCategorias)
    }
  )

  registrarHandler('dados:previsualizarImportacao', (opcoes): Resultado<PreviaImportacao> => {
    if (!ehOpcoesImportacao(opcoes)) return { ok: false, erro: ERRO_DADOS }
    if (importacaoAtual === null) return { ok: false, erro: 'Escolha um arquivo CSV primeiro.' }
    return previsualizarArquivo(
      banco,
      importacaoAtual.caminho,
      importacaoAtual.tipo,
      opcoes.criarCategorias
    )
  })

  registrarHandler(
    'dados:confirmarImportacao',
    async (opcoes): Promise<Resultado<ResultadoImportacao>> => {
      if (!ehOpcoesImportacao(opcoes)) return { ok: false, erro: ERRO_DADOS }
      if (importacaoAtual === null) return { ok: false, erro: 'Escolha um arquivo CSV primeiro.' }

      const { caminho, tipo } = importacaoAtual

      // Backup logo antes de gravar: se ele falhar, nada é importado.
      const backupFeito = await fazerBackup(banco, pastaBackups())
      if (!backupFeito.ok) {
        return {
          ok: false,
          erro: `Nada foi importado: não foi possível fazer o backup antes. ${backupFeito.erro}`
        }
      }

      const resultado = importarCsv(banco, caminho, tipo, opcoes.criarCategorias)
      if (resultado.ok) importacaoAtual = null
      return resultado
    }
  )
}

function pastaBackups(): string {
  return join(app.getPath('userData'), 'backups')
}

function janelaAtual(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null
}

/** Diálogo "Salvar como" com extensão `.csv` garantida. `null` = cancelado. */
async function escolherSalvar(titulo: string, nomePadrao: string): Promise<string | null> {
  const opcoes: SaveDialogOptions = {
    title: titulo,
    defaultPath: join(app.getPath('documents'), nomePadrao),
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  }

  const janela = janelaAtual()
  const escolha = janela
    ? await dialog.showSaveDialog(janela, opcoes)
    : await dialog.showSaveDialog(opcoes)
  if (escolha.canceled || escolha.filePath === '') return null

  return escolha.filePath.toLowerCase().endsWith('.csv')
    ? escolha.filePath
    : `${escolha.filePath}.csv`
}

/** Diálogo "Abrir" de um CSV. `null` = cancelado. */
async function escolherAbrir(): Promise<string | null> {
  const opcoes: OpenDialogOptions = {
    title: 'Escolher CSV',
    defaultPath: app.getPath('documents'),
    properties: ['openFile'],
    filters: [{ name: 'CSV', extensions: ['csv', 'txt'] }]
  }

  const janela = janelaAtual()
  const escolha = janela
    ? await dialog.showOpenDialog(janela, opcoes)
    : await dialog.showOpenDialog(opcoes)
  if (escolha.canceled || escolha.filePaths.length === 0) return null
  return escolha.filePaths[0]
}
