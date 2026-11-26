import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { dataBR } from '../../../shared/datas'
import { formatarBRL } from '../../../shared/dinheiro'
import type { CategoriaResumo, Despesa, ListaDespesas } from '../../../shared/tipos'
import NavegacaoMes from '../componentes/NavegacaoMes'
import { useMesOuTodosDaUrl } from '../componentes/useMesDaUrl'
import { useConfirmar } from '../componentes/useConfirmar'
import { useValorAdiado } from '../componentes/useValorAdiado'

/** Resultado do carregamento, preso à combinação de mês e filtros pedida. */
type Carregamento = { chave: string; lista: ListaDespesas } | { chave: string; erro: string }

/** Lista de despesas do mês (ou de todos), com busca, filtro e totais filtrados. */
export default function Despesas(): React.JSX.Element {
  const mes = useMesOuTodosDaUrl()
  const [parametros, setParametros] = useSearchParams()
  const localizacao = useLocation()
  const navegar = useNavigate()

  const q = parametros.get('q') ?? ''
  const categoria = parametros.get('categoria') ?? ''
  const qAdiado = useValorAdiado(q.trim(), 250)
  const categoriaId = idCategoriaDaUrl(categoria)
  const chave = `${mes}|${qAdiado}|${categoriaId ?? ''}`

  const [categorias, setCategorias] = useState<CategoriaResumo[]>([])
  const [carregamento, setCarregamento] = useState<Carregamento | null>(null)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const [mensagemExclusao, setMensagemExclusao] = useState<string | null>(null)
  const { confirmar, modal } = useConfirmar()
  const botaoNova = useRef<HTMLAnchorElement>(null)

  const atual = carregamento?.chave === chave ? carregamento : null
  const carregando = atual === null
  const lista = atual !== null && 'lista' in atual ? atual.lista : null
  const erroCarregar = atual !== null && 'erro' in atual ? atual.erro : null
  const mensagem = mensagemExclusao ?? mensagemDeSucesso(localizacao.state)
  const temFiltros = q.trim() !== '' || categoria !== ''
  const linkNova = `/despesas/nova?mes=${mes}`

  // Categorias para o filtro (inclusive as inativas, que aparecem no histórico).
  useEffect(() => {
    let vivo = true
    void window.api.categorias.listar().then((resultado) => {
      if (vivo && resultado.ok) setCategorias(resultado.dados)
    })
    return () => {
      vivo = false
    }
  }, [])

  // Carga da lista: o setState acontece na resposta (callback), não no efeito.
  useEffect(() => {
    let vivo = true
    void window.api.despesas.listar({ mes, q: qAdiado, categoriaId }).then((resultado) => {
      if (!vivo) return
      if (resultado.ok) {
        // Mensagens de ações do mês/filtro anterior não valem mais.
        setErroAcao(null)
        setMensagemExclusao(null)
      }
      setCarregamento(
        resultado.ok ? { chave, lista: resultado.dados } : { chave, erro: resultado.erro }
      )
    })
    return () => {
      vivo = false
    }
  }, [mes, qAdiado, categoriaId, chave])

  // Ctrl+N (Cmd+N no macOS) abre uma despesa nova.
  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent): void {
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'n') {
        evento.preventDefault()
        navegar(linkNova)
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [linkNova, navegar])

  async function carregar(): Promise<void> {
    const resultado = await window.api.despesas.listar({ mes, q: qAdiado, categoriaId })
    setCarregamento(
      resultado.ok ? { chave, lista: resultado.dados } : { chave, erro: resultado.erro }
    )
  }

  async function excluir(despesa: Despesa): Promise<void> {
    setErroAcao(null)
    const resultado = await window.api.despesas.excluir(despesa.id)
    if (!resultado.ok) {
      setErroAcao(resultado.erro)
      return
    }
    setMensagemExclusao('Despesa excluída.')
    await carregar()
    // A linha sumiu e o botão também: o foco cairia no corpo da página.
    if (document.activeElement === document.body) botaoNova.current?.focus()
  }

  function pedirExclusao(despesa: Despesa): void {
    confirmar({
      titulo: 'Excluir despesa',
      mensagem:
        `Excluir a despesa "${despesa.descricao}" de ${dataBR(despesa.data)}? ` +
        'Esta ação não pode ser desfeita.',
      rotuloConfirmar: 'Excluir',
      aoConfirmar: () => excluir(despesa)
    })
  }

  function atualizarFiltro(nome: 'q' | 'categoria', valor: string): void {
    setParametros(
      (atuais) => {
        const novos = new URLSearchParams(atuais)
        if (valor === '') novos.delete(nome)
        else novos.set(nome, valor)
        return novos
      },
      { replace: true }
    )
  }

  function linkSemFiltros(): string {
    const novos = new URLSearchParams(parametros)
    novos.delete('q')
    novos.delete('categoria')
    novos.set('mes', mes)
    return `/despesas?${novos.toString()}`
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Despesas</h2>
        <Link className="botao" to={linkNova} ref={botaoNova}>
          Nova despesa
        </Link>
      </div>

      <NavegacaoMes mes={mes} permitirTodos />

      <div className="filtros">
        <label className="filtro" htmlFor="busca-despesas">
          <span>Buscar</span>
          <input
            id="busca-despesas"
            type="search"
            value={q}
            placeholder="Descrição ou fornecedor"
            onChange={(evento) => atualizarFiltro('q', evento.target.value)}
          />
        </label>

        <label className="filtro" htmlFor="filtro-categoria">
          <span>Categoria</span>
          <select
            id="filtro-categoria"
            value={categoriaId === null ? '' : String(categoriaId)}
            onChange={(evento) => atualizarFiltro('categoria', evento.target.value)}
          >
            <option value="">Todas as categorias</option>
            {categorias.map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.nome}
                {opcao.ativa ? '' : ' (inativa)'}
              </option>
            ))}
          </select>
        </label>

        {temFiltros && (
          <Link className="limpar-filtros" to={linkSemFiltros()}>
            Limpar filtros
          </Link>
        )}
      </div>

      {mensagem && (
        <p className="sucesso" role="status">
          {mensagem}
        </p>
      )}

      {(erroAcao ?? erroCarregar) && (
        <p className="erro-geral" role="alert">
          {erroAcao ?? erroCarregar}
        </p>
      )}

      {carregando ? (
        <p className="vazio">Carregando despesas…</p>
      ) : lista === null ? null : lista.despesas.length === 0 ? (
        <div className="vazio">
          <p>
            {temFiltros || mes === 'todos'
              ? 'Nenhuma despesa encontrada.'
              : 'Nenhuma despesa neste mês.'}
          </p>
          <Link className="botao" to={linkNova}>
            Adicionar despesa
          </Link>
        </div>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th>Data</th>
              <th>Categoria</th>
              <th>Descrição</th>
              <th>Fornecedor</th>
              <th className="numero">Valor</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.despesas.map((despesa) => (
              <tr key={despesa.id}>
                <td>{dataBR(despesa.data)}</td>
                <td>{nomeComMarca(despesa.categoriaNome, despesa.contaNoLucro)}</td>
                <td>{despesa.descricao}</td>
                <td>{despesa.fornecedor ?? '—'}</td>
                <td className="numero">{formatarBRL(despesa.valorCentavos)}</td>
                <td className="acoes">
                  <Link to={`/despesas/${despesa.id}/editar?mes=${mes}`}>Editar</Link>
                  <Link to={linkNova} state={{ duplicarDespesa: despesa }}>
                    Duplicar
                  </Link>
                  <button
                    type="button"
                    className="botao-perigo"
                    onClick={() => pedirExclusao(despesa)}
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>{mes === 'todos' ? 'Total do período' : 'Total do mês'}</td>
              <td className="numero">{formatarBRL(lista.totalCentavos)}</td>
              <td />
            </tr>
            {lista.totalInvestimentoCentavos > 0 && (
              <tr>
                <td colSpan={4}>Desse total, investimento (fora do lucro)</td>
                <td className="numero">{formatarBRL(lista.totalInvestimentoCentavos)}</td>
                <td />
              </tr>
            )}
          </tfoot>
        </table>
      )}

      {modal}
    </section>
  )
}

/** `?categoria=3` → `3`; vazio ou inválido vira `null` (sem filtro). */
function idCategoriaDaUrl(texto: string): number | null {
  const numero = Number(texto)
  return Number.isInteger(numero) && numero > 0 ? numero : null
}

/** Mensagem de sucesso enviada pela navegação (ex.: depois de salvar). */
function mensagemDeSucesso(estado: unknown): string | null {
  if (typeof estado !== 'object' || estado === null) return null
  const sucesso = (estado as { sucesso?: unknown }).sucesso
  return typeof sucesso === 'string' ? sucesso : null
}

/**
 * Nome da categoria com a marca de investimento (fora do lucro).
 * Se o nome já termina em "(investimento)", não repete.
 */
function nomeComMarca(nome: string, contaNoLucro: boolean): string {
  if (contaNoLucro) return nome
  if (/\(investimento\)\s*$/i.test(nome)) return nome
  return `${nome} (investimento)`
}
