import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { CONFIGURACOES_PADRAO, MENSAGEM_MARGEM_TAXA } from '../../shared/calculadora'
import type { ConfiguracoesCalculadora } from '../../shared/tipos'
import { migrar } from '../db/migrar'
import { obterConfiguracoes, salvarConfiguracoes } from './configuracoes'

// Configurações da calculadora: `configuracoes` guarda texto decimal.

let banco: DatabaseSync

beforeEach(() => {
  banco = new DatabaseSync(':memory:')
  banco.exec('PRAGMA foreign_keys = ON')
  migrar(banco)
})

const VALIDAS: ConfiguracoesCalculadora = {
  tarifaKwh: '1,25',
  potenciaW: '200',
  embalagem: '1,5',
  perdas: '5',
  margem: '40',
  taxaPlataforma: '12'
}

function obter(): ConfiguracoesCalculadora {
  const resultado = obterConfiguracoes(banco)
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.dados
}

describe('obter configurações', () => {
  it('sem nada salvo, devolve os padrões', () => {
    expect(obter()).toEqual(CONFIGURACOES_PADRAO)
  })

  it('mescla o que estiver salvo com os padrões', () => {
    banco
      .prepare('INSERT INTO configuracoes (chave, valor) VALUES (?, ?)')
      .run('tarifa_kwh', '1,10')

    const configuracoes = obter()
    expect(configuracoes.tarifaKwh).toBe('1,10')
    expect(configuracoes.potenciaW).toBe(CONFIGURACOES_PADRAO.potenciaW)
    expect(configuracoes.taxaPlataforma).toBe(CONFIGURACOES_PADRAO.taxaPlataforma)
  })
})

describe('salvar configurações', () => {
  it('grava os seis valores e relê em formato decimal com vírgula', () => {
    const resultado = salvarConfiguracoes(banco, VALIDAS)

    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return
    expect(resultado.dados).toEqual(VALIDAS)
    expect(obter()).toEqual(VALIDAS)

    // Cada chave foi gravada uma única vez.
    const linhas = banco
      .prepare('SELECT chave, valor FROM configuracoes ORDER BY chave')
      .all() as unknown as { chave: string; valor: string }[]
    expect(linhas).toHaveLength(6)
    expect(linhas.map((linha) => linha.chave)).toEqual([
      'embalagem',
      'margem',
      'perdas',
      'potencia_w',
      'tarifa_kwh',
      'taxa_plataforma'
    ])
  })

  it('aceita ponto decimal e salva no padrão do app', () => {
    const resultado = salvarConfiguracoes(banco, {
      ...VALIDAS,
      tarifaKwh: '0.95',
      embalagem: 'R$ 0,50'
    })

    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados.tarifaKwh).toBe('0,95')
      expect(resultado.dados.embalagem).toBe('0,5')
    }
  })

  it('salvar de novo atualiza em vez de duplicar', () => {
    salvarConfiguracoes(banco, VALIDAS)
    salvarConfiguracoes(banco, { ...VALIDAS, margem: '55' })

    expect(obter().margem).toBe('55')
    expect(
      banco.prepare("SELECT COUNT(*) AS n FROM configuracoes WHERE chave = 'margem'").get()?.['n']
    ).toBe(1)
  })

  it('recusa margem + taxa ≥ 100% com a mesma mensagem da calculadora', () => {
    for (const [margem, taxa] of [
      ['90', '10'],
      ['100', '0'],
      ['50', '60']
    ]) {
      const resultado = salvarConfiguracoes(banco, {
        ...VALIDAS,
        margem,
        taxaPlataforma: taxa
      })
      expect(resultado.ok).toBe(false)
      if (!resultado.ok) {
        expect(resultado.campos?.margem).toBe(MENSAGEM_MARGEM_TAXA)
        expect(resultado.campos?.taxaPlataforma).toBe(MENSAGEM_MARGEM_TAXA)
      }
    }

    // Nada foi gravado.
    expect(obter()).toEqual(CONFIGURACOES_PADRAO)
  })

  it('recusa campos vazios, texto, negativos e potência zero', () => {
    const vazio = salvarConfiguracoes(banco, { ...VALIDAS, tarifaKwh: '' })
    expect(vazio.ok).toBe(false)
    if (!vazio.ok) expect(vazio.campos?.tarifaKwh).toBe('Informe a tarifa de energia.')

    const texto = salvarConfiguracoes(banco, { ...VALIDAS, perdas: 'abc' })
    expect(texto.ok).toBe(false)
    if (!texto.ok) expect(texto.campos?.perdas).toBeDefined()

    const negativo = salvarConfiguracoes(banco, { ...VALIDAS, embalagem: '-1' })
    expect(negativo.ok).toBe(false)
    if (!negativo.ok) expect(negativo.campos?.embalagem).toBeDefined()

    const potencia = salvarConfiguracoes(banco, { ...VALIDAS, potenciaW: '0' })
    expect(potencia.ok).toBe(false)
    if (!potencia.ok) {
      expect(potencia.campos?.potenciaW).toBe('Informe uma potência maior que zero.')
    }

    expect(obter()).toEqual(CONFIGURACOES_PADRAO)
  })

  it('uma gravação inválida não apaga o que já estava salvo', () => {
    salvarConfiguracoes(banco, VALIDAS)
    const invalido = salvarConfiguracoes(banco, { ...VALIDAS, margem: '' })

    expect(invalido.ok).toBe(false)
    expect(obter()).toEqual(VALIDAS)
  })
})
