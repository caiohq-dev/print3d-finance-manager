import { Link } from 'react-router'

/** Rota desconhecida: mensagem amigável em vez de tela em branco. */
export default function NaoEncontrada(): React.JSX.Element {
  return (
    <section>
      <h2>Página não encontrada</h2>
      <p className="aviso">O endereço aberto não existe neste app.</p>
      <p>
        <Link className="botao principal" to="/resumo">
          Voltar ao Resumo
        </Link>
      </p>
    </section>
  )
}
