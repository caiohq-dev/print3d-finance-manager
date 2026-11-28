// Configurações da calculadora guardadas em `configuracoes` como texto decimal.
// Chaves ausentes voltam com os padrões; a validação acontece ao salvar.
import type { DatabaseSync } from 'node:sqlite'
import { CONFIGURACOES_PADRAO, MENSAGEM_MARGEM_TAXA, paraNumero } from '../../shared/calculadora'
import type { ConfiguracoesCalculadora, Resultado } from '../../shared/tipos'
import type { ErrosPorCampo } from '../../shared/validacao'

const MENSAGEM_CARREGAR = 'Não foi possível carregar as configurações da calculadora.'
const MENSAGEM_SALVAR = 'Não foi possível salvar as configurações da calculadora.'
const MENSAGEM_CAMPOS = 'Confira os campos destacados.'

const CHAVES: Record<keyof ConfiguracoesCalculadora, string> = {
  tarifaKwh: 'tarifa_kwh',
  potenciaW: 'potencia_w',
  embalagem: 'embalagem',
  perdas: 'perdas',
  margem: 'margem',
  taxaPlataforma: 'taxa_plataforma'
}

/** Lê o que estiver salvo e completa o resto com os padrões. */
export function obterConfiguracoes(banco: DatabaseSync): Resultado<ConfiguracoesCalculadora> {
  try {
    const linhas = banco.prepare('SELECT chave, valor FROM configuracoes').all() as unknown as {
      chave: string
      valor: string
    }[]
    const salvas = new Map(linhas.map((linha) => [linha.chave, linha.valor]))

    return {
      ok: true,
      dados: {
        tarifaKwh: salvas.get(CHAVES.tarifaKwh) ?? CONFIGURACOES_PADRAO.tarifaKwh,
        potenciaW: salvas.get(CHAVES.potenciaW) ?? CONFIGURACOES_PADRAO.potenciaW,
        embalagem: salvas.get(CHAVES.embalagem) ?? CONFIGURACOES_PADRAO.embalagem,
        perdas: salvas.get(CHAVES.perdas) ?? CONFIGURACOES_PADRAO.perdas,
        margem: salvas.get(CHAVES.margem) ?? CONFIGURACOES_PADRAO.margem,
        taxaPlataforma: salvas.get(CHAVES.taxaPlataforma) ?? CONFIGURACOES_PADRAO.taxaPlataforma
      }
    }
  } catch {
    return { ok: false, erro: MENSAGEM_CARREGAR }
  }
}

/** Valida os seis parâmetros e grava todos juntos, numa transação. */
export function salvarConfiguracoes(
  banco: DatabaseSync,
  entrada: ConfiguracoesCalculadora
): Resultado<ConfiguracoesCalculadora> {
  const campos: ErrosPorCampo = {}
  const valores: Partial<Record<keyof ConfiguracoesCalculadora, number>> = {}

  const ler = (chave: keyof ConfiguracoesCalculadora, rotulo: string): void => {
    const resultado = paraNumero(entrada?.[chave])
    if (!resultado.ok) {
      campos[chave] = resultado.erro === 'Informe um valor.' ? `Informe ${rotulo}.` : resultado.erro
      return
    }
    valores[chave] = resultado.valor
  }

  ler('tarifaKwh', 'a tarifa de energia')
  ler('potenciaW', 'a potência da impressora')
  ler('embalagem', 'o custo de embalagem')
  ler('perdas', 'o percentual de perdas')
  ler('margem', 'a margem desejada')
  ler('taxaPlataforma', 'a taxa da plataforma')

  if (valores.potenciaW !== undefined && valores.potenciaW <= 0) {
    campos.potenciaW = 'Informe uma potência maior que zero.'
  }

  if (
    valores.margem !== undefined &&
    valores.taxaPlataforma !== undefined &&
    valores.margem + valores.taxaPlataforma >= 100
  ) {
    campos.margem = MENSAGEM_MARGEM_TAXA
    campos.taxaPlataforma = MENSAGEM_MARGEM_TAXA
  }

  if (Object.keys(campos).length > 0) {
    return { ok: false, erro: MENSAGEM_CAMPOS, campos }
  }

  try {
    banco.exec('BEGIN')
    const gravar = banco.prepare(
      `INSERT INTO configuracoes (chave, valor) VALUES (?, ?)
       ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`
    )
    for (const chave of Object.keys(CHAVES) as Array<keyof ConfiguracoesCalculadora>) {
      gravar.run(CHAVES[chave], numeroParaTexto(valores[chave] ?? 0))
    }
    banco.exec('COMMIT')
  } catch {
    try {
      banco.exec('ROLLBACK')
    } catch {
      // Se nem a transação abriu, não há o que desfazer.
    }
    return { ok: false, erro: MENSAGEM_SALVAR }
  }

  return obterConfiguracoes(banco)
}

/** `0.95` → `0,95`; inteiros ficam sem casas decimais. */
function numeroParaTexto(valor: number): string {
  return String(valor).replace('.', ',')
}
