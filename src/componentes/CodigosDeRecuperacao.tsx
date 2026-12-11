import { useEffect, useState, type FormEvent } from 'react'
import { gerarCodigos, situacaoDosCodigos, POUCOS_CODIGOS, type SituacaoDosCodigos } from '../api/contaApi'
import { ErroDeFormulario, extrairMensagemErro } from '../api/erros'
import { ErroDeCampo } from './ErroDeCampo'

const CAMPO =
  'w-full rounded-md border border-slate-300 dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm dark:text-slate-100 focus:border-emerald-500 focus:outline-none'

const BOTAO_PRINCIPAL =
  'rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60'

const BOTAO_SECUNDARIO =
  'rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'

const AVISO =
  'rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-sm text-amber-800 dark:text-amber-200'

/**
 * Os códigos de recuperação, dentro do menu da conta: quantos restam, e gerar um conjunto novo.
 *
 * Gerar pede a senha, e os códigos aparecem uma vez só, nesta tela. Por isso, depois de gerar, a
 * janela troca o formulário pela lista e não fecha sozinha: quem fecha diz que já os guardou.
 *
 * @param aoMudar avisa o menu da conta, que mostra o lembrete enquanto não há códigos
 */
export function CodigosDeRecuperacao({ aoFechar, aoMudar }: { aoFechar: () => void; aoMudar: () => void }) {
  const [situacao, setSituacao] = useState<SituacaoDosCodigos | null>(null)
  const [erroAoCarregar, setErroAoCarregar] = useState('')
  const [senha, setSenha] = useState('')
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState('')
  const [errosPorCampo, setErrosPorCampo] = useState<Record<string, string>>({})
  const [codigos, setCodigos] = useState<string[] | null>(null)
  const [copiados, setCopiados] = useState(false)

  useEffect(() => {
    let ativo = true
    situacaoDosCodigos()
      .then((resposta) => {
        if (ativo) {
          setSituacao(resposta)
        }
      })
      .catch((excecao) => {
        if (ativo) {
          setErroAoCarregar(extrairMensagemErro(excecao, 'Não foi possível consultar os códigos'))
        }
      })
    return () => {
      ativo = false
    }
  }, [])

  async function aoGerar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setErrosPorCampo({})
    setGerando(true)
    try {
      setCodigos(await gerarCodigos(senha))
      setSenha('')
      aoMudar()
    } catch (excecao) {
      const falha = ErroDeFormulario.de(excecao, 'Não foi possível gerar os códigos')
      setErro(falha.message)
      setErrosPorCampo(falha.porCampo)
    } finally {
      setGerando(false)
    }
  }

  if (codigos) {
    const texto = textoParaGuardar(codigos)
    return (
      <div className="space-y-4">
        <p className={AVISO}>
          Guarde estes códigos agora, num lugar fora do GeFinX, como um gerenciador de senhas. Eles não aparecem de
          novo.
        </p>
        <ol className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md bg-slate-100 dark:bg-slate-800 px-4 py-3 font-mono text-sm tracking-wider text-slate-900 dark:text-slate-100">
          {codigos.map((codigo) => (
            <li key={codigo}>{codigo}</li>
          ))}
        </ol>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Cada código troca a senha uma vez, na tela de login, em "Esqueci a senha".
          {/* A situação ainda é a de antes de gerar: diz se havia um conjunto para anular. */}
          {situacao && situacao.total > 0 && ' Os códigos anteriores deixaram de valer.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={BOTAO_SECUNDARIO}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(texto)
                setCopiados(true)
              } catch {
                setErro('Não foi possível copiar. Use o botão Baixar, ou anote os códigos.')
              }
            }}
          >
            {copiados ? 'Copiados' : 'Copiar'}
          </button>
          <button type="button" className={BOTAO_SECUNDARIO} onClick={() => baixar(texto)}>
            Baixar .txt
          </button>
          <button type="button" className={BOTAO_PRINCIPAL} onClick={aoFechar} data-foco-inicial>
            Já guardei
          </button>
        </div>
        {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
      </div>
    )
  }

  if (erroAoCarregar) {
    return <p className="text-sm text-red-600 dark:text-red-400">{erroAoCarregar}</p>
  }

  if (!situacao) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Carregando...</p>
  }

  const temCodigos = situacao.total > 0
  const temErroDeCampo = Object.keys(errosPorCampo).length > 0

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700 dark:text-slate-300">
        Se esquecer a senha, um código de recuperação troca a senha na tela de login, sem precisar da atual. Cada código
        vale uma vez.
      </p>

      {temCodigos ? (
        <p className={situacao.restantes <= POUCOS_CODIGOS ? AVISO : 'text-sm text-slate-600 dark:text-slate-400'}>
          {descreverSituacao(situacao)}
        </p>
      ) : (
        <p className={AVISO}>
          Você ainda não tem códigos de recuperação. Sem eles, quem esquece a senha só volta a entrar com a ajuda de
          quem administra o sistema.
        </p>
      )}

      <form onSubmit={aoGerar} className="space-y-4">
        <div>
          <label htmlFor="senha-dos-codigos" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Senha atual
          </label>
          <input
            id="senha-dos-codigos"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            required
            data-foco-inicial
            className={CAMPO}
          />
          <ErroDeCampo mensagem={errosPorCampo.senha} />
        </div>

        {temCodigos && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gerar um conjunto novo anula os códigos que você tem hoje.
          </p>
        )}

        {erro && !temErroDeCampo && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

        <div className="flex gap-2">
          <button type="submit" disabled={gerando} className={BOTAO_PRINCIPAL}>
            {gerando ? 'Gerando...' : temCodigos ? 'Gerar novos códigos' : 'Gerar códigos'}
          </button>
          <button type="button" onClick={aoFechar} className={BOTAO_SECUNDARIO}>
            Fechar
          </button>
        </div>
      </form>
    </div>
  )
}

function descreverSituacao(situacao: SituacaoDosCodigos): string {
  const geradosEm = situacao.geradosEm ? `, gerados em ${new Date(situacao.geradosEm).toLocaleDateString('pt-BR')}` : ''
  if (situacao.restantes === 0) {
    return `Você já usou todos os ${situacao.total} códigos${geradosEm}. Gere um conjunto novo.`
  }
  const quantos = `Restam ${situacao.restantes} de ${situacao.total} códigos${geradosEm}.`
  return situacao.restantes <= POUCOS_CODIGOS ? `${quantos} Vale gerar um conjunto novo.` : quantos
}

function textoParaGuardar(codigos: string[]): string {
  const data = new Date().toLocaleDateString('pt-BR')
  return [`GeFinX: códigos de recuperação, gerados em ${data}`, 'Cada código vale uma vez.', '', ...codigos, ''].join('\n')
}

function baixar(texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'gefinx-codigos-de-recuperacao.txt'
  link.click()
  URL.revokeObjectURL(url)
}
