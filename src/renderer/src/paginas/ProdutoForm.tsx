import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CONFIGURACOES_PADRAO, paraNumero } from '../../../shared/calculadora'
import { centavosParaCampo, formatarBRL, paraCentavos } from '../../../shared/dinheiro'
import { custoPorGrama, formatarCustoPorGrama, rotuloTipoInsumo } from '../../../shared/insumos'
import { calcularCustoProduto, margemDoProduto } from '../../../shared/produtos'
import type { ConfiguracoesCalculadora, Insumo } from '../../../shared/tipos'
import {
  errosPorCampo,
  obrigatorio,
  valorPositivo,
  type Aviso,
  type ErrosPorCampo
} from '../../../shared/validacao'
import Campo from '../componentes/Campo'
import { useConfirmar } from '../componentes/useConfirmar'

const formatadorPercentual = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** Número decimal maior que zero (peso e horas). */
function positivo(texto: string, mensagemVazio: string): Aviso {
  const resultado = paraNumero(texto)
  if (!resultado.ok) {
    return {
      ok: false,
      erro: resultado.erro === 'Informe um valor.' ? mensagemVazio : resultado.erro
    }
  }
  if (resultado.valor <= 0) return { ok: false, erro: mensagemVazio }
  return { ok: true }
}

/** Formulário de produto: `/produtos/novo` e `/produtos/:id/editar`. */
export default function ProdutoForm(): React.JSX.Element {
  const { id } = useParams()
  const ehNovo = id === undefined
  const numeroId = Number(id)
  const idValido = Number.isInteger(numeroId) && numeroId > 0
  const idInvalido = !ehNovo && !idValido

  const navegar = useNavigate()
  const { confirmar, modal } = useConfirmar()

  const [nome, setNome] = useState('')
  const [insumoId, setInsumoId] = useState('')
  const [pesoGramas, setPesoGramas] = useState('')
  const [horas, setHoras] = useState('')
  const [preco, setPreco] = useState('')

  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [configuracoes, setConfiguracoes] = useState<ConfiguracoesCalculadora>(CONFIGURACOES_PADRAO)
  const [erros, setErros] = useState<ErrosPorCampo>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  // Insumos (para o select e o custo), configurações e, na edição, o produto.
  // O setState acontece na resposta (callback), não no efeito.
  useEffect(() => {
    if (idInvalido) return undefined

    let vivo = true
    void (async () => {
      const [listaInsumos, configResultado] = await Promise.all([
        window.api.insumos.listar(),
        window.api.calculadora.obterConfiguracoes()
      ])
      if (!vivo) return

      if (listaInsumos.ok) setInsumos(listaInsumos.dados)
      else setErroGeral(listaInsumos.erro)

      if (configResultado.ok) setConfiguracoes(configResultado.dados)

      if (!ehNovo) {
        const resultado = await window.api.produtos.obter(numeroId)
        if (!vivo) return
        if (!resultado.ok) {
          setErroGeral(resultado.erro)
          setCarregando(false)
          return
        }
        const produto = resultado.dados
        setNome(produto.nome)
        setInsumoId(String(produto.insumoId))
        setPesoGramas(String(produto.pesoGramas))
        setHoras(String(produto.horasImpressao))
        setPreco(centavosParaCampo(produto.precoCentavos))
      } else if (listaInsumos.ok) {
        // Novo produto: sugere o primeiro insumo ativo.
        const primeiro = listaInsumos.dados.find((insumo) => insumo.ativo)
        if (primeiro) setInsumoId(String(primeiro.id))
      }

      setCarregando(false)
    })()

    return () => {
      vivo = false
    }
  }, [ehNovo, idInvalido, numeroId])

  const insumo = insumos.find((item) => String(item.id) === insumoId)
  const custoGrama = insumo ? custoPorGrama(insumo.precoCentavos, insumo.pesoTotalGramas) : 0

  const peso = paraNumero(pesoGramas)
  const tempo = paraNumero(horas)
  const precoCentavos = paraCentavos(preco)
  const pesoValor = peso.ok && peso.valor > 0 ? peso.valor : null
  const tempoValor = tempo.ok && tempo.valor > 0 ? tempo.valor : null
  const preenchido = insumo !== undefined && pesoValor !== null && tempoValor !== null
  const calculo =
    insumo !== undefined && pesoValor !== null && tempoValor !== null
      ? calcularCustoProduto(custoGrama, pesoValor, tempoValor, configuracoes)
      : null
  const lucroCentavos =
    calculo && precoCentavos.ok ? precoCentavos.valor - calculo.custoTotalCentavos : null
  const margemPercentual =
    calculo && precoCentavos.ok
      ? margemDoProduto(precoCentavos.valor, calculo.custoTotalCentavos)
      : null

  async function salvar(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault()

    const aviso = errosPorCampo([
      ['nome', obrigatorio(nome, 'o nome do produto')],
      [
        'insumoId',
        insumoId === '' ? { ok: false, erro: 'Escolha o insumo do produto.' } : { ok: true }
      ],
      ['pesoGramas', positivo(pesoGramas, 'Informe o peso da peça em gramas.')],
      ['horas', positivo(horas, 'Informe o tempo de impressão em horas.')],
      ['preco', valorPositivo(preco)]
    ])
    if (aviso) {
      setErros(aviso)
      return
    }

    setErros({})
    setErroGeral(null)
    setSalvando(true)

    const entrada = {
      nome: nome.trim(),
      insumoId: Number(insumoId),
      pesoGramas,
      horas,
      preco
    }
    const resultado = ehNovo
      ? await window.api.produtos.criar(entrada)
      : await window.api.produtos.atualizar({ ...entrada, id: numeroId })

    setSalvando(false)
    if (!resultado.ok) {
      if (resultado.campos) setErros(resultado.campos)
      else setErroGeral(resultado.erro)
      return
    }
    navegar('/produtos')
  }

  async function excluir(): Promise<void> {
    const resultado = await window.api.produtos.excluir(numeroId)
    if (!resultado.ok) {
      setErroGeral(resultado.erro)
      return
    }
    navegar('/produtos')
  }

  function pedirExclusao(): void {
    confirmar({
      titulo: 'Excluir produto',
      mensagem: `Excluir o produto "${nome}"? As vendas antigas continuam, mas perdem o vínculo com ele.`,
      rotuloConfirmar: 'Excluir',
      aoConfirmar: excluir
    })
  }

  if (idInvalido) {
    return (
      <section>
        <h2>Editar produto</h2>
        <p className="erro-geral" role="alert">
          Produto não encontrado.
        </p>
        <p>
          <Link className="voltar" to="/produtos">
            ← Voltar para produtos
          </Link>
        </p>
      </section>
    )
  }

  if (carregando) {
    return (
      <section>
        <h2>{ehNovo ? 'Novo produto' : 'Editar produto'}</h2>
        <p className="vazio">Carregando…</p>
      </section>
    )
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>{ehNovo ? 'Novo produto' : 'Editar produto'}</h2>
        <Link className="voltar" to="/produtos">
          ← Voltar para produtos
        </Link>
      </div>

      {erroGeral && (
        <p className="erro-geral" role="alert">
          {erroGeral}
        </p>
      )}

      {insumos.length === 0 ? (
        <p className="aviso">
          Nenhum insumo cadastrado. <Link to="/insumos/nova">Cadastre um insumo</Link> antes de
          criar o produto.
        </p>
      ) : (
        <div className="calculadora">
          <form className="formulario calculadora-form" onSubmit={salvar} noValidate>
            <Campo
              id="nome"
              rotulo="Nome do produto"
              erro={erros.nome}
              input={{
                value: nome,
                onChange: (evento) => setNome(evento.target.value),
                placeholder: 'Ex.: Suporte de headset',
                autoFocus: ehNovo
              }}
            />

            <Campo
              id="insumo"
              rotulo="Insumo"
              erro={erros.insumoId}
              ajuda={
                insumo
                  ? `Custo deste insumo: ${formatarCustoPorGrama(insumo.precoCentavos, insumo.pesoTotalGramas)}`
                  : 'Material usado na peça.'
              }
              select={{
                value: insumoId,
                onChange: (evento) => setInsumoId(evento.target.value)
              }}
            >
              <option value="">Escolha o insumo</option>
              {insumos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome} — {rotuloTipoInsumo(item.tipo)}
                  {item.ativo ? '' : ' (inativo)'}
                </option>
              ))}
            </Campo>

            <Campo
              id="peso-peca"
              rotulo="Peso da peça (g)"
              erro={erros.pesoGramas}
              ajuda="Peso estimado da peça pronta, em gramas."
              input={{
                value: pesoGramas,
                onChange: (evento) => setPesoGramas(evento.target.value),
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
                value: horas,
                onChange: (evento) => setHoras(evento.target.value),
                placeholder: '3,5',
                inputMode: 'decimal'
              }}
            />

            <Campo
              id="preco"
              rotulo="Preço de venda (R$)"
              erro={erros.preco}
              ajuda="Preenche o valor na venda; pode ser ajustado na hora."
              input={{
                value: preco,
                onChange: (evento) => setPreco(evento.target.value),
                placeholder: '0,00',
                inputMode: 'decimal'
              }}
            />

            <div className="form-acoes">
              <button type="submit" className="botao principal" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
              <Link className="botao" to="/produtos">
                Cancelar
              </Link>
              {!ehNovo && (
                <button
                  type="button"
                  className="botao perigo"
                  onClick={pedirExclusao}
                  disabled={salvando}
                >
                  Excluir
                </button>
              )}
            </div>
          </form>

          <div className="resultado-calculo">
            <h3>Custo estimado</h3>

            {!preenchido ? (
              <p className="vazio">Informe o insumo, o peso e o tempo de impressão.</p>
            ) : calculo === null ? (
              <p className="erro-geral" role="alert">
                Não foi possível calcular o custo. Confira as configurações da calculadora.
              </p>
            ) : (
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
                    <td className="numero">
                      {formatarBRL(
                        calculo.materialCentavos +
                          calculo.energiaCentavos +
                          calculo.embalagemCentavos
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Perdas / falhas</th>
                    <td className="numero">{formatarBRL(calculo.perdasCentavos)}</td>
                  </tr>
                  <tr className="linha-destaque">
                    <th scope="row">Custo total</th>
                    <td className="numero">{formatarBRL(calculo.custoTotalCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Preço sugerido</th>
                    <td className="numero">{formatarBRL(calculo.precoSugeridoCentavos)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Lucro com o preço</th>
                    <td
                      className={`numero ${
                        lucroCentavos !== null && lucroCentavos >= 0 ? 'positivo' : 'negativo'
                      }`}
                    >
                      {lucroCentavos === null ? '—' : formatarBRL(lucroCentavos)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Margem com o preço</th>
                    <td className="numero">
                      {margemPercentual === null
                        ? '—'
                        : `${formatadorPercentual.format(margemPercentual)}%`}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}

            <p className="nota-estimativa">
              Estimativa informativa: usa o preço atual do insumo e as configurações da calculadora.
              Não entra no resumo mensal.
            </p>
          </div>
        </div>
      )}

      {modal}
    </section>
  )
}
