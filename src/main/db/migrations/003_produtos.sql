-- Migration 003 — etapa 10: produtos com custo detalhado (informativo).
-- O custo do produto NÃO é descontado do lucro mensal: o filamento já entra
-- como despesa. A venda guarda o produto escolhido apenas como referência.
CREATE TABLE produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
  peso_gramas REAL NOT NULL CHECK (peso_gramas > 0),
  horas_impressao REAL NOT NULL CHECK (horas_impressao > 0),
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
);
CREATE INDEX idx_produtos_insumo ON produtos(insumo_id);

-- Produto excluído não apaga a venda: só o vínculo fica nulo.
ALTER TABLE vendas ADD COLUMN produto_id INTEGER REFERENCES produtos(id) ON DELETE SET NULL;
CREATE INDEX idx_vendas_produto ON vendas(produto_id);
