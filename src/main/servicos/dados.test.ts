import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BOM } from '../../shared/csv'
import type { Despesa, EntradaDespesa, EntradaVenda, Resultado, Venda } from '../../shared/tipos'
import { migrar } from '../db/migrar'
import { criarDespesa, listarDespesas } from './despesas'
import { listarVendas, criarVenda } from './vendas'
import {
  backupAutomatico,
  fazerBackup,
  gerarCsvDespesas,
  gerarCsvVendas,
  gerarModelo,
  importarCsv,
  listarBackups,
  previsualizarImportacao,
  rotacionarBackups
} from './dados'

let pasta: string
let banco: DatabaseSync

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'financeiro-dados-'))
  banco = novoBanco()
})

afterEach(() => {
  banco.close()
  rmSync(pasta, { recursive: true, force: true })
})

function novoBanco(): DatabaseSync {
  const novo = new DatabaseSync(':memory:')
  novo.exec('PRAGMA foreign_keys = ON')
  migrar(novo)
  return novo
}

function dadosDe<T>(resultado: Resultado<T>): T {
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.dados
}

function arquivo(nome: string, conteudo: string | Buffer): string {
  const caminho = join(pasta, nome)
  writeFileSync(caminho, conteudo)
  return caminho
}

function criarVendaTeste(dados: Partial<EntradaVenda> = {}): Venda {
  return dadosDe(
    criarVenda(banco, {
      data: '2026-11-06',
      cliente: 'Maria',
      descricao: 'Suporte de headset',
      canal: 'Shopee',
      valor: '150,00',
      taxas: '12,50',
      observacao: '',
      ...dados
    })
  )
}

function criarDespesaTeste(dados: Partial<EntradaDespesa> = {}): Despesa {
  return dadosDe(
    criarDespesa(banco, {
      data: '2026-11-06',
      categoriaId: 1,
      descricao: 'PLA preto',
      fornecedor: 'Loja do Filamento',
      valor: '120,00',
      observacao: '',
      ...dados
    })
  )
}

function contar(tabela: 'vendas' | 'despesas'): number {
  const linha = banco.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get() as { n: number }
  return Number(linha.n)
}

const CABECALHO_VENDAS = 'data;cliente;descricao;canal;valor;taxas;observacao'
const CABECALHO_DESPESAS = 'data;categoria;descricao;fornecedor;valor;observacao'

describe('backup', () => {
  it('cria um arquivo válido e abrível, com nome, data e tamanho', async () => {
    criarVendaTeste()

    const resultado = await fazerBackup(banco, pasta, new Date(2026, 10, 26, 10, 5, 9))
    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return

    expect(resultado.dados.nome).toBe('financeiro-20261126-100509.db')
    expect(resultado.dados.criadoEm).toBe('2026-11-26 10:05:09')
    expect(resultado.dados.tamanhoBytes).toBeGreaterThan(0)
    expect(existsSync(join(pasta, resultado.dados.nome))).toBe(true)

    const aberto = new DatabaseSync(join(pasta, resultado.dados.nome))
    const categorias = aberto.prepare('SELECT COUNT(*) AS n FROM categorias').get() as { n: number }
    const vendas = aberto.prepare('SELECT COUNT(*) AS n FROM vendas').get() as { n: number }
    expect(Number(categorias.n)).toBe(11)
    expect(Number(vendas.n)).toBe(1)
    aberto.close()

    const lista = dadosDe(listarBackups(pasta))
    expect(lista).toHaveLength(1)
    expect(lista[0].nome).toBe(resultado.dados.nome)
  })

  it('mantém só os 30 backups mais recentes', () => {
    for (let dia = 1; dia <= 35; dia++) {
      const nome = `financeiro-202611${String(dia).padStart(2, '0')}-000000.db`
      writeFileSync(join(pasta, nome), '')
    }

    const removidos = rotacionarBackups(pasta)

    expect(removidos).toHaveLength(5)
    expect(removidos).toContain('financeiro-20261101-000000.db')
    expect(removidos).toContain('financeiro-20261105-000000.db')
    expect(existsSync(join(pasta, 'financeiro-20261101-000000.db'))).toBe(false)
    expect(existsSync(join(pasta, 'financeiro-20261106-000000.db'))).toBe(true)
    expect(existsSync(join(pasta, 'financeiro-20261135-000000.db'))).toBe(true)
    expect(dadosDe(listarBackups(pasta))).toHaveLength(30)
  })

  it('o backup automático roda uma vez por dia', async () => {
    const primeiro = await backupAutomatico(banco, pasta, new Date(2026, 10, 26, 8, 0, 0))
    expect(primeiro.ok).toBe(true)
    if (!primeiro.ok) return
    expect(primeiro.dados).not.toBeNull()

    const mesmoDia = await backupAutomatico(banco, pasta, new Date(2026, 10, 26, 20, 0, 0))
    expect(mesmoDia).toEqual({ ok: true, dados: null })
    expect(dadosDe(listarBackups(pasta))).toHaveLength(1)

    const outroDia = await backupAutomatico(banco, pasta, new Date(2026, 10, 27, 8, 0, 0))
    expect(outroDia.ok).toBe(true)
    if (!outroDia.ok) return
    expect(outroDia.dados).not.toBeNull()
    expect(dadosDe(listarBackups(pasta))).toHaveLength(2)
  })
})

describe('exportação CSV', () => {
  it('gera vendas no formato do Excel: BOM, ponto e vírgula, datas e vírgula decimal', () => {
    criarVendaTeste()

    const csv = dadosDe(gerarCsvVendas(banco, {}))
    expect(csv.linhas).toBe(1)
    expect(csv.texto.startsWith(BOM)).toBe(true)

    const linhas = csv.texto.replace(BOM, '').trimEnd().split('\r\n')
    expect(linhas[0]).toBe(CABECALHO_VENDAS)
    expect(linhas[1]).toBe('06/11/2026;Maria;Suporte de headset;Shopee;150,00;12,50;')
  })

  it('coloca entre aspas campos com ;, aspas e quebra de linha', () => {
    criarVendaTeste({
      descricao: 'Peça; "especial"\nsegunda linha',
      observacao: 'a;b'
    })

    const csv = dadosDe(gerarCsvVendas(banco, {}))
    const linhas = csv.texto.replace(BOM, '').trimEnd().split('\r\n')
    expect(linhas[1]).toContain('"Peça; ""especial""\nsegunda linha"')
    expect(linhas[1].endsWith('"a;b"')).toBe(true)
  })

  it('exporta despesas com o nome da categoria', () => {
    criarDespesaTeste()

    const csv = dadosDe(gerarCsvDespesas(banco, {}))
    const linhas = csv.texto.replace(BOM, '').trimEnd().split('\r\n')
    expect(linhas[0]).toBe(CABECALHO_DESPESAS)
    expect(linhas[1]).toBe('06/11/2026;Filamento / Resina;PLA preto;Loja do Filamento;120,00;')
  })

  it('filtra por período, com as duas pontas incluídas', () => {
    criarVendaTeste({ data: '2026-10-31' })
    criarVendaTeste({ data: '2026-11-01' })
    criarVendaTeste({ data: '2026-11-30' })
    criarVendaTeste({ data: '2026-12-01' })

    const csv = dadosDe(gerarCsvVendas(banco, { de: '2026-11-01', ate: '2026-11-30' }))
    expect(csv.linhas).toBe(2)
    const linhas = csv.texto.replace(BOM, '').trimEnd().split('\r\n')
    expect(linhas[1].startsWith('01/11/2026;')).toBe(true)
    expect(linhas[2].startsWith('30/11/2026;')).toBe(true)
  })

  it('recusa período inválido ou invertido', () => {
    const invalido = gerarCsvVendas(banco, { de: '2026-02-30' })
    expect(invalido.ok).toBe(false)
    if (!invalido.ok) expect(invalido.erro).toContain('inicial')

    const invertido = gerarCsvDespesas(banco, { de: '2026-12-01', ate: '2026-11-01' })
    expect(invertido.ok).toBe(false)
    if (!invertido.ok) expect(invertido.erro).toContain('depois')
  })

  it('gera modelo com cabeçalho e linha de exemplo', () => {
    const vendas = gerarModelo('vendas')
    expect(vendas.startsWith(BOM)).toBe(true)
    expect(vendas).toContain(CABECALHO_VENDAS)
    expect(vendas).toContain('06/11/2026;Maria;')

    const despesas = gerarModelo('despesas')
    expect(despesas).toContain(CABECALHO_DESPESAS)
    expect(despesas).toContain('Filamento / Resina')
  })
})

describe('importação CSV', () => {
  it('pré-visualiza e grava um CSV de vendas com ; e datas dd/mm/aaaa', () => {
    const caminho = arquivo(
      'vendas.csv',
      [
        CABECALHO_VENDAS,
        '06/11/2026;Maria;Suporte;Shopee;150,00;12,50;Cliente novo',
        '2026-11-07;;Peça pequena;;20,00;;'
      ].join('\r\n') + '\r\n'
    )

    const previa = dadosDe(previsualizarImportacao(banco, caminho, 'vendas', false))
    expect(previa).toMatchObject({
      tipo: 'vendas',
      nomeArquivo: 'vendas.csv',
      totalLinhas: 2,
      totalValorCentavos: 17000,
      erros: [],
      duplicatas: 0
    })
    expect(previa.previa).toHaveLength(2)
    expect(previa.previa[0]).toMatchObject({
      linha: 2,
      data: '06/11/2026',
      descricao: 'Suporte',
      detalhe: 'Maria · Shopee',
      valorCentavos: 15000
    })

    const resultado = dadosDe(importarCsv(banco, caminho, 'vendas', false))
    expect(resultado).toEqual({ gravadas: 2, categoriasCriadas: 0 })

    const lista = dadosDe(listarVendas(banco, { mes: 'todos' }))
    expect(lista.vendas).toHaveLength(2)
    expect(lista.vendas[0]).toMatchObject({
      data: '2026-11-07',
      cliente: null,
      descricao: 'Peça pequena',
      canal: null,
      valorCentavos: 2000,
      taxasCentavos: 0,
      observacao: null
    })
    expect(lista.vendas[1]).toMatchObject({
      data: '2026-11-06',
      cliente: 'Maria',
      valorCentavos: 15000,
      taxasCentavos: 1250
    })
  })

  it('uma linha ruim impede a gravação de todas e aponta a linha', () => {
    const caminho = arquivo(
      'vendas-ruim.csv',
      [
        CABECALHO_VENDAS,
        '06/11/2026;Maria;Suporte;;10,00;;',
        '31/02/2026;Maria;Data impossível;;20,00;;'
      ].join('\n')
    )

    const previa = dadosDe(previsualizarImportacao(banco, caminho, 'vendas', false))
    expect(previa.erros).toHaveLength(1)
    expect(previa.erros[0]).toMatch(/^linha 3: /)
    expect(previa.erros[0]).toContain('data inválida')

    const resultado = importarCsv(banco, caminho, 'vendas', false)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toContain('Nada foi importado')
    expect(contar('vendas')).toBe(0)
  })

  it('detecta vírgula como separador', () => {
    const caminho = arquivo(
      'vendas-virgula.csv',
      [
        'data,cliente,descricao,canal,valor,taxas,observacao',
        '06/11/2026,Maria,Suporte,Shopee,"150,00","12,50",'
      ].join('\n')
    )

    const resultado = dadosDe(importarCsv(banco, caminho, 'vendas', false))
    expect(resultado.gravadas).toBe(1)

    const venda = dadosDe(listarVendas(banco, { mes: 'todos' })).vendas[0]
    expect(venda).toMatchObject({ valorCentavos: 15000, taxasCentavos: 1250, cliente: 'Maria' })
  })

  it('lê arquivo em windows-1252 quando não é UTF-8 válido', () => {
    const conteudo = Buffer.from(
      `${CABECALHO_VENDAS}\n06/11/2026;João;Peça de manutenção;;20,00;;\n`,
      'latin1'
    )
    const caminho = arquivo('vendas-latin1.csv', conteudo)

    const resultado = dadosDe(importarCsv(banco, caminho, 'vendas', false))
    expect(resultado.gravadas).toBe(1)

    const venda = dadosDe(listarVendas(banco, { mes: 'todos' })).vendas[0]
    expect(venda.cliente).toBe('João')
    expect(venda.descricao).toBe('Peça de manutenção')
  })

  it('categoria inexistente é erro sem a opção e é criada com a opção', () => {
    const caminho = arquivo(
      'despesas.csv',
      [
        CABECALHO_DESPESAS,
        '06/11/2026;Filamento Especial;PLA;Loja;120,00;',
        '06/11/2026;energia;Luz;;80,00;'
      ].join('\n')
    )

    const semCriar = dadosDe(previsualizarImportacao(banco, caminho, 'despesas', false))
    expect(semCriar.erros).toHaveLength(1)
    expect(semCriar.erros[0]).toMatch(/^linha 2: /)
    expect(semCriar.erros[0]).toContain('não existe')

    const comCriar = dadosDe(previsualizarImportacao(banco, caminho, 'despesas', true))
    expect(comCriar.erros).toEqual([])

    const resultado = dadosDe(importarCsv(banco, caminho, 'despesas', true))
    expect(resultado).toEqual({ gravadas: 2, categoriasCriadas: 1 })

    const categoria = banco
      .prepare("SELECT conta_no_lucro FROM categorias WHERE nome = 'Filamento Especial'")
      .get() as { conta_no_lucro: number }
    expect(categoria.conta_no_lucro).toBe(1)
    expect(contar('despesas')).toBe(2)
  })

  it('avisa quantas linhas parecem já existir, sem bloquear', () => {
    criarVendaTeste({ data: '2026-11-06', descricao: 'Suporte', valor: '150,00' })

    const caminho = arquivo(
      'duplicada.csv',
      [CABECALHO_VENDAS, '06/11/2026;Outra pessoa;suporte;Outro canal;150,00;;'].join('\n')
    )

    const previa = dadosDe(previsualizarImportacao(banco, caminho, 'vendas', false))
    expect(previa.duplicatas).toBe(1)
    expect(previa.erros).toEqual([])

    const resultado = dadosDe(importarCsv(banco, caminho, 'vendas', false))
    expect(resultado.gravadas).toBe(1)
    expect(contar('vendas')).toBe(2)
  })

  it('a confirmação relê o arquivo e não grava se ele mudou para inválido', () => {
    const caminho = arquivo(
      'muda.csv',
      [CABECALHO_VENDAS, '06/11/2026;Maria;Suporte;;10,00;;'].join('\n')
    )
    expect(dadosDe(previsualizarImportacao(banco, caminho, 'vendas', false)).erros).toEqual([])

    writeFileSync(caminho, [CABECALHO_VENDAS, '31/02/2026;Maria;Suporte;;10,00;;'].join('\n'))

    const resultado = importarCsv(banco, caminho, 'vendas', false)
    expect(resultado.ok).toBe(false)
    if (!resultado.ok) expect(resultado.erro).toContain('linha 2')
    expect(contar('vendas')).toBe(0)
  })

  it('recusa arquivo vazio e arquivo sem as colunas obrigatórias', () => {
    const vazio = arquivo('vazio.csv', '')
    const semNada = previsualizarImportacao(banco, vazio, 'vendas', false)
    expect(semNada.ok).toBe(false)
    if (!semNada.ok) expect(semNada.erro).toContain('vazio')

    const semColunas = arquivo('sem-colunas.csv', 'data;cliente\n06/11/2026;Maria\n')
    const faltando = previsualizarImportacao(banco, semColunas, 'vendas', false)
    expect(faltando.ok).toBe(false)
    if (!faltando.ok) expect(faltando.erro).toContain('descricao')
  })

  it('ida e volta: exportar e importar em banco vazio reproduz os registros', () => {
    criarVendaTeste({
      data: '2026-10-31',
      cliente: 'Maria',
      descricao: 'Peça; "especial"',
      canal: 'Shopee',
      valor: '150,00',
      taxas: '12,50',
      observacao: 'Primeira linha\nSegunda linha'
    })
    criarVendaTeste({
      data: '2026-11-06',
      cliente: '',
      descricao: 'Sem extras',
      canal: '',
      valor: '20,00',
      taxas: '',
      observacao: ''
    })
    criarDespesaTeste({
      data: '2026-11-01',
      categoriaId: 1,
      descricao: 'PLA',
      fornecedor: 'Loja',
      valor: '120,00',
      observacao: ''
    })
    criarDespesaTeste({
      data: '2026-11-02',
      categoriaId: 10,
      descricao: 'Impressora',
      fornecedor: '',
      valor: '2000,00',
      observacao: 'Investimento'
    })

    const caminhoVendas = arquivo('vendas-export.csv', dadosDe(gerarCsvVendas(banco, {})).texto)
    const caminhoDespesas = arquivo(
      'despesas-export.csv',
      dadosDe(gerarCsvDespesas(banco, {})).texto
    )

    const destino = novoBanco()
    try {
      expect(dadosDe(importarCsv(destino, caminhoVendas, 'vendas', false)).gravadas).toBe(2)
      expect(dadosDe(importarCsv(destino, caminhoDespesas, 'despesas', false)).gravadas).toBe(2)

      const vendasOrigem = dadosDe(listarVendas(banco, { mes: 'todos' })).vendas
      const vendasDestino = dadosDe(listarVendas(destino, { mes: 'todos' })).vendas
      expect(vendasDestino.map(resumirVenda)).toEqual(vendasOrigem.map(resumirVenda))

      const despesasOrigem = dadosDe(listarDespesas(banco, { mes: 'todos' })).despesas
      const despesasDestino = dadosDe(listarDespesas(destino, { mes: 'todos' })).despesas
      expect(despesasDestino.map(resumirDespesa)).toEqual(despesasOrigem.map(resumirDespesa))
    } finally {
      destino.close()
    }
  })
})

function resumirVenda(venda: Venda): Record<string, unknown> {
  return {
    data: venda.data,
    cliente: venda.cliente,
    descricao: venda.descricao,
    canal: venda.canal,
    valorCentavos: venda.valorCentavos,
    taxasCentavos: venda.taxasCentavos,
    observacao: venda.observacao
  }
}

function resumirDespesa(despesa: Despesa): Record<string, unknown> {
  return {
    data: despesa.data,
    categoria: despesa.categoriaNome,
    descricao: despesa.descricao,
    fornecedor: despesa.fornecedor,
    valorCentavos: despesa.valorCentavos,
    observacao: despesa.observacao
  }
}
