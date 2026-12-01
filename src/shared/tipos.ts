// Contrato entre renderer e renderer/main. O renderer só enxerga o que está aqui.
// Código puro: sem Electron e sem DOM.

/** Resposta de todo método da API para o renderer. `erro` é mensagem pronta para o usuário. */
export type Resultado<T> =
  { ok: true; dados: T } | { ok: false; erro: string; campos?: Record<string, string> }

/** Informações básicas do app (etapa 01). */
export type AppInfo = {
  versao: string
  caminhoBanco: string
}

/** Categoria como o renderer enxerga (sem `snake_case` do banco). */
export type Categoria = {
  id: number
  nome: string
  contaNoLucro: boolean
  ativa: boolean
}

/** Categoria na lista, com a quantidade de despesas que usam dela. */
export type CategoriaResumo = Categoria & {
  quantidadeDespesas: number
}

/** O que o formulário de categoria envia para criar/editar. */
export type EntradaCategoria = {
  nome: string
  contaNoLucro: boolean
}

/** Despesa como o renderer enxerga (sem `snake_case` do banco). */
export type Despesa = {
  id: number
  data: string
  categoriaId: number
  categoriaNome: string
  /** `false` quando a categoria é investimento (fica fora do lucro). */
  contaNoLucro: boolean
  descricao: string
  fornecedor: string | null
  valorCentavos: number
  observacao: string | null
  criadoEm: string
  atualizadoEm: string
}

/** Filtros da lista de despesas. `mes: 'todos'` busca no histórico inteiro. */
export type FiltroDespesas = {
  mes: string
  /** Busca em descrição e fornecedor, sem diferenciar maiúsculas/minúsculas. */
  q?: string
  categoriaId?: number | null
}

/** Despesas de um mês (ou de todos os meses) com os totais do que foi filtrado. */
export type ListaDespesas = {
  /** Mês consultado ou `'todos'`. */
  mes: string
  despesas: Despesa[]
  totalCentavos: number
  /** Parte do total vinda de categorias que não contam no lucro. */
  totalInvestimentoCentavos: number
}

/** O que o formulário de despesa envia. `valor` é o texto digitado (aceita vírgula). */
export type EntradaDespesa = {
  data: string
  categoriaId: number
  descricao: string
  fornecedor: string
  valor: string
  observacao: string
}

/** Venda como o renderer enxerga (sem `snake_case` do banco). */
export type Venda = {
  id: number
  data: string
  cliente: string | null
  descricao: string
  canal: string | null
  valorCentavos: number
  taxasCentavos: number
  /** `valor_centavos - taxas_centavos`, calculado no serviço. */
  liquidoCentavos: number
  observacao: string | null
  /** Produto escolhido no formulário; `null` em venda livre. */
  produtoId: number | null
  /** Nome do produto no momento da consulta (o produto pode ter sido excluído). */
  produtoNome: string | null
  criadoEm: string
  atualizadoEm: string
}

/** Filtros da lista de vendas. `mes: 'todos'` busca no histórico inteiro. */
export type FiltroVendas = {
  mes: string
  /** Busca em cliente e descrição, sem diferenciar maiúsculas/minúsculas. */
  q?: string
  canal?: string
}

/** Vendas de um mês (ou de todos os meses) com os totais do que foi filtrado. */
export type ListaVendas = {
  /** Mês consultado ou `'todos'`. */
  mes: string
  vendas: Venda[]
  /** Faturamento bruto: soma de `valorCentavos`. */
  totalCentavos: number
  totalTaxasCentavos: number
  /** Receita líquida: faturamento bruto − taxas. */
  totalLiquidoCentavos: number
}

/** O que o formulário de venda envia. `valor` e `taxas` são o texto digitado. */
export type EntradaVenda = {
  data: string
  cliente: string
  descricao: string
  canal: string
  valor: string
  taxas: string
  observacao: string
  /** Produto escolhido; ausente/`null` = venda sem produto. */
  produtoId?: number | null
}

/** Indicadores do mês do resumo (todos em centavos, exceto `margem`). */
export type ResumoIndicadores = {
  mes: string
  faturamentoBrutoCentavos: number
  taxasCentavos: number
  /** Faturamento bruto − taxas. */
  receitaLiquidaCentavos: number
  /** Despesas de categorias com `contaNoLucro = true`. */
  despesasLucroCentavos: number
  /** Receita líquida − despesas do lucro. Pode ser negativo. */
  lucroCentavos: number
  /** Despesas de investimento, fora do lucro. */
  investimentosCentavos: number
  /** Lucro ÷ faturamento bruto, em %, com uma casa decimal. `0` sem faturamento. */
  margem: number
}

/** Linha do bloco "Despesas por categoria". */
export type DespesaCategoriaResumo = {
  categoriaId: number
  categoriaNome: string
  contaNoLucro: boolean
  valorCentavos: number
  /** Valor ÷ total de despesas do mês, em %, com uma casa decimal. */
  percentualDoTotal: number
}

/** Linha do bloco "Vendas por canal". Vendas sem canal viram "Sem canal". */
export type VendaCanalResumo = {
  canal: string
  quantidade: number
  faturamentoBrutoCentavos: number
}

/** Linha do bloco "Últimos 12 meses". */
export type MesResumo = {
  mes: string
  faturamentoBrutoCentavos: number
  despesasLucroCentavos: number
  lucroCentavos: number
}

/** Tudo o que a tela de resumo mostra para o mês selecionado. */
export type ResumoMensal = {
  indicadores: ResumoIndicadores
  despesasPorCategoria: DespesaCategoriaResumo[]
  vendasPorCanal: VendaCanalResumo[]
  /** 12 meses em ordem crescente, terminando no mês selecionado. */
  ultimosMeses: MesResumo[]
}

/** Tipo de dados que pode ser exportado ou importado em CSV. */
export type TipoDados = 'vendas' | 'despesas'

/** Backup existente na pasta de backups. */
export type BackupInfo = {
  nome: string
  /** Data e hora tiradas do nome do arquivo, `AAAA-MM-DD HH:MM:SS` (local). */
  criadoEm: string
  tamanhoBytes: number
}

/** Período opcional da exportação (datas `AAAA-MM-DD`, inclusivas). */
export type PeriodoExportacao = {
  de?: string
  ate?: string
}

/** Linha da pré-visualização da importação, já pronta para a tela. */
export type LinhaPreviaImportacao = {
  /** Linha física no arquivo (1 = cabeçalho). */
  linha: number
  data: string
  descricao: string
  /** Cliente/canal (vendas) ou categoria/fornecedor (despesas). */
  detalhe: string
  valorCentavos: number
}

/** Análise do CSV antes de importar. `erros` vazio = pode confirmar. */
export type PreviaImportacao = {
  tipo: TipoDados
  nomeArquivo: string
  /** Linhas de dados (sem o cabeçalho), inclusive as que têm erro. */
  totalLinhas: number
  totalValorCentavos: number
  /** Primeiras linhas válidas, para conferência. */
  previa: LinhaPreviaImportacao[]
  /** Mensagens no formato "linha N: motivo". */
  erros: string[]
  /** Linhas que parecem já existir (mesma data, descrição e valor). */
  duplicatas: number
}

/** Resultado da importação confirmada. */
export type ResultadoImportacao = {
  gravadas: number
  categoriasCriadas: number
}

/** Arquivo gerado por exportação ou modelo. `null` no retorno = diálogo cancelado. */
export type ArquivoGerado = {
  caminho: string
  linhas: number
}

/** Tipo de insumo aceito no cadastro (etapa 09). */
export type TipoInsumo = 'filamento' | 'resina' | 'outro'

/** Insumo como o renderer enxerga (sem `snake_case` do banco). */
export type Insumo = {
  id: number
  nome: string
  tipo: TipoInsumo
  material: string | null
  cor: string | null
  marca: string | null
  pesoTotalGramas: number
  precoCentavos: number
  ativo: boolean
}

/** O que o formulário de insumo envia. Peso e preço são o texto digitado. */
export type EntradaInsumo = {
  nome: string
  tipo: TipoInsumo
  material: string
  cor: string
  marca: string
  pesoGramas: string
  preco: string
}

/**
 * Produto com custo detalhado (etapa 10). O custo é uma **estimativa
 * informativa** calculada com o preço atual do insumo e as configurações da
 * calculadora; ele não é descontado do lucro mensal.
 */
export type Produto = {
  id: number
  nome: string
  insumoId: number
  insumoNome: string
  pesoGramas: number
  horasImpressao: number
  /** Preço de venda usado para preencher a venda. */
  precoCentavos: number
  ativo: boolean
  /** Material + energia + embalagem + perdas, com as configurações atuais. */
  custoCentavos: number
  /** `precoCentavos - custoCentavos` (antes das taxas da venda). */
  lucroCentavos: number
  /** Lucro ÷ preço, em %, com uma casa decimal. */
  margemPercentual: number
  /** Preço que a calculadora sugeriria com a margem/taxa configuradas. */
  precoSugeridoCentavos: number
}

/** O que o formulário de produto envia. Peso, horas e preço são texto digitado. */
export type EntradaProduto = {
  nome: string
  insumoId: number
  pesoGramas: string
  horas: string
  preco: string
}

/**
 * Parâmetros da calculadora guardados em `configuracoes` como texto decimal.
 * A conversão para número acontece só na calculadora (etapa 09).
 */
export type ConfiguracoesCalculadora = {
  tarifaKwh: string
  potenciaW: string
  embalagem: string
  perdas: string
  margem: string
  taxaPlataforma: string
}

/** Forma de `window.api`, derivada dos tipos acima. */
export type Api = {
  app: {
    info: () => Promise<Resultado<AppInfo>>
  }
  categorias: {
    listar: () => Promise<Resultado<CategoriaResumo[]>>
    obter: (id: number) => Promise<Resultado<CategoriaResumo>>
    criar: (entrada: EntradaCategoria) => Promise<Resultado<Categoria>>
    atualizar: (entrada: EntradaCategoria & { id: number }) => Promise<Resultado<Categoria>>
    definirAtiva: (entrada: { id: number; ativa: boolean }) => Promise<Resultado<Categoria>>
    excluir: (id: number) => Promise<Resultado<null>>
  }
  despesas: {
    listar: (filtro: FiltroDespesas) => Promise<Resultado<ListaDespesas>>
    obter: (id: number) => Promise<Resultado<Despesa>>
    criar: (entrada: EntradaDespesa) => Promise<Resultado<Despesa>>
    atualizar: (entrada: EntradaDespesa & { id: number }) => Promise<Resultado<Despesa>>
    excluir: (id: number) => Promise<Resultado<null>>
  }
  vendas: {
    listar: (filtro: FiltroVendas) => Promise<Resultado<ListaVendas>>
    obter: (id: number) => Promise<Resultado<Venda>>
    criar: (entrada: EntradaVenda) => Promise<Resultado<Venda>>
    atualizar: (entrada: EntradaVenda & { id: number }) => Promise<Resultado<Venda>>
    excluir: (id: number) => Promise<Resultado<null>>
    /** Canais já usados + os sugeridos, sem repetir. */
    canais: () => Promise<Resultado<string[]>>
  }
  resumo: {
    /** Indicadores e blocos de um mês (`AAAA-MM`) em uma chamada só. */
    obter: (mes: string) => Promise<Resultado<ResumoMensal>>
  }
  dados: {
    /** Backups existentes em `<userData>/backups`, do mais novo para o mais antigo. */
    listarBackups: () => Promise<Resultado<BackupInfo[]>>
    /** Cria um backup agora e mantém só os 30 mais recentes. */
    fazerBackup: () => Promise<Resultado<BackupInfo>>
    /** Abre a pasta de backups no explorador de arquivos. */
    abrirPastaBackups: () => Promise<Resultado<null>>
    /** Exporta em CSV; `null` quando o usuário cancela o diálogo. */
    exportar: (
      entrada: { tipo: TipoDados } & PeriodoExportacao
    ) => Promise<Resultado<ArquivoGerado | null>>
    /** Salva o modelo CSV do tipo escolhido; `null` quando o diálogo é cancelado. */
    baixarModelo: (tipo: TipoDados) => Promise<Resultado<ArquivoGerado | null>>
    /** Abre o diálogo, guarda o caminho no main e devolve a pré-visualização. */
    escolherImportacao: (entrada: {
      tipo: TipoDados
      criarCategorias: boolean
    }) => Promise<Resultado<PreviaImportacao | null>>
    /** Relê o mesmo arquivo e refaz a validação (ex.: ao marcar "criar categorias"). */
    previsualizarImportacao: (entrada: {
      criarCategorias: boolean
    }) => Promise<Resultado<PreviaImportacao>>
    /** Relê o arquivo, faz backup e grava tudo em uma transação. */
    confirmarImportacao: (entrada: {
      criarCategorias: boolean
    }) => Promise<Resultado<ResultadoImportacao>>
  }
  insumos: {
    /** Todos os insumos, ativos primeiro. */
    listar: () => Promise<Resultado<Insumo[]>>
    /** Só os ativos, para a calculadora. */
    listarAtivos: () => Promise<Resultado<Insumo[]>>
    obter: (id: number) => Promise<Resultado<Insumo>>
    criar: (entrada: EntradaInsumo) => Promise<Resultado<Insumo>>
    atualizar: (entrada: EntradaInsumo & { id: number }) => Promise<Resultado<Insumo>>
    definirAtivo: (entrada: { id: number; ativo: boolean }) => Promise<Resultado<Insumo>>
    excluir: (id: number) => Promise<Resultado<null>>
  }
  produtos: {
    /** Todos os produtos, ativos primeiro, com custo/lucro estimados. */
    listar: () => Promise<Resultado<Produto[]>>
    /** Só os ativos, para o formulário de venda. */
    listarAtivos: () => Promise<Resultado<Produto[]>>
    obter: (id: number) => Promise<Resultado<Produto>>
    criar: (entrada: EntradaProduto) => Promise<Resultado<Produto>>
    atualizar: (entrada: EntradaProduto & { id: number }) => Promise<Resultado<Produto>>
    definirAtivo: (entrada: { id: number; ativo: boolean }) => Promise<Resultado<Produto>>
    excluir: (id: number) => Promise<Resultado<null>>
  }
  calculadora: {
    /** Parâmetros salvos; chaves ausentes voltam com os padrões. */
    obterConfiguracoes: () => Promise<Resultado<ConfiguracoesCalculadora>>
    salvarConfiguracoes: (
      entrada: ConfiguracoesCalculadora
    ) => Promise<Resultado<ConfiguracoesCalculadora>>
  }
}
