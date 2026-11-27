import { describe, expect, it } from 'vitest'
import {
  analisarCsv,
  dataDaPlanilha,
  detectarSeparador,
  escaparCampo,
  juntarLinhaCsv,
  normalizarCabecalho
} from './csv'

describe('escaparCampo', () => {
  it('deixa texto simples como está', () => {
    expect(escaparCampo('Suporte de headset')).toBe('Suporte de headset')
  })

  it('coloca entre aspas quando há separador, aspas ou quebra de linha', () => {
    expect(escaparCampo('a;b')).toBe('"a;b"')
    expect(escaparCampo('a"b')).toBe('"a""b"')
    expect(escaparCampo('a\nb')).toBe('"a\nb"')
    expect(escaparCampo('a\r\nb')).toBe('"a\r\nb"')
  })
})

describe('juntarLinhaCsv', () => {
  it('junta com ponto e vírgula por padrão', () => {
    expect(juntarLinhaCsv(['a', 'b;c', 'd"e'])).toBe('a;"b;c";"d""e"')
  })

  it('aceita vírgula como separador', () => {
    expect(juntarLinhaCsv(['a', 'b,c'], ',')).toBe('a,"b,c"')
  })
})

describe('detectarSeparador', () => {
  it('reconhece ponto e vírgula e vírgula', () => {
    expect(detectarSeparador('data;cliente;valor')).toBe(';')
    expect(detectarSeparador('data,cliente,valor')).toBe(',')
  })

  it('ignora separadores dentro de aspas', () => {
    expect(detectarSeparador('"a;b",c,d')).toBe(',')
  })

  it('empate fica com ponto e vírgula', () => {
    expect(detectarSeparador('data;cliente,valor')).toBe(';')
    expect(detectarSeparador('uma coluna só')).toBe(';')
  })
})

describe('analisarCsv', () => {
  it('lê registros com CRLF e numera as linhas', () => {
    const registros = analisarCsv('a;b;c\r\nd;e;f\r\n')
    expect(registros).toEqual([
      { numero: 1, campos: ['a', 'b', 'c'] },
      { numero: 2, campos: ['d', 'e', 'f'] }
    ])
  })

  it('mantém separador, aspas duplicadas e quebra de linha dentro das aspas', () => {
    expect(analisarCsv('a;"b;c";d')).toEqual([{ numero: 1, campos: ['a', 'b;c', 'd'] }])
    expect(analisarCsv('a;"d""e"')).toEqual([{ numero: 1, campos: ['a', 'd"e'] }])

    const registros = analisarCsv('a;"linha1\nlinha2";c\nx;y;z')
    expect(registros[0]).toEqual({ numero: 1, campos: ['a', 'linha1\nlinha2', 'c'] })
    expect(registros[1]).toEqual({ numero: 3, campos: ['x', 'y', 'z'] })
  })

  it('aceita vírgula como separador', () => {
    expect(analisarCsv('a,b,c', ',')).toEqual([{ numero: 1, campos: ['a', 'b', 'c'] }])
  })

  it('texto vazio não gera registro e quebra no fim não cria linha extra', () => {
    expect(analisarCsv('')).toEqual([])
    expect(analisarCsv('a;b\n')).toHaveLength(1)
  })
})

describe('normalizarCabecalho', () => {
  it('ignora BOM, espaços, acentos e maiúsculas', () => {
    expect(normalizarCabecalho('\uFEFF Descrição ')).toBe('descricao')
    expect(normalizarCabecalho('Categoria')).toBe('categoria')
    expect(normalizarCabecalho('OBSERVAÇÃO')).toBe('observacao')
  })
})

describe('dataDaPlanilha', () => {
  it('aceita dd/mm/aaaa, d/m/aaaa e AAAA-MM-DD', () => {
    expect(dataDaPlanilha('06/11/2026')).toBe('2026-11-06')
    expect(dataDaPlanilha('6/11/2026')).toBe('2026-11-06')
    expect(dataDaPlanilha('2026-11-06')).toBe('2026-11-06')
  })

  it('recusa data que não existe e texto qualquer', () => {
    expect(dataDaPlanilha('30/02/2026')).toBeNull()
    expect(dataDaPlanilha('2026-13-01')).toBeNull()
    expect(dataDaPlanilha('ontem')).toBeNull()
  })
})
