import { BrowserWindow, Menu, app, session } from 'electron'
import { join } from 'node:path'
import { abrirConexao, fecharConexao } from './db/conexao'
import { prepararBanco } from './db/inicializar'
import { registrarIpcApp } from './ipc/app'
import { registrarIpcCategorias } from './ipc/categorias'
import { registrarIpcDados } from './ipc/dados'
import { registrarIpcDespesas } from './ipc/despesas'
import { registrarIpcInsumos } from './ipc/insumos'
import { registrarIpcProdutos } from './ipc/produtos'
import { registrarErro } from './ipc/registrar'
import { registrarIpcResumo } from './ipc/resumo'
import { registrarIpcVendas } from './ipc/vendas'
import {
  TAMANHO_MINIMO_JANELA,
  TAMANHO_PADRAO_JANELA,
  carregarEstadoJanela,
  salvarEstadoJanela
} from './janelaEstado'

const emDesenvolvimento = !app.isPackaged

// Nome exibido na janela e no instalador. A versão vem do package.json.
const NOME_APP = 'Financeiro 3D'

// Em desenvolvimento os dados ficam numa pasta separada (`-dev`) para nunca
// encostar nos dados reais. Precisa acontecer antes de qualquer uso do caminho.
if (emDesenvolvimento) {
  app.setPath('userData', `${app.getPath('userData')}-dev`)
}

// Uma instância só: uma segunda abertura apenas foca a primeira.
const podeRodar = app.requestSingleInstanceLock()
if (!podeRodar) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const janela = BrowserWindow.getAllWindows()[0]
    if (!janela) return
    if (janela.isMinimized()) janela.restore()
    janela.focus()
  })

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.impressao3d.financeiro')

    // Menu padrão do Electron só em desenvolvimento (devtools e recarregar).
    if (!emDesenvolvimento) Menu.setApplicationMenu(null)

    // Nenhuma permissão de navegador (câmera, microfone, notificações etc.):
    // o app é 100% local e não precisa de nada disso.
    session.defaultSession.setPermissionRequestHandler((_conteudo, _permissao, permitir) =>
      permitir(false)
    )
    session.defaultSession.setPermissionCheckHandler(() => false)

    // Banco: backup automático antes das migrations e só então a janela.
    const banco = abrirConexao()
    const preparacao = await prepararBanco(banco, join(app.getPath('userData'), 'backups'))
    if (preparacao.erroBackup) registrarErro('dados:backup-automatico', preparacao.erroBackup)

    registrarIpcApp()
    registrarIpcCategorias(banco)
    registrarIpcDespesas(banco)
    registrarIpcVendas(banco)
    registrarIpcResumo(banco)
    registrarIpcDados(banco)
    registrarIpcInsumos(banco)
    registrarIpcProdutos(banco)

    criarJanela()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela()
    })
  })

  app.on('will-quit', () => {
    fecharConexao()
  })
}

function criarJanela(): BrowserWindow {
  const estado = carregarEstadoJanela()
  const janela = new BrowserWindow({
    title: `${NOME_APP} ${app.getVersion()}`,
    ...TAMANHO_PADRAO_JANELA,
    ...(estado.width !== undefined && estado.height !== undefined
      ? { width: estado.width, height: estado.height }
      : {}),
    ...(estado.x !== undefined && estado.y !== undefined ? { x: estado.x, y: estado.y } : {}),
    ...TAMANHO_MINIMO_JANELA,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
      allowRunningInsecureContent: false
    }
  })

  // Mantém o título com nome e versão, mesmo com o <title> da página.
  janela.on('page-title-updated', (evento) => evento.preventDefault())

  if (estado.maximizado) janela.maximize()
  janela.on('ready-to-show', () => janela.show())
  janela.on('close', () => salvarEstadoJanela(janela))

  // Nada de janelas novas (nem links externos: o app é 100% offline).
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  // Nada de navegação para fora da página local nem de <webview>.
  janela.webContents.on('will-navigate', (evento) => evento.preventDefault())
  janela.webContents.on('will-attach-webview', (evento) => evento.preventDefault())

  // DevTools só em desenvolvimento.
  janela.webContents.on('before-input-event', (evento, entrada) => {
    if (emDesenvolvimento || entrada.type !== 'keyDown') return
    const tecla = entrada.key.toLowerCase()
    const devtools = entrada.key === 'F12' || (entrada.shift && entrada.control && tecla === 'i')
    const recarregar = (entrada.control || entrada.meta) && tecla === 'r'
    if (devtools || recarregar) evento.preventDefault()
  })
  janela.webContents.on('devtools-opened', () => {
    if (!emDesenvolvimento) janela.webContents.closeDevTools()
  })

  // HMR em desenvolvimento; arquivo local no app compilado.
  if (emDesenvolvimento && process.env.ELECTRON_RENDERER_URL) {
    janela.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    janela.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return janela
}
