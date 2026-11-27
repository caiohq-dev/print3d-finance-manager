import { useEffect, useState } from 'react'
import { dataBR } from '../../../shared/datas'
import { formatarBRL } from '../../../shared/dinheiro'
import type { BackupInfo, PreviaImportacao, TipoDados } from '../../../shared/tipos'
import Campo from '../componentes/Campo'

/** Mensagem de sucesso ou de erro mostrada abaixo das ações. */
type Mensagem = { tipo: 'sucesso' | 'erro'; texto: string }

/** Página "Dados": backup, exportação e importação do histórico. */
export default function Dados(): React.JSX.Element {
  return (
    <section>
      <div className="cabecalho-pagina">
        <h2>Dados</h2>
      </div>

      <p className="aviso">
        Backup do banco, exportação para o Excel e importação do histórico da planilha. Tudo fica
        neste computador — nenhum dado sai daqui.
      </p>

      <SecaoBackup />
      <SecaoExportar />
      <SecaoImportar />
    </section>
  )
}

// ---------- Backup ----------

function SecaoBackup(): React.JSX.Element {
  const [backups, setBackups] = useState<BackupInfo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState<Mensagem | null>(null)

  async function carregar(): Promise<void> {
    const resultado = await window.api.dados.listarBackups()
    if (resultado.ok) setBackups(resultado.dados)
    else setMensagem({ tipo: 'erro', texto: resultado.erro })
    setCarregando(false)
  }

  useEffect(() => {
    let vivo = true
    void window.api.dados.listarBackups().then((resultado) => {
      if (!vivo) return
      if (resultado.ok) setBackups(resultado.dados)
      else setMensagem({ tipo: 'erro', texto: resultado.erro })
      setCarregando(false)
    })
    return () => {
      vivo = false
    }
  }, [])

  async function fazerBackup(): Promise<void> {
    setOcupado(true)
    setMensagem(null)
    const resultado = await window.api.dados.fazerBackup()
    if (!resultado.ok) {
      setMensagem({ tipo: 'erro', texto: resultado.erro })
    } else {
      await carregar()
      setMensagem({ tipo: 'sucesso', texto: `Backup criado: ${resultado.dados.nome}` })
    }
    setOcupado(false)
  }

  async function abrirPasta(): Promise<void> {
    setMensagem(null)
    const resultado = await window.api.dados.abrirPastaBackups()
    if (!resultado.ok) setMensagem({ tipo: 'erro', texto: resultado.erro })
  }

  return (
    <section className="secao-dados">
      <h3>Backup</h3>
      <p className="secao-descricao">
        Um backup automático é feito ao abrir o app, uma vez por dia. A pasta guarda os{' '}
        <strong>30 backups mais recentes</strong>; os mais antigos são removidos sozinhos. O backup
        usa a cópia segura do próprio SQLite, então pode ser feito com o app aberto.
      </p>

      <div className="acoes-secao">
        <button
          type="button"
          className="botao principal"
          onClick={() => void fazerBackup()}
          disabled={ocupado}
        >
          {ocupado ? 'Fazendo backup…' : 'Fazer backup agora'}
        </button>
        <button type="button" className="botao" onClick={() => void abrirPasta()}>
          Abrir pasta de backups
        </button>
      </div>

      <Aviso mensagem={mensagem} />

      {carregando ? (
        <p className="vazio">Carregando backups…</p>
      ) : backups.length === 0 ? (
        <p className="vazio">Nenhum backup ainda.</p>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th>Arquivo</th>
              <th>Data e hora</th>
              <th className="numero">Tamanho</th>
            </tr>
          </thead>
          <tbody>
            {backups.map((backup) => (
              <tr key={backup.nome}>
                <td>{backup.nome}</td>
                <td>{formatarDataHora(backup.criadoEm)}</td>
                <td className="numero">{formatarTamanho(backup.tamanhoBytes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="aviso">
        Para restaurar um backup, feche o app e copie o arquivo escolhido por cima de{' '}
        <code>financeiro.db</code> na pasta de dados. O passo a passo está no <code>README.md</code>
        .
      </p>
    </section>
  )
}

// ---------- Exportar ----------

function SecaoExportar(): React.JSX.Element {
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [ocupado, setOcupado] = useState<TipoDados | null>(null)
  const [mensagem, setMensagem] = useState<Mensagem | null>(null)

  async function exportar(tipo: TipoDados): Promise<void> {
    setOcupado(tipo)
    setMensagem(null)

    const resultado = await window.api.dados.exportar({
      tipo,
      de: de === '' ? undefined : de,
      ate: ate === '' ? undefined : ate
    })

    if (!resultado.ok) {
      setMensagem({ tipo: 'erro', texto: resultado.erro })
    } else if (resultado.dados !== null) {
      setMensagem({
        tipo: 'sucesso',
        texto:
          `${resultado.dados.linhas} registro(s) exportado(s) para ` + `${resultado.dados.caminho}.`
      })
    }
    setOcupado(null)
  }

  return (
    <section className="secao-dados">
      <h3>Exportar para o Excel</h3>
      <p className="secao-descricao">
        Gera um arquivo CSV que abre direto no Excel em português: UTF-8 com BOM, separador{' '}
        <code>;</code>, datas <code>dd/mm/aaaa</code> e valores como <code>1234,56</code>. Sem
        período preenchido, exporta todo o histórico.
      </p>

      <div className="acoes-secao">
        <Campo
          id="exportar-de"
          rotulo="De (opcional)"
          input={{ type: 'date', value: de, onChange: (evento) => setDe(evento.target.value) }}
        />
        <Campo
          id="exportar-ate"
          rotulo="Até (opcional)"
          input={{ type: 'date', value: ate, onChange: (evento) => setAte(evento.target.value) }}
        />
        <button
          type="button"
          className="botao"
          onClick={() => void exportar('vendas')}
          disabled={ocupado !== null}
        >
          {ocupado === 'vendas' ? 'Exportando…' : 'Exportar vendas'}
        </button>
        <button
          type="button"
          className="botao"
          onClick={() => void exportar('despesas')}
          disabled={ocupado !== null}
        >
          {ocupado === 'despesas' ? 'Exportando…' : 'Exportar despesas'}
        </button>
      </div>

      <Aviso mensagem={mensagem} />
    </section>
  )
}

// ---------- Importar ----------

function SecaoImportar(): React.JSX.Element {
  const [tipo, setTipo] = useState<TipoDados>('vendas')
  const [criarCategorias, setCriarCategorias] = useState(false)
  const [previa, setPrevia] = useState<PreviaImportacao | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState<Mensagem | null>(null)

  function mudarTipo(novo: TipoDados): void {
    setTipo(novo)
    setCriarCategorias(false)
    setPrevia(null)
    setMensagem(null)
  }

  async function escolherArquivo(): Promise<void> {
    setOcupado(true)
    setMensagem(null)

    const resposta = await window.api.dados.escolherImportacao({ tipo, criarCategorias })
    if (!resposta.ok) setMensagem({ tipo: 'erro', texto: resposta.erro })
    else if (resposta.dados !== null) setPrevia(resposta.dados)

    setOcupado(false)
  }

  async function alternarCriarCategorias(valor: boolean): Promise<void> {
    setCriarCategorias(valor)
    if (previa === null) return

    // Relê o mesmo arquivo no main: a lista de erros muda com a opção.
    setOcupado(true)
    const resposta = await window.api.dados.previsualizarImportacao({ criarCategorias: valor })
    if (!resposta.ok) setMensagem({ tipo: 'erro', texto: resposta.erro })
    else setPrevia(resposta.dados)
    setOcupado(false)
  }

  async function confirmar(): Promise<void> {
    if (previa === null || previa.erros.length > 0) return

    setOcupado(true)
    setMensagem(null)

    const resposta = await window.api.dados.confirmarImportacao({ criarCategorias })
    if (!resposta.ok) {
      setMensagem({ tipo: 'erro', texto: resposta.erro })
      // O arquivo pode ter mudado desde a prévia: mostra o estado atual.
      const nova = await window.api.dados.previsualizarImportacao({ criarCategorias })
      if (nova.ok) setPrevia(nova.dados)
    } else {
      setPrevia(null)
      setMensagem({
        tipo: 'sucesso',
        texto:
          `${resposta.dados.gravadas} registro(s) importado(s)` +
          (resposta.dados.categoriasCriadas > 0
            ? ` e ${resposta.dados.categoriasCriadas} categoria(s) criada(s)`
            : '') +
          '. Confira as telas de Vendas, Despesas e Resumo.'
      })
    }

    setOcupado(false)
  }

  async function salvarModelo(): Promise<void> {
    setOcupado(true)
    setMensagem(null)

    const resposta = await window.api.dados.baixarModelo(tipo)
    if (!resposta.ok) setMensagem({ tipo: 'erro', texto: resposta.erro })
    else if (resposta.dados !== null) {
      setMensagem({ tipo: 'sucesso', texto: `Modelo salvo em ${resposta.dados.caminho}.` })
    }

    setOcupado(false)
  }

  return (
    <section className="secao-dados">
      <h3>Importar da planilha</h3>
      <p className="secao-descricao">
        Traz o histórico de um arquivo CSV. A importação <strong>só acrescenta</strong> registros;
        não edita nem apaga o que já existe. Antes de gravar, é feito um backup automático, e o
        arquivo inteiro é gravado em uma única transação: se houver qualquer erro, nada entra.
      </p>

      <div className="acoes-secao">
        <Campo
          id="importar-tipo"
          rotulo="Tipo de dados"
          select={{
            value: tipo,
            onChange: (evento) => mudarTipo(evento.target.value as TipoDados)
          }}
        >
          <option value="vendas">Vendas</option>
          <option value="despesas">Despesas</option>
        </Campo>

        <button
          type="button"
          className="botao principal"
          onClick={() => void escolherArquivo()}
          disabled={ocupado}
        >
          Escolher arquivo CSV…
        </button>
        <button
          type="button"
          className="botao"
          onClick={() => void salvarModelo()}
          disabled={ocupado}
        >
          Salvar modelo CSV
        </button>
      </div>

      {tipo === 'despesas' && (
        <label className="checkbox">
          <input
            type="checkbox"
            checked={criarCategorias}
            onChange={(evento) => void alternarCriarCategorias(evento.target.checked)}
            disabled={ocupado}
          />
          Criar categorias que não existem (contam no lucro)
        </label>
      )}

      <Aviso mensagem={mensagem} />

      {previa !== null && (
        <PreviaImportacaoDados previa={previa} ocupado={ocupado} aoConfirmar={confirmar} />
      )}
    </section>
  )
}

function PreviaImportacaoDados(props: {
  previa: PreviaImportacao
  ocupado: boolean
  aoConfirmar: () => Promise<void>
}): React.JSX.Element {
  const { previa, ocupado, aoConfirmar } = props
  const temErros = previa.erros.length > 0

  return (
    <div className="previa-importacao">
      <p>
        <strong>{previa.nomeArquivo}</strong> — {previa.totalLinhas} linha(s), total de{' '}
        {formatarBRL(previa.totalValorCentavos)}.
      </p>

      {previa.duplicatas > 0 && (
        <p className="aviso-duplicata" role="status">
          {previa.duplicatas} linha(s) parecem já existir (mesma data, descrição e valor). A
          importação não bloqueia, mas confira para não duplicar.
        </p>
      )}

      {temErros ? (
        <div className="erro-geral" role="alert">
          <strong>Nada será importado enquanto houver erros:</strong>
          <ul className="lista-erros">
            {previa.erros.map((erro, indice) => (
              <li key={indice}>{erro}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="sucesso">Nenhum erro encontrado. Confira as primeiras linhas e confirme.</p>
      )}

      {previa.previa.length > 0 && (
        <table className="tabela">
          <thead>
            <tr>
              <th>Linha</th>
              <th>Data</th>
              <th>Descrição</th>
              <th>{previa.tipo === 'vendas' ? 'Cliente / Canal' : 'Categoria / Fornecedor'}</th>
              <th className="numero">Valor</th>
            </tr>
          </thead>
          <tbody>
            {previa.previa.map((linha) => (
              <tr key={linha.linha}>
                <td>{linha.linha}</td>
                <td>{linha.data}</td>
                <td>{linha.descricao}</td>
                <td>{linha.detalhe}</td>
                <td className="numero">{formatarBRL(linha.valorCentavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="acoes-secao">
        <button
          type="button"
          className="botao principal"
          onClick={() => void aoConfirmar()}
          disabled={ocupado || temErros || previa.totalLinhas === 0}
        >
          {ocupado ? 'Importando…' : 'Confirmar importação'}
        </button>
        <span className="aviso">Um backup é feito automaticamente antes de gravar.</span>
      </div>
    </div>
  )
}

// ---------- Auxiliares ----------

function Aviso({ mensagem }: { mensagem: Mensagem | null }): React.JSX.Element | null {
  if (mensagem === null) return null
  return (
    <p
      className={mensagem.tipo === 'erro' ? 'erro-geral' : 'sucesso'}
      role={mensagem.tipo === 'erro' ? 'alert' : 'status'}
    >
      {mensagem.texto}
    </p>
  )
}

const formatadorNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** `2026-11-26 10:05:09` → `26/11/2026 10:05:09`. */
function formatarDataHora(texto: string): string {
  return `${dataBR(texto.slice(0, 10))} ${texto.slice(11, 19)}`
}

/** Tamanho legível para a lista de backups. */
function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${formatadorNumero.format(bytes / 1024)} KB`
  return `${formatadorNumero.format(bytes / (1024 * 1024))} MB`
}
