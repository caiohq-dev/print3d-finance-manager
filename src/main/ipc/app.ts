import { app } from 'electron'
import type { AppInfo, Resultado } from '../../shared/tipos'
import { caminhoBanco } from '../db/conexao'
import { registrarHandler } from './registrar'

// Handler fino: devolve as informações básicas e usa o erro central.
export function registrarIpcApp(): void {
  registrarHandler('app:info', (): Resultado<AppInfo> => {
    return {
      ok: true,
      dados: {
        versao: app.getVersion(),
        caminhoBanco: caminhoBanco()
      }
    }
  })
}
