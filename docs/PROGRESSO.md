# Progresso

Este arquivo é a **memória entre sessões**. O agente lê no início e atualiza no fim de cada etapa.

Última atualização: 01/12/2026 — etapa 10 concluída.

## Etapas

- [x] 01 — Fundação do projeto
- [x] 02 — Utilitários (dinheiro e datas) + Categorias
- [x] 03 — Despesas
- [x] 04 — Vendas
- [x] 05 — Resumo mensal
- [x] 06 — Conforto e qualidade
- [x] 07 — Backup, exportar e importar
- [x] 08 — Empacotamento (instalador)
- [x] 09 — (opcional) Insumos e calculadora de custo
- [x] 10 — Produtos com custo detalhado e escolha na venda

### Etapa 01 — o que foi feito

- Projeto montado com electron-vite (template `react-ts`), TypeScript estrito, `react-router` com `HashRouter`, Vitest e electron-builder.
- Janela principal com `contextIsolation`, `sandbox`, sem `nodeIntegration`, CSP no `index.html`, navegação e janelas novas bloqueadas, DevTools só em desenvolvimento, menu padrão removido em produção e instância única (`requestSingleInstanceLock`).
- Banco: `src/main/db/conexao.ts` (pasta `-dev` em desenvolvimento, `FINANCEIRO_DB` sobrescreve, `PRAGMA foreign_keys = ON`, sem WAL, fecha ao sair) e `src/main/db/migrar.ts` (migrations em transação, registradas em `schema_migrations`, idempotente, roda antes de abrir a janela).
- `001_inicial.sql` com tabelas, índices e as 11 categorias iniciais, importada com `?raw` e listada em `migrations/index.ts`.
- IPC base: `Resultado<T>` em `src/shared/tipos.ts`, preload expondo `window.api` com `app.info()` (versão + caminho do banco) e declaração de tipos derivada do contrato.
- Renderer: layout com menu (Resumo · Vendas · Despesas · Categorias), páginas placeholder "Em construção", `estilo.css`; a Resumo mostra caminho do banco e versão em letra pequena.
- `README.md`, `.gitignore`, repositório git iniciado, smoke de empacotamento (`npm run pack`) executado.

### Etapa 02 — o que foi feito

- `src/shared/dinheiro.ts`: `paraCentavos` converte **só por manipulação de string** (nunca `parseFloat`) — aceita `12`, `12,5`, `12,50`, `1.234,56`, `R$ 1.234,56`, `12.50`, `1.234` (= 1234 reais), `1.234.567` e rejeita vazio, texto, negativo, mais de 2 casas decimais e valores acima de R$ 999.999.999,99, **cada rejeição com a sua mensagem**. Mais `formatarBRL` (Intl `pt-BR`, respeitando o espaço não separável U+00A0) e `centavosParaCampo`.
- `src/shared/datas.ts`: `hoje()`/`mesAtual()` (dia e mês **locais**, por getters locais), `dataBR`, `nomeDoMes` (lista própria de nomes em português), `mesAnterior`/`mesProximo` (viram o ano), `intervaloDoMes` → `[inicio, fimExclusivo)`, `mesValidoOuAtual` e `dataValida` (rejeita `2026-02-30`). Nenhum `new Date('AAAA-MM-DD')`.
- `src/shared/validacao.ts`: `obrigatorio`, `monetario`, `data` (devolvem `{ ok, erro }`) e `errosPorCampo` (mapa de mensagens por campo), usados no renderer (resposta imediata) e no main.
- Componentes base: `Campo` (rótulo + ajuda + input + mensagem de erro, com `aria-invalid`/`aria-describedby`), `ConfirmarModal` (Esc fecha, foco inicial no **Cancelar** e o foco volta para o elemento que estava ativo antes de abrir) e o hook `useConfirmar` para usar o modal em duas linhas.
- **CRUD de categorias ponta a ponta**: serviço `src/main/servicos/categorias.ts` (recebe a conexão, tem o SQL e a regra de negócio, devolve `Resultado<T>`), 6 handlers finos em `src/main/ipc/categorias.ts` (canais `categorias:listar|obter|criar|atualizar|definirAtiva|excluir`, validando id e entrada), `window.api.categorias` no preload e as páginas `/categorias`, `/categorias/nova` e `/categorias/:id/editar`.
- Lista mostra nome, "Conta no lucro?" (Sim/Não), situação (Ativa/Inativa) e quantidade de despesas (a consulta usa subconsulta e funciona mesmo sem despesas).
- Nome único comparando `TRIM(nome) COLLATE NOCASE` (maiúsculas/minúsculas e espaços nas pontas ignorados); duplicado devolve a mensagem **no campo** `nome`.
- Desativar/reativar por botão; excluir só sem despesas e sempre com `ConfirmarModal`. Se a categoria tem despesas, a própria tela mostra a mensagem do serviço mandando desativar (sem abrir modal) e o `ON DELETE RESTRICT` do banco segura por baixo.
- Rotas nova/edição usam `key` para não compartilhar o estado do formulário.
- Testes novos (Vitest, banco `:memory:` com as migrations reais): `src/shared/dinheiro.test.ts`, `src/shared/datas.test.ts`, `src/shared/validacao.test.ts` e `src/main/servicos/categorias.test.ts` (criar, duplicado variando maiúsculas/espaços, editar, desativar/reativar, excluir, exclusão bloqueada com despesa inserida direto no banco). Total: **70 testes passando**.

### Etapa 03 — o que foi feito

- **Navegação de mês reutilizável:** `NavegacaoMes` lê `?mes=AAAA-MM` da URL (via `useMesDaUrl`, que usa `useSearchParams` + `mesValidoOuAtual`) e mostra `← mês anterior`, o nome do mês (ex.: "novembro de 2026"), `próximo mês →` e o link "Mês atual". Os links mantêm os demais parâmetros da tela, então serve para despesas, vendas e resumo.
- **Camadas de despesas:** serviço `src/main/servicos/despesas.ts` (listar por mês com totais, obter, criar, atualizar, excluir; recebe a conexão), handlers finos em `src/main/ipc/despesas.ts` (canais `despesas:listar|obter|criar|atualizar|excluir`), `window.api.despesas` no preload e contrato em `src/shared/tipos.ts` (`Despesa`, `ListaDespesas`, `EntradaDespesa`).
- **Validação no main:** data válida, categoria existente, descrição obrigatória e valor maior que zero, com mensagens por campo (`data`, `categoriaId`, `descricao`, `valor`). O formulário repete a validação para resposta imediata e, em erro, mantém tudo o que foi digitado. `valor` chega como texto e o serviço converte com `paraCentavos` (aceita `1.234,56`). Helper novo `valorPositivo` em `validacao.ts` centraliza a regra "maior que zero".
- **Lista `/despesas`:** colunas Data, Categoria, Descrição, Fornecedor, Valor e ações (Editar/Excluir); ordem `data DESC, id DESC`; categoria com `conta_no_lucro = 0` marcada como "(investimento)"; rodapé com **total do mês** e, quando houver, o total de investimento (fora do lucro). Mês vazio mostra "Nenhuma despesa neste mês" e botão para adicionar. Exclusão com `ConfirmarModal` e mensagem de sucesso.
- **Formulário `/despesas/nova` e `/despesas/:id/editar`:** data padrão hoje, categoria só entre as **ativas** (na edição, a categoria atual entra mesmo inativa), descrição, fornecedor, valor (vírgula aceita) e observação. Ao salvar, volta para a lista **do mês da data salva** com mensagem de sucesso; "Voltar"/"Cancelar" usam o `?mes=` de origem, então a edição mantém o mês da lista.
- **`Campo`** ganhou uma variante para `<select>` (prop `select` + `children`), sem `cloneElement` e sem quebrar o uso com `input` nas categorias. CSS ganhou estilo de `select`/`input[type=date]`, navegação de mês, rodapé de tabela e mensagem de sucesso.
- **Testes novos:** `src/main/servicos/despesas.test.ts` (10 testes) cobrindo conversão `1.234,56` → `123456`, valor/data inválidos sem gravar, valor zero, categoria inexistente, edição com atualização de `atualizado_em`, exclusão, id inexistente (erro, não exceção), bordas de mês (31/10, 01/11, 30/11, 01/12), totais (inclusive investimento) e ordenação no mesmo dia. Total: **80 testes passando**.

### Etapa 04 — o que foi feito

- **Camadas de vendas**, no mesmo padrão das despesas: serviço `src/main/servicos/vendas.ts` (listar por mês com totais, obter, criar, atualizar, excluir e listar canais; recebe a conexão), handlers finos em `src/main/ipc/vendas.ts` (canais `vendas:listar|obter|criar|atualizar|excluir|canais`), `window.api.vendas` no preload e contrato em `src/shared/tipos.ts` (`Venda`, `ListaVendas`, `EntradaVenda`).
- **Lista `/vendas?mes=AAAA-MM`:** colunas Data, Cliente, Descrição, Canal, Valor, Taxas, Líquido (valor − taxas) e ações; ordem `data DESC, id DESC`; rodapé com **faturamento bruto**, **taxas** e **receita líquida** do mês. Mês vazio mostra "Nenhuma venda neste mês." e botão para adicionar. Exclusão com `ConfirmarModal` e mensagem de sucesso.
- **Formulário `/vendas/nova` e `/vendas/:id/editar`:** data padrão hoje, cliente opcional, descrição obrigatória (exemplo "Suporte de headset, PLA preto"), canal como texto livre com `<datalist>` (canais já usados + Shopee, Mercado Livre, Instagram, WhatsApp e Presencial, sem repetir), valor cobrado, taxas opcionais (em branco conta como 0) e observação. Ao salvar, volta para a lista **do mês da data salva** com mensagem de sucesso.
- **Validação no main** (repetida no formulário para resposta imediata): data válida, descrição não vazia, valor maior que zero, taxas não negativas e **não maiores que o valor** — esta última com mensagem no campo `taxas` ("As taxas não podem ser maiores que o valor cobrado."). Em erro, o formulário mantém tudo o que foi digitado.
- **Testes novos:** `src/main/servicos/vendas.test.ts` (14 testes) cobrindo `150,00`/`12,50` → `15000`/`1250`/líquido `13750`, taxas maiores que o valor sem gravar, campos opcionais como `NULL`, taxas vazias = 0, validações, edição com `atualizado_em`, exclusão, id inexistente (erro "não encontrada", não exceção), bordas de mês (31/10, 01/11, 30/11, 01/12), totais, ordenação no mesmo dia e canais sem duplicata; mais 4 testes de `taxasOpcionais` em `validacao.test.ts`. Total: **99 testes passando**.

### Etapa 05 — o que foi feito

- **Tela `/resumo?mes=AAAA-MM`** com o `NavegacaoMes`; a rota inicial `/` agora redireciona para `/resumo` (sem `?mes`, o `useMesDaUrl` abre o mês atual) e o menu aponta para ela. Em destaque: faturamento bruto, taxas, receita líquida, despesas do lucro, **lucro do mês** (vermelho e com o sinal `−` quando negativo) e margem (`0%` sem faturamento). Os investimentos aparecem **à parte**, com a nota "fora do cálculo do lucro".
- **Três blocos:** despesas por categoria (valor e % do total de despesas, maiores primeiro, com a marca "(investimento)"); vendas por canal (quantidade e faturamento bruto, vendas sem canal como "Sem canal"); últimos 12 meses terminando no mês selecionado (faturamento bruto, despesas do lucro, lucro), cada mês como link para `/resumo?mes=...`, meses vazios com zeros e linha de total.
- **Serviço `src/main/servicos/resumo.ts`** com uma função por bloco (`calcularIndicadores`, `listarDespesasPorCategoria`, `listarVendasPorCanal`, `listarUltimosMeses`) e `obterResumo` juntando tudo. Recebe a conexão, tem o SQL e devolve `Resultado<T>` em camelCase.
- **Uma consulta por bloco:** indicadores em uma consulta com subselects; categorias com `GROUP BY`; canais com `GROUP BY` da expressão "Sem canal"; 12 meses em **uma consulta** com `UNION ALL` de vendas + despesas do lucro e `GROUP BY substr(data, 1, 7)`, usando intervalo `data >= ? AND data < ?`. Os meses sem movimento são preenchidos em JS (nada de 12 consultas em laço).
- **Contrato e IPC:** tipos `ResumoIndicadores`, `DespesaCategoriaResumo`, `VendaCanalResumo`, `MesResumo` e `ResumoMensal` em `shared/tipos.ts`; handler fino em `src/main/ipc/resumo.ts` (`resumo:obter`), registrado no main e exposto como `window.api.resumo.obter(mes)`.
- **Testes novos:** `src/main/servicos/resumo.test.ts` (9 testes) com o cenário do prompt (vendas de R$ 100,00 com R$ 10,00 de taxas e R$ 50,00 sem taxas; despesas de R$ 30,00 no lucro e R$ 200,00 de investimento) → R$ 150,00 / R$ 10,00 / R$ 140,00 / R$ 30,00 / R$ 110,00 / R$ 200,00 / 73,3%; mês vazio zerado sem divisão por zero; prejuízo (lucro −R$ 150,00 e margem −150%); vizinhos de 31/10 e 01/12 fora de novembro; 12 meses cobrindo virada de ano e meses vazios zerados; percentuais 87%/13%; agrupamento por canal com "Sem canal"; mês inválido. Total: **108 testes passando**.

### Etapa 06 — o que foi feito

- **Busca e filtros com estado na URL:** Vendas ganhou `?q=` (cliente/descrição) e `?canal=`; Despesas ganhou `?q=` (descrição/fornecedor) e `?categoria=`. Tudo combina com `?mes=AAAA-MM`, e `?mes=todos` consulta o histórico inteiro. A navegação de mês fica escondida em "Todos os meses" (só aparece "Ver mês atual"). Busca com atraso de 250 ms (`useValorAdiado`), link "Limpar filtros" e totais do rodapé calculados **sobre as linhas filtradas**.
- **SQL de busca:** `LIKE ... ESCAPE '!'` em cliente/descrição e descrição/fornecedor, com `%`, `_` e `!` escapados para virarem texto literal; filtro de canal com `TRIM(canal) = ? COLLATE NOCASE`. O SQLite do `node:sqlite` já ignora maiúsculas/minúsculas em ASCII.
- **Entrada rápida:** botão "Salvar e adicionar outro" nos formulários de nova venda/despesa (mantém data e canal/categoria, limpa o resto e devolve o foco à descrição); "Duplicar" em cada linha das listas (abre o formulário de novo registro com os dados copiados e a data de hoje); foco automático no primeiro campo; Enter envia; Esc cancela e volta para a lista; `Ctrl+N`/`Cmd+N` abre um registro novo nas telas de Vendas e Despesas.
- **Robustez:** `src/main/ipc/registrar.ts` centraliza o `ipcMain.handle`: qualquer exceção inesperada vira `{ ok: false, erro: 'Algo deu errado. Tente de novo.' }` e é acrescentada com data/hora e stack em `<userData>/logs/erro.log`. `ErrorBoundary` no React com página amigável e botão para o Resumo; rota desconhecida mostra "Página não encontrada". Serviços e utilitários passaram a recusar entradas com tipo errado sem lançar exceção (data/mês inválidos, id inexistente, exclusão dupla, categoria inativa em despesa antiga, HTML como texto literal, valores grandes e textos longos).
- **Segurança do Electron:** guards de payload em `src/shared/payload.ts` usados por todos os handlers (campo faltando, tipo errado, array/`null`, id inválido); `window.api` continua expondo só os métodos do contrato, sem `ipcRenderer`; `webviewTag: false`, `allowRunningInsecureContent: false`, permissões de sessão negadas, `will-attach-webview` bloqueado e CSP com `object-src`, `base-uri` e `form-action` restritos.
- **Acabamento visual:** valores à direita com números tabulares, cabeçalho destacado, zebra leve, botões primário/perigo consistentes, lucro negativo em vermelho com `−` e positivo em verde discreto, `overflow-wrap` nas tabelas e layout responsivo para janela pequena. A janela lembra tamanho, posição e maximização em `<userData>/janela.json` (com verificação de monitor visível e tamanho mínimo).
- **Testes novos:** `payload.test.ts` (guards dos handlers), `registrar.test.ts` (erro central + log), busca/filtros/totais/`mes: 'todos'`, `%`/`_` literais, HTML literal, valor grande, exclusão dupla, payload com tipos errados e categoria inativa em `vendas.test.ts`/`despesas.test.ts`, além de entradas não-string em `validacao.test.ts`/`dinheiro.test.ts`. Total: **142 testes passando**.

### Etapa 07 — o que foi feito

- **Página `/dados`** no menu (depois de Categorias), com três seções: **Backup**, **Exportar para o Excel** e **Importar da planilha**. Serviço `src/main/servicos/dados.ts`, handlers em `src/main/ipc/dados.ts` (canais `dados:listarBackups|fazerBackup|abrirPastaBackups|exportar|baixarModelo|escolherImportacao|previsualizarImportacao|confirmarImportacao`), `window.api.dados` no preload e tipos novos em `shared/tipos.ts`. Todos os diálogos (`showSaveDialog`/`showOpenDialog`) abrem no main; o renderer nunca manda caminho de arquivo.
- **Backup:** `fazerBackup` usa a função `backup` do `node:sqlite` (cópia consistente com o app aberto) e grava `<userData>/backups/financeiro-AAAAMMDD-HHMMSS.db`. O backup automático roda depois das migrations e **antes de abrir a janela**, uma vez por dia; falha vai para `<userData>/logs/erro.log` e não impede o app de abrir. Todo backup (manual, automático ou antes de importar) roda a rotação e mantém os **30 mais recentes**. A tela lista nome, data/hora e tamanho, e "Abrir pasta de backups" usa `shell.openPath` numa pasta fixa. Sem restauração pela interface; o passo a passo manual ficou no `README.md`.
- **Exportação CSV:** botões para vendas e despesas, com período opcional `de`/`até` (inclusivo). O arquivo é gravado no main com **UTF-8 + BOM**, separador `;`, datas `dd/mm/aaaa` e valores `1234,56` (sem `R$` e sem ponto de milhar). Campos com `;`, aspas ou quebra de linha vão entre aspas, com aspas duplicadas. Colunas de vendas: `data;cliente;descricao;canal;valor;taxas;observacao`; de despesas: `data;categoria;descricao;fornecedor;valor;observacao`. Ordem cronológica crescente.
- **Importação CSV em duas etapas:** (1) escolha do tipo/arquivo e **pré-visualização** com nome do arquivo, total de linhas, total de valor, primeiras 5 linhas, aviso de possíveis duplicatas e erros no formato `linha N: motivo`; (2) **confirmação**, que **relê o mesmo arquivo** e refaz toda a validação (o main guarda só o caminho escolhido, nunca as linhas). Qualquer erro impede a gravação; sem erro, tudo entra em **uma única transação**. Um backup automático é feito imediatamente antes de confirmar — se ele falhar, a importação não acontece.
- **Leitura tolerante da planilha:** separador `;` ou `,` detectado pela primeira linha (fora das aspas), UTF-8 estrito com fallback para `windows-1252`, BOM aceito, nomes de coluna sem diferenciar maiúsculas/minúsculas, acentos nem espaços nas pontas. Datas aceitas `dd/mm/aaaa` (também `d/m/aaaa`) e `AAAA-MM-DD`; valores pelas mesmas regras de `paraCentavos` (inclusive `1.234,56`); textos vazios viram `NULL`. Categoria de despesa inexistente é erro de linha, a menos que "Criar categorias que não existem (contam no lucro)" esteja marcada; nesse caso a categoria é criada com `conta_no_lucro = 1`. Categoria existente é comparada sem maiúsculas/minúsculas e sem espaços nas pontas (inclusive inativa, para trazer histórico).
- **Aviso de duplicata:** conta as linhas com mesma data, descrição (sem diferenciar maiúsculas/minúsculas) e valor já presentes no banco. Só avisa; não bloqueia.
- **Modelos CSV:** botão "Salvar modelo CSV" grava um arquivo com o cabeçalho e uma linha de exemplo, para o usuário preencher a planilha.
- **Utilitários puros em `src/shared/csv.ts`:** escape de campo, junção de linha, detecção de separador, leitura de CSV com aspas/quebras de linha e normalização de cabeçalho. Sem dependência nova.
- **`registrarHandler`** passou a aceitar handlers assíncronos (o `backup` do `node:sqlite` é uma Promise) e captura rejeições no mesmo erro central; os handlers síncronos e os testes antigos continuam iguais. `registrarErro` foi exportado para o log do backup automático no `index.ts`.
- **Testes novos:** `src/shared/csv.test.ts` (14 testes) e `src/main/servicos/dados.test.ts` (18 testes) cobrindo backup abrível, rotação em 30, backup automático uma vez por dia, formato da exportação (BOM, `;`, vírgula decimal, datas, escape), filtro por período, modelos, importação válida, linha ruim sem gravar nada, separador `,`, `windows-1252`, categoria inexistente com e sem a opção de criar, aviso de duplicata, releitura do arquivo na confirmação, arquivo vazio/sem colunas e ida e volta (exportar → importar em banco vazio). Total: **174 testes passando**.
- `README.md` ganhou as seções de backup/restauração manual e do formato CSV.

### Etapa 08 — o que foi feito

- **Pacote Windows (NSIS), escolhido pelo dono** na pergunta única do início da etapa. O `electron-builder.yml` passou a usar `productName: Financeiro 3D`, saída em `release/`, ícone `build/icon.ico` (o padrão do Electron, porque ainda não há ícone próprio) e instalador **NSIS por usuário** (`oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`), com atalho no menu Iniciar e na Área de Trabalho. `deleteAppDataOnUninstall: false`: desinstalar ou reinstalar **não apaga** banco, backups nem logs.
- **Título da janela** com nome e versão (`Financeiro 3D 0.1.0`, versão de `app.getVersion()`, que vem do `package.json`); o `<title>` da página não sobrescreve mais. Em produção continuam sem menu de desenvolvimento e com DevTools bloqueado (F12/Ctrl+R/Ctrl+Shift+I).
- **Dados de produção:** o app empacotado (`app.isPackaged`) usa `<userData>` sem o sufixo `-dev`; banco em `dados\financeiro.db`, backups em `backups\` e logs em `logs\`. `FINANCEIRO_DB` continua sobrescrevendo só o arquivo do banco.
- **`npm run dist`** compila e gera `release\impressao3d-financeiro-0.1.0-setup.exe` (≈ 233 MB) e `release\win-unpacked\`; `release/` já está no `.gitignore`.
- **Verificação automatizada do pacote** (com `--user-data-dir` temporário para não encostar em dados reais): **12/12** verificações passaram — janela abriu com o título certo; `app.info` respondeu; 11 categorias do seed; criar categoria, despesa (`12,34` → 1234) e venda (`100,00` com `10,00` de taxas → líquido 9000); resumo com faturamento 10000, despesas do lucro 1234, lucro 7766 e margem 77,7%; backup automático criado; segunda instância saiu com código 0 e a primeira continuou viva; banco com a migration aplicada; dados continuaram após fechar/reabrir.
- **Instalação verificada:** o instalador foi executado em silêncio (`/S`), instalou em `%LOCALAPPDATA%\Programs\financeiro-impressao-3d`, criou os atalhos "Financeiro 3D" no menu Iniciar e na Área de Trabalho e o app instalado passou nas mesmas 12 verificações. Depois de reinstalar por cima, os dados continuaram lá.
- **`README.md`** ganhou a seção **Instalador (Windows)** com `npm run dist`, caminho do instalador, instalação por usuário, aviso do SmartScreen, atualização/reinstalação sem perder dados, desinstalação, como levar o banco para outro computador e restauração manual.

### Etapa 09 — o que foi feito

- **Migration `002_insumos.sql`** (a `001_inicial.sql` não foi tocada) criando `insumos` (nome, tipo `filamento|resina|outro`, material, cor, marca, peso total em gramas, preço em centavos e `ativo`) e `configuracoes` (chave/valor em texto). CHECKs recusam tipo fora da lista, peso e preço não positivos e `ativo` fora de 0/1. Registrada em `src/main/db/migrations/index.ts`.
- **Backup antes das migrations:** novo `src/main/db/inicializar.ts` com `prepararBanco(banco, pastaBackups, agora)`. Se o banco já tem tabelas, o backup automático do dia é feito **antes** de `migrar`; no primeiro uso (banco vazio) não há backup. Falha do backup vai para o log e as migrations seguem; erro de migration **não** é engolido. `src/main/index.ts` passou a usar essa ordem (antes o backup vinha depois das migrations).
- **Regras puras em `src/shared/`:** `insumos.ts` (`paraGramas` aceita inteiro e ponto de milhar, `custoPorGrama` sem arredondar, `formatarCustoPorGrama` com 4 casas) e `calculadora.ts` (`paraNumero` aceita vírgula/ponto/`R$`/milhar, `calcularPeca` e `calcularComTexto`, além de `CONFIGURACOES_PADRAO`). Nenhum dos dois importa banco ou Electron.
- **Fórmula da calculadora:** material = peso × custo/g; energia = horas × (W ÷ 1000) × tarifa; subtotal = material + energia + embalagem; custo total = subtotal × (1 + perdas%); preço sugerido = custo total ÷ (1 − margem% − taxa%); lucro = preço − custo total − taxa. As contas intermediárias usam precisão total; só os resultados finais viram centavos, e o lucro usa os valores já arredondados (bate com a tabela). Margem + taxa ≥ 100% é recusada com mensagem própria.
- **Serviços e IPC:** `src/main/servicos/insumos.ts` (listar, listar ativos, obter, criar, atualizar, ativar/desativar e excluir) e `src/main/servicos/configuracoes.ts` (padrões quando não há nada salvo, mescla do que existe, validação e gravação transacional dos seis parâmetros). Handlers em `src/main/ipc/insumos.ts`, guards novos em `shared/payload.ts`, contrato em `shared/tipos.ts` e `window.api.insumos` / `window.api.calculadora` no preload.
- **Telas:** menu **Insumos** (depois de Categorias) e rotas `/insumos`, `/insumos/nova`, `/insumos/:id/editar`, `/insumos/calculadora` e `/insumos/configuracoes`. A lista mostra nome, tipo, material, cor, marca, preço pago, peso do rolo e **custo por grama** (`R$ 0,0899/g`), com desativar/reativar e excluir via `ConfirmarModal`. O formulário valida nome, tipo, peso > 0 e preço > 0. A calculadora começa com os parâmetros salvos (editáveis sem salvar), usa só insumos **ativos** e mostra cada parcela, subtotal, perdas, custo total, taxa, preço sugerido e lucro estimado, com a nota de que é estimativa e **não entra no resumo mensal**. As configurações têm padrões razoáveis (`0,95`, `150`, `0,50`, `10`, `50`, `10`) e são rotuladas como estimativas.
- **Testes novos (48, total 222):** `src/shared/insumos.test.ts` (conversão de gramas, `89,90 / 1.000 g = 0,0899`, formatação e tipos), `src/shared/calculadora.test.ts` (exemplo feito à mão centavo por centavo — material 1079, energia 50, embalagem 50, subtotal 1179, perdas 118, custo 1297, taxa 324, preço 3241 e lucro 1620 —, margem + taxa ≥ 100% e erros por campo), `src/main/servicos/insumos.test.ts` (CRUD, inativos fora da calculadora, validações e ordenação), `src/main/servicos/configuracoes.test.ts` (padrões, mescla, atualização sem duplicar, validações) e `src/main/db/inicializar.test.ts` (primeiro uso sem backup, banco populado com backup **sem** `insumos`, um backup por dia e falha de backup sem bloquear a migration). `migrar.test.ts` foi atualizado para 5 tabelas/2 migrations e ganhou CHECKs de insumos e aplicação da 002 num banco já populado.
- **`README.md`** ganhou a seção **Insumos e calculadora de preço**, com o passo a passo e o aviso de que o cálculo é informativo.

### Etapa 10 — o que foi feito

- **Migration `003_produtos.sql`** (a 001 e a 002 não foram tocadas) criando `produtos` (nome, insumo, peso da peça em gramas, tempo de impressão em horas, preço em centavos e `ativo`) e adicionando `vendas.produto_id`. CHECKs recusam peso/tempo/preço não positivos e `ativo` fora de 0/1. `insumo_id` usa `ON DELETE RESTRICT` e `produto_id` usa `ON DELETE SET NULL`, com índices nos dois. Registrada em `src/main/db/migrations/index.ts`.
- **Custo reaproveita a calculadora:** `src/shared/produtos.ts` (`calcularCustoProduto` e `margemDoProduto`) chama `calcularComTexto` com o custo por grama do insumo e as configurações salvas. Se a configuração salva tiver texto inválido, cai nos padrões; só devolve `null` se nem os padrões formarem uma conta válida. O custo **não é gravado**: é recalculado na leitura, então acompanha o preço atual do filamento.
- **Serviço `src/main/servicos/produtos.ts`:** listar (ativos primeiro), listar ativos, obter, criar, atualizar, ativar/desativar e excluir. Valida nome, insumo existente, peso > 0, tempo > 0 e preço > 0, com mensagens por campo. O DTO `Produto` traz custo estimado, lucro (`preço − custo`), margem (`lucro ÷ preço`) e o preço que a calculadora sugeriria. Excluir um produto mantém as vendas antigas (o vínculo vira `NULL`). `excluirInsumo` agora bloqueia insumo usado por produto com a mensagem "Este insumo está sendo usado por um produto. Desative-o em vez de excluir.".
- **IPC e preload:** handlers em `src/main/ipc/produtos.ts` (`produtos:listar|listarAtivos|obter|criar|atualizar|definirAtivo|excluir`), guards novos em `shared/payload.ts` (`ehEntradaProduto`, `ehEntradaProdutoComId`, `ehEntradaAtivoProduto`, além do `produtoId` opcional na venda), contrato em `shared/tipos.ts` e `window.api.produtos`.
- **Telas:** menu **Produtos** (depois de Insumos) e rotas `/produtos`, `/produtos/novo` e `/produtos/:id/editar`. A lista mostra nome, insumo, peso, tempo, custo estimado, preço, lucro e margem, com desativar/reativar e excluir via `ConfirmarModal`. O formulário tem o select de insumo, peso, tempo e preço, e um painel ao lado com a conta ao vivo (material, energia, embalagem, subtotal, perdas, custo total, preço sugerido, lucro e margem com o preço digitado).
- **Venda com produto:** o formulário ganhou o select **Produto** (só ativos, mais o produto atual quando a venda editada aponta para um inativo, marcado como "(inativo)"). Escolher um produto preenche descrição e valor, que continuam editáveis; "Sem produto" não apaga o que já foi digitado. Duplicar copia o produto, "Salvar e adicionar outro" limpa, e a lista de vendas ganhou a coluna **Produto**.
- **Testes novos (29, total 251):** `src/shared/produtos.test.ts` (exemplo do prompt centavo por centavo — custo 1297 e sugerido 3241 —, fallback para os padrões e margem) e `src/main/servicos/produtos.test.ts` (CRUD, validações, custo acompanhando insumo/configurações, inativos fora do formulário de venda, exclusão preservando a venda e bloqueio de exclusão do insumo). `migrar.test.ts` passou a esperar 6 tabelas/3 migrations e ganhou a 003 num banco populado, CHECKs de produtos e o `SET NULL` da venda. `vendas.test.ts`, `payload.test.ts`, `insumos.test.ts` e `inicializar.test.ts` foram atualizados para o vínculo e para o backup anterior à 003.
- **Nenhuma dependência nova.**

## Versões usadas

| Ferramenta       | Versão                                    |
| ---------------- | ----------------------------------------- |
| Node.js          | 24.21.0 (mínimo exigido: 22.16)           |
| npm              | 11.19.0                                   |
| Electron         | 45.2.3 (estável mais recente na etapa 01) |
| electron-vite    | 6.0.0                                     |
| Vite             | 8.3.6                                     |
| React / ReactDOM | 19.3.1                                    |
| react-router     | 7.18.5                                    |
| TypeScript       | 5.9.3                                     |
| @types/node      | 24.19.2                                   |
| Vitest           | 5.1.0                                     |
| electron-builder | 26.18.0                                   |
| ESLint           | 9.39.5                                    |

## Como rodar

```bash
npm install        # instala as dependências (Node LTS ≥ 22.16)
npm run dev        # app em desenvolvimento — banco na pasta -dev
npm run typecheck  # tsc --noEmit nos projetos main/preload e renderer
npm test           # Vitest uma vez (Node puro, TZ=America/Sao_Paulo)
npm run build      # compila para out/ sem empacotar
npm run pack       # empacota sem instalador (electron-builder --dir) → dist/win-unpacked
npm run dist       # gera o instalador em release/ (Windows)
```

- **Desenvolvimento:** `%APPDATA%\impressao3d-financeiro-dev\dados\financeiro.db`
- **Produção (app empacotado):** `%APPDATA%\impressao3d-financeiro\dados\financeiro.db`
- `FINANCEIRO_DB` (arquivo completo) sobrescreve o local do banco.

## Decisões

- 06/11/2026 — **Spike do SQLite aprovado, sem troca de biblioteca.** Com Electron 45.2.3 (Node 24.22.2 embutido): `node:sqlite` importa e abre banco no main; `backup` (função do módulo) disponível e funcional; `PRAGMA foreign_keys = ON` efetivo (rejeitou registro órfão); e o mesmo funciona nos testes Vitest em Node puro (24.21.0). Os 4 pontos da seção "Decisão técnica a validar" passaram.
- 06/11/2026 — Removidos `@electron-toolkit/preload` e `@electron-toolkit/utils` do template: o `electronAPI` exporia `ipcRenderer` ao renderer, proibido pelo `AGENTS.md`. `is.dev` virou `!app.isPackaged` e `electronApp.setAppUserModelId` virou `app.setAppUserModelId`.
- 06/11/2026 — Menu padrão do Electron mantido **só** em desenvolvimento (contém devtools e recarregar); em produção `Menu.setApplicationMenu(null)` + bloqueio de F12/Ctrl+R/Shift+Ctrl+I.
- 06/11/2026 — `react-router` (v7) adicionado como dependência de runtime conforme o doc; `react`/`react-dom` movidos para `dependencies`. Nada além de `react`, `react-dom` e `react-router` em runtime.
- 06/11/2026 — Categorias do seed seguem **exatamente** a tabela de `docs/MODELO_DE_DADOS.md`, com `Equipamento (investimento)` em `conta_no_lucro = 0`.
- 06/11/2026 — Espaço em `C:` estava crítico durante a instalação: o cache do npm foi apontado para `E:\Users\aluno\npm-cache` e os caches do Electron/electron-builder foram **movidos** para `E:\Users\aluno\` com junctions (nada apagado; é cache). Só afeta esta máquina.
- 06/11/2026 — **Dinheiro (conversão):** com vírgula, ela é sempre o decimal e os pontos são milhar; sem vírgula, ponto com 1–2 dígitos depois é decimal (`12.50` = R$ 12,50) e com 3 dígitos é milhar (`1.234` = R$ 1.234). Fora do padrão o texto é rejeitado, com mensagem específica para cada caso (vazio, positivo, texto, casas decimais, milhar, limite de R$ 999.999.999,99).
- 06/11/2026 — **Datas:** `hoje()`/`mesAtual()` montam a string a partir dos getters **locais**; nenhum `new Date('AAAA-MM-DD')`. Teste às 23h30 locais garante o dia local (não o dia seguinte em UTC).
- 06/11/2026 — **`ConfirmarModal`:** guarda o elemento com foco antes de abrir e o devolve ao fechar (é isso que mantém os campos utilizáveis depois de confirmar uma exclusão). Foco inicial no Cancelar, Esc fecha, clique fora também cancela. Nada de `window.confirm`.
- 06/11/2026 — **Exclusão com despesas:** se a categoria já tem despesa, a tela (que sabe `quantidadeDespesas`) mostra direto a mensagem do serviço, **sem** abrir o modal — confirmar uma ação que vai falhar só confundiria. Sem despesas, abre o `ConfirmarModal`.
- 06/11/2026 — **Nome único** garantido em duas camadas: a consulta usa `TRIM(nome) COLLATE NOCASE` (pega o seed e nomes não aparados) e o `UNIQUE` da tabela ainda cobre corrida (erros `UNIQUE` viram a mesma mensagem amigável).
- 06/11/2026 — IPC: `registrarIpcCategorias(banco)` **recebe a conexão aberta** (mesmo padrão do serviço e testável), em vez de importar a global de `conexao.ts`.
- 06/11/2026 — Lista de categorias ordena por **ativas primeiro e depois nome** (NOCASE); as inativas aparecem no fim.
- 06/11/2026 — `Campo` recebe o input pela prop `input` (sem `cloneElement`), para manter a tipagem simples e o lint limpo.
- 06/11/2026 — Nenhuma dependência nova na etapa 02 (só `react`, `react-dom` e `react-router` em runtime).
- 07/11/2026 — **Entrada de despesa leva `valor` como texto** (o que o usuário digitou), não centavos. Assim o serviço aplica `paraCentavos` e devolve o erro no campo `valor`; o formulário usa a mesma regra (`valorPositivo`) só para resposta imediata. A conversão de dinheiro continua num lugar só.
- 07/11/2026 — **Totais da lista são calculados sobre as linhas do mês já carregadas** (uma consulta só), não com um `SUM` separado. Como a lista já vem inteira, o total e o total de investimento ficam sempre coerentes com o que está na tela.
- 07/11/2026 — **`Campo` aceita `<select>`** pela prop `select` + `children`, mantendo o input pela prop `input` (sem `cloneElement`, como decidido na etapa 02). Nenhuma mudança de uso nas categorias.
- 07/11/2026 — **`useMesDaUrl` mora em arquivo próprio** (`componentes/useMesDaUrl.ts`) porque a regra `react-refresh/only-export-components` exige que um arquivo de componente exporte só componentes.
- 07/11/2026 — **Marca "(investimento)" não é repetida** quando o nome da categoria já termina com ela (caso da seed "Equipamento (investimento)"); a marca aparece em qualquer categoria com `conta_no_lucro = 0`.
- 07/11/2026 — **Voltar para o mês certo:** o "Editar" da lista leva `?mes=AAAA-MM`, o formulário usa esse mês no "Voltar"/"Cancelar" e, ao salvar, navega para o mês da **data salva** com a mensagem de sucesso no `state` da navegação.
- 07/11/2026 — **Exclusão de despesa só na lista** (o formulário não tem botão Excluir), sempre com `ConfirmarModal`; depois de excluir, a lista recarrega e mostra "Despesa excluída.".
- 07/11/2026 — Nenhuma dependência nova na etapa 03.
- 07/11/2026 — **Venda recebe `valor` e `taxas` como texto** (como na despesa), e o serviço converte no main. O helper `taxasOpcionais` em `validacao.ts` centraliza a regra: texto vazio = 0, negativo recusado pelo `paraCentavos` e "maiores que o valor cobrado" com mensagem própria no campo `taxas`. A mesma função é usada pelo formulário, então a mensagem é idêntica nas duas camadas.
- 07/11/2026 — **Totais de vendas calculados sobre as linhas do mês já carregadas** (mesma decisão das despesas): `totalCentavos`, `totalTaxasCentavos` e `totalLiquidoCentavos = bruto − taxas`. O `liquidoCentavos` de cada venda é calculado no mapeamento do serviço, não no renderer.
- 07/11/2026 — **Lista de canais:** primeiro os cinco padrão (Shopee, Mercado Livre, Instagram, WhatsApp, Presencial), depois os canais já usados que não são padrão, em ordem alfabética; a comparação ignora maiúsculas/minúsculas e espaços nas pontas, e o resultado não repete. Exposição por `vendas:canais`.
- 07/11/2026 — **Campo de taxas começa vazio no formulário** (`placeholder 0,00` e ajuda "em branco conta como 0"), coerente com a regra do serviço; na edição vem preenchido com o valor gravado. O rodapé da lista usa três linhas rotuladas (faturamento bruto, taxas, receita líquida), como no padrão de totais das despesas.
- 07/11/2026 — Nenhuma dependência nova na etapa 04.
- 07/11/2026 — **Resumo em uma chamada IPC (`resumo:obter`)**: o serviço mantém uma função por bloco (testável isoladamente), e `obterResumo` junta os quatro resultados. A tela faz uma requisição só e recebe indicadores + três blocos.
- 07/11/2026 — **Tabela de 12 meses em uma consulta**: `UNION ALL` de vendas (valor e taxas) e despesas do lucro, com `GROUP BY substr(data, 1, 7)` e intervalo `data >= ? AND data < ?`. Os meses sem linha são preenchidos em JS, em ordem crescente, terminando no mês selecionado.
- 07/11/2026 — **Lucro da tabela de 12 meses usa a mesma regra do mês**: faturamento bruto − taxas − despesas do lucro. Investimentos continuam fora.
- 07/11/2026 — **Margem e percentuais arredondados a uma casa decimal no serviço**, por conta inteira (`Math.round(parte * 1000 / total) / 10`), sem float acumulado; total zero devolve 0 (sem divisão por zero). A tela formata com vírgula (`73,3%`, `0%`).
- 07/11/2026 — **Rota inicial**: `/` redireciona para `/resumo` e o `NavLink` do menu aponta para `/resumo`. Sem `?mes`, `useMesDaUrl` resolve o mês atual, então abrir o app cai no resumo do mês corrente.
- 07/11/2026 — **"Sem canal"**: no bloco de canais, `NULL` e texto vazio (após `TRIM`) viram "Sem canal"; grafias diferentes do mesmo canal continuam linhas separadas (o agrupamento é pelo texto gravado, como na lista de canais).
- 07/11/2026 — **Sinal do prejuízo**: a tela troca o `-` do `Intl` por `−` (U+2212) e aplica a classe `.negativo` (vermelho), sem depender só da cor.
- 07/11/2026 — **Investimento à parte**: o cartão de investimentos fica fora da grade dos seis indicadores, com borda tracejada e a nota "fora do cálculo do lucro"; a marca "(investimento)" usa a mesma regra da lista de despesas (não repete quando o nome já termina com ela).
- 07/11/2026 — Nenhuma dependência nova na etapa 05.
- 26/11/2026 — **Filtros na URL e `mes=todos`:** o estado das listas fica em `?q=`, `?canal=`, `?categoria=` e `?mes=`, então recarregar ou voltar preserva a busca. `mes=todos` é um valor especial aceito por `FiltroVendas`/`FiltroDespesas`; o serviço monta o `WHERE` sem intervalo de mês e devolve `mes: 'todos'`. A navegação de mês some nesse modo para não misturar as duas ideias.
- 26/11/2026 — **Totais sobre as linhas filtradas:** a lista já vem inteira do serviço, então `totalCentavos`/`totalTaxasCentavos`/`totalLiquidoCentavos` (vendas) e `totalCentavos`/`totalInvestimentoCentavos` (despesas) são recalculados no mapeamento do resultado filtrado, sem um `SUM` paralelo que poderia divergir da tela.
- 26/11/2026 — **Busca:** `LIKE ... ESCAPE '!'` com escape de `%`, `_` e `!` para que o texto digitado seja literal. O `LIKE` do SQLite dobra maiúsculas/minúsculas **só em ASCII**; acentos em caixa alta (ex.: `JOÃO` × `João`) ainda não casam. Resolver isso exigiria função própria no SQLite; ficou registrado como ideia futura para não aumentar a complexidade desta etapa.
- 26/11/2026 — **Debounce de 250 ms no renderer** (`useValorAdiado`): o campo e a URL atualizam a cada tecla, mas a consulta ao banco só sai depois da pausa. O resultado fica preso à combinação `mês|busca|filtro` (`chave`), então uma resposta atrasada de um filtro antigo não sobrescreve a lista atual.
- 26/11/2026 — **Duplicar por estado de navegação:** a linha manda o registro em `state` (`duplicarVenda`/`duplicarDespesa`) para a rota `/nova`; o formulário copia os campos, troca a data por `hoje()` e segue como criação normal. Não foi criado endpoint de duplicação: o serviço de criação continua sendo o único caminho de gravação.
- 26/11/2026 — **"Salvar e adicionar outro" só em registro novo:** mantém data e canal/categoria, limpa cliente/descrição/valor/taxas/observação (venda) ou descrição/fornecedor/valor/observação (despesa) e devolve o foco à descrição. Enter continua enviando o formulário pelo primeiro botão ("Salvar"), como o usuário espera.
- 26/11/2026 — **Erro central síncrono:** todos os serviços são síncronos, então `registrarHandler` embrulha a chamada em `try/catch` e registra canal, mensagem e stack em `<userData>/logs/erro.log` com data/hora locais. Falha ao escrever o log é engolida para nunca derrubar o app; o renderer recebe sempre a mensagem genérica `Algo deu errado. Tente de novo.`.
- 26/11/2026 — **Guards de payload em `shared/payload.ts`:** funções puras (`ehId`, `ehTexto`, `ehEntradaVenda`, `ehFiltroDespesas` etc.) usadas antes de chamar o serviço. Elas recusam campo faltando, tipo errado, array e `null` com a mensagem amigável `Não foi possível entender os dados enviados. Tente de novo.`. A validação de regra (data real, valor > 0, categoria existente) continua no serviço, que devolve erros por campo.
- 26/11/2026 — **Estado da janela em arquivo simples:** `<userData>/janela.json` guarda limites normais (sem contar maximizado) e o flag de maximização. Ao abrir, largura/altura são limitadas ao mínimo e a posição só é usada se pelo menos 80×80 px aparecerem em algum monitor; assim uma tela desconectada não esconde a janela. Nenhuma dependência nova.
- 26/11/2026 — **Filtro de categoria inclui inativas:** a lista de despesas carrega todas as categorias para o filtro (com a marca "(inativa)"), porque o histórico pode ter despesas em categorias desativadas. O formulário de nova despesa continua mostrando só as ativas (e a categoria atual na edição/duplicação).
- 26/11/2026 — **CSP e superfície do Electron:** a CSP ganhou `object-src 'none'`, `base-uri 'none'` e `form-action 'none'`; a sessão nega qualquer permissão de navegador, `webviewTag` está desligado, `will-attach-webview` é cancelado e o preload continua expondo apenas `window.api`, sem `ipcRenderer`.
- 26/11/2026 — Nenhuma dependência nova na etapa 06.
- 27/11/2026 — **Sem `papaparse`:** a etapa permitia a dependência, mas o CSV do projeto é simples e o leitor próprio em `shared/csv.ts` ficou pequeno, tipado e coberto por testes (aspas, aspas duplicadas, quebra de linha dentro de campo, CRLF, `;`/`,`). Menos uma dependência de runtime; a decisão fica registrada aqui.
- 27/11/2026 — **Backup pela função `backup` do `node:sqlite`**, como o prompt pede, e não copiando o arquivo. Ela é assíncrona; por isso `registrarHandler` passou a aceitar `Promise<Resultado<T>>` e a capturar rejeição. O caminho da pasta é sempre `<userData>/backups` (montado no main); `FINANCEIRO_DB` continua mudando só o banco, não a pasta de backups.
- 27/11/2026 — **Rotação dentro de `fazerBackup`:** manual, automático e o backup anterior à importação passam pelo mesmo caminho e todos mantêm 30. Assim não existe um caminho novo que esqueça de limpar os antigos.
- 27/11/2026 — **Backup antes da importação é bloqueante:** se o backup falhar (disco cheio, por exemplo), nada é importado. O backup automático do início do dia, ao contrário, só registra no log e deixa o app abrir — como o prompt pede.
- 27/11/2026 — **Caminho da importação fica no main:** o diálogo guarda `{ caminho, tipo }` numa variável do módulo IPC; o renderer recebe só a pré-visualização. A confirmação relê o arquivo do disco e valida de novo, sem guardar linhas entre as etapas.
- 27/11/2026 — **Importação só acrescenta:** não atualiza nem apaga registros existentes. Duplicata é só aviso (mesma data, descrição sem diferenciar maiúsculas/minúsculas e valor), para o usuário decidir.
- 27/11/2026 — **Transação única na importação:** os erros de validação são todos levantados antes do `BEGIN`; se a gravação falhar no meio (inclusive ao criar categoria), o `ROLLBACK` desfaz tudo e o usuário vê "Nada foi importado".
- 27/11/2026 — **Categoria inexistente:** com a opção marcada, é criada com `conta_no_lucro = 1` (o padrão do app). Categoria existente é reaproveitada mesmo inativa, porque o histórico pode ser de uma categoria que foi desativada depois.
- 27/11/2026 — **Codificação:** `TextDecoder('utf-8', { fatal: true })`; se o arquivo não for UTF-8 válido, cai para `windows-1252` (Excel antigo). O BOM é removido antes de ler o cabeçalho.
- 27/11/2026 — **Separador:** conta `;` e `,` fora das aspas na primeira linha; empate ou nenhum dos dois usa `;`, o padrão do Excel em português.
- 27/11/2026 — **Datas na importação:** `dd/mm/aaaa`, `d/m/aaaa` (o Excel às vezes exporta sem zero) e `AAAA-MM-DD`; a validação real é a mesma `dataValida` do app (recusa `30/02`).
- 27/11/2026 — **Erros `linha N` usam a linha física** em que o registro começa, o que continua correto quando um campo tem quebra de linha entre aspas.
- 27/11/2026 — **Exportação:** `\r\n`, BOM, `;`, `centavosParaCampo` (sem milhar) e `dataBR`; ordem `data ASC, id ASC` para a planilha ficar cronológica. O período é inclusivo nas duas pontas e usa comparação de texto `AAAA-MM-DD` (funciona com o índice de data).
- 27/11/2026 — **Diálogos sempre no main:** o renderer chama `window.api.dados.*`; o main abre o diálogo, grava/lê o arquivo e devolve `Resultado<T>`. Cancelar o diálogo devolve `dados: null` (não é erro).
- 27/11/2026 — Nenhuma dependência nova na etapa 07.
- 27/11/2026 — **Windows com instalador NSIS**, escolhido pelo dono na pergunta única da etapa 08. O pacote é gerado só para esse sistema; macOS e Linux ficam fora do escopo.
- 27/11/2026 — **`productName: Financeiro 3D`** no `electron-builder.yml` (sem acentos), mantendo o `appId` e o nome do executável `financeiro-impressao-3d`. O `name` do `package.json` não mudou, então o `<userData>` continua `%APPDATA%\impressao3d-financeiro`; mudar o nome do app agora deslocaria a pasta de dados.
- 27/11/2026 — **NSIS por usuário com assistente:** `oneClick: false`, `perMachine: false` e `allowToChangeInstallationDirectory: true`, sem administrador. Atalhos no menu Iniciar e na Área de Trabalho e `deleteAppDataOnUninstall: false` para preservar os dados.
- 27/11/2026 — **Título da janela:** constante `NOME_APP = 'Financeiro 3D'` no main + `app.getVersion()`, e `page-title-updated` é cancelado para o `<title>` do HTML não apagar a versão. Não foi adicionado `productName` ao `package.json` justamente para não deslocar o `<userData>`.
- 27/11/2026 — **Ícone:** usado o `build/icon.ico` existente (ícone padrão do Electron); a criação de um ícone próprio ficou em "Ideias futuras".
- 27/11/2026 — **Sem assinatura de código** (fora do escopo): o Windows pode mostrar o SmartScreen; o `README.md` explica "Mais informações → Executar assim mesmo".
- 27/11/2026 — **Verificação sem tocar no banco real:** o app empacotado foi iniciado com `--user-data-dir` apontando para uma pasta temporária, o que isola banco, backups e logs. O primeiro teste usou a pasta de produção real antes de eu perceber que `APPDATA` não isola o Electron; os dados de smoke foram removidos e a pasta `%APPDATA%\impressao3d-financeiro` foi apagada ao final.
- 27/11/2026 — Nenhuma dependência nova na etapa 08.
- 27/11/2026 — **Backup automático antes das migrations:** `prepararBanco` faz o backup do dia quando o banco já tem tabelas e só depois chama `migrar`. Assim uma atualização do app nunca é a primeira cópia dos dados. No primeiro uso (sem tabelas) não há backup. Falha de backup é registrada e não impede a migration; falha de migration continua sendo lançada.
- 27/11/2026 — **Parâmetros da calculadora em texto decimal** (`configuracoes.valor`): `0,95`, `150` etc., porque são percentuais/tarifas e não valores monetários. A conversão para número acontece só na calculadora (`paraNumero`); o resto do app continua em centavos inteiros. Nenhum parâmetro é semeado na migration: o serviço devolve os padrões para chaves ausentes e mescla o que estiver salvo.
- 27/11/2026 — **Padrões da calculadora:** tarifa `0,95` R$/kWh, potência `150` W, embalagem `0,50` R$, perdas `10%`, margem `50%` e taxa `10%`. São estimativas iniciais, todas editáveis e salvas em `/insumos/configuracoes`.
- 27/11/2026 — **Cálculo puro em `src/shared/calculadora.ts`:** a tela chama a mesma função que os testes, sem banco. As contas intermediárias não são arredondadas; só os valores exibidos viram centavos. O lucro é `preço arredondado − custo arredondado − taxa arredondada`, para bater exatamente com a tabela da tela.
- 27/11/2026 — **Insumos inativos somem da calculadora, não da lista:** `listarInsumosAtivos` é usado só pela calculadora; a tela de insumos mostra todos, com os inativos no fim e o botão "Reativar". Excluir é definitivo e sempre pede confirmação no `ConfirmarModal`.
- 27/11/2026 — **Peso do rolo em gramas inteiras:** `paraGramas` aceita `1000` ou `1.000` e recusa decimais/zero/negativos. O custo por grama não é gravado: é derivado de preço ÷ peso, então editar qualquer um dos dois atualiza a lista e a calculadora na hora.
- 27/11/2026 — Nenhuma dependência nova na etapa 09.
- 01/12/2026 — **Custo do produto é informativo**, como o dono escolheu: o filamento já entra como despesa, então descontar o custo da peça contaria duas vezes. O produto guarda insumo, peso e tempo, e a tela mostra custo/lucro/margem da peça; o resumo mensal continua com a mesma regra.
- 01/12/2026 — **O custo não é gravado**, é calculado na leitura com o preço atual do insumo e as configurações da calculadora. Editar o preço do rolo ou um parâmetro atualiza o custo de todos os produtos sem migração de dados. O preço de venda do produto é gravado (é ele que preenche a venda).
- 01/12/2026 — **Preço sugerido é só referência:** o formulário mostra o que a calculadora sugeriria com a margem/taxa configuradas, mas o produto guarda o preço que o dono decidir. A venda usa o preço gravado, não o sugerido.
- 01/12/2026 — **Peso e tempo em `REAL`:** aceitam decimais (`12,5 g`, `3,5 h`) e são convertidos por `paraNumero`, a mesma regra da calculadora (vírgula decimal). O preço continua inteiro em centavos, como todo dinheiro do app.
- 01/12/2026 — **Exclusões:** insumo usado por produto não pode ser excluído (`ON DELETE RESTRICT`) e a tela manda desativar; produto pode ser excluído e as vendas antigas continuam com `produto_id = NULL` (`ON DELETE SET NULL`), sem guardar o nome antigo. Produto inativo some do formulário de venda, mas continua na lista com "Reativar".
- 01/12/2026 — **Escolha do produto na venda só preenche na ação do usuário:** selecionar um produto sobrescreve descrição e valor (ambos editáveis); escolher "Sem produto" não apaga o que já foi digitado. Duplicar copia o vínculo; "Salvar e adicionar outro" limpa o produto junto com o resto.
- 01/12/2026 — Nenhuma dependência nova na etapa 10.

## Pendências / dúvidas

- Nenhuma impeditiva. Observações da etapa 10:
  - `npm run typecheck`, `npm test` (**251 testes**, 29 novos), `npm run build` e `npx eslint` nos arquivos novos/alterados passam (0 erros; os avisos de CRLF são antigos do checkout). Nenhuma dependência nova.
  - A janela não foi aberta nesta sessão; conferir manualmente com `npm run dev`:
    1. **Insumos → Novo insumo**: cadastrar PLA de 1.000 g por `89,90` (custo `R$ 0,0899/g`).
    2. **Produtos → Novo produto**: "Suporte de headset", insumo PLA, peso `120`, tempo `3,5`, preço `32,41`. O painel deve mostrar material `R$ 10,79`, energia `R$ 0,50`, embalagem `R$ 0,50`, subtotal `R$ 11,79`, perdas `R$ 1,18`, custo `R$ 12,97`, preço sugerido `R$ 32,41`, lucro `R$ 19,44` e margem `60%`. Salvar e conferir a linha na lista.
    3. **Vendas → Nova venda**: escolher o produto; descrição e valor devem ser preenchidos e continuar editáveis. Salvar e conferir a coluna **Produto** na lista.
    4. **Editar a venda** e trocar para "Sem produto"; o vínculo deve sumir. **Duplicar** uma venda com produto deve copiar o produto.
    5. **Produtos → Desativar** o produto: ele continua na lista (Inativo) e some do select de venda. Reativar e conferir que volta.
    6. **Tentar excluir o insumo** usado pelo produto: deve aparecer a mensagem para desativar. Excluir o produto: `ConfirmarModal`; a venda antiga continua e a coluna Produto fica "—".
    7. **Resumo mensal** antes e depois: os cartões não podem mudar (o custo do produto não entra no lucro).
    8. **Atualização de banco:** abrir com o banco `-dev` existente; o backup do dia deve ser criado antes da 003 (sem a tabela `produtos`) e os dados antigos devem continuar.
  - Conferido por teste automatizado: a 003 aplicada num banco só com 001+002 preserva a venda e deixa `produto_id` nulo; `ON DELETE RESTRICT` segura o insumo; `ON DELETE SET NULL` preserva a venda ao excluir o produto; inativos ficam fora de `listarProdutosAtivos`; o custo acompanha o preço do insumo e as configurações.
- Nenhuma impeditiva. Observações da etapa 09:
  - `npm run typecheck`, `npm test` (**222 testes**, 48 novos), `npm run build` e `npx eslint` nos arquivos novos/alterados passam (0 problemas). O `npm run lint` do projeto continua com avisos antigos de CRLF (o checkout usa `core.autocrlf=true` e o prettier espera LF), nenhum deles da etapa 09.
  - A janela não foi aberta nesta sessão; conferir manualmente com `npm run dev`:
    1. **Insumos → Novo insumo**: cadastrar dois (ex.: PLA preto, 1.000 g, `89,90`; PETG azul, 750 g, `120,00`). A lista deve mostrar `R$ 0,0899/g` e `R$ 0,1600/g`.
    2. **Desativar** o segundo: ele continua na lista (no fim, como Inativo) e some da calculadora. Reativar e conferir que volta.
    3. **Configurações**: salvar valores diferentes, sair e voltar; a calculadora deve abrir com eles. Tentar margem `95` + taxa `5`: deve recusar com "A soma da margem com a taxa da plataforma precisa ser menor que 100%."
    4. **Calculadora** com PLA (`0,0899/g`), peça `120 g`, `3,5 h`, tarifa `0,95`, potência `150 W`, embalagem `0,50`, perdas `10%`, margem `50%` e taxa `10%`: material `R$ 10,79`, energia `R$ 0,50`, embalagem `R$ 0,50`, subtotal `R$ 11,79`, perdas `R$ 1,18`, custo total `R$ 12,97`, taxa `R$ 3,24`, preço sugerido `R$ 32,41` e lucro `R$ 16,20`. Ajustar um parâmetro na tela e conferir que recalcula sem salvar.
    5. **Resumo mensal** antes e depois de usar a calculadora: os cartões e as listas não podem mudar (a calculadora não grava nada).
    6. **Excluir** um insumo: `ConfirmarModal` com foco no Cancelar; Esc cancela; confirmar remove.
    7. **Atualização de banco**: abrir o app com o banco `-dev` já existente; a tela Dados deve listar um backup novo do dia e os dados antigos devem continuar. O backup gerado nessa atualização **não** contém `insumos`/`configuracoes` (ele é anterior à migration); é o esperado.
  - Conferido por teste automatizado: aplicação da 002 num banco só com a 001 preserva categorias/despesas/vendas; o backup criado antes da migration é abrível e não tem as tabelas novas; uma falha de backup não impede a migration; inativos ficam fora de `listarInsumosAtivos`; margem + taxa ≥ 100% é recusada no serviço e na função pura.
- Nenhuma impeditiva. Observações da etapa 08:
  - `npm run typecheck`, `npm test` (**174 testes**) e `npm run build` passam. `npm run dist` gera `release\impressao3d-financeiro-0.1.0-setup.exe`; os avisos `author is missed` e `no code signing certificate configured` são esperados (assinatura está fora do escopo).
  - **Verificação automatizada do pacote: 12/12** no `release\win-unpacked\` e outras 12/12 no app instalado, usando `--user-data-dir` temporário. Foram conferidos: título `Financeiro 3D 0.1.0`, `app.info`, 11 categorias do seed, criação de categoria/despesa/venda, resumo (faturamento 10000, taxas 1000, despesas do lucro 1234, lucro 7766, margem 77,7%), backup automático, segunda instância (código 0, primeira viva), migration aplicada e persistência após fechar/reabrir. Depois de reinstalar por cima, vendas e despesas continuaram no banco.
  - **Instalação:** instalador executado com `/S`; pasta `%LOCALAPPDATA%\Programs\financeiro-impressao-3d`; atalhos "Financeiro 3D" no menu Iniciar e na Área de Trabalho apontando para o exe. O app de teste ficou instalado nesta máquina.
  - Conferir manualmente no uso real:
    1. Abrir `release\impressao3d-financeiro-0.1.0-setup.exe` com duplo clique; se aparecer o SmartScreen, **Mais informações → Executar assim mesmo**; concluir o assistente e abrir pelo atalho.
    2. Criar uma categoria, uma despesa e uma venda; conferir o Resumo e a tela Dados (backup do dia deve existir).
    3. Fechar e reabrir; os dados devem continuar. Rodar o instalador de novo por cima e conferir de novo.
    4. (Opcional) Desinstalar em Configurações → Aplicativos e conferir que `%APPDATA%\impressao3d-financeiro` (banco, backups e logs) continua lá.
  - O primeiro teste do pacote usou a pasta de produção real antes de eu perceber que `APPDATA` não isola o Electron; os dados de smoke foram removidos e a pasta `%APPDATA%\impressao3d-financeiro` foi apagada ao final. A partir daí a verificação usou `--user-data-dir` temporário.
- Observações da etapa 07 (continuam valendo):
  - `npm run typecheck`, `npm test` (**174 testes**), `npm run build` e `npx eslint` nos arquivos novos/alterados passam (0 problemas). O `npm run lint` do projeto continua com avisos antigos de CRLF (o checkout usa `core.autocrlf=true` e o prettier espera LF), nenhum deles da etapa 07.
  - O `npm run dev` subiu sem erro de inicialização e o **backup automático do dia foi criado antes da janela** em `%APPDATA%\impressao3d-financeiro-dev\backups\financeiro-20261127-113734.db` (45 KB). A interação com a janela não é automatizada aqui; conferir manualmente:
    1. Dados → **Fazer backup agora**: a lista deve ganhar uma linha com nome, data/hora e tamanho; **Abrir pasta de backups** deve abrir o explorador na pasta certa.
    2. Exportar vendas e despesas **sem período** e **com um período** (inclusive as duas pontas): abrir no Excel e conferir acentos, `;`, datas `dd/mm/aaaa`, valores `1234,56` e campos com `;`/aspas.
    3. **Salvar modelo CSV** de vendas e de despesas; preencher algumas linhas e importar. Conferir a pré-visualização (total de linhas, total de valor, primeiras linhas) e depois as telas de Vendas/Despesas/Resumo.
    4. Importar despesas com uma categoria nova sem marcar a opção: deve aparecer `linha N: ... não existe` e o botão de confirmar deve ficar desabilitado. Marcar **Criar categorias que não existem (contam no lucro)**: a prévia deve atualizar sem erro e, ao confirmar, a categoria deve aparecer em Categorias contando no lucro.
    5. Importar um CSV com uma data `31/02/2026` ou um valor `abc`: nada pode ser gravado e a mensagem deve apontar a linha.
    6. Importar um arquivo com uma linha parecida com outra já existente: deve aparecer o aviso de possível duplicata, sem bloquear.
    7. Antes de confirmar uma importação, conferir em Backup que um backup novo foi criado. Se o backup falhar (por exemplo, pasta sem permissão), a importação deve ser recusada.
    8. Exportar de um banco, importar num banco vazio e comparar as listas (o teste automatizado já faz isso, mas vale ver no app).
  - Limitações conhecidas: restauração é **manual** (de propósito, documentada no `README.md`); importação **só acrescenta** registros; `.xlsx` não é lido diretamente (exportar para CSV antes); em CSV separado por vírgula, valores com vírgula decimal precisam estar entre aspas (padrão do CSV).
- Observações da etapa 06 (continuam valendo):
  - `npm run typecheck`, `npm test` (**142 testes**), `npm run build` e `npm run lint` passam (0 erros). O `npx eslint` nos arquivos novos/alterados da etapa 06 não acusa nada; o `npm run lint` do projeto continua com avisos antigos de CRLF (o checkout usa `core.autocrlf=true` e o prettier espera LF), nenhum deles da etapa 06.
  - O `npm run dev` subiu sem erro de inicialização (main, preload e renderer compilando e o Electron abrindo); o processo foi encerrado em seguida. A interação com a janela não é automatizada aqui; conferir manualmente:
    1. Vendas → digitar parte de um cliente/descrição, escolher um canal e trocar o mês; a URL deve mostrar `?q=`, `?canal=` e `?mes=`, os totais do rodapé devem refletir só o que sobrou e "Limpar filtros" deve voltar à lista completa. Repetir em Despesas com busca e categoria (inclusive uma categoria inativa).
    2. Clicar em "Todos os meses": a navegação `←`/`→` some, a busca passa a valer para o histórico inteiro e "Ver mês atual" volta ao mês corrente.
    3. Lançar 10 despesas seguidas com "Salvar e adicionar outro": data e categoria devem continuar preenchidas, o foco deve voltar à descrição e cada gravação deve aparecer ao voltar para a lista.
    4. Clicar em "Duplicar" numa venda e numa despesa: o formulário abre com os dados copiados e a data de hoje; salvar cria um registro novo.
    5. Nas listas, testar `Ctrl+N` (ou `Cmd+N`), Enter para salvar e Esc para cancelar/voltar. Conferir o foco automático no primeiro campo ao abrir novo/editar.
    6. Digitar `<b>teste</b>` numa descrição/cliente: deve aparecer literalmente na lista e ao reabrir. Testar um texto longo e um valor `9.999.999,99` para conferir que a tabela não quebra.
    7. Testar data inexistente (`30/02`), mês inválido na URL (`?mes=2026-13`), id inexistente (`/vendas/999999/editar`) e excluir o mesmo registro duas vezes (a segunda deve mostrar erro amigável).
    8. Abrir uma rota desconhecida (ex.: `#/nao-existe`): deve aparecer "Página não encontrada" com link para o Resumo. O `ErrorBoundary` só aparece se um erro de renderização escapar; não é fácil forçar na interface normal.
    9. Redimensionar/maximizar a janela, fechar e reabrir: tamanho, posição e maximização devem ser lembrados. Testar também numa janela pequena (perto do mínimo) para conferir tabelas, filtros e botões.
  - Limitação conhecida: a busca ignora maiúsculas/minúsculas **só em ASCII** (limite do `LIKE` do SQLite); `JOÃO` ainda não encontra `João`. Registrado em "Ideias futuras".
- Observações da etapa 05 (continuam valendo):
  - `npm run typecheck`, `npm test` (108 testes) e `npm run build` passam. `npx eslint` nos arquivos da etapa 05 não acusa nada; o `npm run lint` do projeto segue com **0 erros** e avisos antigos de CRLF em arquivos das etapas anteriores.
  - O `npm run dev` subiu sem erro de inicialização (main, preload e renderer compilando e o Electron abrindo). A interação com a janela não é automatizada aqui; conferir manualmente:
    1. Abrir o app: a rota inicial deve cair em `/resumo` do **mês atual**, com os cartões e os três blocos.
    2. Montar o cenário do prompt no mesmo mês: vendas de `100,00` (taxas `10,00`) e `50,00` (sem taxas); despesas de `30,00` em "Filamento / Resina" e `200,00` em "Equipamento (investimento)". Conferir R$ 150,00 de faturamento, R$ 10,00 de taxas, R$ 140,00 líquidos, R$ 30,00 de despesas do lucro, R$ 110,00 de lucro, R$ 200,00 de investimentos e 73,3% de margem.
    3. Comparar com as listas de Vendas e Despesas do mesmo mês (os totais do rodapé devem bater com os cartões).
    4. Navegar para um mês sem registros: tudo zerado e sem erro (margem `0%`); num mês de prejuízo, o lucro deve aparecer em vermelho com `−` e a margem negativa.
    5. Lançar vendas com canal, sem canal e despesas em categorias diferentes: conferir a ordem "maiores primeiro", os percentuais, "Sem canal" e a marca "(investimento)".
    6. Na tabela dos últimos 12 meses, conferir a virada de ano, meses vazios com `R$ 0,00`, a linha de total e que clicar em cada mês muda `?mes=AAAA-MM` e recarrega o resumo.
    7. Os investimentos devem ficar à parte, com a nota "fora do cálculo do lucro", e não alterar o lucro.
- Observações da etapa 04 (continuam valendo):
  - `npm run typecheck`, `npm test` (99 testes), `npm run build` e `npm run lint` passam. O lint termina com **0 erros**; os avisos que restam são de fim de linha CRLF em arquivos antigos (o checkout usa `core.autocrlf=true` e o prettier espera LF) — nenhum é da etapa 04.
  - O `npm run dev` subiu sem erro de inicialização (main, preload e renderer compilando e o Electron abrindo). A interação com a janela não é automatizada aqui; conferir manualmente:
    1. Vendas → lançar vendas em dois meses diferentes (mudando a data) e conferir que cada mês mostra só as suas, com faturamento bruto, taxas e receita líquida corretos.
    2. Lançar uma venda de `150,00` com taxas `12,50` → coluna Líquido `R$ 137,50` e rodapé coerente.
    3. No campo Canal, conferir as sugestões (Shopee, Mercado Livre, Instagram, WhatsApp, Presencial); salvar uma venda com um canal novo e reabrir o formulário para ver a sugestão sem duplicar.
    4. Testar validações: descrição vazia, valor `0`/`abc`, taxas maiores que o valor (mensagem no campo taxas) e taxas negativas; os campos devem manter o texto digitado.
    5. Abrir "Editar" a partir de um mês, salvar e conferir que a lista volta para o mês da data salva; cancelar deve voltar ao mês de origem.
    6. Excluir uma venda → `ConfirmarModal` com foco no Cancelar, Esc cancela; confirmar remove e mostra "Venda excluída.".
- Observações da etapa 03 (continuam valendo):
  - `npm run typecheck`, `npm test` (80 testes) e `npm run build` passam. `npm run lint` termina com **0 erros**; os avisos que restam são de fim de linha CRLF em arquivos antigos (o checkout usa `core.autocrlf=true` e o prettier espera LF) — nenhum é da etapa 03.
  - O `npm run dev` subiu sem erro de inicialização (main, preload e renderer compilando e o Electron abrindo). A interação com a janela não é automatizada aqui; conferir manualmente:
    1. Despesas → lançar 3 despesas em meses diferentes (mudando a data) e conferir que cada mês mostra só as suas, com total correto.
    2. Lançar uma despesa na categoria "Equipamento (investimento)" e conferir a marca "(investimento)" e a linha "Desse total, investimento (fora do lucro)".
    3. Navegar com `←`/`→` e "Mês atual"; conferir que a URL muda (`?mes=AAAA-MM`) e que mês sem registros mostra a mensagem e o botão de adicionar.
    4. Abrir "Editar" a partir de um mês, salvar e conferir que a lista volta para o mês da data salva; cancelar deve voltar ao mês de origem.
    5. Tentar salvar com data vazia/inválida, sem categoria, descrição vazia e valor `0`/`abc` → mensagens ao lado dos campos e texto preservado.
    6. Excluir uma despesa → `ConfirmarModal` com foco no Cancelar, Esc cancela; confirmar remove e mostra "Despesa excluída.".
- Observações da etapa 02 (continuam valendo):
  - `npm run lint` passa com **0 erros**; ainda restam 3 avisos de formatação (prettier) em arquivos da etapa 01 — `migrar.ts`, `migrar.test.ts` e a linha 6 de `tipos.ts` — que não foram tocados para não alterar código antigo. Se quiser zerar: `npx prettier --write` neles.
  - O app subiu no `npm run dev` (main + preload + renderer compilando, banco `-dev` aberto) **sem erro de inicialização**, mas a interação com a janela não é automatizada aqui: conferir o checklist manual:
    1. Categorias → "Nova categoria" → criar com nome repetido de outra (ex.: `energia` para a seed "Energia", ou ` ENERGIA`) → erro **no campo**, com o texto digitado preservado.
    2. Editar uma categoria (mudar nome e "Conta no lucro?") e salvar.
    3. Desativar e reativar pela lista.
    4. Excluir sem despesas → `ConfirmarModal` abre com foco no **Cancelar**, Esc cancela, e o foco volta para onde estava.
    5. Excluir uma categoria que tem despesa → mensagem explicando que ela deve ser **desativada** (sem modal).
    6. Depois de confirmar a exclusão, a página segue respondendo ao teclado (sem perder foco como faria `window.confirm`).
    7. Na edição, conferir a ajuda ao lado de "Conta no lucro?" e o texto "Esta categoria está em uso por N despesa(s)".
  - O aviso do Vitest sobre `configLoader: 'native'` (carregando `vitest.config.ts`) é ruído da ferramenta, não da etapa; os testes rodam normais.
- Observações da etapa 01 (continuam valendo):
  - **Não rode dois `npm run dev` ao mesmo tempo:** o electron-vite recompila `out/` e os dois processos se derrubam (é a ferramenta, não o app). O bloqueio de segunda instância foi testado isolado: segunda abertura sai com código 0 em ~0,1s e só foca a primeira — tanto no dev quanto no exe empacotado.
  - `npm run pack` avisa `author is missed` e `no code signing certificate configured, signing is skipped` (sem assinatura de código — resolvido na etapa 08 junto com o instalador).
  - Ao abrir uma segunda instância junto com a primeira, o Chromium pode logar `Unable to move the cache / Gpu Cache Creation failed`: é ruído de duas instâncias disputando o perfil, não é erro do app.
  - Para conferir manualmente: `npm run dev` → janela com menu, caminho do banco na Resumo apontando para a pasta `-dev`; apagar a pasta `dados` e reabrir recria as 11 categorias; abrir o app duas vezes não cria segunda janela; `dist\win-unpacked\financeiro-impressao-3d.exe` cria o banco em produção.

## Ideias futuras

- Enquadrar o foco dentro do `ConfirmarModal` (Tab só entre Cancelar e Confirmar): hoje dá para sair do modal com Shift+Tab e mexer na lista por trás. Não atrapalha o uso normal — só se virar incomodação.

- Busca insensível a acentos (ex.: `JOÃO` encontrar `João`): hoje o `LIKE` do SQLite só dobra ASCII. Daria para registrar uma função `sem_acento` no `node:sqlite` e usá-la no `WHERE`, se a busca começar a incomodar no uso real.

- Criar um ícone próprio para o app e para o instalador (hoje é o ícone padrão do Electron em `build/icon.ico`).

- Controle de estoque dos insumos (gramas restantes por rolo) e baixa automática ao registrar uma venda — ficou fora da etapa 09 de propósito.

- Vincular a peça calculada à venda (insumo, peso e tempo) para medir o lucro real por peça, em vez de só estimar antes de vender.

- Histórico de preço dos filamentos, para saber quando o custo por grama subiu.

## Histórico de sessões

- 06/11/2026 — etapa 01 — concluída: esqueleto rodando (janela + menu, SQLite por migrations no main, IPC tipado `app.info()`, 5 testes passando, `typecheck` ok e smoke de empacotamento aprovado).
- 06/11/2026 — etapa 02 — concluída: utilitários de dinheiro/datas/validação, componentes `Campo` e `ConfirmarModal` (com o hook `useConfirmar`) e CRUD de categorias ponta a ponta (tela → IPC → serviço → banco) nas três rotas; 70 testes passando, `typecheck` e `lint` sem erros, `build` ok e `npm run dev` abriu sem erro de inicialização.
- 07/11/2026 — etapa 03 — concluída: `NavegacaoMes` reutilizável por `?mes=AAAA-MM`, CRUD de despesas ponta a ponta com validação no main, lista por mês com total e investimento, formulário com categorias ativas (e a atual na edição) e retorno ao mês da data salva; 80 testes passando, `typecheck` e `build` ok e `npm run dev` abriu sem erro de inicialização.
- 07/11/2026 — etapa 04 — concluída: CRUD de vendas ponta a ponta (serviço, IPC, preload e contrato), lista por mês com faturamento bruto, taxas e receita líquida, formulário com sugestões de canal (`datalist`) e validação de taxas no main e na tela; 99 testes passando, `typecheck`, `build` e `lint` (0 erros) ok e `npm run dev` abriu sem erro de inicialização.
- 07/11/2026 — etapa 05 — concluída: tela inicial `/resumo?mes=AAAA-MM` com cartões de faturamento, taxas, receita líquida, despesas do lucro, lucro (negativo em vermelho com `−`) e margem, investimentos à parte, blocos de despesas por categoria, vendas por canal e últimos 12 meses (uma consulta por bloco, meses vazios zerados e linha de total); serviço `resumo.ts`, IPC `resumo:obter` e `window.api.resumo`; 108 testes passando (cenário do prompt incluso), `typecheck`, `build` e `lint` (0 erros) ok e `npm run dev` abriu sem erro de inicialização.
- 26/11/2026 — etapa 06 — concluída: busca/filtros na URL (incluindo `?mes=todos` e totais filtrados), "Salvar e adicionar outro", "Duplicar", foco/Enter/Esc/`Ctrl+N`, erro IPC central com log em `<userData>/logs/erro.log`, `ErrorBoundary` e rota desconhecida, guards de payload em `shared/payload.ts`, revisão de segurança do Electron (CSP, permissões, webview) e acabamento visual (valores à direita, zebra, cores do lucro, janela pequena e estado da janela); 142 testes passando, `typecheck`, `build` e `lint` (0 erros) ok e `npm run dev` abriu sem erro de inicialização.
- 27/11/2026 — etapa 07 — concluída: página Dados com backup manual e automático diário (função `backup` do `node:sqlite`, rotação em 30, lista e abertura da pasta), exportação CSV de vendas/despesas com período e formato do Excel (BOM, `;`, `dd/mm/aaaa`, `1234,56`), importação em duas etapas (pré-visualização com erros `linha N`, releitura do arquivo, transação única, criação opcional de categorias e aviso de duplicata), backup automático antes de importar e modelos CSV; 174 testes passando, `typecheck`, `build` e `eslint` (0 problemas) ok e `npm run dev` abriu sem erro de inicialização (backup do dia criado).
- 27/11/2026 — etapa 08 — concluída: instalador NSIS por usuário para Windows (`npm run dist` → `release\impressao3d-financeiro-0.1.0-setup.exe`), `productName` "Financeiro 3D", título da janela com versão, atalhos no menu Iniciar/Área de Trabalho e dados preservados em `<userData>` (desinstalar/reinstalar não apaga); verificação automatizada do pacote 12/12 (banco/migrations, categoria/despesa/venda, resumo, backup, segunda instância e persistência após reabrir e reinstalar) e README com o passo a passo do instalador e do SmartScreen.
- 27/11/2026 — etapa 09 — concluída: migration `002_insumos.sql` com `insumos` e `configuracoes`, backup automático **antes** das migrations, CRUD de insumos com custo por grama e ativação, configurações da calculadora em texto decimal com padrões, e calculadora de preço por peça (material, energia, embalagem, perdas, custo total, taxa, preço sugerido e lucro) numa função pura em `src/shared/calculadora.ts`; 48 testes novos (222 no total), `typecheck`, `build` e `eslint` (0 problemas) ok.
