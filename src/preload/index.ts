import { contextBridge, ipcRenderer } from 'electron'
import type { Api, AppInfo, Resultado } from '../shared/tipos'

// O renderer fala com o main só por aqui: sem ipcRenderer, fs ou require.
const api: Api = {
  app: {
    info: (): Promise<Resultado<AppInfo>> => ipcRenderer.invoke('app:info')
  },
  categorias: {
    listar: () => ipcRenderer.invoke('categorias:listar'),
    obter: (id: number) => ipcRenderer.invoke('categorias:obter', id),
    criar: (entrada) => ipcRenderer.invoke('categorias:criar', entrada),
    atualizar: (entrada) => ipcRenderer.invoke('categorias:atualizar', entrada),
    definirAtiva: (entrada) => ipcRenderer.invoke('categorias:definirAtiva', entrada),
    excluir: (id: number) => ipcRenderer.invoke('categorias:excluir', id)
  },
  despesas: {
    listar: (filtro) => ipcRenderer.invoke('despesas:listar', filtro),
    obter: (id: number) => ipcRenderer.invoke('despesas:obter', id),
    criar: (entrada) => ipcRenderer.invoke('despesas:criar', entrada),
    atualizar: (entrada) => ipcRenderer.invoke('despesas:atualizar', entrada),
    excluir: (id: number) => ipcRenderer.invoke('despesas:excluir', id)
  },
  vendas: {
    listar: (filtro) => ipcRenderer.invoke('vendas:listar', filtro),
    obter: (id: number) => ipcRenderer.invoke('vendas:obter', id),
    criar: (entrada) => ipcRenderer.invoke('vendas:criar', entrada),
    atualizar: (entrada) => ipcRenderer.invoke('vendas:atualizar', entrada),
    excluir: (id: number) => ipcRenderer.invoke('vendas:excluir', id),
    canais: () => ipcRenderer.invoke('vendas:canais')
  },
  resumo: {
    obter: (mes: string) => ipcRenderer.invoke('resumo:obter', mes)
  },
  dados: {
    listarBackups: () => ipcRenderer.invoke('dados:listarBackups'),
    fazerBackup: () => ipcRenderer.invoke('dados:fazerBackup'),
    abrirPastaBackups: () => ipcRenderer.invoke('dados:abrirPastaBackups'),
    exportar: (entrada) => ipcRenderer.invoke('dados:exportar', entrada),
    baixarModelo: (tipo) => ipcRenderer.invoke('dados:baixarModelo', tipo),
    escolherImportacao: (entrada) => ipcRenderer.invoke('dados:escolherImportacao', entrada),
    previsualizarImportacao: (entrada) =>
      ipcRenderer.invoke('dados:previsualizarImportacao', entrada),
    confirmarImportacao: (entrada) => ipcRenderer.invoke('dados:confirmarImportacao', entrada)
  },
  insumos: {
    listar: () => ipcRenderer.invoke('insumos:listar'),
    listarAtivos: () => ipcRenderer.invoke('insumos:listarAtivos'),
    obter: (id: number) => ipcRenderer.invoke('insumos:obter', id),
    criar: (entrada) => ipcRenderer.invoke('insumos:criar', entrada),
    atualizar: (entrada) => ipcRenderer.invoke('insumos:atualizar', entrada),
    definirAtivo: (entrada) => ipcRenderer.invoke('insumos:definirAtivo', entrada),
    excluir: (id: number) => ipcRenderer.invoke('insumos:excluir', id)
  },
  produtos: {
    listar: () => ipcRenderer.invoke('produtos:listar'),
    listarAtivos: () => ipcRenderer.invoke('produtos:listarAtivos'),
    obter: (id: number) => ipcRenderer.invoke('produtos:obter', id),
    criar: (entrada) => ipcRenderer.invoke('produtos:criar', entrada),
    atualizar: (entrada) => ipcRenderer.invoke('produtos:atualizar', entrada),
    definirAtivo: (entrada) => ipcRenderer.invoke('produtos:definirAtivo', entrada),
    excluir: (id: number) => ipcRenderer.invoke('produtos:excluir', id)
  },
  calculadora: {
    obterConfiguracoes: () => ipcRenderer.invoke('calculadora:obterConfiguracoes'),
    salvarConfiguracoes: (entrada) => ipcRenderer.invoke('calculadora:salvarConfiguracoes', entrada)
  }
}

if (!process.contextIsolated) {
  // O app sempre cria a janela com contextIsolation: true; se isso mudar,
  // é erro de programação e nada deve ser exposto.
  throw new Error('contextIsolation está desabilitado — API não exposta ao renderer.')
}

contextBridge.exposeInMainWorld('api', api)
