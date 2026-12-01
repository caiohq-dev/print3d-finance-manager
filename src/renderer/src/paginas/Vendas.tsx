import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { dataBR } from '../../../shared/datas'
import { formatarBRL } from '../../../shared/dinheiro'
import type { ListaVendas, Venda } from '../../../shared/tipos'
import NavegacaoMes from '../componentes/NavegacaoMes'
import { useMesOuTodosDaUrl } from '../componentes/useMesDaUrl'
import { useConfirmar } from '../componentes/useConfirmar'
import { useValorAdiado } from '../componentes/useValorAdiado'

/** Resultado do carregamento, preso à combinação de mês e filtros pedida. */
type Carregamento = { chave: string; lista: ListaVendas } | { chave: string; erro: string }

/** Lista de vendas do mês (ou de todos), com busca, filtro e totais filtrados. */
export default function Vendas(): React.JSX.Element {
  const mes = useMesOuTodosDaUrl()
  const [parametros, setParametros] = useSearchParams()
  const localizacao = useLocation()
  const navegar = useNavigate()

  const q = parametros.get('q') ?? ''
  const canal = parametros.get('canal') ?? ''
  const qAdiado = useValorAdiado(q.trim(), 250)
  const canalFiltro = canal.trim()
  const chave = `${mes}|${qAdiado}|${canalFiltro}`

  const [canais, setCanais] = useState<string[]>([])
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
  const temFiltros = q.trim() !== '' || canalFiltro !== ''
  const linkNova = `/vendas/nova?mes=${mes}`

  // Canais para o filtro (os já usados + os sugeridos).
  useEffect(() => {
    let vivo = true
    void window.api.vendas.canais().then((resultado) => {
      if (vivo && resultado.ok) setCanais(resultado.dados)
    })
    return () => {
      vivo = false
    }
  }, [])

  // Carga da lista: o setState acontece na resposta (callback), não no efeito.
  useEffect(() => {
    let vivo = true
    void window.api.vendas.listar({ mes, q: qAdiado, canal: canalFiltro }).then((resultado) => {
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
  }, [mes, qAdiado, canalFiltro, chave])

  // Ctrl+N (Cmd+N no macOS) abre uma venda nova.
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
    const resultado = await window.api.vendas.listar({ mes, q: qAdiado, canal: canalFiltro })
    setCarregamento(
      resultado.ok ? { chave, lista: resultado.dados } : { chave, erro: resultado.erro }
    )
  }

  async function excluir(venda: Venda): Promise<void> {
    setErroAcao(null)
    const resultado = await window.api.vendas.excluir(venda.id)
    if (!resultado.ok) {
      setErroAcao(resultado.erro)
      return
    }
    setMensagemExclusao('Venda excluída.')
    await carregar()
    // A linha sumiu e o botão também: o foco cairia no corpo da página.
    if (document.activeElement === document.body) botaoNova.current?.focus()
  }

  function pedirExclusao(venda: Venda): void {
    confirmar({
      titulo: 'Excluir venda',
      mensagem:
        `Excluir a venda "${venda.descricao}" de ${dataBR(venda.data)}? ` +
        'Esta ação não pode ser desfeita.',
      rotuloConfirmar: 'Excluir',
      aoConfirmar: () => excluir(venda)
    })
  }

  function atualizarFiltro(nome: 'q' | 'canal', valor: string): void {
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
    novos.delete('canal')
    novos.set('mes', mes)
    return `/vendas?${novos.toString()}`
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Vendas</h2>
        <Link className="botao" to={linkNova} ref={botaoNova}>
          Nova venda
        </Link>
      </div>

      <NavegacaoMes mes={mes} permitirTodos />

      <div className="filtros">
        <label className="filtro" htmlFor="busca-vendas">
          <span>Buscar</span>
          <input
            id="busca-vendas"
            type="search"
            value={q}
            placeholder="Cliente ou descrição"
            onChange={(evento) => atualizarFiltro('q', evento.target.value)}
          />
        </label>

        <label className="filtro" htmlFor="filtro-canal">
          <span>Canal</span>
          <select
            id="filtro-canal"
            value={canal}
            onChange={(evento) => atualizarFiltro('canal', evento.target.value)}
          >
            <option value="">Todos os canais</option>
            {canais.map((sugestao) => (
              <option key={sugestao} value={sugestao}>
                {sugestao}
              </option>
            ))}
            {canal !== '' &&
              !canais.some((sugestao) => sugestao.toLowerCase() === canal.toLowerCase()) && (
                <option value={canal}>{canal}</option>
              )}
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
        <p className="vazio">Carregando vendas…</p>
      ) : lista === null ? null : lista.vendas.length === 0 ? (
        <div className="vazio">
          <p>
            {temFiltros || mes === 'todos'
              ? 'Nenhuma venda encontrada.'
              : 'Nenhuma venda neste mês.'}
          </p>
          <Link className="botao" to={linkNova}>
            Adicionar venda
          </Link>
        </div>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th>Data</th>
              <th>Cliente</th>
              <th>Descrição</th>
              <th>Produto</th>
              <th>Canal</th>
              <th className="numero">Valor</th>
              <th className="numero">Taxas</th>
              <th className="numero">Líquido</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.vendas.map((venda) => (
              <tr key={venda.id}>
                <td>{dataBR(venda.data)}</td>
                <td>{venda.cliente ?? '—'}</td>
                <td>{venda.descricao}</td>
                <td>{venda.produtoNome ?? '—'}</td>
                <td>{venda.canal ?? '—'}</td>
                <td className="numero">{formatarBRL(venda.valorCentavos)}</td>
                <td className="numero">{formatarBRL(venda.taxasCentavos)}</td>
                <td className="numero">{formatarBRL(venda.liquidoCentavos)}</td>
                <td className="acoes">
                  <Link to={`/vendas/${venda.id}/editar?mes=${mes}`}>Editar</Link>
                  <Link to={linkNova} state={{ duplicarVenda: venda }}>
                    Duplicar
                  </Link>
                  <button
                    type="button"
                    className="botao-perigo"
                    onClick={() => pedirExclusao(venda)}
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>Faturamento bruto</td>
              <td className="numero" colSpan={3}>
                {formatarBRL(lista.totalCentavos)}
              </td>
              <td />
            </tr>
            <tr>
              <td colSpan={5}>Taxas</td>
              <td className="numero" colSpan={3}>
                {formatarBRL(lista.totalTaxasCentavos)}
              </td>
              <td />
            </tr>
            <tr>
              <td colSpan={5}>Receita líquida</td>
              <td className="numero" colSpan={3}>
                {formatarBRL(lista.totalLiquidoCentavos)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      )}

      {modal}
    </section>
  )
}

/** Mensagem de sucesso enviada pela navegação (ex.: depois de salvar). */
function mensagemDeSucesso(estado: unknown): string | null {
  if (typeof estado !== 'object' || estado === null) return null
  const sucesso = (estado as { sucesso?: unknown }).sucesso
  return typeof sucesso === 'string' ? sucesso : null
}
