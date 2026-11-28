import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CONFIGURACOES_PADRAO, MENSAGEM_MARGEM_TAXA, paraNumero } from '../../../shared/calculadora'
import type { ConfiguracoesCalculadora } from '../../../shared/tipos'
import type { ErrosPorCampo } from '../../../shared/validacao'
import Campo from '../componentes/Campo'

/** Configurações padrão da calculadora: valores estimados, editáveis. */
export default function CalculadoraConfiguracoes(): React.JSX.Element {
  const [valores, setValores] = useState<ConfiguracoesCalculadora>(CONFIGURACOES_PADRAO)
  const [erros, setErros] = useState<ErrosPorCampo>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let vivo = true
    void window.api.calculadora.obterConfiguracoes().then((resultado) => {
      if (!vivo) return
      if (resultado.ok) setValores(resultado.dados)
      else setErroGeral(resultado.erro)
      setCarregando(false)
    })
    return () => {
      vivo = false
    }
  }, [])

  function alterar(chave: keyof ConfiguracoesCalculadora, valor: string): void {
    setValores((atual) => ({ ...atual, [chave]: valor }))
  }

  function validar(): ErrosPorCampo | null {
    const campos: ErrosPorCampo = {}

    const ler = (chave: keyof ConfiguracoesCalculadora, rotulo: string): number | null => {
      const resultado = paraNumero(valores[chave])
      if (!resultado.ok) {
        campos[chave] =
          resultado.erro === 'Informe um valor.' ? `Informe ${rotulo}.` : resultado.erro
        return null
      }
      return resultado.valor
    }

    ler('tarifaKwh', 'a tarifa de energia')
    const potencia = ler('potenciaW', 'a potência da impressora')
    ler('embalagem', 'o custo de embalagem')
    ler('perdas', 'o percentual de perdas')
    const margem = ler('margem', 'a margem desejada')
    const taxa = ler('taxaPlataforma', 'a taxa da plataforma')

    if (potencia !== null && potencia <= 0) {
      campos.potenciaW = 'Informe uma potência maior que zero.'
    }
    if (margem !== null && taxa !== null && margem + taxa >= 100) {
      campos.margem = MENSAGEM_MARGEM_TAXA
      campos.taxaPlataforma = MENSAGEM_MARGEM_TAXA
    }

    return Object.keys(campos).length > 0 ? campos : null
  }

  async function salvar(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault()
    setErroGeral(null)
    setSucesso(null)

    const aviso = validar()
    if (aviso) {
      setErros(aviso)
      return
    }

    setErros({})
    setSalvando(true)
    const resultado = await window.api.calculadora.salvarConfiguracoes(valores)
    setSalvando(false)

    if (!resultado.ok) {
      if (resultado.campos) setErros(resultado.campos)
      setErroGeral(resultado.erro)
      return
    }

    setValores(resultado.dados)
    setSucesso('Configurações salvas. A calculadora já usa estes valores.')
  }

  if (carregando) {
    return (
      <section>
        <h2>Configurações da calculadora</h2>
        <p className="vazio">Carregando…</p>
      </section>
    )
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Configurações da calculadora</h2>
        <Link className="voltar" to="/insumos">
          ← Voltar para insumos
        </Link>
      </div>

      <p className="aviso">
        Valores <strong>estimados</strong> usados como ponto de partida na calculadora. Eles não
        entram no resumo mensal; você também pode ajustá-los só para uma conta, sem salvar.
      </p>

      {erroGeral && (
        <p className="erro-geral" role="alert">
          {erroGeral}
        </p>
      )}
      {sucesso && (
        <p className="sucesso" role="status">
          {sucesso}
        </p>
      )}

      <form className="formulario" onSubmit={salvar} noValidate>
        <Campo
          id="tarifa-kwh"
          rotulo="Tarifa de energia (R$/kWh)"
          erro={erros.tarifaKwh}
          ajuda="Estimativa. Ex.: 0,95."
          input={{
            value: valores.tarifaKwh,
            onChange: (evento) => alterar('tarifaKwh', evento.target.value),
            placeholder: '0,95',
            inputMode: 'decimal'
          }}
        />

        <Campo
          id="potencia-w"
          rotulo="Potência média da impressora (W)"
          erro={erros.potenciaW}
          ajuda="Estimativa. Ex.: 150."
          input={{
            value: valores.potenciaW,
            onChange: (evento) => alterar('potenciaW', evento.target.value),
            placeholder: '150',
            inputMode: 'decimal'
          }}
        />

        <Campo
          id="embalagem"
          rotulo="Custo fixo de embalagem por peça (R$)"
          erro={erros.embalagem}
          ajuda="Estimativa. Ex.: 0,50."
          input={{
            value: valores.embalagem,
            onChange: (evento) => alterar('embalagem', evento.target.value),
            placeholder: '0,50',
            inputMode: 'decimal'
          }}
        />

        <Campo
          id="perdas"
          rotulo="Perdas / falhas (%)"
          erro={erros.perdas}
          ajuda="Estimativa. Ex.: 10."
          input={{
            value: valores.perdas,
            onChange: (evento) => alterar('perdas', evento.target.value),
            placeholder: '10',
            inputMode: 'decimal'
          }}
        />

        <Campo
          id="margem"
          rotulo="Margem desejada (%)"
          erro={erros.margem}
          ajuda="Calculada sobre o preço final. Ex.: 50."
          input={{
            value: valores.margem,
            onChange: (evento) => alterar('margem', evento.target.value),
            placeholder: '50',
            inputMode: 'decimal'
          }}
        />

        <Campo
          id="taxa-plataforma"
          rotulo="Taxa média da plataforma (%)"
          erro={erros.taxaPlataforma}
          ajuda="Comissão do marketplace. Ex.: 10."
          input={{
            value: valores.taxaPlataforma,
            onChange: (evento) => alterar('taxaPlataforma', evento.target.value),
            placeholder: '10',
            inputMode: 'decimal'
          }}
        />

        <div className="form-acoes">
          <button type="submit" className="botao principal" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar configurações'}
          </button>
          <Link className="botao" to="/insumos/calculadora">
            Ir para a calculadora
          </Link>
        </div>
      </form>
    </section>
  )
}
