import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { formatarBRL } from '../../../shared/dinheiro'
import { formatarCustoPorGrama, rotuloTipoInsumo } from '../../../shared/insumos'
import type { Insumo } from '../../../shared/tipos'
import { useConfirmar } from '../componentes/useConfirmar'

/** Lista de insumos: custo por grama, ativação e exclusão. */
export default function Insumos(): React.JSX.Element {
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const { confirmar, modal } = useConfirmar()
  const botaoNovo = useRef<HTMLAnchorElement>(null)

  // Recarrega a lista depois de ativar/desativar ou excluir.
  async function carregar(): Promise<void> {
    const resultado = await window.api.insumos.listar()
    if (!resultado.ok) {
      setErro(resultado.erro)
    } else {
      setInsumos(resultado.dados)
      setErro(null)
    }
    setCarregando(false)
  }

  // Carga inicial: o setState acontece na resposta (callback), não no efeito.
  useEffect(() => {
    let vivo = true
    void window.api.insumos.listar().then((resultado) => {
      if (!vivo) return
      if (resultado.ok) {
        setInsumos(resultado.dados)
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

  async function alternarAtivo(insumo: Insumo): Promise<void> {
    setErro(null)
    const resultado = await window.api.insumos.definirAtivo({
      id: insumo.id,
      ativo: !insumo.ativo
    })
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    await carregar()
  }

  async function excluir(insumo: Insumo): Promise<void> {
    setErro(null)
    const resultado = await window.api.insumos.excluir(insumo.id)
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    await carregar()
    if (document.activeElement === document.body) botaoNovo.current?.focus()
  }

  function pedirExclusao(insumo: Insumo): void {
    confirmar({
      titulo: 'Excluir insumo',
      mensagem: `Excluir o insumo "${insumo.nome}"? Esta ação não pode ser desfeita.`,
      rotuloConfirmar: 'Excluir',
      aoConfirmar: () => excluir(insumo)
    })
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Insumos</h2>
        <div className="acoes-cabecalho">
          <Link className="botao" to="/insumos/nova" ref={botaoNovo}>
            Novo insumo
          </Link>
          <Link className="botao" to="/insumos/calculadora">
            Calculadora
          </Link>
          <Link className="botao" to="/insumos/configuracoes">
            Configurações
          </Link>
        </div>
      </div>

      <p className="aviso">
        Cadastre o filamento/resina com o preço pago e o peso do rolo. O custo por grama é usado
        pela calculadora de preço por peça — ele não entra no resumo mensal.
      </p>

      {erro && (
        <p className="erro-geral" role="alert">
          {erro}
        </p>
      )}

      {carregando ? (
        <p className="vazio">Carregando insumos…</p>
      ) : insumos.length === 0 ? (
        <p className="vazio">
          Nenhum insumo cadastrado. <Link to="/insumos/nova">Cadastre o primeiro</Link>.
        </p>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Tipo</th>
              <th>Material</th>
              <th>Cor</th>
              <th>Marca</th>
              <th className="numero">Preço pago</th>
              <th className="numero">Peso do rolo</th>
              <th className="numero">Custo por grama</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {insumos.map((insumo) => (
              <tr key={insumo.id} className={insumo.ativo ? undefined : 'inativa'}>
                <td>{insumo.nome}</td>
                <td>{rotuloTipoInsumo(insumo.tipo)}</td>
                <td>{insumo.material ?? '—'}</td>
                <td>{insumo.cor ?? '—'}</td>
                <td>{insumo.marca ?? '—'}</td>
                <td className="numero">{formatarBRL(insumo.precoCentavos)}</td>
                <td className="numero">{insumo.pesoTotalGramas} g</td>
                <td className="numero">
                  {formatarCustoPorGrama(insumo.precoCentavos, insumo.pesoTotalGramas)}
                </td>
                <td className="acoes">
                  <Link to={`/insumos/${insumo.id}/editar`}>Editar</Link>
                  <button
                    type="button"
                    className="botao-suave"
                    onClick={() => void alternarAtivo(insumo)}
                  >
                    {insumo.ativo ? 'Desativar' : 'Reativar'}
                  </button>
                  <button
                    type="button"
                    className="botao-perigo"
                    onClick={() => pedirExclusao(insumo)}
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
