# Financeiro — Impressão 3D

App desktop (Electron) para registrar **vendas** e **despesas** de uma oficina de impressão 3D e ver **faturamento e lucro mês a mês**. Substitui a planilha. Tudo local, sem servidor e sem internet.

## Pré-requisitos

- **Node.js LTS** (22.16 ou mais novo) e npm — <https://nodejs.org>

## Como rodar

```bash
npm install      # instala as dependências
npm run dev      # abre o app em modo desenvolvimento (banco na pasta -dev)
npm test         # roda os testes (Vitest)
npm run typecheck # verifica os tipos
npm run build    # compila sem empacotar
npm run pack     # empacota sem instalador (verificação)
npm run dist     # gera o instalador em release/ (Windows)
```

## Instalador (Windows)

```bash
npm run dist
```

O instalador sai em **`release\impressao3d-financeiro-0.1.0-setup.exe`** (o nome segue a versão do `package.json`). Ele instala **por usuário** em `%LOCALAPPDATA%\Programs\financeiro-impressao-3d`, sem pedir senha de administrador, e cria atalhos no menu Iniciar e na Área de Trabalho. O app abre ao final da instalação.

- **SmartScreen:** como o app não tem assinatura de código, o Windows pode mostrar "O Windows protegeu o seu computador". Clique em **Mais informações → Executar assim mesmo**.
- **Atualizar/reinstalar:** basta rodar o instalador novo por cima; o banco, os backups e os logs **não são apagados**.
- **Desinstalar:** remove só o programa. Os dados do usuário continuam em `%APPDATA%\impressao3d-financeiro\`.
- **Levar os dados para outro computador:** feche o app, copie `%APPDATA%\impressao3d-financeiro\dados\financeiro.db` e cole no mesmo lugar no outro computador (instale o app antes). Para restaurar um backup, siga a seção **Backup e restauração** abaixo.

O `npm run pack` (sem instalador) gera a pasta `release\win-unpacked\` apenas para conferência.

## Onde ficam os dados

- **Desenvolvimento** (`npm run dev`): `%APPDATA%\impressao3d-financeiro-dev\dados\financeiro.db` (pasta `-dev`, separada dos dados reais).
- **App instalado (produção)**: `%APPDATA%\impressao3d-financeiro\dados\financeiro.db`. Na mesma pasta do app ficam `backups\` e `logs\`. Os dados sobrevivem a reinstalações.
- A variável de ambiente `FINANCEIRO_DB` (caminho completo de um arquivo) sobrescreve o local do banco, para testes e depuração.

## Backup e restauração

- **Backup automático:** ao abrir o app, se ainda não houver backup do dia, um é criado em `backups\financeiro-AAAAMMDD-HHMMSS.db`. O backup usa a função `backup` do `node:sqlite`, que tira uma cópia consistente mesmo com o app aberto.
- **Backup manual:** na tela **Dados → Backup → Fazer backup agora**.
- **Retenção:** a pasta mantém os **30 backups mais recentes**; os mais antigos são removidos automaticamente. A tela lista nome, data/hora e tamanho de cada um.
- **Restauração é manual** (de propósito, para não haver um botão que apague dados por engano):
  1. Feche o app.
  2. Faça uma cópia de segurança do `financeiro.db` atual (renomeie para `financeiro-antes-de-restaurar.db`, por exemplo).
  3. Copie o backup escolhido da pasta `backups\` por cima de `dados\financeiro.db`.
  4. Abra o app. Se o backup for de uma versão anterior do schema, as migrations pendentes são aplicadas sozinhas.

## CSV (exportar e importar)

A tela **Dados** exporta vendas e despesas e importa o histórico da planilha. O formato foi escolhido para o Excel em português abrir direto:

- **Codificação:** UTF-8 com BOM.
- **Separador:** `;` (ponto e vírgula).
- **Datas:** `dd/mm/aaaa` na exportação; na importação também é aceito `AAAA-MM-DD`.
- **Valores:** `1234,56` (sem `R$` e sem ponto de milhar). Na importação valem as mesmas regras dos formulários (`1.234,56`, `12.50` etc.).
- **Campos com `;`, aspas ou quebra de linha** ficam entre aspas, com aspas duplicadas (`""`).

Colunas de **vendas**:

```text
data;cliente;descricao;canal;valor;taxas;observacao
```

Colunas de **despesas**:

```text
data;categoria;descricao;fornecedor;valor;observacao
```

Como importar:

1. Escolha o tipo (vendas ou despesas) e clique em **Escolher arquivo CSV…**.
2. Confira a pré-visualização: total de linhas, total de valor, as primeiras linhas e a lista de erros (`linha N: motivo`). Se houver qualquer erro, **nada** é gravado.
3. Para despesas, se a categoria ainda não existir, marque **Criar categorias que não existem (contam no lucro)** ou cadastre a categoria antes.
4. Clique em **Confirmar importação**. O arquivo é lido de novo, um backup automático é feito e todas as linhas entram em uma única transação.

A importação **só acrescenta** registros: não edita nem apaga o que já existe. Ela também avisa quantas linhas parecem duplicadas (mesma data, descrição e valor), mas não bloqueia. Os botões **Salvar modelo CSV** geram um arquivo de exemplo com o cabeçalho correto.

Mais detalhes em [`docs/`](docs/).
