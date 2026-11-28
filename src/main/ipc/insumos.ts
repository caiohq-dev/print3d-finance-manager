// Handlers IPC de insumos e das configurações da calculadora: finos, validam
// o formato da entrada e chamam o serviço. O tratamento de erro é central.
import type { DatabaseSync } from 'node:sqlite'
import {
  ehConfiguracoesCalculadora,
  ehEntradaAtivoInsumo,
  ehEntradaInsumo,
  ehEntradaInsumoComId,
  ehId
} from '../../shared/payload'
import type { ConfiguracoesCalculadora, Insumo, Resultado } from '../../shared/tipos'
import { obterConfiguracoes, salvarConfiguracoes } from '../servicos/configuracoes'
import {
  atualizarInsumo,
  criarInsumo,
  definirAtivoInsumo,
  excluirInsumo,
  listarInsumos,
  listarInsumosAtivos,
  obterInsumo
} from '../servicos/insumos'
import { ERRO_DADOS, registrarHandler } from './registrar'

export function registrarIpcInsumos(banco: DatabaseSync): void {
  registrarHandler('insumos:listar', (): Resultado<Insumo[]> => listarInsumos(banco))

  registrarHandler('insumos:listarAtivos', (): Resultado<Insumo[]> => listarInsumosAtivos(banco))

  registrarHandler('insumos:obter', (id): Resultado<Insumo> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return obterInsumo(banco, id)
  })

  registrarHandler('insumos:criar', (entrada): Resultado<Insumo> => {
    if (!ehEntradaInsumo(entrada)) return { ok: false, erro: ERRO_DADOS }
    return criarInsumo(banco, entrada)
  })

  registrarHandler('insumos:atualizar', (entrada): Resultado<Insumo> => {
    if (!ehEntradaInsumoComId(entrada)) return { ok: false, erro: ERRO_DADOS }
    return atualizarInsumo(banco, entrada)
  })

  registrarHandler('insumos:definirAtivo', (entrada): Resultado<Insumo> => {
    if (!ehEntradaAtivoInsumo(entrada)) return { ok: false, erro: ERRO_DADOS }
    return definirAtivoInsumo(banco, entrada.id, entrada.ativo)
  })

  registrarHandler('insumos:excluir', (id): Resultado<null> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return excluirInsumo(banco, id)
  })

  registrarHandler('calculadora:obterConfiguracoes', (): Resultado<ConfiguracoesCalculadora> =>
    obterConfiguracoes(banco)
  )

  registrarHandler(
    'calculadora:salvarConfiguracoes',
    (entrada): Resultado<ConfiguracoesCalculadora> => {
      if (!ehConfiguracoesCalculadora(entrada)) return { ok: false, erro: ERRO_DADOS }
      return salvarConfiguracoes(banco, entrada)
    }
  )
}
