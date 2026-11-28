// Preparação do banco na abertura do app: o backup automático do dia acontece
// ANTES das migrations novas. Assim, uma atualização do app nunca é a primeira
// (nem a única) cópia dos dados do usuário.
import type { DatabaseSync } from 'node:sqlite'
import type { BackupInfo } from '../../shared/tipos'
import { backupAutomatico } from '../servicos/dados'
import { migrar } from './migrar'

export type ResultadoPreparacao = {
  /** Backup criado agora; `null` se já existia o do dia ou no primeiro uso. */
  backup: BackupInfo | null
  /** Falha do backup (vai para o log); as migrations seguem mesmo assim. */
  erroBackup: string | null
}

/**
 * 1. Se o banco já tem tabelas (não é o primeiro uso), faz o backup automático.
 * 2. Aplica as migrations pendentes.
 * Recebe a conexão e a pasta de backups para poder ser testado sem Electron.
 */
export async function prepararBanco(
  banco: DatabaseSync,
  pastaBackups: string,
  agora: Date = new Date()
): Promise<ResultadoPreparacao> {
  let backup: BackupInfo | null = null
  let erroBackup: string | null = null

  if (bancoTemTabelas(banco)) {
    const resultado = await backupAutomatico(banco, pastaBackups, agora)
    if (resultado.ok) backup = resultado.dados
    else erroBackup = resultado.erro
  }

  // Erros de migration não são engolidos: quem chamou decide o que fazer.
  migrar(banco)

  return { backup, erroBackup }
}

/** Banco recém-criado ainda não tem nenhuma tabela de usuário. */
function bancoTemTabelas(banco: DatabaseSync): boolean {
  const linha = banco
    .prepare(
      "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    )
    .get() as { n: number } | undefined
  return Number(linha?.n ?? 0) > 0
}
