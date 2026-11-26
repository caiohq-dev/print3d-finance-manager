// Handlers IPC de categorias: finos, validam o formato da entrada, chamam o
// serviço e devolvem `Resultado<T>`. O tratamento de erro é central.
import type { DatabaseSync } from 'node:sqlite'
import {
  ehEntradaAtiva,
  ehEntradaCategoria,
  ehEntradaCategoriaComId,
  ehId
} from '../../shared/payload'
import type { Categoria, CategoriaResumo, Resultado } from '../../shared/tipos'
import {
  atualizarCategoria,
  criarCategoria,
  definirAtiva,
  excluirCategoria,
  listarCategorias,
  obterCategoria
} from '../servicos/categorias'
import { ERRO_DADOS, registrarHandler } from './registrar'

export function registrarIpcCategorias(banco: DatabaseSync): void {
  registrarHandler('categorias:listar', (): Resultado<CategoriaResumo[]> =>
    listarCategorias(banco)
  )

  registrarHandler('categorias:obter', (id): Resultado<CategoriaResumo> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return obterCategoria(banco, id)
  })

  registrarHandler('categorias:criar', (entrada): Resultado<Categoria> => {
    if (!ehEntradaCategoria(entrada)) return { ok: false, erro: ERRO_DADOS }
    return criarCategoria(banco, entrada)
  })

  registrarHandler('categorias:atualizar', (entrada): Resultado<Categoria> => {
    if (!ehEntradaCategoriaComId(entrada)) return { ok: false, erro: ERRO_DADOS }
    return atualizarCategoria(banco, entrada)
  })

  registrarHandler('categorias:definirAtiva', (entrada): Resultado<Categoria> => {
    if (!ehEntradaAtiva(entrada)) return { ok: false, erro: ERRO_DADOS }
    return definirAtiva(banco, entrada.id, entrada.ativa)
  })

  registrarHandler('categorias:excluir', (id): Resultado<null> => {
    if (!ehId(id)) return { ok: false, erro: ERRO_DADOS }
    return excluirCategoria(banco, id)
  })
}
