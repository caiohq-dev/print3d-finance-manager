import { useEffect, useState } from 'react'

/**
 * Devolve o valor só depois de `atraso` ms sem mudanças.
 * Usado na busca para não consultar o banco a cada tecla.
 */
export function useValorAdiado<T>(valor: T, atraso: number): T {
  const [adiado, setAdiado] = useState(valor)

  useEffect(() => {
    const id = window.setTimeout(() => setAdiado(valor), atraso)
    return () => window.clearTimeout(id)
  }, [valor, atraso])

  return adiado
}
