import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { migrar } from './migrar'
import { migrations } from './migrations'

// Testes de fumaça da etapa 01: migrations reais em banco :memory:.

function novoBanco(): DatabaseSync {
  const banco = new DatabaseSync(':memory:')
  banco.exec('PRAGMA foreign_keys = ON')
  return banco
}

function bancoMigrado(): DatabaseSync {
  const banco = novoBanco()
  migrar(banco)
  return banco
}

function linhas(banco: DatabaseSync, sql: string, ...params: unknown[]): Record<string, unknown>[] {
  return banco.prepare(sql).all(...(params as never[])) as Record<string, unknown>[]
}

function contar(banco: DatabaseSync, sql: string): number {
  const linha = banco.prepare(sql).get()
  return Number(linha?.['n'])
}

function nomesDasTabelas(banco: DatabaseSync): string[] {
  return linhas(
    banco,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  ).map((linha) => String(linha['name']))
}

const CATEGORIAS_INICIAIS = [
  'Filamento / Resina',
  'Energia',
  'Embalagem',
  'Frete',
  'Manutenção e peças',
  'Impostos (ex.: DAS do MEI)',
  'Marketing',
  'Software e assinaturas',
  'Ferramentas e acessórios',
  'Equipamento (investimento)',
  'Outros'
]

describe('migrations (banco :memory:)', () => {
  it('cria as 6 tabelas do modelo (e os índices)', () => {
    const banco = bancoMigrado()
    const tabelas = nomesDasTabelas(banco)

    expect(tabelas).toContain('categorias')
    expect(tabelas).toContain('vendas')
    expect(tabelas).toContain('despesas')
    expect(tabelas).toContain('insumos')
    expect(tabelas).toContain('produtos')
    expect(tabelas).toContain('configuracoes')
    expect(tabelas).toContain('schema_migrations')

    const indices = linhas(
      banco,
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'"
    ).map((linha) => String(linha['name']))
    expect(indices).toEqual(
      expect.arrayContaining([
        'idx_vendas_data',
        'idx_vendas_produto',
        'idx_despesas_data',
        'idx_despesas_categoria',
        'idx_produtos_insumo'
      ])
    )
    banco.close()
  })

  it('aplicar as migrations duas vezes não falha nem duplica nada', () => {
    const banco = bancoMigrado()
    const tabelasAntes = nomesDasTabelas(banco)
    const categoriasAntes = contar(banco, 'SELECT COUNT(*) AS n FROM categorias')

    expect(() => migrar(banco)).not.toThrow()

    expect(nomesDasTabelas(banco)).toEqual(tabelasAntes)
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM categorias')).toBe(categoriasAntes)
    // Cada migration registrada uma única vez.
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM schema_migrations')).toBe(3)
    banco.close()
  })

  it('as categorias iniciais existem uma única vez', () => {
    const banco = bancoMigrado()
    migrar(banco) // segunda aplicação não pode duplicar o seed

    const categorias = linhas(
      banco,
      'SELECT nome, conta_no_lucro, ativa FROM categorias ORDER BY id'
    )
    expect(categorias.map((linha) => String(linha['nome']))).toEqual(CATEGORIAS_INICIAIS)

    // Nomes únicos (mesmo o COLLATE NOCASE da tabela garantindo isso).
    expect(new Set(CATEGORIAS_INICIAIS).size).toBe(CATEGORIAS_INICIAIS.length)

    for (const categoria of categorias) {
      const esperado = String(categoria['nome']) === 'Equipamento (investimento)' ? 0 : 1
      expect(Number(categoria['conta_no_lucro'])).toBe(esperado)
      expect(Number(categoria['ativa'])).toBe(1)
    }
    banco.close()
  })

  it('recusa despesa com categoria inexistente (chave estrangeira ativa)', () => {
    const banco = bancoMigrado()
    const inserir = (categoriaId: number): void => {
      banco
        .prepare(
          'INSERT INTO despesas (data, categoria_id, descricao, valor_centavos) VALUES (?, ?, ?, ?)'
        )
        .run('2026-11-06', categoriaId, 'Teste', 1000)
    }

    expect(() => inserir(999999)).toThrow()
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM despesas')).toBe(0)

    // Controle: com categoria válida, grava normalmente.
    const valida = Number(banco.prepare('SELECT id FROM categorias LIMIT 1').get()?.['id'])
    expect(() => inserir(valida)).not.toThrow()
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM despesas')).toBe(1)
    banco.close()
  })

  it('recusa venda com valor zero ou taxas maiores que o valor (CHECK)', () => {
    const banco = bancoMigrado()
    const inserir = (valor: number, taxas: number): void => {
      banco
        .prepare(
          'INSERT INTO vendas (data, descricao, valor_centavos, taxas_centavos) VALUES (?, ?, ?, ?)'
        )
        .run('2026-11-06', 'Teste', valor, taxas)
    }

    expect(() => inserir(0, 0)).toThrow() // valor_centavos > 0
    expect(() => inserir(-100, 0)).toThrow()
    expect(() => inserir(1000, 1001)).toThrow() // taxas <= valor
    expect(() => inserir(1000, 1000)).not.toThrow() // taxas iguais ao valor é permitido
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM vendas')).toBe(1)
    banco.close()
  })

  it('recusa insumo com tipo, peso, preço ou ativo inválidos (CHECK)', () => {
    const banco = bancoMigrado()
    const inserir = (dados: {
      tipo?: string
      peso?: number
      preco?: number
      ativo?: number
    }): void => {
      banco
        .prepare(
          `INSERT INTO insumos (nome, tipo, peso_total_gramas, preco_centavos, ativo)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          'Teste',
          dados.tipo ?? 'filamento',
          dados.peso ?? 1000,
          dados.preco ?? 8990,
          dados.ativo ?? 1
        )
    }

    expect(() => inserir({ tipo: 'plastico' })).toThrow()
    expect(() => inserir({ peso: 0 })).toThrow()
    expect(() => inserir({ peso: -10 })).toThrow()
    expect(() => inserir({ preco: 0 })).toThrow()
    expect(() => inserir({ preco: -1 })).toThrow()
    expect(() => inserir({ ativo: 2 })).toThrow()
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM insumos')).toBe(0)

    // Controle: valores válidos gravam; tipo e ativo têm padrão.
    expect(() => inserir({})).not.toThrow()
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM insumos')).toBe(1)
    banco.close()
  })

  it('aplicar as migrations novas num banco já populado preserva os dados existentes', () => {
    const banco = novoBanco()
    // Simula a instalação antiga: só a 001 aplicada e já com dados do usuário.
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

    // As tabelas das etapas 09 e 10 ainda não existem antes das migrations.
    expect(nomesDasTabelas(banco)).not.toContain('insumos')
    expect(nomesDasTabelas(banco)).not.toContain('produtos')
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM schema_migrations')).toBe(1)

    expect(() => migrar(banco)).not.toThrow()

    expect(nomesDasTabelas(banco)).toEqual(
      expect.arrayContaining(['insumos', 'produtos', 'configuracoes'])
    )
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM schema_migrations')).toBe(3)

    // Nada do usuário se perdeu.
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM categorias')).toBe(CATEGORIAS_INICIAIS.length)
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM despesas')).toBe(1)
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM vendas')).toBe(1)
    expect(
      banco
        .prepare('SELECT valor_centavos FROM despesas WHERE descricao = ?')
        .get('Conta de luz')?.['valor_centavos']
    ).toBe(12345)

    // E as tabelas novas funcionam no banco atualizado.
    expect(() =>
      banco
        .prepare(
          `INSERT INTO insumos (nome, tipo, peso_total_gramas, preco_centavos)
           VALUES (?, ?, ?, ?)`
        )
        .run('PLA preto', 'filamento', 1000, 8990)
    ).not.toThrow()
    const insumoId = Number(banco.prepare('SELECT id FROM insumos LIMIT 1').get()?.['id'])
    expect(() =>
      banco
        .prepare(
          `INSERT INTO produtos (nome, insumo_id, peso_gramas, horas_impressao, preco_centavos)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run('Suporte', insumoId, 120, 3.5, 3241)
    ).not.toThrow()
    banco.close()
  })

  it('aplicar a 003 num banco já populado preserva as vendas e o vínculo fica nulo', () => {
    const banco = novoBanco()
    // Instalação da etapa 09: 001 e 002 já aplicadas, com uma venda registrada.
    banco.exec(`
      CREATE TABLE schema_migrations (
        id TEXT PRIMARY KEY,
        aplicada_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      )
    `)
    for (const migration of migrations.slice(0, 2)) {
      banco.exec(migration.sql)
      banco.prepare('INSERT INTO schema_migrations (id) VALUES (?)').run(migration.id)
    }

    banco
      .prepare(
        'INSERT INTO vendas (data, descricao, valor_centavos, taxas_centavos) VALUES (?, ?, ?, ?)'
      )
      .run('2026-11-06', 'Suporte antigo', 15000, 1500)

    expect(nomesDasTabelas(banco)).not.toContain('produtos')

    expect(() => migrar(banco)).not.toThrow()

    expect(nomesDasTabelas(banco)).toContain('produtos')
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM schema_migrations')).toBe(3)

    // A venda antiga continua e sem produto vinculado.
    const venda = banco.prepare('SELECT descricao, valor_centavos, produto_id FROM vendas').get()
    expect(venda?.['descricao']).toBe('Suporte antigo')
    expect(venda?.['valor_centavos']).toBe(15000)
    expect(venda?.['produto_id']).toBeNull()
    banco.close()
  })

  it('recusa produto com insumo inexistente, peso, tempo, preço ou ativo inválidos', () => {
    const banco = bancoMigrado()
    const insumoId = Number(
      banco
        .prepare(
          `INSERT INTO insumos (nome, tipo, peso_total_gramas, preco_centavos)
           VALUES ('PLA', 'filamento', 1000, 8990) RETURNING id`
        )
        .get()?.['id']
    )

    const inserir = (dados: {
      insumoId?: number
      peso?: number
      horas?: number
      preco?: number
      ativo?: number
    }): void => {
      banco
        .prepare(
          `INSERT INTO produtos
             (nome, insumo_id, peso_gramas, horas_impressao, preco_centavos, ativo)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          'Teste',
          dados.insumoId ?? insumoId,
          dados.peso ?? 120,
          dados.horas ?? 3.5,
          dados.preco ?? 3241,
          dados.ativo ?? 1
        )
    }

    expect(() => inserir({ insumoId: 999999 })).toThrow() // FK
    expect(() => inserir({ peso: 0 })).toThrow()
    expect(() => inserir({ peso: -1 })).toThrow()
    expect(() => inserir({ horas: 0 })).toThrow()
    expect(() => inserir({ preco: 0 })).toThrow()
    expect(() => inserir({ ativo: 2 })).toThrow()
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM produtos')).toBe(0)

    // Controle: valores válidos gravam; ativo tem padrão.
    expect(() => inserir({})).not.toThrow()
    expect(contar(banco, 'SELECT COUNT(*) AS n FROM produtos')).toBe(1)

    // Insumo usado por produto não pode ser excluído (RESTRICT).
    expect(() => banco.prepare('DELETE FROM insumos WHERE id = ?').run(insumoId)).toThrow()
    banco.close()
  })

  it('excluir o produto mantém a venda e zera só o vínculo (SET NULL)', () => {
    const banco = bancoMigrado()
    const insumoId = Number(
      banco
        .prepare(
          `INSERT INTO insumos (nome, tipo, peso_total_gramas, preco_centavos)
           VALUES ('PLA', 'filamento', 1000, 8990) RETURNING id`
        )
        .get()?.['id']
    )
    const produtoId = Number(
      banco
        .prepare(
          `INSERT INTO produtos (nome, insumo_id, peso_gramas, horas_impressao, preco_centavos)
           VALUES ('Suporte', ?, 120, 3.5, 3241) RETURNING id`
        )
        .get(insumoId)?.['id']
    )
    banco
      .prepare(
        `INSERT INTO vendas (data, descricao, valor_centavos, taxas_centavos, produto_id)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run('2026-11-06', 'Suporte', 3241, 0, produtoId)

    expect(() => banco.prepare('DELETE FROM produtos WHERE id = ?').run(produtoId)).not.toThrow()

    const venda = banco.prepare('SELECT descricao, valor_centavos, produto_id FROM vendas').get()
    expect(venda?.['descricao']).toBe('Suporte')
    expect(venda?.['valor_centavos']).toBe(3241)
    expect(venda?.['produto_id']).toBeNull()
    banco.close()
  })
})
