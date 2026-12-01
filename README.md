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

## Insumos e calculadora de preço

O menu **Insumos** serve para precificar uma peça antes de vender. Ele é independente do financeiro: **nada do que é calculado aqui entra no resumo mensal** nem cria despesas ou vendas.

### Cadastro de insumos

Em **Insumos → Novo insumo**, informe nome, tipo (filamento, resina ou outro), material, cor, marca, **peso total do rolo em gramas** e **preço pago**. A lista mostra o **custo por grama** com 4 casas decimais:

```text
R$ 89,90 ÷ 1.000 g = R$ 0,0899/g
```

Desativar um insumo mantém o histórico, mas o esconde da calculadora; **Reativar** traz de volta. **Excluir** apaga de vez e pede confirmação.

### Configurações da calculadora

Em **Insumos → Configurações**, ajuste os valores usados como ponto de partida (todos são **estimativas**):

| Parâmetro                  | Padrão |
| -------------------------- | ------ |
| Tarifa de energia (R$/kWh) | 0,95   |
| Potência da impressora (W) | 150    |
| Embalagem por peça (R$)    | 0,50   |
| Perdas / falhas (%)        | 10     |
| Margem desejada (%)        | 50     |
| Taxa da plataforma (%)     | 10     |

Aceitam vírgula (`0,95`). A soma da margem com a taxa precisa ser **menor que 100%**.

### Calculadora

Em **Insumos → Calculadora**, escolha o insumo, o peso da peça (g) e o tempo de impressão (horas, aceita decimais como `3,5`). Os parâmetros vêm das configurações, mas podem ser alterados só para aquela conta, sem salvar. A tela mostra cada parcela e o resultado:

- material = peso da peça × custo por grama
- energia = horas × (potência ÷ 1000) × tarifa
- subtotal = material + energia + embalagem
- custo total = subtotal × (1 + perdas%)
- preço sugerido = custo total ÷ (1 − margem% − taxa%)
- lucro estimado = preço sugerido − custo total − taxa

O resultado é uma **estimativa de precificação**; confira o custo do insumo e os parâmetros antes de usar o preço.

## Produtos e escolha na venda

O menu **Produtos** cadastra as peças que você vende, com o custo detalhado. O custo é **informativo**: como o filamento já é lançado como despesa, ele **não** é descontado de novo no lucro mensal.

Em **Produtos → Novo produto**, informe:

- **nome** da peça (ex.: "Suporte de headset");
- **insumo** (filamento/resina já cadastrado);
- **peso da peça** em gramas (aceita decimais, ex.: `120` ou `12,5`);
- **tempo de impressão** em horas (ex.: `3,5`);
- **preço de venda**.

O painel ao lado mostra a conta ao vivo, com as mesmas regras e configurações da calculadora: material, energia, embalagem, subtotal, perdas, custo total, preço sugerido, lucro e margem com o preço digitado. O preço sugerido é só uma referência; o produto guarda o preço que você escolher.

Na lista aparecem custo estimado, preço, lucro e margem. **Desativar** esconde o produto do formulário de venda sem apagá-lo da lista; **Reativar** traz de volta. **Excluir** apaga o produto, mas as vendas antigas continuam (só perdem o vínculo). Um insumo usado por algum produto não pode ser excluído — desative-o.

No formulário de venda, o campo **Produto** lista só os produtos ativos. Ao escolher um, a **descrição** e o **valor** são preenchidos com o nome e o preço; os dois continuam editáveis para desconto, frete etc. "Sem produto" deixa a venda livre. Duplicar uma venda copia o produto, e a lista de vendas mostra a coluna **Produto**.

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
