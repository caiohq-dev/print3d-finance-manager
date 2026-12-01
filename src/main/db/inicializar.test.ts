import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { migrar } from './migrar'
import { migrations } from './migrations'
import { prepararBanco } from './inicializar'

// O backup automático do dia tem de acontecer ANTES das migrations novas.

let pasta: string

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'financeiro-inicializar-'))
})

afterEach(() => {
  rmSync(pasta, { recursive: true, force: true })
})

function nomesDasTabelas(banco: DatabaseSync): string[] {
  return (
    banco
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      )
      .all() as unknown as { name: string }[]
  ).map((linha) => linha.name)
}

/** Banco como numa instalação antiga: só a 001 aplicada, com dados do usuário. */
function bancoPopuladoSoComInicial(): DatabaseSync {
  const banco = new DatabaseSync(':memory:')
  banco.exec('PRAGMA foreign_keys = ON')
  banco.exec(`
    CREATE TABLE schema_migrations (
      id TEXT PRIMARY KEY,
      aplicada_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    )
  `)
  banco.exec(migrations[0].sql)
  banco.prepare('INSERT INTO schema_migrations (id) VALUES (?)').run(migrations[0].id)

  const categoriaId = Number(
    banco.prepare("SELECT id FROM categorias WHERE nome = 'Energia'").get()?.['id']
  )
  banco
    .prepare(
      'INSERT INTO despesas (data, categoria_id, descricao, valor_centavos) VALUES (?, ?, ?, ?)'
    )
    .run('2026-11-06', categoriaId, 'Conta de luz', 12345)
  banco
    .prepare(
      'INSERT INTO vendas (data, descricao, valor_centavos, taxas_centavos) VALUES (?, ?, ?, ?)'
    )
    .run('2026-11-06', 'Suporte', 15000, 1500)
  return banco
}

describe('prepararBanco', () => {
  it('no primeiro uso não faz backup e aplica todas as migrations', async () => {
    const banco = new DatabaseSync(':memory:')
    const resultado = await prepararBanco(banco, pasta, new Date(2026, 10, 27, 10, 0, 0))

    expect(resultado).toEqual({ backup: null, erroBackup: null })
    expect(nomesDasTabelas(banco)).toEqual(
      expect.arrayContaining([
        'categorias',
        'vendas',
        'despesas',
        'insumos',
        'produtos',
        'configuracoes'
      ])
    )
    expect(banco.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get()?.['n']).toBe(
      migrations.length
    )
    // Nada de backup numa pasta vazia.
    expect(existsSync(pasta) ? readdirSync(pasta) : []).toEqual([])
    banco.close()
  })

  it('num banco já populado, o backup acontece antes e não tem as tabelas novas', async () => {
    const banco = bancoPopuladoSoComInicial()
    const agora = new Date(2026, 10, 27, 10, 0, 0)

    const resultado = await prepararBanco(banco, pasta, agora)

    expect(resultado.erroBackup).toBeNull()
    expect(resultado.backup).not.toBeNull()
    if (resultado.backup === null) return

    // O backup existe no disco e é uma cópia consistente do banco ANTIGO.
    const caminhoBackup = join(pasta, resultado.backup.nome)
    expect(existsSync(caminhoBackup)).toBe(true)

    const copia = new DatabaseSync(caminhoBackup)
    const tabelasDaCopia = nomesDasTabelas(copia)
    expect(tabelasDaCopia).not.toContain('insumos')
    expect(tabelasDaCopia).not.toContain('produtos')
    expect(tabelasDaCopia).not.toContain('configuracoes')
    expect(copia.prepare('SELECT COUNT(*) AS n FROM despesas').get()?.['n']).toBe(1)
    copia.close()

    // O banco em uso recebeu a 002 e a 003 e manteve os dados.
    expect(nomesDasTabelas(banco)).toEqual(
      expect.arrayContaining(['insumos', 'produtos', 'configuracoes'])
    )
    expect(banco.prepare('SELECT COUNT(*) AS n FROM despesas').get()?.['n']).toBe(1)
    expect(banco.prepare('SELECT COUNT(*) AS n FROM vendas').get()?.['n']).toBe(1)
    banco.close()
  })

  it('na segunda abertura do mesmo dia não repete o backup', async () => {
    const primeiro = bancoPopuladoSoComInicial()
    const agora = new Date(2026, 10, 27, 10, 0, 0)
    const um = await prepararBanco(primeiro, pasta, agora)
    expect(um.backup).not.toBeNull()
    primeiro.close()

    // Simula reabrir o app: banco já migrado e backup do dia já existe.
    const segundo = bancoPopuladoSoComInicial()
    migrar(segundo)
    const dois = await prepararBanco(segundo, pasta, new Date(2026, 10, 27, 15, 30, 0))

    expect(dois).toEqual({ backup: null, erroBackup: null })
    expect(nomesDasTabelas(segundo)).toContain('insumos')
    expect(nomesDasTabelas(segundo)).toContain('produtos')
    segundo.close()
  })

  it('falha do backup vira erro registrável, mas as migrations seguem', async () => {
    // Um arquivo no lugar da pasta de backups faz o backup falhar.
    const caminhoImpossivel = join(pasta, 'nao-e-pasta')
    writeFileSync(caminhoImpossivel, 'x')

    const banco = bancoPopuladoSoComInicial()
    const resultado = await prepararBanco(
      banco,
      caminhoImpossivel,
      new Date(2026, 10, 27, 10, 0, 0)
    )

    expect(resultado.backup).toBeNull()
    expect(resultado.erroBackup).not.toBeNull()
    // Mesmo sem backup, o banco é atualizado.
    expect(nomesDasTabelas(banco)).toEqual(
      expect.arrayContaining(['insumos', 'produtos', 'configuracoes'])
    )
    expect(banco.prepare('SELECT COUNT(*) AS n FROM despesas').get()?.['n']).toBe(1)
    banco.close()
  })
})
