import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { buscarSaldo, criarTransacao, listarTransacoes } from '../api/transacoesApi'
import type { DadosTransacao } from '../api/transacoesApi'
import { listarCategorias } from '../api/categoriasApi'
import { listarContas } from '../api/contasApi'
import { buscarRelatorioMensal, buscarTotaisPorCategoria } from '../api/relatoriosApi'
import type { Categoria, Conta, MesDoRelatorio, Saldo, TotalDaCategoria, Transacao } from '../tipos'
import { ErroDeFormulario, extrairMensagemErro, foiCancelada } from '../api/erros'
import { BotaoFlutuante } from '../componentes/BotaoFlutuante'
import { FormularioTransacao } from '../componentes/FormularioTransacao'
import { Modal } from '../componentes/Modal'
import { SeletorDePeriodo } from '../componentes/SeletorDePeriodo'
import { ValorDaTransacao } from '../componentes/ValorDaTransacao'
import { intervaloDoPeriodo, mesAtual, nomeDoMes, type Periodo } from '../componentes/periodo'
import { SUPERFICIE, VIDRO } from '../componentes/vidro'

/**
 * Quantos meses o resumo do relatório traz, do mais recente para trás. Três respondem à
 * pergunta que o painel não respondia — "este mês está melhor ou pior que o anterior?" — sem
 * virar a tela de Relatórios, que mostra seis ou doze.
 */
const MESES_NO_RESUMO = 3

/** Quantas categorias entram no "para onde foi". Além da quinta, a fatia é ruído. */
const CATEGORIAS_NO_PAINEL = 5

/*
  As cores das barras são as mesmas do relatório, e por isso não são escolhidas de novo aqui:
  emerald-600 com red-600 no claro, red-500 no escuro. Ver o comentário em Relatorios.tsx.
*/
const COR_RECEITA = 'bg-emerald-600'
const COR_DESPESA = 'bg-red-600 dark:bg-red-500'

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatarData(data: string): string {
  return new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR')
}

/** `2026-11`, do calendário de quem está olhando — o mesmo critério do seletor. */
function chaveDoMes(ano: number, mes: number): string {
  return `${ano}-${String(mes + 1).padStart(2, '0')}`
}

function mesCurto(chave: string): string {
  const [ano, numero] = chave.split('-').map(Number)
  return new Date(ano, numero - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
}

function mesPorExtenso(chave: string): string {
  const [ano, numero] = chave.split('-').map(Number)
  return nomeDoMes(ano, numero - 1)
}

/** "nov 2026": a coluna do mês no resumo, estreita para sobrar lugar aos valores no celular. */
function mesDaTabela(chave: string): string {
  return `${mesCurto(chave)} ${chave.split('-')[0]}`
}

/** O que o período recorta, junto com as datas que o produziram. */
interface Movimentacao {
  dataInicio: string
  dataFim: string
  totais: Saldo
  recentes: Transacao[]
  gastos: TotalDaCategoria[]
}

/*
  O painel responde de relance a "em que pé estou", e para isso tem quatro camadas, da mais
  estável para a mais volátil: o saldo com as contas que o formam; a tendência dos últimos seis
  meses; os três números do período escolhido; e, embaixo, para onde o dinheiro foi e o que
  entrou por último.

  A régua de sempre continua valendo: o que o seletor alcança mora dentro da seção Movimentação,
  e o que não alcança — saldo, contas e a tendência — fica fora dela. É por isso que o resultado
  do período é um indicador lá embaixo, e não uma variação colada ao saldo: ali ele faria o saldo
  parecer mudar com o mês escolhido.
*/
export function Painel() {
  const [saldo, setSaldo] = useState<Saldo | null>(null)
  const [contas, setContas] = useState<Conta[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [tendencia, setTendencia] = useState<MesDoRelatorio[] | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [periodo, setPeriodo] = useState<Periodo>(mesAtual)
  const [movimentacao, setMovimentacao] = useState<Movimentacao | null>(null)
  const [erroDaMovimentacao, setErroDaMovimentacao] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  // Incrementar pede uma nova busca, porque os efeitos de carga dependem dele. É como o painel
  // se atualiza depois de um lançamento sem piscar o "Carregando...".
  const [recarga, setRecarga] = useState(0)

  const { dataInicio, dataFim } = intervaloDoPeriodo(periodo)

  // O mês de que falam os gastos por categoria. O endpoint recorta por mês do calendário, e os
  // atalhos de 7, 15 e 30 dias não são um: neles o painel mostra o mês corrente, com o nome à
  // vista para ninguém ler a fatia errada.
  const hoje = new Date()
  const mesEmFoco =
    periodo.tipo === 'mes' ? chaveDoMes(periodo.ano, periodo.mes) : chaveDoMes(hoje.getFullYear(), hoje.getMonth())

  // O que o período não alcança: o saldo e o saldo por conta são sempre o acumulado de toda a
  // história, e trocar de mês não os busca de novo.
  //
  // As categorias vêm junto só por causa do formulário de nova transação: são poucas linhas,
  // e buscá-las no toque do botão faria o formulário abrir com atraso ou, se a busca
  // falhasse, não abrir.
  useEffect(() => {
    async function carregar() {
      try {
        const [saldoObtido, contasObtidas, categoriasObtidas] = await Promise.all([
          buscarSaldo(),
          listarContas(),
          listarCategorias(),
        ])
        setSaldo(saldoObtido)
        setContas(contasObtidas)
        setCategorias(categoriasObtidas)
      } catch (excecao) {
        setErro(extrairMensagemErro(excecao, 'Não foi possível carregar o painel'))
      } finally {
        setCarregando(false)
      }
    }
    carregar()
  }, [recarga])

  // O resumo vem sozinho, e não no `Promise.all` acima: é o único pedaço do painel que se pode
  // perder sem prejuízo — falhando, o cartão some e o resto continua de pé.
  useEffect(() => {
    let cancelado = false
    const fim = new Date()
    const inicio = new Date(fim.getFullYear(), fim.getMonth() - (MESES_NO_RESUMO - 1), 1)

    buscarRelatorioMensal(chaveDoMes(inicio.getFullYear(), inicio.getMonth()), chaveDoMes(fim.getFullYear(), fim.getMonth()))
      .then((meses) => {
        if (!cancelado) {
          setTendencia(meses)
        }
      })
      .catch(() => {
        if (!cancelado) {
          setTendencia(null)
        }
      })

    return () => {
      cancelado = true
    }
  }, [recarga])

  // O que o período recorta. Cinco transações pedidas ao servidor, e não o período inteiro
  // baixado para descartar tudo menos as cinco primeiras.
  //
  // A busca anterior é abortada quando o período muda, pelo motivo que Transacoes.tsx
  // registra: com duas no ar, é a resposta mais lenta que pinta a tela, e quem clicasse
  // depressa nas setas veria os totais de um mês sob o nome de outro.
  useEffect(() => {
    const controlador = new AbortController()

    async function carregar() {
      try {
        const [totais, pagina, gastos] = await Promise.all([
          buscarSaldo({ dataInicio, dataFim }, controlador.signal),
          listarTransacoes(0, 5, { dataInicio, dataFim }, controlador.signal),
          buscarTotaisPorCategoria(mesEmFoco, 'DESPESA'),
        ])
        setMovimentacao({ dataInicio, dataFim, totais, recentes: pagina.itens, gastos })
        setErroDaMovimentacao('')
      } catch (excecao) {
        if (foiCancelada(excecao)) {
          return
        }
        setErroDaMovimentacao(
          extrairMensagemErro(excecao, 'Não foi possível carregar a movimentação do período'),
        )
      }
    }

    carregar()
    return () => controlador.abort()
  }, [dataInicio, dataFim, mesEmFoco, recarga])

  function escolherPeriodo(novo: Periodo) {
    setPeriodo(novo)
    setErroDaMovimentacao('')
  }

  async function salvar(dados: DadosTransacao) {
    try {
      await criarTransacao(dados)
      setMostrarFormulario(false)
      // Recarrega o painel inteiro, e não só a lista: o lançamento novo muda os totais, o
      // saldo da conta e as últimas transações de uma vez.
      setRecarga((atual) => atual + 1)
    } catch (excecao) {
      // Ver Categorias.tsx: a conversão para Error descartava o mapa por campo.
      throw ErroDeFormulario.de(excecao, 'Não foi possível salvar a transação')
    }
  }

  if (erro) {
    return <p className="text-red-600 dark:text-red-400">{erro}</p>
  }

  if (carregando || (movimentacao === null && !erroDaMovimentacao)) {
    return <p className="text-slate-500 dark:text-slate-400">Carregando...</p>
  }

  // Os números na tela são de um período, e o seletor já mostra outro: continuam visíveis,
  // esmaecidos, até os novos chegarem. Sumir com eles faria a tela pular a cada seta.
  const atualizando =
    movimentacao !== null && (movimentacao.dataInicio !== dataInicio || movimentacao.dataFim !== dataFim)

  const resultado = movimentacao ? movimentacao.totais.totalReceitas - movimentacao.totais.totalDespesas : 0

  return (
    <div className="space-y-6">
      {/* A linha de cima é a fotografia: onde o dinheiro está, e como os últimos meses fecharam. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-stretch">
        <CartaoDoSaldo saldo={saldo} contas={contas} />
        <ResumoDoRelatorio meses={tendencia} />
      </div>

      {/* Tudo o que o seletor alcança mora dentro desta seção, e nada que ele não alcance. */}
      <section aria-labelledby="titulo-movimentacao" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <h2 id="titulo-movimentacao" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Movimentação
          </h2>
          <SeletorDePeriodo periodo={periodo} aoMudar={escolherPeriodo} />
        </div>

        {erroDaMovimentacao ? (
          <p className="text-sm text-red-600 dark:text-red-400">{erroDaMovimentacao}</p>
        ) : (
          movimentacao && (
            <div aria-busy={atualizando} className={`space-y-4 transition-opacity ${atualizando ? 'opacity-60' : ''}`}>
              {/*
                Três números e, em dois deles, a barra que os compara entre si — é ela que diz
                num relance se o mês fechou no azul, antes de qualquer conta de cabeça. O
                resultado ocupa a linha inteira no celular: sozinho na segunda fileira de uma
                grade de duas colunas, ele deixaria um buraco ao lado.
              */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                <Indicador
                  rotulo="Receitas"
                  valor={movimentacao.totais.totalReceitas}
                  classeDoValor="text-emerald-600 dark:text-emerald-400"
                  fatia={fatia(movimentacao.totais.totalReceitas, movimentacao.totais)}
                  classeDaBarra={COR_RECEITA}
                />
                <Indicador
                  rotulo="Despesas"
                  valor={movimentacao.totais.totalDespesas}
                  classeDoValor="text-red-600 dark:text-red-400"
                  fatia={fatia(movimentacao.totais.totalDespesas, movimentacao.totais)}
                  classeDaBarra={COR_DESPESA}
                />
                <Indicador
                  rotulo="Resultado"
                  valor={resultado}
                  classeDoValor={
                    resultado >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-red-600 dark:text-red-400'
                  }
                  className="col-span-2 lg:col-span-1"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
                <GastosPorCategoria gastos={movimentacao.gastos} mes={mesEmFoco} />
                <UltimasTransacoes transacoes={movimentacao.recentes} />
              </div>
            </div>
          )
        )}
      </section>

      {/* O botão continua na página com o modal aberto: é para ele que o foco volta quando
          a janela fecha, e não para o topo da página. */}
      <BotaoFlutuante rotulo="Nova transação" onClick={() => setMostrarFormulario(true)} />

      {mostrarFormulario && (
        <Modal titulo="Nova transação" aoFechar={() => setMostrarFormulario(false)} fecharAoTocarFora={false}>
          <FormularioTransacao
            categorias={categorias}
            contas={contas}
            aoSalvar={salvar}
            aoCancelar={() => setMostrarFormulario(false)}
          />
        </Modal>
      )}
    </div>
  )
}

/** A parte que cabe a um dos dois lados, contra o maior deles: é a comparação, não a escala. */
function fatia(valor: number, totais: Saldo): number {
  const maior = Math.max(totais.totalReceitas, totais.totalDespesas)
  return maior > 0 ? (valor / maior) * 100 : 0
}

/*
  O cartão do saldo é o único número grande da tela, e é de propósito: é o que se vem ver. As
  contas que o formam vêm logo abaixo, em linhas, e não em cartões próprios — uma pilha de
  caixas repetiria a moldura do que já é um detalhe do número de cima. O nome quebra linha em
  vez de ser cortado.
*/
function CartaoDoSaldo({ saldo, contas }: { saldo: Saldo | null; contas: Conta[] }) {
  const total = saldo?.saldo ?? 0

  return (
    <div className={`flex flex-col rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <p className="text-sm text-slate-500 dark:text-slate-400">Saldo</p>
      <p
        className={`mt-1 text-3xl font-semibold tabular-nums sm:text-4xl ${
          total >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-red-600 dark:text-red-400'
        }`}
      >
        {formatarMoeda(total)}
      </p>

      {contas.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Nenhuma conta cadastrada.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/10 dark:border-white/10">
          {contas.map((conta) => (
            <li key={conta.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 wrap-break-word text-slate-600 dark:text-slate-300">{conta.nome}</span>
              <span
                className={`shrink-0 font-semibold tabular-nums ${
                  conta.saldo >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatarMoeda(conta.saldo)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/*
  O resumo do relatório: os três últimos meses, da mesma tabela "Mês a mês" que a tela de
  Relatórios mostra por seis ou doze. Receitas e despesas dizem o movimento, o resultado diz se
  o mês fechou no azul, e o saldo ao fim diz onde cada um deixou a conta.

  É o que o painel não respondia sem trocar de tela: se este mês está melhor ou pior que o
  anterior. No celular ficam as três colunas que se procuram primeiro — mês, resultado e saldo —
  e as outras duas voltam a partir de `sm`, onde cabem sem apertar os números.

  O mês corrente é a primeira linha, em negrito: ele ainda está acontecendo, e os outros dois
  são a régua contra a qual se lê.
*/
function ResumoDoRelatorio({ meses }: { meses: MesDoRelatorio[] | null }) {
  if (meses === null || meses.length === 0) {
    return null
  }

  // Do mais recente para o mais antigo, que é a ordem em que se procura.
  const recentes = [...meses].reverse()

  return (
    <section aria-labelledby="titulo-resumo" className={`flex flex-col rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="titulo-resumo" className="text-sm text-slate-500 dark:text-slate-400">
          Resumo do relatório
        </h2>
        <Link
          to="/relatorios"
          className="rounded-md text-sm font-medium text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-emerald-400"
        >
          Ver o relatório
        </Link>
      </div>

      <table className="mt-3 w-full text-left text-sm tabular-nums">
        <thead className="text-xs text-slate-500 dark:text-slate-400">
          <tr>
            <th className="py-1 pr-2 font-medium">Mês</th>
            <th className="hidden px-2 py-1 text-right font-medium sm:table-cell">Receitas</th>
            <th className="hidden px-2 py-1 text-right font-medium sm:table-cell">Despesas</th>
            <th className="px-2 py-1 text-right font-medium">Resultado</th>
            <th className="py-1 pl-2 text-right font-medium">Saldo ao fim</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
          {recentes.map((mes, indice) => (
            <tr key={mes.mes} className={indice === 0 ? 'font-medium' : ''}>
              <td className="py-2 pr-2 whitespace-nowrap text-slate-600 dark:text-slate-300">{mesDaTabela(mes.mes)}</td>
              <td className="hidden px-2 py-2 text-right text-emerald-600 sm:table-cell dark:text-emerald-400">
                {formatarMoeda(mes.receitas)}
              </td>
              <td className="hidden px-2 py-2 text-right text-red-600 sm:table-cell dark:text-red-400">
                {formatarMoeda(mes.despesas)}
              </td>
              <td
                className={`px-2 py-2 text-right font-semibold ${
                  mes.resultado >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatarMoeda(mes.resultado)}
              </td>
              <td className="py-2 pl-2 text-right text-slate-900 dark:text-slate-100">{formatarMoeda(mes.saldoAoFim)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** Um número do período, com a barra que o compara ao outro quando faz sentido compará-los. */
function Indicador({
  rotulo,
  valor,
  classeDoValor,
  fatia,
  classeDaBarra,
  className = '',
}: {
  rotulo: string
  valor: number
  classeDoValor: string
  fatia?: number
  classeDaBarra?: string
  className?: string
}) {
  return (
    <div className={`rounded-lg p-3 sm:p-5 ${VIDRO} ${className}`}>
      <p className="text-sm text-slate-500 dark:text-slate-400">{rotulo}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums sm:text-2xl ${classeDoValor}`}>{formatarMoeda(valor)}</p>
      {fatia !== undefined && (
        <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
          <div className={`h-full rounded-full ${classeDaBarra}`} style={{ width: `${fatia}%` }} />
        </div>
      )}
    </div>
  )
}

/*
  Para onde o dinheiro foi, no mês. Cinco linhas, da maior para a menor, com a fatia em barra e
  em número — a barra é a leitura de relance, e o número é a resposta exata.

  O mês está escrito no título porque nem todo período é um mês: nos atalhos de 7, 15 e 30 dias
  o endpoint não tem recorte equivalente, e o painel mostra o mês corrente.
*/
function GastosPorCategoria({ gastos, mes }: { gastos: TotalDaCategoria[]; mes: string }) {
  const visiveis = gastos.slice(0, CATEGORIAS_NO_PAINEL)
  const soma = gastos.reduce((total, item) => total + item.total, 0)

  return (
    <section aria-labelledby="titulo-gastos" className={`space-y-3 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <h3 id="titulo-gastos" className="text-sm text-slate-500 dark:text-slate-400">
        Gastos por categoria · <span className="whitespace-nowrap">{mesPorExtenso(mes)}</span>
      </h3>

      {visiveis.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma despesa neste mês.</p>
      ) : (
        <ul className="space-y-2.5">
          {visiveis.map((item) => {
            const parte = soma > 0 ? (item.total / soma) * 100 : 0
            return (
              <li key={item.categoriaId} className="space-y-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-300">{item.nome}</span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{formatarMoeda(item.total)}</span>
                    <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">{Math.round(parte)}%</span>
                  </span>
                </div>
                <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                  <div className={`h-full rounded-full ${COR_DESPESA}`} style={{ width: `${parte}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/*
  As últimas cinco do período. Abaixo de `sm` a tabela era cortada sem possibilidade de rolar, e
  o valor — o dado que se vem ao painel para ver — sumia; por isso são duas formas do mesmo
  conteúdo. Ver Transacoes.tsx.
*/
function UltimasTransacoes({ transacoes }: { transacoes: Transacao[] }) {
  return (
    <section aria-labelledby="titulo-ultimas" className={`rounded-lg ${VIDRO}`}>
      <h3 id="titulo-ultimas" className="px-4 pt-4 text-sm text-slate-500 dark:text-slate-400 sm:px-5 sm:pt-5">
        Últimas transações
      </h3>

      {transacoes.length === 0 ? (
        <p className="p-4 text-sm text-slate-500 dark:text-slate-400 sm:p-5">Nenhuma transação neste período.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-slate-900/10 dark:divide-white/10 sm:hidden">
            {transacoes.map((transacao) => (
              <li key={transacao.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-slate-100">{transacao.descricao}</p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {transacao.nomeCategoria ??
                      (transacao.nomeContaDestino
                        ? `${transacao.nomeConta} → ${transacao.nomeContaDestino}`
                        : '—')}{' '}
                    · {formatarData(transacao.dataTransacao)}
                  </p>
                </div>
                <ValorDaTransacao tipo={transacao.tipo} valor={transacao.valor} className="shrink-0" />
              </li>
            ))}
          </ul>

          <table className="mt-2 hidden w-full text-left text-sm sm:table">
            <thead className={`text-slate-500 dark:text-slate-400 ${SUPERFICIE}`}>
              <tr>
                <th className="px-5 py-2 font-medium">Descrição</th>
                <th className="px-5 py-2 font-medium">Categoria</th>
                <th className="px-5 py-2 font-medium">Data</th>
                <th className="px-5 py-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
              {transacoes.map((transacao) => (
                <tr key={transacao.id}>
                  <td className="px-5 py-2 text-slate-900 dark:text-slate-100">{transacao.descricao}</td>
                  <td className="px-5 py-2 text-slate-500 dark:text-slate-400">
                    {transacao.nomeCategoria ??
                      (transacao.nomeContaDestino
                        ? `${transacao.nomeConta} → ${transacao.nomeContaDestino}`
                        : '—')}
                  </td>
                  <td className="px-5 py-2 text-slate-500 dark:text-slate-400">{formatarData(transacao.dataTransacao)}</td>
                  <td className="px-5 py-2 text-right">
                    <ValorDaTransacao tipo={transacao.tipo} valor={transacao.valor} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
