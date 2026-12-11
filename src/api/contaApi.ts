import { clienteApi, type RespostaAutenticacao } from './clienteApi'

/**
 * Troca a senha de quem está na sessão. O servidor encerra todas as sessões, inclusive esta, e
 * devolve uma sessão nova, como o login: o JWT no corpo e o token de renovação no cookie. É com
 * ela que este aparelho continua.
 */
export async function trocarSenha(senhaAtual: string, novaSenha: string): Promise<RespostaAutenticacao> {
  const { data } = await clienteApi.put<RespostaAutenticacao>('/conta/senha', { senhaAtual, novaSenha })
  return data
}

export interface SituacaoDosCodigos {
  /** Do conjunto atual, usados inclusive; zero se nunca houve um. */
  total: number
  restantes: number
  /** Instante ISO, ou `null` se nunca houve um conjunto. */
  geradosEm: string | null
}

/** Quando restarem estes ou menos, a tela sugere gerar um conjunto novo. O mesmo número do backend. */
export const POUCOS_CODIGOS = 2

export async function situacaoDosCodigos(): Promise<SituacaoDosCodigos> {
  const { data } = await clienteApi.get<SituacaoDosCodigos>('/conta/codigos-de-recuperacao')
  return data
}

/**
 * Gera um conjunto novo e anula o anterior. A resposta é a única vez em que os códigos aparecem
 * em claro: depois, o servidor só sabe dizer quantos restam.
 */
export async function gerarCodigos(senha: string): Promise<string[]> {
  const { data } = await clienteApi.post<{ codigos: string[] }>('/conta/codigos-de-recuperacao', { senha })
  return data.codigos
}
