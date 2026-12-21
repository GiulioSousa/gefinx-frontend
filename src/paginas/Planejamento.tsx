import { useEffect, useState } from 'react'
import { useConfirmacao, useEscolha } from '../contextos/ContextoConfirmacao'
import type { CalculoDoPlano, Categoria, CategoriaDoPlanejamento, ConfiguracaoDoDizimo, Conta, ContaDoPlanejamento, DizimoDoMes, Etiqueta, FracaoDoDizimo, ItemDoDizimo, ItemDoPlanejamento, Planejamento as Plano, Recorrencia, SituacaoDaDespesa } from '../tipos'
import * as planejamentoApi from '../api/planejamentoApi'
import type { DadosDespesaPlanejada, DadosPagamento } from '../api/planejamentoApi'
import { listarCategorias } from '../api/categoriasApi'
import { listarContas } from '../api/contasApi'
import { ErroDeFormulario, extrairMensagemErro } from '../api/erros'
import { BotaoFlutuante } from '../componentes/BotaoFlutuante'
import { CalendarioDoPlanejamento } from '../componentes/CalendarioDoPlanejamento'
import { DetalheDoDizimo } from '../componentes/DetalheDoDizimo'
import { EscolhaDoDizimo } from '../componentes/EscolhaDoDizimo'
import { EscolhaDeCategoriasDoCustoDiario } from '../componentes/EscolhaDeCategoriasDoCustoDiario'
import { EscolhaDeContasDoPlanejamento } from '../componentes/EscolhaDeContasDoPlanejamento'
import { CHIP, CLASSE_DA_COR } from '../componentes/coresDaEtiqueta'
import { SelosDasEtiquetas } from '../componentes/etiquetas'
import { FormularioDespesaPlanejada } from '../componentes/FormularioDespesaPlanejada'
import { FormularioPagamento } from '../componentes/FormularioPagamento'
import { HistoricoDePagas } from '../componentes/HistoricoDePagas'
import { MenuFlutuante, OpcaoDoMenu } from '../componentes/MenuFlutuante'
import { Modal } from '../componentes/Modal'
import { LINHA_TOCAVEL, VIDRO } from '../componentes/vidro'

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Com o dia da semana: quem trabalha de segunda a sábado conta o prazo por ele. */
function formatarPrazo(data: string): string {
  return new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

function formatarDia(data: string): string {
  return new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

/** O último dia do mês de uma data "aaaa-mm-dd", no mesmo formato — que se compara como texto. */
function ultimoDiaDoMes(data: string): string {
  const [ano, mes] = data.split('-').map(Number)
  const dia = new Date(ano, mes, 0).getDate()
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

function porcentagem(parte: number, todo: number): number {
  if (todo <= 0) {
    return 0
  }
  return Math.min(100, Math.max(0, (parte / todo) * 100))
}

/*
  A situação vai por escrito, e não só pela cor: quem não distingue verde de vermelho lê o
  nome. As cores são as que já carregam esse sentido na paleta — verde para o que está bem,
  vermelho para o que falhou, âmbar para o aviso que não é erro. Sem fundo tingido, para o
  contraste ser o do texto sobre o cartão, que a PALETA.md já mediu.

  Laranja para "Vence hoje", entre o âmbar do aviso e o vermelho do que falhou, que é onde ela
  está: ainda dá tempo, mas só hoje. É o único tom da tela que não vem da paleta antiga, e a
  PALETA.md traz a medida de contraste dos dois temas.

  Em andamento não tem selo: é o caso comum, e um selo em todo cartão deixaria de chamar
  atenção para os outros.
*/
const SELO: Record<SituacaoDaDespesa, { rotulo: string; classe: string } | null> = {
  VENCE_HOJE: { rotulo: 'Vence hoje', classe: 'text-orange-700 dark:text-orange-400' },
  COBERTA: { rotulo: 'Coberta', classe: 'text-emerald-700 dark:text-emerald-400' },
  EM_ANDAMENTO: null,
  SEM_DIAS_DE_TRABALHO: { rotulo: 'Sem dias de trabalho', classe: 'text-amber-700 dark:text-amber-300' },
  ATRASADA: { rotulo: 'Atrasada', classe: 'text-red-600 dark:text-red-400' },
}

/** Ao lado do prazo, em texto e não em selo: os selos ficam para a situação da despesa. */
const REPETICAO: Record<Recorrencia, string> = {
  SEMANAL: 'toda semana',
  MENSAL: 'todo mês',
}

/**
 * Uma opção do filtro das pendentes: uma etiqueta, ou as sem etiqueta. O filtro é a lista das
 * marcadas, e a despesa aparece se tiver qualquer uma delas; vazia, ele não filtra nada.
 */
type OpcaoDoFiltro = number | 'SEM_ETIQUETA'

function Barra({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(valor)}
      className="h-2 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10"
    >
      <div className="h-full rounded-full bg-emerald-600 transition-[width]" style={{ width: `${valor}%` }} />
    </div>
  )
}

/** O dízimo do mês não é despesa planejada: não se edita nem se exclui, e se paga em frações. */
function ehDespesa(item: ItemDoPlanejamento | ItemDoDizimo): item is ItemDoPlanejamento {
  return item.dizimo === null
}

/** O que falta, ou por que não há o que calcular. */
function DetalheDoItem({ item, pendente }: { item: CalculoDoPlano; pendente: number }) {
  if (item.situacao === 'COBERTA') {
    return <>O saldo de agora já paga esta despesa.</>
  }
  // A falta é do acumulado: passa do valor quando as despesas anteriores também não estão
  // cobertas, e sem o aviso pareceria um erro de conta.
  const contandoAnteriores = item.falta > item.valor ? ', contando as que vencem antes' : ''
  const falta = `Faltam ${formatarMoeda(item.falta)}${contandoAnteriores}.`

  if (item.situacao === 'ATRASADA') {
    // Atrasada vale mesmo com o saldo cobrindo: ter o dinheiro não paga a conta.
    return item.falta > 0 ? (
      <>{falta} O prazo já passou, e o que falta fica na meta até ela ser paga.</>
    ) : (
      <>O saldo cobre, mas o prazo já passou: falta pagar.</>
    )
  }
  if (item.situacao === 'VENCE_HOJE') {
    // Pelo mesmo motivo da atrasada, o selo vem antes de "coberta" — e aqui o texto diz o que
    // o selo não cabe dizer: se o dinheiro está lá, só falta pagar.
    return item.falta > 0 ? (
      <>{falta} O prazo é hoje, e o que falta entra inteiro na meta.</>
    ) : (
      <>O saldo cobre, e o prazo é hoje: falta pagar.</>
    )
  }
  if (item.situacao === 'SEM_DIAS_DE_TRABALHO') {
    return <>{falta} Não sobra dia de trabalho antes do prazo, e o que falta entra inteiro na meta.</>
  }
  // O por dia já desconta o pendente, que a meta pede à parte: sem o aviso, a falta dividida
  // pelos dias não daria a conta.
  const depoisDoPendente = pendente > 0 ? ', fora o pendente' : ''
  return (
    <>
      {falta} {formatarMoeda(item.porDia ?? 0)} por dia{depoisDoPendente}, em {item.diasDeTrabalho}{' '}
      {item.diasDeTrabalho === 1 ? 'dia de trabalho' : 'dias de trabalho'}.
    </>
  )
}

export function Planejamento() {
  const [plano, setPlano] = useState<Plano | null>(null)
  const [contas, setContas] = useState<ContaDoPlanejamento[]>([])
  const [categoriasDoCusto, setCategoriasDoCusto] = useState<CategoriaDoPlanejamento[]>([])
  const [mostrarCategorias, setMostrarCategorias] = useState(false)
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([])
  const [filtro, setFiltro] = useState<OpcaoDoFiltro[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const confirmar = useConfirmacao()
  const escolher = useEscolha()
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [despesaEmEdicao, setDespesaEmEdicao] = useState<ItemDoPlanejamento | undefined>(undefined)
  const [mostrarContas, setMostrarContas] = useState(false)
  const [mostrarCalendario, setMostrarCalendario] = useState(false)
  const [menu, setMenu] = useState<{ item: ItemDoPlanejamento; ancora: HTMLElement } | null>(null)
  // A despesa sendo paga, com as categorias e contas que o formulário oferece. Buscadas só
  // ao abrir: a tela de planejamento não precisa delas para nada mais.
  const [pagamento, setPagamento] = useState<{ item: ItemDoPlanejamento; categorias: Categoria[]; contas: Conta[] } | null>(null)
  // A configuração do dízimo é buscada só ao abrir a escolha, como as categorias do pagamento.
  const [configuracaoDoDizimo, setConfiguracaoDoDizimo] = useState<ConfiguracaoDoDizimo | null>(null)
  // O mês ("2026-12") cujo detalhe está aberto. Guardado pelo mês, e não pelo objeto, para o
  // detalhe mostrar os números da leitura mais recente depois de pagar ou desfazer.
  const [dizimoAberto, setDizimoAberto] = useState<string | null>(null)
  const [pagamentoDoDizimo, setPagamentoDoDizimo] = useState<{
    dizimo: DizimoDoMes
    categorias: Categoria[]
    contas: Conta[]
  } | null>(null)
  // Incrementar pede uma nova busca, como no Painel: a tela se atualiza depois de salvar sem
  // voltar ao "Carregando...".
  const [recarga, setRecarga] = useState(0)

  // O plano depende do saldo, das despesas e das contas marcadas: qualquer mudança em uma
  // delas o recalcula inteiro no servidor, e a tela só busca de novo.
  useEffect(() => {
    async function carregar() {
      try {
        const [planoObtido, contasObtidas, etiquetasObtidas, categoriasObtidas] = await Promise.all([
          planejamentoApi.buscarPlanejamento(),
          planejamentoApi.listarContasDoPlanejamento(),
          planejamentoApi.listarEtiquetas(),
          planejamentoApi.listarCategoriasDoPlanejamento(),
        ])
        setPlano(planoObtido)
        setContas(contasObtidas)
        setEtiquetas(etiquetasObtidas)
        setCategoriasDoCusto(categoriasObtidas)
      } catch (excecao) {
        setErro(extrairMensagemErro(excecao, 'Não foi possível carregar o planejamento'))
      } finally {
        setCarregando(false)
      }
    }

    carregar()
  }, [recarga])

  function recarregar() {
    setRecarga((atual) => atual + 1)
  }

  /**
   * Só a lista, sem o plano: criar, renomear ou recolorir não muda nenhuma conta. Uma etiqueta
   * excluída some dos cartões sozinha — o id que ficou neles não acha mais etiqueta —, e a
   * próxima leitura do plano já vem sem ele.
   */
  async function recarregarEtiquetas() {
    setEtiquetas(await planejamentoApi.listarEtiquetas())
  }

  function abrirNovoFormulario() {
    setDespesaEmEdicao(undefined)
    setMostrarFormulario(true)
  }

  function fecharFormulario() {
    setMostrarFormulario(false)
    setDespesaEmEdicao(undefined)
  }

  function alternarMenu(item: ItemDoPlanejamento, ancora: HTMLElement) {
    setMenu((atual) => (atual?.item.id === item.id ? null : { item, ancora }))
  }

  async function salvar(dados: DadosDespesaPlanejada, serie: boolean) {
    setErro('')
    try {
      if (despesaEmEdicao) {
        await planejamentoApi.atualizarDespesaPlanejada(despesaEmEdicao.id, dados, serie)
      } else {
        await planejamentoApi.criarDespesaPlanejada(dados)
      }
      fecharFormulario()
      recarregar()
    } catch (excecao) {
      throw ErroDeFormulario.de(excecao, 'Não foi possível salvar a despesa')
    }
  }

  async function excluir(item: ItemDoPlanejamento) {
    const mensagem = `Excluir "${item.descricao}" do planejamento?`
    let serie = false
    if (item.recorrencia) {
      // A que menos apaga vem marcada: só esta, e a série segue.
      const escolha = await escolher({
        titulo: 'Excluir despesa',
        mensagem: `${mensagem} Ela se repete ${REPETICAO[item.recorrencia]}${item.totalDeParcelas !== null ? `, e esta é a parcela ${item.parcela} de ${item.totalDeParcelas}` : ''}.`,
        confirmar: 'Excluir',
        perigosa: true,
        opcoes: [
          {
            valor: 'ESTA',
            rotulo: 'Somente esta ocorrência',
            descricao: 'A série continua: as outras ocorrências seguem no plano.',
          },
          {
            valor: 'SERIE',
            rotulo: 'Todas as ocorrências pendentes',
            descricao: 'A série acaba. As já pagas continuam no histórico.',
          },
        ],
      })
      if (escolha === null) {
        return
      }
      serie = escolha === 'SERIE'
    } else if (!(await confirmar({ titulo: 'Excluir despesa', mensagem, confirmar: 'Excluir', perigosa: true }))) {
      return
    }
    setErro('')
    try {
      await planejamentoApi.excluirDespesaPlanejada(item.id, serie)
      recarregar()
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível excluir a despesa'))
    }
  }

  async function abrirPagamento(item: ItemDoPlanejamento) {
    setErro('')
    try {
      const [categorias, contasObtidas] = await Promise.all([listarCategorias(), listarContas()])
      setPagamento({ item, categorias, contas: contasObtidas })
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível abrir o pagamento'))
    }
  }

  async function pagar(dados: DadosPagamento) {
    if (!pagamento) {
      return
    }
    try {
      await planejamentoApi.pagarDespesaPlanejada(pagamento.item.id, dados)
      setPagamento(null)
      recarregar()
    } catch (excecao) {
      throw ErroDeFormulario.de(excecao, 'Não foi possível registrar o pagamento')
    }
  }

  async function salvarContas(contasDeFora: number[]) {
    await planejamentoApi.definirContasDeFora(contasDeFora)
    setMostrarContas(false)
    recarregar()
  }

  async function salvarCategoriasDoCusto(categoriasDoCustoDiario: number[]) {
    await planejamentoApi.definirCategoriasDoCustoDiario(categoriasDoCustoDiario)
    setMostrarCategorias(false)
    recarregar()
  }

  async function abrirConfiguracaoDoDizimo() {
    setErro('')
    try {
      setConfiguracaoDoDizimo(await planejamentoApi.buscarConfiguracaoDoDizimo())
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível abrir o dízimo'))
    }
  }

  async function salvarDizimo(inicio: string | null, categoriasDeduzidas: number[]) {
    await planejamentoApi.configurarDizimo(inicio, categoriasDeduzidas)
    setConfiguracaoDoDizimo(null)
    setDizimoAberto(null)
    recarregar()
  }

  async function abrirPagamentoDoDizimo(dizimo: DizimoDoMes) {
    setErro('')
    try {
      const [categorias, contasObtidas] = await Promise.all([listarCategorias(), listarContas()])
      setPagamentoDoDizimo({ dizimo, categorias, contas: contasObtidas })
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível abrir o pagamento'))
    }
  }

  async function pagarDizimo(dados: DadosPagamento) {
    if (!pagamentoDoDizimo) {
      return
    }
    try {
      await planejamentoApi.pagarDizimo(pagamentoDoDizimo.dizimo.mes, dados)
      setPagamentoDoDizimo(null)
      recarregar()
    } catch (excecao) {
      throw ErroDeFormulario.de(excecao, 'Não foi possível registrar a fração')
    }
  }

  async function desfazerFracao(fracao: FracaoDoDizimo) {
    const confirmado = await confirmar({
      titulo: 'Desfazer fração',
      mensagem: `Desfazer a fração de ${formatarMoeda(fracao.valor)}? A transação é excluída, e o dízimo do mês é recalculado sem ela.`,
      confirmar: 'Desfazer',
      perigosa: true,
    })
    if (!confirmado) {
      return
    }
    setErro('')
    try {
      await planejamentoApi.desfazerFracaoDoDizimo(fracao.transacaoId)
      recarregar()
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível desfazer a fração'))
    }
  }

  if (carregando) {
    return <p className="text-slate-500 dark:text-slate-400">Carregando...</p>
  }

  const contasDeFora = contas.filter((conta) => !conta.entraNoPlanejamento)

  const etiquetaPorId = new Map(etiquetas.map((etiqueta) => [etiqueta.id, etiqueta]))
  const itens = plano?.itens ?? []
  // O filtro por etiqueta olha só as despesas: o dízimo não tem etiqueta, e sai da lista ao
  // filtrar, como o custo diário.
  const despesas = itens.filter(ehDespesa)
  // Um id que já não está na lista é de etiqueta excluída, e não conta.
  const semEtiqueta = (item: ItemDoPlanejamento) => !item.etiquetaIds.some((id) => etiquetaPorId.has(id))
  // O filtro só oferece o que existe no plano: uma etiqueta sem pendente daria uma lista vazia.
  const etiquetasNoPlano = etiquetas.filter((etiqueta) => despesas.some((item) => item.etiquetaIds.includes(etiqueta.id)))
  const haSemEtiqueta = despesas.some(semEtiqueta)
  // Pagar a última despesa de uma etiqueta a tira do filtro, e ela sai das marcadas; sem
  // nenhuma marcada, o filtro volta a "Todas".
  const filtroAtivo = filtro.filter((opcao) =>
    opcao === 'SEM_ETIQUETA'
      ? haSemEtiqueta && etiquetasNoPlano.length > 0
      : etiquetasNoPlano.some((etiqueta) => etiqueta.id === opcao),
  )
  const filtrando = filtroAtivo.length > 0
  const itensVisiveis = filtrando
    ? despesas.filter((item) =>
        filtroAtivo.some((opcao) => (opcao === 'SEM_ETIQUETA' ? semEtiqueta(item) : item.etiquetaIds.includes(opcao))),
      )
    : despesas
  // O dízimo fica fora da lista: é o primeiro a ser coberto pelo saldo, e o cartão dele vai no
  // alto, logo abaixo do custo diário. O mês quitado não está nos itens — não tem o que tirar
  // do saldo —, mas o cartão fica, para mostrar as frações e receber a próxima.
  const itemDoDizimoPorMes = new Map(
    itens.filter((item): item is ItemDoDizimo => !ehDespesa(item)).map((item) => [item.dizimo, item]),
  )
  const dizimoPorMes = new Map((plano?.dizimos ?? []).map((dizimo) => [dizimo.mes, dizimo]))
  const detalheAberto = dizimoAberto ? dizimoPorMes.get(dizimoAberto) : undefined
  const totalVisivel = itensVisiveis.reduce((soma, item) => soma + item.valor, 0)

  function alternarNoFiltro(opcao: OpcaoDoFiltro) {
    setFiltro(filtroAtivo.includes(opcao) ? filtroAtivo.filter((marcada) => marcada !== opcao) : [...filtroAtivo, opcao])
  }

  return (
    <div className="space-y-6">
      {/* Quebra a linha em tela estreita: título e dois botões com texto não cabem em 360 px. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Planejamento</h1>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={abrirConfiguracaoDoDizimo}
            disabled={!plano}
            className="flex items-center gap-2 rounded-md p-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800"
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
              <line x1="19" y1="5" x2="5" y2="19" />
              <circle cx="6.5" cy="6.5" r="2.5" />
              <circle cx="17.5" cy="17.5" r="2.5" />
            </svg>
            Dízimo
          </button>
          <button
            type="button"
            onClick={() => setMostrarCalendario(true)}
            disabled={!plano}
            className="flex items-center gap-2 rounded-md p-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800"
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
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            Calendário
          </button>
          <button
            type="button"
            onClick={() => setMostrarContas(true)}
            className="flex items-center gap-2 rounded-md p-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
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
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            Contas
          </button>
        </div>
      </div>

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      {plano && (
        <>
          <TopoDoPlano plano={plano} contasDeFora={contasDeFora} />

          <section aria-labelledby="titulo-despesas" className="space-y-3">
            <h2 id="titulo-despesas" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Despesas planejadas
            </h2>

            {/* Os dois ficam fora do filtro por etiqueta — nenhum deles tem etiqueta, e filtrar
                é olhar só um grupo de despesas —, mas dividem a grade de dois por linha das
                despesas abaixo: são cartões do mesmo plano, e não um cabeçalho dele. */}
            {!filtrando && (
              <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0">
                <CartaoDoCustoDiario
                  custo={plano.custoDiario}
                  categorias={categoriasDoCusto.filter((categoria) => categoria.entraNoCustoDiario)}
                  aoEscolher={() => setMostrarCategorias(true)}
                />
                {plano.dizimos.map((dizimo) => (
                  <CartaoDoDizimo
                    key={dizimo.mes}
                    dizimo={dizimo}
                    item={itemDoDizimoPorMes.get(dizimo.mes)}
                    aoAbrir={() => setDizimoAberto(dizimo.mes)}
                  />
                ))}
              </div>
            )}

            {despesas.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhuma despesa planejada. Adicione uma com o valor e o prazo de pagamento, e o planejamento diz quanto
                falta e quanto ganhar por dia até lá.
              </p>
            ) : (
              <>
              {/* Só aparece com alguma etiqueta em uso: sem ela, "Todas" seria a única opção. */}
              {etiquetasNoPlano.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="sr-only">Filtrar por etiqueta: mostra as despesas com qualquer uma das marcadas</legend>
                  <div className="flex flex-wrap gap-2">
                    <label className={CHIP}>
                      <input
                        type="checkbox"
                        checked={!filtrando}
                        onChange={() => setFiltro([])}
                        className="sr-only"
                      />
                      Todas
                    </label>
                    {etiquetasNoPlano.map((etiqueta) => (
                      <label key={etiqueta.id} className={CHIP}>
                        <input
                          type="checkbox"
                          checked={filtroAtivo.includes(etiqueta.id)}
                          onChange={() => alternarNoFiltro(etiqueta.id)}
                          className="sr-only"
                        />
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full bg-current ${CLASSE_DA_COR[etiqueta.cor]}`}
                          aria-hidden="true"
                        />
                        {etiqueta.nome}
                      </label>
                    ))}
                    {haSemEtiqueta && (
                      <label className={CHIP}>
                        <input
                          type="checkbox"
                          checked={filtroAtivo.includes('SEM_ETIQUETA')}
                          onChange={() => alternarNoFiltro('SEM_ETIQUETA')}
                          className="sr-only"
                        />
                        Sem etiqueta
                      </label>
                    )}
                  </div>
                  {/* O filtro é só da lista: a meta diária e o "faltam" de cada cartão continuam
                      contando todas, porque todas disputam o mesmo saldo. */}
                  <p aria-live="polite" className="text-sm text-slate-600 empty:hidden dark:text-slate-300">
                    {filtrando && (
                      <>
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {itensVisiveis.length} {itensVisiveis.length === 1 ? 'despesa' : 'despesas'} ·{' '}
                          {formatarMoeda(totalVisivel)}
                        </span>
                        . A meta diária continua contando todas.
                      </>
                    )}
                  </p>
                </fieldset>
              )}
              {/* Dois por linha acima de `lg`: um cartão só tem umas poucas linhas de texto, e
                  sozinho numa faixa de 1024px ele abria um vão entre a descrição e o valor. */}
              <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0">
                {itensVisiveis.map((item) => {
                  const selo = SELO[item.situacao]
                  const coberto = item.valor - Math.min(item.valor, item.falta)
                  return (
                    <li key={item.id} className={`overflow-hidden rounded-lg ${VIDRO}`}>
                      {/* O cartão inteiro é o botão que abre Editar e Excluir, como em Transações. */}
                      <button
                        type="button"
                        onClick={(evento) => alternarMenu(item, evento.currentTarget)}
                        aria-haspopup="true"
                        aria-expanded={menu?.item.id === item.id}
                        className={`${LINHA_TOCAVEL} block w-full space-y-2 p-4 text-left`}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{item.descricao}</span>
                          <span className="shrink-0 font-semibold text-slate-900 dark:text-slate-100">
                            {formatarMoeda(item.valor)}
                          </span>
                        </span>

                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                          <span>até {formatarPrazo(item.prazo)}</span>
                          {item.recorrencia && <span>· {REPETICAO[item.recorrencia]}</span>}
                          {item.totalDeParcelas !== null && (
                            <span>
                              · parcela {item.parcela} de {item.totalDeParcelas}
                            </span>
                          )}
                          {selo && (
                            <span className={`rounded-full border border-current px-2 text-xs font-medium ${selo.classe}`}>
                              {selo.rotulo}
                            </span>
                          )}
                          {/* No canto direito, e por último também na leitura: a etiqueta diz de
                              quem é a despesa, não o que fazer com ela. Alinhadas à direita, uma
                              embaixo da outra ao correr a lista, elas se acham sem procurar.
                              `empty:hidden` tira o vão do `gap` quando a despesa não tem etiqueta. */}
                          <span className="ml-auto flex flex-wrap items-center justify-end gap-1 empty:hidden">
                            <SelosDasEtiquetas ids={item.etiquetaIds} etiquetas={etiquetas} />
                          </span>
                        </span>

                        <Barra
                          valor={porcentagem(coberto, item.valor)}
                          rotulo={`${item.descricao}: ${formatarMoeda(coberto)} de ${formatarMoeda(item.valor)} cobertos pelo saldo`}
                        />

                        <span className="block text-sm text-slate-600 dark:text-slate-300">
                          <DetalheDoItem item={item} pendente={plano.pendente} />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              </>
            )}
          </section>

          <HistoricoDePagas versao={recarga} hoje={plano.hoje} etiquetas={etiquetas} aoDesfazer={recarregar} />
        </>
      )}

      <BotaoFlutuante rotulo="Nova despesa" onClick={abrirNovoFormulario} />

      {menu && (
        <MenuFlutuante rotulo={`Ações da despesa ${menu.item.descricao}`} ancora={menu.ancora} aoFechar={() => setMenu(null)}>
          <OpcaoDoMenu
            aoEscolher={() => {
              setMenu(null)
              abrirPagamento(menu.item)
            }}
          >
            Marcar como paga
          </OpcaoDoMenu>
          <OpcaoDoMenu
            aoEscolher={() => {
              setMenu(null)
              setDespesaEmEdicao(menu.item)
              setMostrarFormulario(true)
            }}
          >
            Editar
          </OpcaoDoMenu>
          <OpcaoDoMenu
            perigosa
            aoEscolher={() => {
              setMenu(null)
              excluir(menu.item)
            }}
          >
            Excluir
          </OpcaoDoMenu>
        </MenuFlutuante>
      )}

      {mostrarFormulario && (
        <Modal
          titulo={despesaEmEdicao ? 'Editar despesa planejada' : 'Nova despesa planejada'}
          aoFechar={fecharFormulario}
          fecharAoTocarFora={false}
        >
          <FormularioDespesaPlanejada
            despesaInicial={despesaEmEdicao}
            etiquetas={etiquetas}
            aoMudarEtiquetas={recarregarEtiquetas}
            aoSalvar={salvar}
            aoCancelar={fecharFormulario}
          />
        </Modal>
      )}

      {pagamento && plano && (
        <Modal titulo="Pagar despesa" aoFechar={() => setPagamento(null)} fecharAoTocarFora={false}>
          <FormularioPagamento
            despesa={pagamento.item}
            hoje={plano.hoje}
            categorias={pagamento.categorias}
            contas={pagamento.contas}
            aoSalvar={pagar}
            aoCancelar={() => setPagamento(null)}
          />
        </Modal>
      )}

      {/* Sem fechar ao tocar fora: o formulário de período pode estar pela metade. */}
      {mostrarCalendario && plano && (
        <Modal titulo="Calendário de trabalho" aoFechar={() => setMostrarCalendario(false)} fecharAoTocarFora={false}>
          <CalendarioDoPlanejamento
            hoje={plano.hoje}
            aoMudar={recarregar}
            aoFechar={() => setMostrarCalendario(false)}
          />
        </Modal>
      )}

      {mostrarContas && (
        <Modal titulo="Contas no planejamento" aoFechar={() => setMostrarContas(false)}>
          <EscolhaDeContasDoPlanejamento
            contas={contas}
            aoSalvar={salvarContas}
            aoCancelar={() => setMostrarContas(false)}
          />
        </Modal>
      )}

      {configuracaoDoDizimo && plano && (
        <Modal titulo="Dízimo" aoFechar={() => setConfiguracaoDoDizimo(null)} fecharAoTocarFora={false}>
          <EscolhaDoDizimo
            configuracao={configuracaoDoDizimo}
            hoje={plano.hoje}
            aoSalvar={salvarDizimo}
            aoCancelar={() => setConfiguracaoDoDizimo(null)}
          />
        </Modal>
      )}

      {/* Some sozinho se o mês deixar o plano: um mês anterior quitado pela última fração sai da lista. */}
      {detalheAberto && !pagamentoDoDizimo && !configuracaoDoDizimo && (
        <Modal titulo={detalheAberto.descricao} aoFechar={() => setDizimoAberto(null)}>
          <DetalheDoDizimo
            dizimo={detalheAberto}
            aoPagar={() => abrirPagamentoDoDizimo(detalheAberto)}
            aoDesfazer={desfazerFracao}
            aoConfigurar={abrirConfiguracaoDoDizimo}
          />
        </Modal>
      )}

      {pagamentoDoDizimo && plano && (
        <Modal titulo="Pagar fração do dízimo" aoFechar={() => setPagamentoDoDizimo(null)} fecharAoTocarFora={false}>
          <FormularioPagamento
            despesa={{
              descricao: pagamentoDoDizimo.dizimo.descricao,
              valor: pagamentoDoDizimo.dizimo.restante,
              parcela: null,
              totalDeParcelas: null,
            }}
            hoje={plano.hoje}
            categorias={pagamentoDoDizimo.categorias}
            contas={pagamentoDoDizimo.contas}
            categoriaInicial={categoriaDaUltimaFracao(pagamentoDoDizimo)}
            aviso={
              <>
                A fração entra como despesa em Transações e abate o restante do mês. O que passar do restante fica
                como oferta. Para desfazer, use Desfazer na fração ou exclua a transação.
              </>
            }
            aoSalvar={pagarDizimo}
            aoCancelar={() => setPagamentoDoDizimo(null)}
          />
        </Modal>
      )}

      {mostrarCategorias && (
        <Modal titulo="Custo diário" aoFechar={() => setMostrarCategorias(false)}>
          <EscolhaDeCategoriasDoCustoDiario
            categorias={categoriasDoCusto}
            aoSalvar={salvarCategoriasDoCusto}
            aoCancelar={() => setMostrarCategorias(false)}
          />
        </Modal>
      )}
    </div>
  )
}

/**
 * O dízimo de um mês, no alto da lista, logo abaixo do custo diário. É o primeiro a ser coberto
 * pelo saldo, antes de qualquer despesa, e a barra mostra quanto do restante o saldo de agora
 * cobre. Não tem meta própria: o que ele tira do saldo aparece na meta pelas despesas seguintes.
 *
 * Sem `item`, o mês não tem restante — quitado, ou sem receita ainda —, e o cartão fica só para
 * mostrar as frações e receber a próxima. Tocar nele abre a conta do mês.
 */
function CartaoDoDizimo({
  dizimo,
  item,
  aoAbrir,
}: {
  dizimo: DizimoDoMes
  item: ItemDoDizimo | undefined
  aoAbrir: () => void
}) {
  if (!item) {
    return (
      <div className={`overflow-hidden rounded-lg ${VIDRO}`}>
        <button type="button" onClick={aoAbrir} className={`${LINHA_TOCAVEL} block w-full space-y-1 p-4 text-left`}>
          <span className="flex items-start justify-between gap-3">
            <span className="font-medium text-slate-900 dark:text-slate-100">{dizimo.descricao}</span>
            <span className="shrink-0 rounded-full border border-current px-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {dizimo.devido + dizimo.anterior > 0 ? 'Quitado' : 'Nada devido'}
            </span>
          </span>
          <span className="block text-sm text-slate-600 dark:text-slate-300">
            {dizimo.devido + dizimo.anterior > 0
              ? `${formatarMoeda(dizimo.pago)} pagos de ${formatarMoeda(dizimo.devido + dizimo.anterior)}. Novas receitas do mês reabrem o restante.`
              : 'Ainda não há receita no mês. O dízimo cresce a cada receita lançada.'}
          </span>
        </button>
      </div>
    )
  }

  const coberto = item.valor - Math.min(item.valor, item.falta)
  // Sem dia de trabalho até o prazo não diz nada aqui: o dízimo não se divide por dias.
  const selo = item.situacao === 'SEM_DIAS_DE_TRABALHO' ? null : SELO[item.situacao]
  const atrasado = item.situacao === 'ATRASADA'

  return (
    <div className={`overflow-hidden rounded-lg ${VIDRO}`}>
      <button type="button" onClick={aoAbrir} className={`${LINHA_TOCAVEL} block w-full space-y-2 p-4 text-left`}>
        <span className="flex items-start justify-between gap-3">
          <span className="font-medium text-slate-900 dark:text-slate-100">{item.descricao}</span>
          <span className="shrink-0 font-semibold text-slate-900 dark:text-slate-100">{formatarMoeda(item.valor)}</span>
        </span>

        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
          <span>até {formatarPrazo(item.prazo)}</span>
          <span>
            · {formatarMoeda(dizimo.devido)} devidos
            {dizimo.anterior > 0 && <> + {formatarMoeda(dizimo.anterior)} dos meses anteriores</>}
            {dizimo.pago > 0 && <>, {formatarMoeda(dizimo.pago)} pagos</>}
          </span>
          {selo && (
            <span className={`rounded-full border border-current px-2 text-xs font-medium ${selo.classe}`}>{selo.rotulo}</span>
          )}
        </span>

        <Barra
          valor={porcentagem(coberto, item.valor)}
          rotulo={`${item.descricao}: ${formatarMoeda(coberto)} de ${formatarMoeda(item.valor)} cobertos pelo saldo`}
        />

        <span className="block text-sm text-slate-600 dark:text-slate-300">
          {item.falta > 0
            ? `Faltam ${formatarMoeda(item.falta)}. É o primeiro a ser coberto pelo saldo, antes das despesas.`
            : 'O saldo de agora cobre o dízimo: falta pagar.'}
          {atrasado && ' O prazo já passou.'}
        </span>
      </button>
    </div>
  )
}

/**
 * A categoria da fração mais recente, de qualquer mês mostrado, para a próxima já vir com ela.
 * A fração traz o nome, e não o id; o nome é único entre as categorias de despesa do usuário.
 */
function categoriaDaUltimaFracao({ dizimo, categorias }: { dizimo: DizimoDoMes; categorias: Categoria[] }): number | undefined {
  const ultima = [...dizimo.pagamentos].sort((a, b) => b.data.localeCompare(a.data))[0]
  if (!ultima?.categoria) {
    return undefined
  }
  return categorias.find((categoria) => categoria.tipo === 'DESPESA' && categoria.nome === ultima.categoria)?.id
}

/**
 * O alto da tela: à esquerda a meta do dia, à direita o resumo do plano. Sem nenhum item
 * pendente não há o que resumir, e a meta fica sozinha — numa grade de duas colunas ela
 * ocuparia só a primeira, com metade da faixa vazia ao lado.
 */
function TopoDoPlano({ plano, contasDeFora }: { plano: Plano; contasDeFora: ContaDoPlanejamento[] }) {
  if (plano.itens.length === 0) {
    return <CartaoDaMeta plano={plano} contasDeFora={contasDeFora} />
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-stretch">
      <CartaoDaMeta plano={plano} contasDeFora={contasDeFora} />
      <ResumoDoPlano plano={plano} />
    </div>
  )
}

/**
 * A meta do dia é o número que esta tela existe para dar, e por isso é o único grande: quanto
 * ainda falta ganhar hoje, contando o resto do dia. As receitas de hoje vêm abaixo, como a soma
 * do que entrou, sem descontar despesas. Sem barra entre as duas: com a meta se movendo a cada
 * receita, uma barra de "quanto dela já veio" deixaria de ter um alvo fixo.
 *
 * O saldo considerado desceu para dentro do cartão, com as contas que ficaram de fora. Solto
 * entre dois cartões ele era uma linha órfã, e é justamente o número de que a meta se alimenta.
 *
 * Na folga — domingo, feriado, período sem trabalho — a meta vale para os próximos dias de
 * trabalho, e o cartão diz o motivo. Quem decide é o servidor, que conhece o calendário de quem usa.
 */
function CartaoDaMeta({ plano, contasDeFora }: { plano: Plano; contasDeFora: ContaDoPlanejamento[] }) {
  const folga = plano.folgaDeHoje

  return (
    <div className={`flex flex-col rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <p className="text-sm text-slate-500 dark:text-slate-400">Meta do dia</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900 sm:text-4xl dark:text-slate-100">
        {formatarMoeda(plano.metaDiaria)}
      </p>

      <dl className="mt-4 space-y-2 border-t border-slate-900/10 pt-3 text-sm dark:border-white/10">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-600 dark:text-slate-300">Receitas de hoje</dt>
          <dd className="shrink-0 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatarMoeda(plano.receitasDeHoje)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="min-w-0 text-slate-600 dark:text-slate-300">
            Saldo considerado
            {contasDeFora.length > 0 && (
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                sem {contasDeFora.map((conta) => conta.nome).join(', ')}
              </span>
            )}
          </dt>
          <dd className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {formatarMoeda(plano.saldoAtual)}
          </dd>
        </div>
      </dl>

      {folga && (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          Hoje não conta: <span className="font-medium">{folga}</span>. A meta vale para os próximos dias de trabalho.
        </p>
      )}
    </div>
  )
}

/**
 * Em que pé o mês está: quanto há a pagar até o fim dele, quanto o saldo de agora já cobre e o
 * que falta. A barra é a mesma leitura em forma de desenho.
 *
 * **Só o mês de hoje**, e não a lista inteira. O plano mostra as ocorrências dos próximos 30 dias
 * (Etapa 33), e na segunda metade do mês a soma juntava o aluguel e as faturas do mês seguinte, que
 * ainda não são para agora. Entra o que vence até o último dia do mês de hoje, o dízimo dele
 * incluso; as atrasadas de meses anteriores também, porque continuam devidas. O "hoje" é o do
 * servidor, no fuso configurado, e não o do aparelho.
 *
 * O que falta é `a pagar menos o saldo`, e não a soma dos `falta` de cada item: aquele número é
 * do acumulado, e somá-lo contaria a mesma sobra de saldo em todos os itens.
 *
 * A linha de baixo traz o que faz alguém mudar o dia: quantas atrasaram, quantas vencem hoje, e
 * qual prazo é o que define a meta. Tudo sai do que o servidor já mandou, sem chamada nova.
 */
function ResumoDoPlano({ plano }: { plano: Plano }) {
  const fimDoMes = ultimoDiaDoMes(plano.hoje)
  const doMes = plano.itens.filter((item) => item.prazo <= fimDoMes)
  const aPagar = doMes.reduce((total, item) => total + item.valor, 0)
  const coberto = Math.max(0, Math.min(plano.saldoAtual, aPagar))
  const falta = aPagar - coberto
  const atrasadas = doMes.filter((item) => item.situacao === 'ATRASADA').length
  const vencemHoje = doMes.filter((item) => item.situacao === 'VENCE_HOJE').length

  return (
    <section aria-labelledby="titulo-resumo-do-plano" className={`flex flex-col rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="titulo-resumo-do-plano" className="text-sm text-slate-500 dark:text-slate-400">
          Resumo do plano
        </h2>
        {/* A data do corte à vista: sem ela, o total menor que a soma da lista pareceria um erro. */}
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {doMes.length} {doMes.length === 1 ? 'pendente' : 'pendentes'} até {formatarDia(fimDoMes)}
        </p>
      </div>

      {/*
        Abaixo de `sm` os três viram linhas de rótulo e valor, como as do cartão da meta: em três
        colunas numa tela de 375px, "R$ 18.050,00" encostava no vizinho. Acima disso eles ficam
        lado a lado, que é como se comparam.
      */}
      <dl className="mt-3 space-y-2 text-sm sm:grid sm:grid-cols-3 sm:gap-3 sm:space-y-0">
        <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
          <dt className="text-slate-500 dark:text-slate-400">A pagar</dt>
          <dd className="shrink-0 font-semibold tabular-nums text-slate-900 sm:mt-0.5 sm:text-xl dark:text-slate-100">
            {formatarMoeda(aPagar)}
          </dd>
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
          <dt className="text-slate-500 dark:text-slate-400">O saldo cobre</dt>
          <dd className="shrink-0 font-semibold tabular-nums text-emerald-700 sm:mt-0.5 sm:text-xl dark:text-emerald-400">
            {formatarMoeda(coberto)}
          </dd>
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
          <dt className="text-slate-500 dark:text-slate-400">Falta</dt>
          <dd
            className={`shrink-0 font-semibold tabular-nums sm:mt-0.5 sm:text-xl ${
              falta > 0 ? 'text-slate-900 dark:text-slate-100' : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatarMoeda(falta)}
          </dd>
        </div>
      </dl>

      <div className="mt-3">
        <Barra
          valor={porcentagem(coberto, aPagar)}
          rotulo={`O saldo cobre ${formatarMoeda(coberto)} dos ${formatarMoeda(aPagar)} a pagar`}
        />
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
        {atrasadas > 0 && (
          <span className="font-medium text-red-600 dark:text-red-400">
            {atrasadas} {atrasadas === 1 ? 'atrasada' : 'atrasadas'}
          </span>
        )}
        {vencemHoje > 0 && (
          <span className="font-medium text-orange-700 dark:text-orange-400">
            {atrasadas > 0 && '· '}
            {vencemHoje} {vencemHoje === 1 ? 'vence' : 'vencem'} hoje
          </span>
        )}
        <span>
          {(atrasadas > 0 || vencemHoje > 0) && '· '}
          {plano.prazoDecisivo
            ? `a meta é definida pelo prazo de ${formatarPrazo(plano.prazoDecisivo)}`
            : 'nenhum prazo define a meta agora'}
        </span>
      </p>
    </section>
  )
}

/**
 * O custo diário, no alto da lista: soma na meta como uma despesa de todo dia, mas não é uma
 * despesa planejada — não tem prazo nem pagamento, e por isso nem barra. Tocar nele escolhe as
 * categorias. Sem nenhuma escolhida, o cartão convida a escolher.
 */
function CartaoDoCustoDiario({
  custo,
  categorias,
  aoEscolher,
}: {
  custo: Plano['custoDiario']
  categorias: CategoriaDoPlanejamento[]
  aoEscolher: () => void
}) {
  const nomePorId = new Map(categorias.map((categoria) => [categoria.id, categoria.nome]))

  return (
    <div className={`overflow-hidden rounded-lg ${VIDRO}`}>
      <button type="button" onClick={aoEscolher} className={`${LINHA_TOCAVEL} block w-full space-y-1 p-4 text-left`}>
        <span className="flex items-start justify-between gap-3">
          <span className="font-medium text-slate-900 dark:text-slate-100">Custo diário</span>
          {custo && (
            <span className="shrink-0 font-semibold text-slate-900 dark:text-slate-100">
              {formatarMoeda(custo.porDia)}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400"> /dia</span>
            </span>
          )}
        </span>

        {custo ? (
          <>
            <span className="block text-sm text-slate-500 dark:text-slate-400">
              Média de {formatarDia(custo.inicio)} a {formatarDia(custo.fim)}, nos dias com gasto. Entra todo dia na meta.
            </span>
            <span className="block space-y-0.5 text-sm text-slate-600 dark:text-slate-300">
              {custo.categorias.map((media) => (
                <span key={media.categoriaId} className="flex items-baseline justify-between gap-3">
                  <span>
                    {nomePorId.get(media.categoriaId) ?? 'Categoria'}
                    {media.diasComGasto > 0 ? (
                      <span className="text-slate-500 dark:text-slate-400">
                        {' '}
                        · {formatarMoeda(media.total)} em {media.diasComGasto} {media.diasComGasto === 1 ? 'dia' : 'dias'}
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400"> · sem gasto no período</span>
                    )}
                  </span>
                  <span className="shrink-0">{formatarMoeda(media.porDia)}</span>
                </span>
              ))}
            </span>
          </>
        ) : (
          <span className="block text-sm text-slate-600 dark:text-slate-300">
            Escolha as categorias do dia a dia, como alimentação e combustível, para somar à meta a média do que se gastou
            nelas nos últimos 30 dias.
          </span>
        )}
      </button>
    </div>
  )
}
