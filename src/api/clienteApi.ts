import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios'

/**
 * Sempre `/api`, relativo, em produção e em desenvolvimento.
 *
 * Em produção o proxy serve o frontend e a API sob o mesmo domínio. Em desenvolvimento quem faz
 * esse papel é o proxy do Vite (`vite.config.ts`), que repassa `/api` para o backend. A mesma
 * origem deixou de ser comodidade: o token de renovação vive num cookie `SameSite=Strict`, e o
 * navegador só o envia numa requisição da mesma origem, sem CORS no meio.
 *
 * Antes havia `VITE_API_URL`, apontando para a porta do backend. Além de não servir mais ao
 * cookie, ela era embutida no bundle, e um build feito com o `.env.local` presente levava um
 * `localhost` para produção.
 */
export const clienteApi = axios.create({
  baseURL: '/api',
})

export interface RespostaAutenticacao {
  token: string
  usuario: string
}

/**
 * O JWT da sessão, só na memória.
 *
 * Fora do `localStorage` de propósito: lá, qualquer script que rodasse na página o copiaria e o
 * usaria de outro lugar até ele vencer. Aqui ele some ao fechar ou recarregar a aba, e quem o
 * recupera é o token de renovação, num cookie `HttpOnly` que nenhum script lê.
 */
let tokenDeAcesso: string | null = null

export function definirTokenDeAcesso(token: string | null) {
  tokenDeAcesso = token
}

clienteApi.interceptors.request.use((config) => {
  if (tokenDeAcesso) {
    config.headers.Authorization = `Bearer ${tokenDeAcesso}`
  }
  return config
})

/** Quantas vezes repetir a renovação quando outra aba acabou de renovar (`409`). */
const TENTATIVAS_APOS_CONFLITO = 2
const ESPERA_APOS_CONFLITO_MS = 300

/**
 * A renovação em andamento, compartilhada por quem precisar dela ao mesmo tempo.
 *
 * O Painel faz várias chamadas de uma vez. Quando o JWT vence, os `401` chegam juntos, e cada
 * um, sozinho, pediria uma renovação com o mesmo token. Só a primeira seria aceita: o servidor
 * troca o token a cada uso. Com a promessa compartilhada, a primeira renova e as outras esperam
 * por ela na fila. O mesmo vale para o `StrictMode`, que em desenvolvimento monta a tela duas
 * vezes e pede a renovação inicial em dobro.
 */
let renovacaoEmAndamento: Promise<RespostaAutenticacao> | null = null

/**
 * Pede um JWT novo pelo cookie de renovação, que o navegador envia sozinho.
 *
 * Um `409` quer dizer que outra aba renovou no mesmo instante: o cookie desta já foi atualizado
 * pela resposta dela, e basta repetir. Qualquer outra recusa propaga, e a sessão acabou.
 */
export function renovarSessao(): Promise<RespostaAutenticacao> {
  if (!renovacaoEmAndamento) {
    renovacaoEmAndamento = pedirRenovacao(TENTATIVAS_APOS_CONFLITO).finally(() => {
      renovacaoEmAndamento = null
    })
  }
  return renovacaoEmAndamento
}

async function pedirRenovacao(tentativasRestantes: number): Promise<RespostaAutenticacao> {
  try {
    const { data } = await clienteApi.post<RespostaAutenticacao>('/auth/renovar')
    definirTokenDeAcesso(data.token)
    return data
  } catch (erro) {
    if (isAxiosError(erro) && erro.response?.status === 409 && tentativasRestantes > 0) {
      await new Promise((resolver) => setTimeout(resolver, ESPERA_APOS_CONFLITO_MS))
      return pedirRenovacao(tentativasRestantes - 1)
    }
    definirTokenDeAcesso(null)
    throw erro
  }
}

let aoExpirarSessao: (() => void) | null = null

/**
 * Registra o que fazer quando nem a renovação salvar a sessão. Chamado pelo
 * ProvedorAutenticacao, que encerra a sessão — a RotaProtegida redireciona em seguida.
 */
export function registrarTratamentoDeSessaoExpirada(callback: () => void) {
  aoExpirarSessao = callback
}

interface RequisicaoRepetivel extends InternalAxiosRequestConfig {
  _repetidaAposRenovar?: boolean
}

clienteApi.interceptors.response.use(
  (resposta) => resposta,
  async (erro: unknown) => {
    if (!isAxiosError(erro) || erro.response?.status !== 401 || !erro.config) {
      return Promise.reject(erro)
    }

    // As rotas de autenticação respondem 401 como resposta esperada — senha errada no login,
    // sessão acabada na renovação —, e não como JWT vencido. Renovar por causa delas entraria
    // em laço.
    const requisicao = erro.config as RequisicaoRepetivel
    const ehRotaDeAutenticacao = requisicao.url?.includes('/auth/') ?? false
    if (ehRotaDeAutenticacao) {
      return Promise.reject(erro)
    }

    // Uma vez só: se a requisição falhar de novo com o JWT recém-emitido, o problema não é o
    // prazo, e insistir só repetiria a falha.
    if (requisicao._repetidaAposRenovar) {
      aoExpirarSessao?.()
      return Promise.reject(erro)
    }

    try {
      await renovarSessao()
    } catch {
      aoExpirarSessao?.()
      return Promise.reject(erro)
    }

    requisicao._repetidaAposRenovar = true
    // O interceptor de requisição põe o JWT novo no cabeçalho.
    return clienteApi(requisicao)
  },
)
