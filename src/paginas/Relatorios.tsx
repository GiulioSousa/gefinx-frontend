import { useEffect, useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { MesDoRelatorio, TotalDaCategoria } from '../tipos'
import { buscarRelatorioMensal, buscarTotaisPorCategoria } from '../api/relatoriosApi'
import { extrairMensagemErro } from '../api/erros'
import {
  comMaiuscula,
  formatarComSinal,
  formatarMoeda,
  mesCurto,
  mesDaTabela,
  mesPorExtenso,
  NEGATIVO,
  NEUTRO,
  porcentagem,
  POSITIVO,
} from '../componentes/formatosDoRelatorio'
import { HistoricoDoDizimo } from '../componentes/HistoricoDoDizimo'
import { PontualidadeDasPlanejadas } from '../componentes/PontualidadeDasPlanejadas'
import { ProjecaoDoMes } from '../componentes/ProjecaoDoMes'
import { BOLHA, LINHA_TOCAVEL, VIDRO } from '../componentes/vidro'
import type { RecorteDeTransacoes } from './Transacoes'

type Tipo = 'RECEITA' | 'DESPESA'

const QUANTIDADES = [6, 12] as const
type Quantidade = (typeof QUANTIDADES)[number]

/** Os rótulos do eixo: "5 mil" cabe numa coluna estreita, "R$ 5.000,00" não. */
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/*
  As cores das barras foram conferidas pelo validador de paleta (skill dataviz), contra a
  superfície de cada tema: emerald-600 com red-600 no claro (ΔE 9,0 para deuteranopia) e
  emerald-600 com red-500 no escuro (ΔE 10,1). Os tons de texto do escuro, emerald-400 e
  red-400, ficam claros demais para preenchimento e reprovam na faixa de luminosidade.
  Mesmo passando, a cor nunca é o único canal: há legenda, o tooltip diz o nome, e a tabela
  abaixo traz todos os números.
*/
const COR: Record<Tipo, string> = {
  RECEITA: 'bg-emerald-600',
  DESPESA: 'bg-red-600 dark:bg-red-500',
}
const ROTULO: Record<Tipo, string> = { RECEITA: 'Receitas', DESPESA: 'Despesas' }

/** `2026-10`, do calendário de quem está olhando — o mesmo critério do seletor do Painel. */
function chaveDoMes(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`
}

/**
 * O período mostrado vai de `inicio` a `fim`, o mês de hoje. `base` é o mês antes do início: ele
 * vem junto só para o primeiro mês da tabela ter com quem se comparar, e não aparece.
 */
function intervalo(quantidade: Quantidade): { base: string; inicio: string; fim: string } {
  const hoje = new Date()
  return {
    base: chaveDoMes(new Date(hoje.getFullYear(), hoje.getMonth() - quantidade, 1)),
    inicio: chaveDoMes(new Date(hoje.getFullYear(), hoje.getMonth() - (quantidade - 1), 1)),
    fim: chaveDoMes(hoje),
  }
}

/**
 * Os meses a partir do primeiro com lançamento. Para quem usa o sistema há três meses, doze
 * meses eram nove linhas e colunas vazias antes das que contam. Só os vazios do começo saem: um
 * mês parado no meio do uso continua, porque ele é informação. Sem nenhum lançamento, todos ficam.
 */
function desdeOPrimeiroLancamento(meses: MesDoRelatorio[]): MesDoRelatorio[] {
  const primeiro = meses.findIndex((mes) => mes.receitas > 0 || mes.despesas > 0)
  return primeiro > 0 ? meses.slice(primeiro) : meses
}

/** O topo do eixo: o maior valor arredondado para cima em 1, 2 ou 5 vezes uma potência de 10. */
function topoDoEixo(maior: number): number {
  if (maior <= 0) {
    return 100
  }
  const potencia = 10 ** Math.floor(Math.log10(maior))
  const passo = [1, 2, 5, 10].find((multiplo) => multiplo * potencia >= maior) ?? 10
  return passo * potencia
}

/**
 * O mês, o tipo e a quantidade de meses moram no endereço, e não só na tela: tocar numa categoria
 * leva a Transações, e o voltar do navegador devolve o relatório como estava. Trocam o endereço no
 * lugar (`replace`), para que voltar saia da tela em vez de desfazer cada toque.
 */
export function Relatorios() {
  const [parametros, setParametros] = useSearchParams()
  const quantidade: Quantidade = parametros.get('meses') === '6' ? 6 : 12
  const tipo: Tipo = parametros.get('tipo') === 'DESPESA' ? 'DESPESA' : 'RECEITA'
  const [meses, setMeses] = useState<MesDoRelatorio[] | null>(null)
  const [mesAntesDoPeriodo, setMesAntesDoPeriodo] = useState<MesDoRelatorio | null>(null)
  const [atualizando, setAtualizando] = useState(false)
  const [erro, setErro] = useState('')

  // O mês escolhido vale enquanto está no intervalo; senão, o de hoje, que é o último.
  const mesPedido = parametros.get('mes')
  const selecionado = meses?.find((item) => item.mes === mesPedido)?.mes ?? meses?.[meses.length - 1]?.mes ?? null

  function mudarParametro(nome: 'mes' | 'tipo' | 'meses', valor: string) {
    setParametros(
      (atuais) => {
        atuais.set(nome, valor)
        return atuais
      },
      { replace: true },
    )
  }
  const setSelecionado = (mes: string) => mudarParametro('mes', mes)

  useEffect(() => {
    let cancelado = false

    async function carregar() {
      const { base, inicio, fim } = intervalo(quantidade)
      try {
        const resultado = await buscarRelatorioMensal(base, fim)
        const visiveis = resultado.filter((item) => item.mes >= inicio)
        if (!cancelado) {
          setMeses(visiveis)
          setMesAntesDoPeriodo(resultado.find((item) => item.mes === base) ?? null)
          setErro('')
        }
      } catch (excecao) {
        if (!cancelado) {
          setErro(extrairMensagemErro(excecao, 'Não foi possível carregar o relatório'))
        }
      } finally {
        if (!cancelado) {
          setAtualizando(false)
        }
      }
    }

    carregar()
    return () => {
      cancelado = true
    }
  }, [quantidade])

  function escolherQuantidade(nova: Quantidade) {
    if (nova !== quantidade) {
      setAtualizando(true)
      mudarParametro('meses', String(nova))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Relatório mensal</h1>
        <SeletorDeQuantidade quantidade={quantidade} aoMudar={escolherQuantidade} />
      </div>

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      {meses === null && !erro && <p className="text-slate-500 dark:text-slate-400">Carregando...</p>}

      {meses && (
        <div aria-busy={atualizando} className={`space-y-6 transition-opacity ${atualizando ? 'opacity-60' : ''}`}>
          <ResumoDoPeriodo meses={meses} aoSelecionar={setSelecionado} />
          <ProjecaoDoMes />
          <GraficoMensal meses={meses} selecionado={selecionado} aoSelecionar={setSelecionado} />
          <TabelaMensal
            meses={meses}
            mesAntesDoPeriodo={mesAntesDoPeriodo}
            selecionado={selecionado}
            aoSelecionar={setSelecionado}
          />
          {selecionado && (
            <TotaisPorCategoria
              mes={selecionado}
              emAndamento={selecionado === meses[meses.length - 1]?.mes}
              tipo={tipo}
              aoMudarTipo={(novo) => mudarParametro('tipo', novo)}
            />
          )}
          <HistoricoDoDizimo desde={meses[0].mes} />
          <PontualidadeDasPlanejadas meses={quantidade} />
        </div>
      )}
    </div>
  )
}

function SeletorDeQuantidade({ quantidade, aoMudar }: { quantidade: Quantidade; aoMudar: (nova: Quantidade) => void }) {
  const grupo = useId()
  return (
    <fieldset>
      <legend className="sr-only">Quantidade de meses</legend>
      <div className={`flex rounded-full p-1 ${VIDRO}`}>
        {QUANTIDADES.map((opcao) => {
          const marcada = opcao === quantidade
          return (
            <label
              key={opcao}
              className={`flex-1 cursor-pointer rounded-full px-3 py-1.5 text-center text-sm whitespace-nowrap transition-colors has-focus-visible:outline-2 has-focus-visible:outline-emerald-500 ${
                marcada
                  ? `${BOLHA} font-semibold text-emerald-700 dark:text-emerald-400`
                  : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
              }`}
            >
              <input type="radio" name={grupo} checked={marcada} onChange={() => aoMudar(opcao)} className="sr-only" />
              {opcao} meses
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * O período inteiro em poucas linhas: quanto entrou, quanto saiu, o que sobrou e que parte da
 * receita isso é. Depois, a média por mês e os meses de melhor e de pior resultado.
 *
 * **O mês de hoje fica fora da média e da escolha do melhor e do pior**: ele ainda está
 * acontecendo, e meio mês de gastos pareceria um mês econômico. Ficam fora também os meses sem
 * nenhum lançamento, que só diluiriam a média de quem começou a usar o sistema há pouco. Nos
 * totais, ao contrário, ele entra: é dinheiro que já entrou e saiu.
 */
function ResumoDoPeriodo({ meses, aoSelecionar }: { meses: MesDoRelatorio[]; aoSelecionar: (mes: string) => void }) {
  const entrou = meses.reduce((total, mes) => total + mes.receitas, 0)
  const saiu = meses.reduce((total, mes) => total + mes.despesas, 0)
  const resultado = entrou - saiu
  const parte = entrou > 0 ? (resultado / entrou) * 100 : null

  const fechados = meses.slice(0, -1).filter((mes) => mes.receitas > 0 || mes.despesas > 0)
  const mediaDeEntrada = fechados.length > 0 ? fechados.reduce((total, mes) => total + mes.receitas, 0) / fechados.length : null
  const mediaDeSaida = fechados.length > 0 ? fechados.reduce((total, mes) => total + mes.despesas, 0) / fechados.length : null
  const porResultado = [...fechados].sort((a, b) => b.resultado - a.resultado)
  const melhor = porResultado.length >= 2 ? porResultado[0] : null
  const pior = porResultado.length >= 2 ? porResultado[porResultado.length - 1] : null

  return (
    <section aria-labelledby="titulo-periodo" className={`space-y-4 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="titulo-periodo" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          No período
        </h2>
        <span className="text-sm text-slate-500 dark:text-slate-400">
          {mesDaTabela(desdeOPrimeiroLancamento(meses)[0].mes)} a {mesDaTabela(meses[meses.length - 1].mes)}
        </span>
      </div>

      {/* Em linhas no celular, onde três valores lado a lado não cabem; em colunas a partir de sm. */}
      <dl className="grid gap-2 sm:grid-cols-3 sm:gap-4">
        <ValorDoPeriodo rotulo="Entrou" valor={formatarMoeda(entrou)} />
        <ValorDoPeriodo rotulo="Saiu" valor={formatarMoeda(saiu)} />
        <ValorDoPeriodo
          rotulo="Resultado"
          valor={formatarComSinal(resultado)}
          classe={resultado < 0 ? NEGATIVO : 'text-slate-900 dark:text-slate-100'}
        />
      </dl>

      <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
        {parte !== null && (
          <p>
            {resultado >= 0 ? (
              <>
                Sobraram <strong className={POSITIVO}>{porcentagem(parte)}</strong> do que entrou.
              </>
            ) : (
              <>
                Saiu <strong className={NEGATIVO}>{porcentagem(parte)}</strong> a mais do que entrou.
              </>
            )}
          </p>
        )}
        {mediaDeEntrada !== null && mediaDeSaida !== null && (
          <p>
            Por mês, em média, entram <strong className="text-slate-900 dark:text-slate-100">{formatarMoeda(mediaDeEntrada)}</strong> e
            saem <strong className="text-slate-900 dark:text-slate-100">{formatarMoeda(mediaDeSaida)}</strong>{' '}
            <span className={NEUTRO}>
              ({fechados.length} {fechados.length === 1 ? 'mês fechado' : 'meses fechados'} com lançamentos)
            </span>
          </p>
        )}
      </div>

      {melhor && pior && (
        <div className="flex flex-wrap gap-2 text-sm">
          <MesDeDestaque rotulo="Melhor mês" mes={melhor} aoSelecionar={aoSelecionar} />
          <MesDeDestaque rotulo="Pior mês" mes={pior} aoSelecionar={aoSelecionar} />
        </div>
      )}
    </section>
  )
}

function ValorDoPeriodo({ rotulo, valor, classe = 'text-slate-900 dark:text-slate-100' }: { rotulo: string; valor: string; classe?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 sm:block">
      <dt className="text-sm text-slate-500 dark:text-slate-400">{rotulo}</dt>
      <dd className={`font-semibold tabular-nums sm:mt-0.5 sm:text-lg ${classe}`}>{valor}</dd>
    </div>
  )
}

/** Tocar leva o mês ao gráfico, à tabela e às categorias, como tocar nele no gráfico. */
function MesDeDestaque({ rotulo, mes, aoSelecionar }: { rotulo: string; mes: MesDoRelatorio; aoSelecionar: (mes: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => aoSelecionar(mes.mes)}
      className={`rounded-full px-3 py-1 text-left transition-colors hover:bg-slate-900/5 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:hover:bg-white/10 ${VIDRO}`}
    >
      <span className="text-slate-500 dark:text-slate-400">{rotulo}: </span>
      <span className="font-medium text-slate-900 dark:text-slate-100">{mesDaTabela(mes.mes)}</span>{' '}
      <span className={`tabular-nums ${mes.resultado < 0 ? NEGATIVO : POSITIVO}`}>{formatarComSinal(mes.resultado)}</span>
    </button>
  )
}

interface PropsDosMeses {
  meses: MesDoRelatorio[]
  selecionado: string | null
  aoSelecionar: (mes: string) => void
}

/**
 * Colunas agrupadas, receita ao lado de despesa, num eixo só. O saldo não entra aqui: ele está
 * noutra escala, e pô-lo junto pediria um segundo eixo vertical — que faz duas grandezas
 * parecerem comparáveis quando não são. Ele mora na tabela, logo abaixo.
 *
 * Cada mês é um botão do tamanho da sua faixa inteira: o alvo do toque e do foco é a faixa, e
 * não a barra, que num mês de pouco movimento teria poucos pixels.
 *
 * Começa no primeiro mês com lançamento (`desdeOPrimeiroLancamento`), como a tabela.
 */
function GraficoMensal({ meses: periodo, selecionado, aoSelecionar }: PropsDosMeses) {
  const [destacado, setDestacado] = useState<number | null>(null)
  const meses = desdeOPrimeiroLancamento(periodo)
  const cortado = meses.length < periodo.length
  const topo = topoDoEixo(Math.max(...meses.map((mes) => Math.max(mes.receitas, mes.despesas))))
  const marcas = [topo, topo / 2, 0]
  const emFoco = destacado === null ? null : meses[destacado]

  return (
    <section aria-labelledby="titulo-grafico" className={`space-y-3 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-grafico" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Receitas e despesas
        </h2>
        <ul className="flex gap-4 text-sm text-slate-600 dark:text-slate-300">
          {(['RECEITA', 'DESPESA'] as const).map((tipo) => (
            <li key={tipo} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-3 w-3 rounded-sm ${COR[tipo]}`} />
              {ROTULO[tipo]}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex gap-2">
        {/* Eixo: só três marcas, arredondadas. Os valores exatos estão no tooltip e na tabela. */}
        <div aria-hidden="true" className="relative h-44 w-10 shrink-0 text-right text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          {marcas.map((marca) => (
            <span key={marca} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (marca / topo) * 100}%` }}>
              {compacto.format(marca)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-44">
            {marcas.map((marca) => (
              <div
                key={marca}
                className="absolute inset-x-0 border-t border-slate-900/10 dark:border-white/10"
                style={{ top: `${100 - (marca / topo) * 100}%` }}
              />
            ))}
          </div>

          <div className="relative flex" onPointerLeave={() => setDestacado(null)}>
            {meses.map((mes, indice) => {
              const marcado = mes.mes === selecionado
              // Com 12 meses abaixo de 360px os nomes se encostam: fica um sim, um não, contando
              // do mais recente, que sempre aparece. O nome inteiro segue no aria-label e na tabela.
              const rotuloAlternado = meses.length > 6 && (meses.length - 1 - indice) % 2 === 1
              return (
                <button
                  key={mes.mes}
                  type="button"
                  onClick={() => aoSelecionar(mes.mes)}
                  onPointerEnter={() => setDestacado(indice)}
                  onFocus={() => setDestacado(indice)}
                  onBlur={() => setDestacado(null)}
                  aria-pressed={marcado}
                  aria-label={`${mesPorExtenso(mes.mes)}: receitas ${formatarMoeda(mes.receitas)}, despesas ${formatarMoeda(mes.despesas)}`}
                  className={`flex min-w-0 flex-1 flex-col items-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
                    marcado ? 'bg-slate-900/5 dark:bg-white/10' : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/5'
                  }`}
                >
                  {/* gap-0.5: os 2px de superfície entre as duas barras do mês. */}
                  <span className="flex h-44 w-full items-end justify-center gap-0.5">
                    {(['RECEITA', 'DESPESA'] as const).map((tipo) => {
                      const valor = tipo === 'RECEITA' ? mes.receitas : mes.despesas
                      return (
                        <span
                          key={tipo}
                          className={`w-full max-w-3 rounded-t-[4px] sm:max-w-5 ${COR[tipo]}`}
                          style={{ height: `${(valor / topo) * 100}%` }}
                        />
                      )
                    })}
                  </span>
                  <span
                    className={`mt-1 text-[11px] ${rotuloAlternado ? 'max-[359px]:invisible' : ''} ${
                      marcado ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {mesCurto(mes.mes)}
                  </span>
                </button>
              )
            })}

            {emFoco && destacado !== null && (
              <Dica mes={emFoco} posicao={(destacado + 0.5) / meses.length} />
            )}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {cortado && <>Desde {mesDaTabela(meses[0].mes)}, o primeiro mês com lançamentos. </>}
        Toque num mês para ver as categorias dele.
      </p>
    </section>
  )
}

/**
 * O valor vem antes do nome, ao contrário da legenda: aqui a série já se sabe pela linha de
 * cor, e o que se procura é o número. Encostada na borda quando o mês está na ponta, para não
 * sair do cartão.
 *
 * Sem o VIDRO: ele traz `relative`, que vence o `absolute` e punha a dica na fila dos meses,
 * fora do cartão. O material é parecido, mas quase opaco, porque a dica passa por cima das barras.
 */
function Dica({ mes, posicao }: { mes: MesDoRelatorio; posicao: number }) {
  const deslocamento = posicao < 0.25 ? '0%' : posicao > 0.75 ? '-100%' : '-50%'
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute top-0 z-10 w-max rounded-md border border-white/70 bg-white/95 p-2 text-sm shadow-lg backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/95"
      style={{ left: `${posicao * 100}%`, transform: `translateX(${deslocamento})` }}
    >
      <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{comMaiuscula(mesPorExtenso(mes.mes))}</p>
      {(['RECEITA', 'DESPESA'] as const).map((tipo) => (
        <p key={tipo} className="flex items-center gap-2">
          <span aria-hidden="true" className={`h-0.5 w-3 rounded-full ${COR[tipo]}`} />
          <span className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatarMoeda(tipo === 'RECEITA' ? mes.receitas : mes.despesas)}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{ROTULO[tipo]}</span>
        </p>
      ))}
    </div>
  )
}

/**
 * Os mesmos números do gráfico, e o saldo com que cada mês terminou. É a leitura completa sem
 * depender de cor nem de passar o dedo: o gráfico mostra a forma, a tabela os valores. Como o
 * gráfico, começa no primeiro mês com lançamento.
 *
 * Abaixo das despesas, quanto elas mudaram sobre o mês anterior — o primeiro mês se compara com
 * `mesAntesDoPeriodo`, que vem só para isso. Subir é vermelho e descer é verde, mas a seta e o
 * texto lido pelo leitor de tela dizem o mesmo sem a cor.
 */
function TabelaMensal({
  meses,
  mesAntesDoPeriodo,
  selecionado,
  aoSelecionar,
}: PropsDosMeses & { mesAntesDoPeriodo: MesDoRelatorio | null }) {
  const celula = 'px-1.5 py-2 text-right tabular-nums whitespace-nowrap align-top sm:px-3'
  // A comparação usa o período inteiro, e só depois os meses vazios do começo saem: o primeiro
  // mês mostrado continua se comparando com o de antes dele.
  const mostrados = desdeOPrimeiroLancamento(meses).length
  const linhas = meses
    .map((mes, indice) => ({ mes, anterior: indice === 0 ? mesAntesDoPeriodo : meses[indice - 1] }))
    .slice(meses.length - mostrados)
  return (
    <section aria-labelledby="titulo-tabela" className={`rounded-lg ${VIDRO}`}>
      <h2 id="titulo-tabela" className="px-4 pt-4 text-base font-semibold text-slate-900 sm:px-5 dark:text-slate-100">
        Mês a mês
      </h2>
      {/*
        Abaixo de `sm` a coluna do resultado sai — com ela, o saldo no fim ficava escondido atrás
        da rolagem em 375px — e o resultado passa a ser a segunda linha da célula do saldo. Assim
        o mês que gastou mais do que recebeu aparece também no celular, e não só pelo saldo, que
        um mês bom anterior encobre. A rolagem fica como reserva para valores na casa dos
        milhões, e só dentro do cartão.
      */}
      <div className="mt-2 overflow-x-auto pb-2">
        {/* 13px e colunas mais juntas abaixo de sm: com o saldo na casa dos dez mil, a tabela passava 28px da largura de 375px. */}
        <table className="w-full text-[13px] sm:text-sm">
          <thead className="text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th scope="col" className="py-2 pr-1.5 pl-3 text-left font-medium sm:pr-2 sm:pl-5">Mês</th>
              <th scope="col" className="px-1.5 py-2 text-right font-medium sm:px-3">Receitas</th>
              <th scope="col" className="px-1.5 py-2 text-right font-medium sm:px-3">Despesas</th>
              <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell sm:px-3">Resultado</th>
              <th scope="col" className="py-2 pr-3 pl-1.5 text-right font-medium sm:pr-5 sm:pl-3">
                Saldo no fim
                <span className="block font-normal sm:hidden">e resultado</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {[...linhas].reverse().map(({ mes, anterior }) => {
              const marcado = mes.mes === selecionado
              return (
                <tr
                  key={mes.mes}
                  className={`border-t border-slate-900/5 dark:border-white/5 ${marcado ? 'bg-slate-900/5 dark:bg-white/10' : ''}`}
                >
                  <th scope="row" className="py-2 pr-1.5 pl-3 text-left font-normal whitespace-nowrap align-top sm:pr-2 sm:pl-5">
                    <button
                      type="button"
                      onClick={() => aoSelecionar(mes.mes)}
                      aria-pressed={marcado}
                      aria-label={comMaiuscula(mesPorExtenso(mes.mes))}
                      className={`underline-offset-2 hover:underline ${
                        marcado ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {mesDaTabela(mes.mes)}
                    </button>
                  </th>
                  <td className={`${celula} text-slate-700 dark:text-slate-300`}>{formatarMoeda(mes.receitas)}</td>
                  <td className={`${celula} text-slate-700 dark:text-slate-300`}>
                    {formatarMoeda(mes.despesas)}
                    <VariacaoDasDespesas atual={mes.despesas} anterior={anterior?.despesas} />
                  </td>
                  <td className={`${celula} hidden sm:table-cell ${mes.resultado < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {formatarMoeda(mes.resultado)}
                  </td>
                  <td className={`${celula} pr-3 font-medium text-slate-900 sm:pr-5 dark:text-slate-100`}>
                    {formatarMoeda(mes.saldoAoFim)}
                    <span className={`block text-[11px] font-normal sm:hidden ${mes.resultado < 0 ? NEGATIVO : NEUTRO}`}>
                      <span className="sr-only">resultado do mês </span>
                      {formatarComSinal(mes.resultado)}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Abaixo do valor no celular, onde a coluna é estreita; ao lado dele a partir de sm. */
const VARIACAO = 'block text-[11px] sm:ml-2 sm:inline sm:text-xs'

/** Sem mês anterior com gasto não há base: um aumento sobre zero não tem porcentagem. */
function VariacaoDasDespesas({ atual, anterior }: { atual: number; anterior: number | undefined }) {
  if (anterior === undefined || anterior <= 0) {
    return null
  }
  const variacao = ((atual - anterior) / anterior) * 100
  if (Math.round(variacao) === 0) {
    return <span className={`${VARIACAO} ${NEUTRO}`}>= mês anterior</span>
  }
  const subiu = variacao > 0
  return (
    <span className={`${VARIACAO} ${subiu ? NEGATIVO : POSITIVO}`}>
      <span aria-hidden="true">{subiu ? '▲' : '▼'} </span>
      {porcentagem(variacao)}
      <span className="sr-only">{subiu ? ' a mais' : ' a menos'} que no mês anterior</span>
    </span>
  )
}

/**
 * Parte do todo de um mês: cada categoria com o seu total e a fatia do mês. Uma cor só — a do
 * tipo —, porque o que distingue as linhas é o nome escrito ao lado, e não um matiz por
 * categoria, que passaria das oito cores que se consegue separar.
 *
 * Tocar numa categoria abre Transações já filtrada por ela e pelo mês: é a resposta para "de onde
 * saiu esse valor?", e a soma de lá é o total daqui.
 */
function TotaisPorCategoria({
  mes,
  emAndamento,
  tipo,
  aoMudarTipo,
}: {
  mes: string
  emAndamento: boolean
  tipo: Tipo
  aoMudarTipo: (tipo: Tipo) => void
}) {
  const [totais, setTotais] = useState<TotalDaCategoria[] | null>(null)
  const [erro, setErro] = useState('')
  const grupo = useId()

  useEffect(() => {
    let cancelado = false

    async function carregar() {
      try {
        const resultado = await buscarTotaisPorCategoria(mes, tipo)
        if (!cancelado) {
          setTotais(resultado)
          setErro('')
        }
      } catch (excecao) {
        if (!cancelado) {
          setErro(extrairMensagemErro(excecao, 'Não foi possível carregar as categorias'))
        }
      }
    }

    carregar()
    return () => {
      cancelado = true
    }
  }, [mes, tipo])

  const soma = totais?.reduce((acumulado, item) => acumulado + item.total, 0) ?? 0

  return (
    <section aria-labelledby="titulo-categorias" className={`space-y-4 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="titulo-categorias" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Por categoria em <span className="whitespace-nowrap">{mesPorExtenso(mes)}</span>
        </h2>
        <fieldset>
          <legend className="sr-only">Tipo</legend>
          <div className={`flex rounded-full p-1 ${VIDRO}`}>
            {(['RECEITA', 'DESPESA'] as const).map((opcao) => {
              const marcada = opcao === tipo
              return (
                <label
                  key={opcao}
                  className={`flex-1 cursor-pointer rounded-full px-3 py-1.5 text-center text-sm whitespace-nowrap transition-colors has-focus-visible:outline-2 has-focus-visible:outline-emerald-500 ${
                    marcada
                      ? `${BOLHA} font-semibold text-emerald-700 dark:text-emerald-400`
                      : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                  }`}
                >
                  <input type="radio" name={grupo} checked={marcada} onChange={() => aoMudarTipo(opcao)} className="sr-only" />
                  {ROTULO[opcao]}
                </label>
              )
            })}
          </div>
        </fieldset>
      </div>

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      {emAndamento && totais && totais.length > 0 && (
        <p className={`text-xs ${NEUTRO}`}>
          O mês ainda está em andamento: a comparação com a média vale para o que já foi lançado.
        </p>
      )}

      {totais && totais.length === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Nenhuma {tipo === 'DESPESA' ? 'despesa' : 'receita'} neste mês.
        </p>
      )}

      {totais && totais.length > 0 && (
        <ul className="-mx-2 space-y-1">
          {totais.map((item) => {
            const fatia = soma > 0 ? (item.total / soma) * 100 : 0
            const recorte: RecorteDeTransacoes = { mes, tipo, categoriaId: item.categoriaId }
            return (
              <li key={item.categoriaId}>
                <Link
                  to="/transacoes"
                  state={recorte}
                  title={`Ver as transações de ${item.nome} em ${mesPorExtenso(mes)}`}
                  className={`block space-y-1 rounded-md px-2 py-1.5 ${LINHA_TOCAVEL}`}
                >
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-slate-700 dark:text-slate-300">
                      {item.nome}
                      <span aria-hidden="true" className="ml-1 text-slate-400 dark:text-slate-500">›</span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{formatarMoeda(item.total)}</span>
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">{Math.round(fatia)}%</span>
                    </span>
                  </div>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                    <div className={`h-full rounded-full ${COR[tipo]}`} style={{ width: `${fatia}%` }} />
                  </div>
                  <ComparacaoComAMedia item={item} tipo={tipo} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/**
 * A categoria contra o costume dela: a média dos meses anteriores com lançamento, até três.
 * Diferença de menos de 5% é "perto": centavos de variação não dizem nada. A cor diz se a
 * mudança é boa — mais despesa é vermelho, mais receita é verde —, e o texto diz o mesmo.
 */
function ComparacaoComAMedia({ item, tipo }: { item: TotalDaCategoria; tipo: Tipo }) {
  if (item.mediaAnterior === null) {
    return null
  }
  if (item.mediaAnterior === 0) {
    return <p className={`text-xs ${NEUTRO}`}>Nada nesta categoria nos meses anteriores.</p>
  }
  const referencia = item.mesesNaMedia === 1 ? 'do mês anterior' : `da média dos ${item.mesesNaMedia} meses anteriores`
  const media = formatarMoeda(item.mediaAnterior)
  const variacao = ((item.total - item.mediaAnterior) / item.mediaAnterior) * 100
  if (Math.abs(variacao) < 5) {
    return (
      <p className={`text-xs ${NEUTRO}`}>
        Perto {referencia} ({media})
      </p>
    )
  }
  const acima = variacao > 0
  const bom = tipo === 'DESPESA' ? !acima : acima
  return (
    <p className={`text-xs ${bom ? POSITIVO : NEGATIVO}`}>
      {porcentagem(variacao)} {acima ? 'acima' : 'abaixo'} {referencia} ({media})
    </p>
  )
}
