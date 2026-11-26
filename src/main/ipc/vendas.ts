// Handlers IPC de vendas: finos, validam o formato da entrada, chamam o
// serviço e devolvem `Resultado<T>`. O tratamento de erro é central.
import type { DatabaseSync } from 'node:sqlite'
import {
  ehEntradaVenda,
  ehEntradaVendaComId,
  ehFiltroVendas,
  ehId
} from '../../shared/payload'
import type { ListaVendas, Resultado, Venda } from '../../shared/tipos'
import {
  atualizarVenda,
  criarVenda,
  excluirVenda,
  listarCanais,
  listarVendas,
  obterVenda
} from '../servicos/vendas'
import { ERRO_DADOS, registrarHandler } from './registrar'

export function registrarIpcVendas(banco: DatabaseSync): void {
  registrarHandler('vendas:listar', (filtro): Resultado<ListaVendas> => {
    if (!ehFiltroVendas(filtro)) return { ok: false, erro: ERRO_DADOS }
    return listarVendas(banco, filtro)
  })

  registrarHandler('vendas:obter', (id): Resultado<Venda> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return obterVenda(banco, id)
  })

  registrarHandler('vendas:criar', (entrada): Resultado<Venda> => {
    if (!ehEntradaVenda(entrada)) return { ok: false, erro: ERRO_DADOS }
    return criarVenda(banco, entrada)
  })

  registrarHandler('vendas:atualizar', (entrada): Resultado<Venda> => {
    if (!ehEntradaVendaComId(entrada)) return { ok: false, erro: ERRO_DADOS }
    return atualizarVenda(banco, entrada)
  })

  registrarHandler('vendas:excluir', (id): Resultado<null> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return excluirVenda(banco, id)
  })

  registrarHandler('vendas:canais', (): Resultado<string[]> => listarCanais(banco))
}
