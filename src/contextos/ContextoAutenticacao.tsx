import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import * as autenticacaoApi from '../api/autenticacaoApi'
import * as contaApi from '../api/contaApi'
import { definirTokenDeAcesso, registrarTratamentoDeSessaoExpirada } from '../api/clienteApi'

interface ContextoAutenticacaoValor {
  /** O nome de usuário de quem está na sessão, ou `null` quando não há sessão. */
  usuario: string | null
  carregando: boolean
  sessaoExpirada: boolean
  entrar: (usuario: string, senha: string) => Promise<void>
  /** Troca a senha e fica com a sessão nova: o servidor encerrou todas, inclusive esta. */
  trocarSenha: (senhaAtual: string, novaSenha: string) => Promise<void>
  /**
   * Troca a senha com um código de recuperação e entra, como o login. Devolve quantos códigos
   * restam, para a tela avisar quando estiverem acabando.
   */
  recuperarSenha: (usuario: string, codigo: string, novaSenha: string) => Promise<number>
  /** Encerra a sessão deste navegador, no servidor e aqui. */
  sair: () => Promise<void>
}

const ContextoAutenticacao = createContext<ContextoAutenticacaoValor | undefined>(undefined)

/**
 * Chaves do tempo em que a sessão ficava no `localStorage`. Ninguém mais as lê; são apagadas
 * porque quem já usava o sistema as tem guardadas, e um token esquecido ali continuaria exposto
 * a qualquer script até vencer.
 */
function apagarChavesAntigas() {
  for (const chave of ['token', 'usuario', 'usuarioNome', 'usuarioEmail']) {
    localStorage.removeItem(chave)
  }
}

export function ProvedorAutenticacao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [sessaoExpirada, setSessaoExpirada] = useState(false)

  /**
   * Ao abrir a página a memória está vazia, e a sessão, se houver, está no cookie. A tela espera
   * a resposta antes de decidir entre o sistema e o login: decidir antes mandaria ao login quem
   * tem sessão, só para trazê-lo de volta um instante depois.
   */
  useEffect(() => {
    apagarChavesAntigas()
    let ativo = true
    autenticacaoApi.renovar()
      .then((resposta) => {
        if (ativo) {
          setUsuario(resposta.usuario)
        }
      })
      .catch(() => {
        // Sem cookie, ou com ele vencido: não havia sessão, e não é erro a mostrar.
      })
      .finally(() => {
        if (ativo) {
          setCarregando(false)
        }
      })
    return () => {
      ativo = false
    }
  }, [])

  const encerrarLocalmente = useCallback(() => {
    definirTokenDeAcesso(null)
    setUsuario(null)
  }, [])

  const expirarSessao = useCallback(() => {
    encerrarLocalmente()
    setSessaoExpirada(true)
  }, [encerrarLocalmente])

  useEffect(() => {
    registrarTratamentoDeSessaoExpirada(expirarSessao)
  }, [expirarSessao])

  async function entrar(nomeDeUsuario: string, senha: string) {
    const resposta = await autenticacaoApi.login(nomeDeUsuario, senha)
    definirTokenDeAcesso(resposta.token)
    setUsuario(resposta.usuario)
    setSessaoExpirada(false)
  }

  async function trocarSenha(senhaAtual: string, novaSenha: string) {
    const resposta = await contaApi.trocarSenha(senhaAtual, novaSenha)
    definirTokenDeAcesso(resposta.token)
  }

  async function recuperarSenha(nomeDeUsuario: string, codigo: string, novaSenha: string) {
    const resposta = await autenticacaoApi.recuperar(nomeDeUsuario, codigo, novaSenha)
    definirTokenDeAcesso(resposta.token)
    setUsuario(resposta.usuario)
    setSessaoExpirada(false)
    return resposta.codigosRestantes
  }

  /**
   * A sessão local acaba mesmo que o servidor não responda: quem clicou em "Sair" não pode ficar
   * preso na tela por uma falha de rede. O cookie, nesse caso, vence sozinho.
   */
  async function sair() {
    try {
      await autenticacaoApi.sair()
    } catch {
      // ver acima
    } finally {
      encerrarLocalmente()
      setSessaoExpirada(false)
    }
  }

  return (
    <ContextoAutenticacao.Provider value={{ usuario, carregando, sessaoExpirada, entrar, trocarSenha, recuperarSenha, sair }}>
      {children}
    </ContextoAutenticacao.Provider>
  )
}

export function useAutenticacao(): ContextoAutenticacaoValor {
  const contexto = useContext(ContextoAutenticacao)
  if (!contexto) {
    throw new Error('useAutenticacao deve ser usado dentro de um ProvedorAutenticacao')
  }
  return contexto
}
