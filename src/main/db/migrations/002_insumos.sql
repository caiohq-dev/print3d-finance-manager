-- Migration 002 — etapa 09: insumos e configurações da calculadora.
-- O backup automático do dia é feito antes desta migration (src/main/db/inicializar.ts).
CREATE TABLE insumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'filamento' CHECK (tipo IN ('filamento', 'resina', 'outro')),
  material TEXT,
  cor TEXT,
  marca TEXT,
  peso_total_gramas INTEGER NOT NULL CHECK (peso_total_gramas > 0),
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
);

CREATE TABLE configuracoes (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
