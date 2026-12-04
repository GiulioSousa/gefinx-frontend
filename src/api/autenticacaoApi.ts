import { clienteApi, renovarSessao, type RespostaAutenticacao } from './clienteApi'

export type { RespostaAutenticacao }

/**
 * Além do JWT, que volta no corpo, a resposta traz o cookie de renovação, que o navegador guarda
 * sem a página enxergar.
 */
export async function login(usuario: string, senha: string): Promise<RespostaAutenticacao> {
  const { data } = await clienteApi.post<RespostaAutenticacao>('/auth/login', { usuario, senha })
  return data
}

/** Recupera a sessão ao abrir a página, quando a memória está vazia. */
export function renovar(): Promise<RespostaAutenticacao> {
  return renovarSessao()
}

/** Encerra a sessão deste navegador no servidor, e o servidor apaga o cookie. */
export async function sair(): Promise<void> {
  await clienteApi.post('/auth/sair')
}
