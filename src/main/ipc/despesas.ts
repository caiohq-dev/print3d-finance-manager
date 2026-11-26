// Handlers IPC de despesas: finos, validam o formato da entrada, chamam o
// serviço e devolvem `Resultado<T>`. O tratamento de erro é central.
import type { DatabaseSync } from 'node:sqlite'
import {
  ehEntradaDespesa,
  ehEntradaDespesaComId,
  ehFiltroDespesas,
  ehId
} from '../../shared/payload'
import type { Despesa, ListaDespesas, Resultado } from '../../shared/tipos'
import {
  atualizarDespesa,
  criarDespesa,
  excluirDespesa,
  listarDespesas,
  obterDespesa
} from '../servicos/despesas'
import { ERRO_DADOS, registrarHandler } from './registrar'

export function registrarIpcDespesas(banco: DatabaseSync): void {
  registrarHandler('despesas:listar', (filtro): Resultado<ListaDespesas> => {
    if (!ehFiltroDespesas(filtro)) return { ok: false, erro: ERRO_DADOS }
    return listarDespesas(banco, filtro)
  })

  registrarHandler('despesas:obter', (id): Resultado<Despesa> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return obterDespesa(banco, id)
  })

  registrarHandler('despesas:criar', (entrada): Resultado<Despesa> => {
    if (!ehEntradaDespesa(entrada)) return { ok: false, erro: ERRO_DADOS }
    return criarDespesa(banco, entrada)
  })

  registrarHandler('despesas:atualizar', (entrada): Resultado<Despesa> => {
    if (!ehEntradaDespesaComId(entrada)) return { ok: false, erro: ERRO_DADOS }
    return atualizarDespesa(banco, entrada)
  })

  registrarHandler('despesas:excluir', (id): Resultado<null> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return excluirDespesa(banco, id)
  })
}
