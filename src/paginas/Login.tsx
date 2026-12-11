import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAutenticacao } from '../contextos/ContextoAutenticacao'
import { ErroDeFormulario } from '../api/erros'
import { ErroDeCampo } from '../componentes/ErroDeCampo'
import { BotaoDeTema } from '../componentes/BotaoDeTema'
import { LogoEmpilhada } from '../componentes/Logo'
import { VIDRO } from '../componentes/vidro'

export function Login() {
  const { entrar, sessaoExpirada } = useAutenticacao()
  const navegar = useNavigate()
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [errosPorCampo, setErrosPorCampo] = useState<Record<string, string>>({})
  const [enviando, setEnviando] = useState(false)

  const temErroDeCampo = Object.keys(errosPorCampo).length > 0

  async function aoSubmeter(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setErrosPorCampo({})
    setEnviando(true)
    try {
      await entrar(usuario, senha)
      navegar('/')
    } catch (excecao) {
      const falha = ErroDeFormulario.de(excecao, 'Não foi possível entrar')
      setErro(falha.message)
      setErrosPorCampo(falha.porCampo)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
      {/* Fora do Layout não há cabeçalho onde encaixar o botão, e trocar o tema só
          depois de entrar deixaria a primeira tela do app fora do controle do usuário. */}
      <BotaoDeTema className="absolute right-4 top-4" />

      <div className={`w-full max-w-sm rounded-lg p-6 ${VIDRO}`}>
        {/* A marca inteira no lugar da linha de texto que dizia o nome e o que o app é: o
            subtítulo da logo já diz "gestão financeira", e repetir isso embaixo dela seria
            dizer duas vezes a mesma coisa. É a única tela onde a logo aparece em tamanho
            grande — quem chega aqui pode estar vindo de um link, e é ela que responde em que
            app a senha está sendo pedida. */}
        <LogoEmpilhada className="mx-auto mb-6 w-48" />
        <h1 className="mb-6 text-center text-xl font-semibold text-slate-900 dark:text-slate-100">Entrar</h1>

        {sessaoExpirada && !erro && (
          <p
            role="status"
            className="mb-4 rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-sm text-amber-800 dark:text-amber-200"
          >
            Sua sessão expirou. Entre novamente para continuar.
          </p>
        )}

        <form onSubmit={aoSubmeter} className="space-y-4">
          <div>
            <label htmlFor="usuario" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Usuário
            </label>
            <input
              id="usuario"
              name="usuario"
              // Sem o campo de e-mail, o navegador perde a pista que usava para oferecer a
              // credencial salva; `autoComplete` devolve essa pista de forma explícita.
              autoComplete="username"
              autoFocus
              value={usuario}
              onChange={(evento) => setUsuario(evento.target.value)}
              required
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <ErroDeCampo mensagem={errosPorCampo.usuario} />
          </div>
          <div>
            <label htmlFor="senha" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Senha
            </label>
            <input
              id="senha"
              name="senha"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(evento) => setSenha(evento.target.value)}
              required
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <ErroDeCampo mensagem={errosPorCampo.senha} />
          </div>

          {erro && !temErroDeCampo && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        {/* Também é a saída de quem foi travado por tentativas de outra pessoa: o código
            passa pela trava e a zera. */}
        <Link
          to="/recuperar-senha"
          className="mt-4 block text-center text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
        >
          Esqueci a senha
        </Link>
      </div>
    </div>
  )
}
