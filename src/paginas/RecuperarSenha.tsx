import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAutenticacao } from '../contextos/ContextoAutenticacao'
import { ErroDeFormulario } from '../api/erros'
import { POUCOS_CODIGOS } from '../api/contaApi'
import { ErroDeCampo } from '../componentes/ErroDeCampo'
import { BotaoDeTema } from '../componentes/BotaoDeTema'
import { LogoEmpilhada } from '../componentes/Logo'
import { VIDRO } from '../componentes/vidro'

const CAMPO =
  'w-full rounded-md border border-slate-300 dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm dark:text-slate-100 focus:border-emerald-500 focus:outline-none'

const ROTULO = 'mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300'

/**
 * A saída de quem esqueceu a senha, ou foi travado por terceiro: um dos códigos de recuperação que
 * a pessoa gerou dentro da conta troca a senha sem pedir a atual, e já entra.
 *
 * Não há "enviar por e-mail": o sistema não tem canal de envio. Quem nunca gerou os códigos não
 * tem saída por aqui, e a tela diz isso, em vez de deixar a pessoa tentando.
 */
export function RecuperarSenha() {
  const { recuperarSenha } = useAutenticacao()
  const navegar = useNavigate()
  const [usuario, setUsuario] = useState('')
  const [codigo, setCodigo] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [errosPorCampo, setErrosPorCampo] = useState<Record<string, string>>({})
  // `null` enquanto a senha não foi trocada; depois, quantos códigos restam.
  const [restantes, setRestantes] = useState<number | null>(null)

  async function aoSubmeter(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setErrosPorCampo({})
    if (novaSenha !== confirmacao) {
      setErrosPorCampo({ confirmacao: 'A confirmação não é igual à nova senha' })
      return
    }
    setEnviando(true)
    try {
      setRestantes(await recuperarSenha(usuario, codigo, novaSenha))
    } catch (excecao) {
      const falha = ErroDeFormulario.de(excecao, 'Não foi possível recuperar a senha')
      setErro(falha.message)
      setErrosPorCampo(falha.porCampo)
    } finally {
      setEnviando(false)
    }
  }

  const temErroDeCampo = Object.keys(errosPorCampo).length > 0

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
      <BotaoDeTema className="absolute right-4 top-4" />

      <div className={`w-full max-w-sm rounded-lg p-6 ${VIDRO}`}>
        <LogoEmpilhada className="mx-auto mb-6 w-48" />
        <h1 className="mb-6 text-center text-xl font-semibold text-slate-900 dark:text-slate-100">Recuperar senha</h1>

        {restantes !== null ? (
          <div className="space-y-4">
            <p role="status" className="text-sm text-slate-700 dark:text-slate-300">
              Senha alterada, e você já está conectado. Os outros aparelhos saíram da conta.
            </p>
            <p
              className={`text-sm ${
                restantes <= POUCOS_CODIGOS
                  ? 'rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-amber-800 dark:text-amber-200'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {mensagemDosRestantes(restantes)}
            </p>
            <button
              type="button"
              onClick={() => navegar('/')}
              autoFocus
              className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Continuar
            </button>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Use um dos códigos de recuperação que você guardou. Cada código vale uma vez.
            </p>

            <form onSubmit={aoSubmeter} className="space-y-4">
              <div>
                <label htmlFor="usuario" className={ROTULO}>
                  Usuário
                </label>
                <input
                  id="usuario"
                  name="usuario"
                  autoComplete="username"
                  autoFocus
                  value={usuario}
                  onChange={(evento) => setUsuario(evento.target.value)}
                  required
                  className={CAMPO}
                />
                <ErroDeCampo mensagem={errosPorCampo.usuario} />
              </div>
              <div>
                <label htmlFor="codigo" className={ROTULO}>
                  Código de recuperação
                </label>
                <input
                  id="codigo"
                  name="codigo"
                  // Sem preenchimento automático nem correção: o navegador não tem o que
                  // sugerir aqui, e o corretor do celular estragaria o código.
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="XXXX-XXXX-XXXX"
                  value={codigo}
                  onChange={(evento) => setCodigo(evento.target.value)}
                  required
                  className={`${CAMPO} font-mono tracking-wider`}
                />
                <ErroDeCampo mensagem={errosPorCampo.codigo} />
              </div>
              <div>
                <label htmlFor="nova-senha" className={ROTULO}>
                  Nova senha
                </label>
                <input
                  id="nova-senha"
                  type="password"
                  autoComplete="new-password"
                  value={novaSenha}
                  onChange={(evento) => setNovaSenha(evento.target.value)}
                  required
                  className={CAMPO}
                />
                <ErroDeCampo mensagem={errosPorCampo.novaSenha} />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  No mínimo 10 caracteres. Uma frase longa protege mais que símbolos e números.
                </p>
              </div>
              <div>
                <label htmlFor="confirmacao" className={ROTULO}>
                  Confirme a nova senha
                </label>
                <input
                  id="confirmacao"
                  type="password"
                  autoComplete="new-password"
                  value={confirmacao}
                  onChange={(evento) => setConfirmacao(evento.target.value)}
                  required
                  className={CAMPO}
                />
                <ErroDeCampo mensagem={errosPorCampo.confirmacao} />
              </div>

              {erro && !temErroDeCampo && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

              <button
                type="submit"
                disabled={enviando}
                className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {enviando ? 'Alterando...' : 'Alterar senha e entrar'}
              </button>
            </form>

            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Sem os códigos, a senha só pode ser trocada por quem administra o sistema.
            </p>
            <Link
              to="/login"
              className="mt-4 block text-center text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Voltar para o login
            </Link>
          </>
        )}
      </div>
    </div>
  )
}

function mensagemDosRestantes(restantes: number): string {
  if (restantes === 0) {
    return 'Era o seu último código de recuperação. Gere um conjunto novo no menu da conta, em "Códigos de recuperação".'
  }
  const quantos = restantes === 1 ? 'Resta 1 código' : `Restam ${restantes} códigos`
  if (restantes <= POUCOS_CODIGOS) {
    return `${quantos} de recuperação. Gere um conjunto novo no menu da conta, em "Códigos de recuperação".`
  }
  return `${quantos} de recuperação.`
}
