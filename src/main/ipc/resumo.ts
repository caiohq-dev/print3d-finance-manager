// Handler IPC do resumo mensal: fino, valida a entrada, chama o serviço e
// devolve `Resultado<T>`. O tratamento de erro é central.
import type { DatabaseSync } from 'node:sqlite'
import { ehTexto } from '../../shared/payload'
import type { ResumoMensal, Resultado } from '../../shared/tipos'
import { obterResumo } from '../servicos/resumo'
import { ERRO_DADOS, registrarHandler } from './registrar'

export function registrarIpcResumo(banco: DatabaseSync): void {
  registrarHandler('resumo:obter', (mes): Resultado<ResumoMensal> => {
    if (!ehTexto(mes)) return { ok: false, erro: ERRO_DADOS }
    return obterResumo(banco, mes)
  })
}
