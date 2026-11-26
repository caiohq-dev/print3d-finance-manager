import { useSearchParams } from 'react-router'
import { mesValidoOuAtual } from '../../../shared/datas'

/** Mês da tela, vindo de `?mes=AAAA-MM`; inválido ou ausente cai no mês atual. */
export function useMesDaUrl(): string {
  const [parametros] = useSearchParams()
  return mesValidoOuAtual(parametros.get('mes') ?? '')
}

/**
 * Como `useMesDaUrl`, mas aceita `?mes=todos` (histórico inteiro).
 * Usado nas listas e nos formulários, para o "Voltar" preservar o modo.
 */
export function useMesOuTodosDaUrl(): string {
  const [parametros] = useSearchParams()
  const mes = parametros.get('mes') ?? ''
  return mes === 'todos' ? 'todos' : mesValidoOuAtual(mes)
}
