import { Link, useLocation, useSearchParams } from 'react-router'
import { mesAnterior, mesAtual, mesProximo, nomeDoMes } from '../../../shared/datas'

type Props = {
  /** `AAAA-MM` ou `'todos'` (histórico inteiro). */
  mes: string
  /** Mostra o link "Todos os meses" (listas de vendas e despesas). */
  permitirTodos?: boolean
}

/**
 * Navegação entre meses pela URL (`?mes=AAAA-MM`), reutilizada em despesas,
 * vendas e resumo. Mantém os demais parâmetros da tela (busca e filtros).
 */
export default function NavegacaoMes({ mes, permitirTodos = false }: Props): React.JSX.Element {
  const [parametros] = useSearchParams()
  const { pathname } = useLocation()

  function linkPara(novoMes: string): string {
    const novos = new URLSearchParams(parametros)
    novos.set('mes', novoMes)
    return `${pathname}?${novos.toString()}`
  }

  if (mes === 'todos') {
    return (
      <div className="navegacao-mes">
        <strong className="mes-titulo">Todos os meses</strong>
        <Link className="mes-atual-link" to={linkPara(mesAtual())}>
          Ver mês atual
        </Link>
      </div>
    )
  }

  const anterior = mesAnterior(mes)
  const proximo = mesProximo(mes)

  return (
    <div className="navegacao-mes">
      <Link className="botao-suave" to={linkPara(anterior)}>
        ← {nomeDoMes(anterior)}
      </Link>
      <strong className="mes-titulo">{nomeDoMes(mes)}</strong>
      <Link className="botao-suave" to={linkPara(proximo)}>
        {nomeDoMes(proximo)} →
      </Link>
      <Link className="mes-atual-link" to={linkPara(mesAtual())}>
        Mês atual
      </Link>
      {permitirTodos && (
        <Link className="mes-atual-link" to={linkPara('todos')}>
          Todos os meses
        </Link>
      )}
    </div>
  )
}
