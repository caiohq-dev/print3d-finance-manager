import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { centavosParaCampo } from '../../../shared/dinheiro'
import { ehTipoInsumo, paraGramas, TIPOS_INSUMO } from '../../../shared/insumos'
import type { TipoInsumo } from '../../../shared/tipos'
import {
  errosPorCampo,
  obrigatorio,
  valorPositivo,
  type ErrosPorCampo
} from '../../../shared/validacao'
import Campo from '../componentes/Campo'
import { useConfirmar } from '../componentes/useConfirmar'

/** Formulário de insumo: `/insumos/nova` e `/insumos/:id/editar`. */
export default function InsumoForm(): React.JSX.Element {
  const { id } = useParams()
  const ehNova = id === undefined
  const numeroId = Number(id)
  const idValido = Number.isInteger(numeroId) && numeroId > 0
  const idInvalido = !ehNova && !idValido

  const navegar = useNavigate()
  const { confirmar, modal } = useConfirmar()

  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoInsumo>('filamento')
  const [material, setMaterial] = useState('')
  const [cor, setCor] = useState('')
  const [marca, setMarca] = useState('')
  const [pesoGramas, setPesoGramas] = useState('')
  const [preco, setPreco] = useState('')
  const [erros, setErros] = useState<ErrosPorCampo>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(!ehNova && !idInvalido)
  const [salvando, setSalvando] = useState(false)

  // Carrega o insumo existente: o setState acontece na resposta (callback).
  useEffect(() => {
    if (ehNova || idInvalido) return undefined

    let vivo = true
    void window.api.insumos.obter(numeroId).then((resultado) => {
      if (!vivo) return
      if (resultado.ok) {
        const insumo = resultado.dados
        setNome(insumo.nome)
        setTipo(insumo.tipo)
        setMaterial(insumo.material ?? '')
        setCor(insumo.cor ?? '')
        setMarca(insumo.marca ?? '')
        setPesoGramas(String(insumo.pesoTotalGramas))
        setPreco(centavosParaCampo(insumo.precoCentavos))
      } else {
        setErroGeral(resultado.erro)
      }
      setCarregando(false)
    })
    return () => {
      vivo = false
    }
  }, [ehNova, idInvalido, numeroId])

  async function salvar(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault()

    const aviso = errosPorCampo([
      ['nome', obrigatorio(nome, 'o nome do insumo')],
      ['pesoGramas', paraGramas(pesoGramas)],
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
      tipo,
      material,
      cor,
      marca,
      pesoGramas,
      preco
    }
    const resultado = ehNova
      ? await window.api.insumos.criar(entrada)
      : await window.api.insumos.atualizar({ ...entrada, id: numeroId })

    setSalvando(false)
    if (!resultado.ok) {
      if (resultado.campos) setErros(resultado.campos)
      else setErroGeral(resultado.erro)
      return
    }
    navegar('/insumos')
  }

  async function excluir(): Promise<void> {
    const resultado = await window.api.insumos.excluir(numeroId)
    if (!resultado.ok) {
      setErroGeral(resultado.erro)
      return
    }
    navegar('/insumos')
  }

  function pedirExclusao(): void {
    confirmar({
      titulo: 'Excluir insumo',
      mensagem: `Excluir o insumo "${nome}"? Esta ação não pode ser desfeita.`,
      rotuloConfirmar: 'Excluir',
      aoConfirmar: excluir
    })
  }

  if (idInvalido) {
    return (
      <section>
        <h2>Editar insumo</h2>
        <p className="erro-geral" role="alert">
          Insumo não encontrado.
        </p>
        <p>
          <Link className="voltar" to="/insumos">
            ← Voltar para insumos
          </Link>
        </p>
      </section>
    )
  }

  if (carregando) {
    return (
      <section>
        <h2>{ehNova ? 'Novo insumo' : 'Editar insumo'}</h2>
        <p className="vazio">Carregando…</p>
      </section>
    )
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>{ehNova ? 'Novo insumo' : 'Editar insumo'}</h2>
        <Link className="voltar" to="/insumos">
          ← Voltar para insumos
        </Link>
      </div>

      {erroGeral && (
        <p className="erro-geral" role="alert">
          {erroGeral}
        </p>
      )}

      <form className="formulario" onSubmit={salvar} noValidate>
        <Campo
          id="nome"
          rotulo="Nome"
          erro={erros.nome}
          input={{
            value: nome,
            onChange: (evento) => setNome(evento.target.value),
            placeholder: 'Ex.: PLA preto 1 kg',
            autoFocus: ehNova
          }}
        />

        <Campo
          id="tipo"
          rotulo="Tipo"
          erro={erros.tipo}
          select={{
            value: tipo,
            onChange: (evento) => {
              if (ehTipoInsumo(evento.target.value)) setTipo(evento.target.value)
            }
          }}
        >
          {TIPOS_INSUMO.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </Campo>

        <Campo
          id="material"
          rotulo="Material"
          ajuda="Opcional. Ex.: PLA, PETG, ABS, TPU, resina."
          input={{
            value: material,
            onChange: (evento) => setMaterial(evento.target.value),
            placeholder: 'Ex.: PLA'
          }}
        />

        <Campo
          id="cor"
          rotulo="Cor"
          input={{
            value: cor,
            onChange: (evento) => setCor(evento.target.value),
            placeholder: 'Ex.: Preto'
          }}
        />

        <Campo
          id="marca"
          rotulo="Marca"
          input={{
            value: marca,
            onChange: (evento) => setMarca(evento.target.value),
            placeholder: 'Ex.: Voolt3D'
          }}
        />

        <Campo
          id="peso-gramas"
          rotulo="Peso total do rolo (g)"
          erro={erros.pesoGramas}
          ajuda="Peso em gramas, maior que zero. Ex.: 1000."
          input={{
            value: pesoGramas,
            onChange: (evento) => setPesoGramas(evento.target.value),
            placeholder: '1000',
            inputMode: 'numeric'
          }}
        />

        <Campo
          id="preco"
          rotulo="Preço pago (R$)"
          erro={erros.preco}
          ajuda="Quanto você pagou pelo rolo. Aceita vírgula (ex.: 89,90)."
          input={{
            value: preco,
            onChange: (evento) => setPreco(evento.target.value),
            placeholder: '89,90',
            inputMode: 'decimal'
          }}
        />

        <div className="form-acoes">
          <button type="submit" className="botao principal" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
          <Link className="botao" to="/insumos">
            Cancelar
          </Link>
          {!ehNova && (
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

      {modal}
    </section>
  )
}
