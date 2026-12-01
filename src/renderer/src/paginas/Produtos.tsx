import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { formatarBRL } from '../../../shared/dinheiro'
import type { Produto } from '../../../shared/tipos'
import { useConfirmar } from '../componentes/useConfirmar'

const formatadorPercentual = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** `73.3` → `73,3%`; `0` → `0%`. */
function formatarPercentual(valor: number): string {
  return `${formatadorPercentual.format(valor)}%`
}

/** Lucro negativo aparece com o sinal `−` (não só com a cor). */
function formatarLucro(centavos: number): string {
  if (centavos >= 0) return formatarBRL(centavos)
  return `−${formatarBRL(-centavos)}`
}

/**
 * Lista de produtos: custo estimado, preço, lucro e margem. O custo é
 * informativo — não é descontado do lucro mensal.
 */
export default function Produtos(): React.JSX.Element {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const { confirmar, modal } = useConfirmar()
  const botaoNovo = useRef<HTMLAnchorElement>(null)

  // Recarrega a lista depois de ativar/desativar ou excluir.
  async function carregar(): Promise<void> {
    const resultado = await window.api.produtos.listar()
    if (!resultado.ok) {
      setErro(resultado.erro)
    } else {
      setProdutos(resultado.dados)
      setErro(null)
    }
    setCarregando(false)
  }

  // Carga inicial: o setState acontece na resposta (callback), não no efeito.
  useEffect(() => {
    let vivo = true
    void window.api.produtos.listar().then((resultado) => {
      if (!vivo) return
      if (resultado.ok) {
        setProdutos(resultado.dados)
        setErro(null)
      } else {
        setErro(resultado.erro)
      }
      setCarregando(false)
    })
    return () => {
      vivo = false
    }
  }, [])

  async function alternarAtivo(produto: Produto): Promise<void> {
    setErro(null)
    const resultado = await window.api.produtos.definirAtivo({
      id: produto.id,
      ativo: !produto.ativo
    })
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    await carregar()
  }

  async function excluir(produto: Produto): Promise<void> {
    setErro(null)
    const resultado = await window.api.produtos.excluir(produto.id)
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    await carregar()
    if (document.activeElement === document.body) botaoNovo.current?.focus()
  }

  function pedirExclusao(produto: Produto): void {
    confirmar({
      titulo: 'Excluir produto',
      mensagem:
        `Excluir o produto "${produto.nome}"? As vendas antigas continuam, ` +
        'mas perdem o vínculo com ele.',
      rotuloConfirmar: 'Excluir',
      aoConfirmar: () => excluir(produto)
    })
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Produtos</h2>
        <div className="acoes-cabecalho">
          <Link className="botao" to="/produtos/novo" ref={botaoNovo}>
            Novo produto
          </Link>
          <Link className="botao" to="/insumos/calculadora">
            Calculadora
          </Link>
        </div>
      </div>

      <p className="aviso">
        Cadastre a peça com o insumo, o peso e o tempo de impressão. O custo é uma{' '}
        <strong>estimativa informativa</strong> — ele não é descontado do lucro mensal. Produtos
        inativos somem do formulário de venda, mas continuam aqui.
      </p>

      {erro && (
        <p className="erro-geral" role="alert">
          {erro}
        </p>
      )}

      {carregando ? (
        <p className="vazio">Carregando produtos…</p>
      ) : produtos.length === 0 ? (
        <p className="vazio">
          Nenhum produto cadastrado. <Link to="/produtos/novo">Cadastre o primeiro</Link>.
        </p>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Insumo</th>
              <th className="numero">Peso</th>
              <th className="numero">Tempo</th>
              <th className="numero">Custo estimado</th>
              <th className="numero">Preço</th>
              <th className="numero">Lucro</th>
              <th className="numero">Margem</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {produtos.map((produto) => (
              <tr key={produto.id} className={produto.ativo ? undefined : 'inativa'}>
                <td>{produto.nome}</td>
                <td>{produto.insumoNome}</td>
                <td className="numero">{produto.pesoGramas} g</td>
                <td className="numero">{produto.horasImpressao} h</td>
                <td className="numero">{formatarBRL(produto.custoCentavos)}</td>
                <td className="numero">{formatarBRL(produto.precoCentavos)}</td>
                <td className={`numero ${produto.lucroCentavos >= 0 ? 'positivo' : 'negativo'}`}>
                  {formatarLucro(produto.lucroCentavos)}
                </td>
                <td className="numero">{formatarPercentual(produto.margemPercentual)}</td>
                <td className="acoes">
                  <Link to={`/produtos/${produto.id}/editar`}>Editar</Link>
                  <button
                    type="button"
                    className="botao-suave"
                    onClick={() => void alternarAtivo(produto)}
                  >
                    {produto.ativo ? 'Desativar' : 'Reativar'}
                  </button>
                  <button
                    type="button"
                    className="botao-perigo"
                    onClick={() => pedirExclusao(produto)}
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {modal}
    </section>
  )
}
