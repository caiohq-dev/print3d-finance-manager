import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  CONFIGURACOES_PADRAO,
  calcularComTexto,
  type ResultadoCalculoTexto
} from '../../../shared/calculadora'
import { formatarBRL } from '../../../shared/dinheiro'
import { custoPorGrama, formatarCustoPorGrama, rotuloTipoInsumo } from '../../../shared/insumos'
import type { Insumo } from '../../../shared/tipos'
import Campo from '../componentes/Campo'

/** Campos da calculadora como texto: aceitam vírgula e podem ser editados. */
type CamposTexto = {
  pesoPeca: string
  horas: string
  tarifaKwh: string
  potenciaW: string
  embalagem: string
  perdas: string
  margem: string
  taxaPlataforma: string
}

/** Calculadora informativa: não cria despesas/vendas nem altera o resumo. */
export default function Calculadora(): React.JSX.Element {
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [insumoId, setInsumoId] = useState('')
  const [campos, setCampos] = useState<CamposTexto>({
    pesoPeca: '',
    horas: '',
    tarifaKwh: CONFIGURACOES_PADRAO.tarifaKwh,
    potenciaW: CONFIGURACOES_PADRAO.potenciaW,
    embalagem: CONFIGURACOES_PADRAO.embalagem,
    perdas: CONFIGURACOES_PADRAO.perdas,
    margem: CONFIGURACOES_PADRAO.margem,
    taxaPlataforma: CONFIGURACOES_PADRAO.taxaPlataforma
  })
  const [carregando, setCarregando] = useState(true)
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null)

  // Insumos ativos e configurações salvos (com os padrões quando faltar algo).
  useEffect(() => {
    let vivo = true
    void Promise.all([
      window.api.insumos.listarAtivos(),
      window.api.calculadora.obterConfiguracoes()
    ]).then(([insumosResultado, configResultado]) => {
      if (!vivo) return

      if (insumosResultado.ok) {
        setInsumos(insumosResultado.dados)
        setInsumoId(insumosResultado.dados[0] ? String(insumosResultado.dados[0].id) : '')
      } else {
        setErroCarregamento(insumosResultado.erro)
      }

      if (configResultado.ok) {
        setCampos((atual) => ({
          ...atual,
          tarifaKwh: configResultado.dados.tarifaKwh,
          potenciaW: configResultado.dados.potenciaW,
          embalagem: configResultado.dados.embalagem,
          perdas: configResultado.dados.perdas,
          margem: configResultado.dados.margem,
          taxaPlataforma: configResultado.dados.taxaPlataforma
        }))
      } else {
        setErroCarregamento((atual) => atual ?? configResultado.erro)
      }

      setCarregando(false)
    })
    return () => {
      vivo = false
    }
  }, [])

  const insumo = insumos.find((item) => String(item.id) === insumoId)
  const custo = insumo ? custoPorGrama(insumo.precoCentavos, insumo.pesoTotalGramas) : 0

  function alterar(chave: keyof CamposTexto, valor: string): void {
    setCampos((atual) => ({ ...atual, [chave]: valor }))
  }

  const preenchido = campos.pesoPeca.trim() !== '' && campos.horas.trim() !== ''
  const resultado: ResultadoCalculoTexto | null =
    insumo && preenchido ? calcularComTexto(custo, campos) : null
  const calculo = resultado?.ok ? resultado.dados : null
  const erroCalculo = resultado && !resultado.ok ? resultado.erro : null
  const erros = resultado && !resultado.ok ? (resultado.campos ?? {}) : {}

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Calculadora de preço por peça</h2>
        <div className="acoes-cabecalho">
          <Link className="botao" to="/insumos">
            Insumos
          </Link>
          <Link className="botao" to="/insumos/configuracoes">
            Configurações
          </Link>
        </div>
      </div>

      <p className="aviso">
        Esta calculadora é uma <strong>estimativa de precificação</strong>. Ela não cria despesas
        nem vendas e não altera o resumo mensal.
      </p>

      {erroCarregamento && (
        <p className="erro-geral" role="alert">
          {erroCarregamento}
        </p>
      )}

      {carregando ? (
        <p className="vazio">Carregando…</p>
      ) : insumos.length === 0 ? (
        <p className="aviso">
          Nenhum insumo ativo. <Link to="/insumos/nova">Cadastre um insumo</Link> para usar a
          calculadora.
        </p>
      ) : (
        <div className="calculadora">
          <div className="calculadora-form">
            <Campo
              id="insumo"
              rotulo="Insumo"
              ajuda={
                insumo
                  ? `Custo deste insumo: ${formatarCustoPorGrama(insumo.precoCentavos, insumo.pesoTotalGramas)}`
                  : 'Só insumos ativos aparecem aqui.'
              }
              select={{
                value: insumoId,
                onChange: (evento) => setInsumoId(evento.target.value)
              }}
            >
              {insumos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome} — {rotuloTipoInsumo(item.tipo)}
                </option>
              ))}
            </Campo>

            <Campo
              id="peso-peca"
              rotulo="Peso da peça (g)"
              erro={erros.pesoPeca}
              ajuda="Peso estimado da peça pronta, em gramas."
              input={{
                value: campos.pesoPeca,
                onChange: (evento) => alterar('pesoPeca', evento.target.value),
                placeholder: '120',
                inputMode: 'decimal'
              }}
            />

            <Campo
              id="horas"
              rotulo="Tempo de impressão (horas)"
              erro={erros.horas}
              ajuda="Aceita decimais. Ex.: 3,5 para 3 h 30 min."
              input={{
                value: campos.horas,
                onChange: (evento) => alterar('horas', evento.target.value),
                placeholder: '3,5',
                inputMode: 'decimal'
              }}
            />

            <div className="calculadora-secao">
              <h3>Parâmetros da conta</h3>
              <p>Já vêm das configurações. Pode ajustar só para esta conta, sem salvar.</p>
              <div className="campos-duplos">
                <Campo
                  id="tarifa-kwh"
                  rotulo="Tarifa de energia (R$/kWh)"
                  erro={erros.tarifaKwh}
                  ajuda="Estimativa."
                  input={{
                    value: campos.tarifaKwh,
                    onChange: (evento) => alterar('tarifaKwh', evento.target.value),
                    placeholder: '0,95',
                    inputMode: 'decimal'
                  }}
                />
                <Campo
                  id="potencia-w"
                  rotulo="Potência da impressora (W)"
                  erro={erros.potenciaW}
                  ajuda="Potência média."
                  input={{
                    value: campos.potenciaW,
                    onChange: (evento) => alterar('potenciaW', evento.target.value),
                    placeholder: '150',
                    inputMode: 'decimal'
                  }}
                />
                <Campo
                  id="embalagem"
                  rotulo="Embalagem por peça (R$)"
                  erro={erros.embalagem}
                  ajuda="Custo fixo."
                  input={{
                    value: campos.embalagem,
                    onChange: (evento) => alterar('embalagem', evento.target.value),
                    placeholder: '0,50',
                    inputMode: 'decimal'
                  }}
                />
                <Campo
                  id="perdas"
                  rotulo="Perdas / falhas (%)"
                  erro={erros.perdas}
                  ajuda="Estimativa."
                  input={{
                    value: campos.perdas,
                    onChange: (evento) => alterar('perdas', evento.target.value),
                    placeholder: '10',
                    inputMode: 'decimal'
                  }}
                />
                <Campo
                  id="margem"
                  rotulo="Margem desejada (%)"
                  erro={erros.margem}
                  ajuda="Sobre o preço final."
                  input={{
                    value: campos.margem,
                    onChange: (evento) => alterar('margem', evento.target.value),
                    placeholder: '50',
                    inputMode: 'decimal'
                  }}
                />
                <Campo
                  id="taxa-plataforma"
                  rotulo="Taxa da plataforma (%)"
                  erro={erros.taxaPlataforma}
                  ajuda="Comissão do marketplace."
                  input={{
                    value: campos.taxaPlataforma,
                    onChange: (evento) => alterar('taxaPlataforma', evento.target.value),
                    placeholder: '10',
                    inputMode: 'decimal'
                  }}
                />
              </div>
            </div>
          </div>

          <div className="resultado-calculo">
            <h3>Resultado</h3>

            {!preenchido ? (
              <p className="vazio">Informe o peso da peça e o tempo de impressão.</p>
            ) : erroCalculo ? (
              <p className="erro-geral" role="alert">
                {erroCalculo}
              </p>
            ) : calculo ? (
              <table className="tabela tabela-calculo">
                <tbody>
                  <tr>
                    <th scope="row">Material</th>
                    <td className="numero">{formatarBRL(calculo.materialCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Energia</th>
                    <td className="numero">{formatarBRL(calculo.energiaCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Embalagem</th>
                    <td className="numero">{formatarBRL(calculo.embalagemCentavos)}</td>
                  </tr>
                  <tr className="linha-total">
                    <th scope="row">Subtotal</th>
                    <td className="numero">{formatarBRL(calculo.subtotalCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Perdas / falhas</th>
                    <td className="numero">{formatarBRL(calculo.perdasCentavos)}</td>
                  </tr>
                  <tr className="linha-total">
                    <th scope="row">Custo total</th>
                    <td className="numero">{formatarBRL(calculo.custoTotalCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Taxa da plataforma</th>
                    <td className="numero">{formatarBRL(calculo.taxaPlataformaCentavos)}</td>
                  </tr>
                  <tr className="linha-destaque">
                    <th scope="row">Preço sugerido</th>
                    <td className="numero">{formatarBRL(calculo.precoSugeridoCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Lucro estimado por peça</th>
                    <td
                      className={`numero ${calculo.lucroCentavos >= 0 ? 'positivo' : 'negativo'}`}
                    >
                      {formatarBRL(calculo.lucroCentavos)}
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p className="vazio">Escolha um insumo.</p>
            )}

            <p className="nota-estimativa">
              Estimativa: este resultado não entra no resumo mensal e não cria despesas ou vendas.
              Confira o custo do insumo e os parâmetros antes de usar o preço.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
