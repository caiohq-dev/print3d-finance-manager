// Handlers IPC de produtos: finos, validam o formato da entrada e chamam o
// serviço. O tratamento de erro é central.
import type { DatabaseSync } from 'node:sqlite'
import {
  ehEntradaAtivoProduto,
  ehEntradaProduto,
  ehEntradaProdutoComId,
  ehId
} from '../../shared/payload'
import type { Produto, Resultado } from '../../shared/tipos'
import {
  atualizarProduto,
  criarProduto,
  definirAtivoProduto,
  excluirProduto,
  listarProdutos,
  listarProdutosAtivos,
  obterProduto
} from '../servicos/produtos'
import { ERRO_DADOS, registrarHandler } from './registrar'

export function registrarIpcProdutos(banco: DatabaseSync): void {
  registrarHandler('produtos:listar', (): Resultado<Produto[]> => listarProdutos(banco))

  registrarHandler('produtos:listarAtivos', (): Resultado<Produto[]> => listarProdutosAtivos(banco))

  registrarHandler('produtos:obter', (id): Resultado<Produto> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return obterProduto(banco, id)
  })

  registrarHandler('produtos:criar', (entrada): Resultado<Produto> => {
    if (!ehEntradaProduto(entrada)) return { ok: false, erro: ERRO_DADOS }
    return criarProduto(banco, entrada)
  })

  registrarHandler('produtos:atualizar', (entrada): Resultado<Produto> => {
    if (!ehEntradaProdutoComId(entrada)) return { ok: false, erro: ERRO_DADOS }
    return atualizarProduto(banco, entrada)
  })

  registrarHandler('produtos:definirAtivo', (entrada): Resultado<Produto> => {
    if (!ehEntradaAtivoProduto(entrada)) return { ok: false, erro: ERRO_DADOS }
    return definirAtivoProduto(banco, entrada.id, entrada.ativo)
  })

  registrarHandler('produtos:excluir', (id): Resultado<null> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return excluirProduto(banco, id)
  })
}
