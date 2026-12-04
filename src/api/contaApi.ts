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
