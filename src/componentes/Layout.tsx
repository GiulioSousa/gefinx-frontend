import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useConfirmacao } from '../contextos/ContextoConfirmacao'
import { useAutenticacao } from '../contextos/ContextoAutenticacao'
import { encerrarTodasAsSessoes } from '../api/sessoesApi'
import { extrairMensagemErro } from '../api/erros'
import { BotaoDeTema } from './BotaoDeTema'
import { FormularioTrocaDeSenha } from './FormularioTrocaDeSenha'
import { CodigosDeRecuperacao } from './CodigosDeRecuperacao'
import { situacaoDosCodigos, POUCOS_CODIGOS } from '../api/contaApi'
import { Modal } from './Modal'
import { MenuFlutuante, OpcaoDoMenu } from './MenuFlutuante'
import { Logo, Simbolo } from './Logo'
import { BOLHA, VIDRO } from './vidro'

const linkClasse = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
  }`

// Ícone com o nome da aba embaixo: o desenho de uma etiqueta não diz "Categorias" a quem
// ainda não aprendeu o que cada ícone quer dizer. O rótulo visível é também o nome que o
// leitor de tela anuncia, sem precisar de `aria-label`.
//
// Verde 700 na ativa e cinza 600 nas demais, um tom mais escuros do que a tela usa em outros
// lugares: o fundo da barra é translúcido, e o que passa por baixo come parte do contraste
// que num cartão opaco sobraria. Negrito e a bolha repetem o estado para quem não distingue
// a cor.
//
// Abaixo de 360px, 11px e letras mais juntas: com cinco abas num aparelho de 320, cada uma
// fica com 55px, e "Transações" em 12px pede 60.
const abaClasse = ({ isActive }: { isActive: boolean }) =>
  `relative z-10 flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5 text-xs transition-colors max-[359px]:text-[11px] max-[359px]:tracking-tight ${
    isActive
      ? 'font-semibold text-emerald-700 dark:text-emerald-400'
      : 'font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
  }`

/*
  A bolha tem largura própria, e não a da aba, que muda com a tela. Por isso são duas peças:
  o trilho, da largura de uma aba, é o que desliza — `translateX` em porcentagem conta a
  largura do próprio elemento, então 100% é exatamente uma aba —, e a bolha fica centrada
  dentro dele. Na altura ela acompanha a aba, para abraçar ícone e rótulo juntos.

  A curva passa um pouco do ponto e volta: é essa sobra que faz a bolha parecer líquida, e
  não uma peça rígida trocando de lugar.
*/
//
// A largura do trilho vem do número de abas, no `style`, e não de uma classe fixa: com a
// quinta aba, um `w-1/4` deixaria a bolha fora do lugar a partir da segunda. A bolha, por sua
// vez, não passa da largura da aba — com cinco numa tela de celular, os 96px de antes
// invadiriam as vizinhas.
const TRILHO_DA_BOLHA =
  'absolute inset-y-0 left-0 flex items-center justify-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.34,1.4,0.64,1)]'

const BOLHA_DA_ABA = `h-full w-full max-w-24 rounded-full ${BOLHA}`

// Os ícones seguem o traço do BotaoDeTema: 24×24, contorno de 2, pontas arredondadas.
// `rotuloNaAba` é o nome na barra do celular, quando o de sempre não cabe: com cinco abas, cada
// uma tem uns 64px, e "Planejamento" pede 75 — alargaria a sua aba e tiraria a bolha do lugar.
const ROTAS: { para: string; rotulo: string; rotuloNaAba?: string; exata: boolean; icone: ReactNode }[] = [
  {
    para: '/',
    rotulo: 'Painel',
    exata: true,
    icone: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
  },
  {
    para: '/transacoes',
    rotulo: 'Transações',
    exata: false,
    icone: (
      <>
        <path d="M7 4v16" />
        <path d="M3 8l4-4 4 4" />
        <path d="M17 20V4" />
        <path d="M21 16l-4 4-4-4" />
      </>
    ),
  },
  {
    para: '/planejamento',
    rotulo: 'Planejamento',
    rotuloNaAba: 'Plano',
    exata: false,
    icone: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </>
    ),
  },
  {
    para: '/relatorios',
    rotulo: 'Relatórios',
    exata: false,
    icone: (
      <>
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </>
    ),
  },
  {
    para: '/contas',
    rotulo: 'Contas',
    exata: false,
    icone: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </>
    ),
  },
]

export function Layout({ children }: { children: ReactNode }) {
  const { usuario, sair } = useAutenticacao()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [encerrando, setEncerrando] = useState(false)
  const [erro, setErro] = useState('')
  const [trocandoSenha, setTrocandoSenha] = useState(false)
  const [vendoCodigos, setVendoCodigos] = useState(false)
  const [codigosPedemAtencao, consultarCodigos] = useCodigosPedemAtencao()
  const confirmar = useConfirmacao()
  // O botão que abriu o menu da conta, ou `null` com ele fechado. O menu precisa do
  // elemento, e não só de um "aberto": é embaixo dele que aparece.
  const [ancoraDaConta, setAncoraDaConta] = useState<HTMLElement | null>(null)

  // A bolha da aba ativa é uma peça só, que desliza entre as abas, e não uma por aba — o
  // deslizar é o que dá ao vidro a impressão de líquido. Por isso ela precisa saber a
  // posição da rota atual, pela mesma regra de correspondência que o NavLink usa.
  const indiceAtivo = ROTAS.findIndex((rota) =>
    rota.exata ? pathname === rota.para : pathname.startsWith(rota.para),
  )

  async function aoSair() {
    await sair()
    navegar('/login')
  }

  async function aoEncerrarTodas() {
    const confirmado = await confirmar({
      titulo: 'Sair de todos',
      mensagem: 'Isto vai desconectar você de todos os aparelhos, inclusive deste. Continuar?',
      confirmar: 'Sair de todos',
      perigosa: true,
    })
    if (!confirmado) {
      return
    }

    setErro('')
    setEncerrando(true)
    try {
      await encerrarTodasAsSessoes()
      // O token atual acabou de ser invalidado: encerrar a sessão local agora evita
      // deixar a tela num limbo até a próxima requisição falhar com 401.
      await sair()
      navegar('/login')
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível encerrar as sessões'))
    } finally {
      setEncerrando(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-5xl px-4">
          <div className="flex items-center justify-between py-3">
            {/* A logo no lugar do nome escrito: o mesmo "GeFinX" que o leitor de tela
                anuncia, agora com o símbolo. Sem o subtítulo — nesta altura ele teria 8px.
                Não é link: o Painel já é a primeira aba, e um segundo caminho para a mesma
                tela só acrescenta uma parada a mais para quem navega pelo teclado. */}
            <Logo className="h-7 shrink-0" />

            {/*
              A partir de `sm` tudo cabe numa linha, que é como sempre foi. Abaixo disso não
              cabia: os quatro links mais o nome e os dois botões pediam 555px de largura, e
              num celular de 375px o cabeçalho esticava a página inteira — a rolagem
              horizontal que aparecia em todas as telas nascia aqui. No celular os links
              descem para a barra de abas, no pé da tela.
            */}
            <nav className="hidden items-center gap-1 sm:flex">
              {ROTAS.map((rota) => (
                <NavLink key={rota.para} to={rota.para} end={rota.exata} className={linkClasse}>
                  {rota.rotulo}
                </NavLink>
              ))}
            </nav>

            {/*
              Um ícone só na ponta direita, em qualquer largura: nome, tema e as duas saídas
              moram no menu dele. No computador eles ficavam soltos na linha do cabeçalho, e
              no celular atrás deste mesmo ícone — agora as duas larguras são a mesma tela.
              Sair não é destino, e por isso não virou aba: a barra de abas guarda só lugares
              para onde se vai.
            */}
            <button
              type="button"
              onClick={(evento) => {
                const botao = evento.currentTarget
                setAncoraDaConta((atual) => (atual ? null : botao))
              }}
              aria-expanded={ancoraDaConta !== null}
              aria-controls="menu-conta"
              aria-label={ancoraDaConta ? 'Fechar menu da conta' : 'Abrir menu da conta'}
              title="Conta"
              className={`rounded-md p-2 ${
                ancoraDaConta
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </button>
          </div>

          {ancoraDaConta && (
            <MenuFlutuante
              id="menu-conta"
              rotulo="Menu da conta"
              ancora={ancoraDaConta}
              aoFechar={() => setAncoraDaConta(null)}
            >
              {/* O símbolo ao lado do nome: o menu abre fora do cabeçalho, por cima do
                  conteúdo, e é o que amarra ele de volta ao app. */}
              <span className="flex items-center gap-2 px-3 pt-1.5 pb-2 text-sm text-slate-500 dark:text-slate-400">
                <Simbolo className="h-4 w-4 shrink-0" />
                <span className="truncate">{usuario}</span>
              </span>
              {/* O tema não fecha o menu: quem troca vê a mudança e decide se volta. */}
              <BotaoDeTema comRotulo />
              {/* Com ícone, como o tema acima: sem ele o texto das duas começaria mais à
                  esquerda que o da opção de cima. */}
              <OpcaoDoMenu
                aoEscolher={() => {
                  setAncoraDaConta(null)
                  setTrocandoSenha(true)
                }}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Alterar senha
              </OpcaoDoMenu>
              <OpcaoDoMenu
                aoEscolher={() => {
                  setAncoraDaConta(null)
                  setVendoCodigos(true)
                }}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="7.5" cy="15.5" r="5.5" />
                  <path d="m21 2-9.6 9.6" />
                  <path d="m15.5 7.5 3 3L22 7l-3-3" />
                </svg>
                Códigos de recuperação
                {codigosPedemAtencao && (
                  <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="pede atenção" />
                )}
              </OpcaoDoMenu>
              <OpcaoDoMenu aoEscolher={aoEncerrarTodas}>
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                  <line x1="12" y1="2" x2="12" y2="12" />
                </svg>
                {encerrando ? 'Encerrando...' : 'Sair de todos'}
              </OpcaoDoMenu>
              <OpcaoDoMenu aoEscolher={aoSair}>
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Sair
              </OpcaoDoMenu>
            </MenuFlutuante>
          )}
        </div>
      </header>
      {erro && (
        <p className="mx-auto max-w-5xl px-4 pt-3 text-sm text-red-600 dark:text-red-400">{erro}</p>
      )}
      {/* Tocar fora não fecha: as senhas digitadas se perderiam num toque acidental. */}
      {trocandoSenha && (
        <Modal titulo="Alterar senha" aoFechar={() => setTrocandoSenha(false)} fecharAoTocarFora={false}>
          <FormularioTrocaDeSenha aoFechar={() => setTrocandoSenha(false)} />
        </Modal>
      )}
      {/* Pelo mesmo motivo, e mais um: depois de gerar, os códigos estão na tela uma vez só. */}
      {vendoCodigos && (
        <Modal titulo="Códigos de recuperação" aoFechar={() => setVendoCodigos(false)} fecharAoTocarFora={false}>
          <CodigosDeRecuperacao aoFechar={() => setVendoCodigos(false)} aoMudar={consultarCodigos} />
        </Modal>
      )}
      {/* O `pb-24` no celular reserva o espaço da barra fixa: sem ele, o último cartão da
          lista ficaria para sempre por baixo das abas, sem rolagem que o alcançasse. */}
      <main className="mx-auto max-w-5xl px-4 pt-8 pb-24 sm:pb-8">{children}</main>

      {/* Solta das bordas, e não colada ao pé da tela: o conteúdo passa por baixo e em
          volta dela, que é o que dá ao vidro alguma coisa para desfocar. */}
      <nav aria-label="Navegação principal" className="fixed inset-x-4 bottom-3 z-10 sm:hidden">
        <div className={`rounded-full p-1.5 ${VIDRO}`}>
          <div className="relative flex">
            {indiceAtivo >= 0 && (
              <span
                aria-hidden="true"
                className={TRILHO_DA_BOLHA}
                style={{ width: `${100 / ROTAS.length}%`, transform: `translateX(${indiceAtivo * 100}%)` }}
              >
                <span className={BOLHA_DA_ABA} />
              </span>
            )}
            {ROTAS.map((rota) => (
              <NavLink
                key={rota.para}
                to={rota.para}
                end={rota.exata}
                className={abaClasse}
              >
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {rota.icone}
                </svg>
                {rota.rotuloNaAba ?? rota.rotulo}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>
    </div>
  )
}

/**
 * Se os códigos de recuperação pedem atenção: nenhum gerado, ou poucos restando. É o lembrete
 * discreto no menu da conta, um ponto ao lado da opção. Falhar a consulta não mostra nada: um
 * lembrete não vale um aviso de erro.
 *
 * Devolve também como consultar de novo, para depois de gerar um conjunto.
 */
function useCodigosPedemAtencao(): [boolean, () => void] {
  const [pedemAtencao, setPedemAtencao] = useState(false)

  const consultar = useCallback(() => {
    situacaoDosCodigos()
      .then((situacao) => setPedemAtencao(situacao.total === 0 || situacao.restantes <= POUCOS_CODIGOS))
      .catch(() => setPedemAtencao(false))
  }, [])

  useEffect(() => {
    consultar()
  }, [consultar])

  return [pedemAtencao, consultar]
}
