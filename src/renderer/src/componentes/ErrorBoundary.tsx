import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { temErro: boolean }

/**
 * Página amigável quando um erro de renderização escapa da tela.
 * O botão volta ao Resumo e tenta renderizar de novo.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { temErro: false }

  static getDerivedStateFromError(): State {
    return { temErro: true }
  }

  componentDidCatch(erro: Error, info: ErrorInfo): void {
    // Em desenvolvimento, o detalhe fica no console para depuração.
    console.error('Erro inesperado na interface', erro, info)
  }

  render(): ReactNode {
    if (this.state.temErro) {
      return (
        <div className="pagina-erro" role="alert">
          <h1>Algo deu errado</h1>
          <p>Não foi possível mostrar esta tela. Seus dados continuam salvos no computador.</p>
          <button
            type="button"
            className="botao principal"
            onClick={() => {
              this.setState({ temErro: false })
              window.location.hash = '#/resumo'
            }}
          >
            Voltar ao Resumo
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
