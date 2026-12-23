import { useEffect, useState } from 'react'
import type { ProjecaoDoMes as Projecao } from '../tipos'
import { buscarProjecao } from '../api/planejamentoApi'
import { extrairMensagemErro } from '../api/erros'
import { formatarMoeda, NEGATIVO, NEUTRO } from './formatosDoRelatorio'
import { VIDRO } from './vidro'

/**
 * Com quanto o mês de hoje deve terminar, em duas leituras: se nada mais entrar, e ganhando a meta
 * de hoje em cada dia de trabalho que falta. A conta fica recolhida logo abaixo, parcela por
 * parcela — um número que ninguém consegue refazer é um número em que não se confia.
 *
 * É sempre o mês corrente, qualquer que seja o escolhido no gráfico: mês fechado não tem projeção.
 */
export function ProjecaoDoMes() {
  const [projecao, setProjecao] = useState<Projecao | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let cancelado = false

    async function carregar() {
      try {
        const resultado = await buscarProjecao()
        if (!cancelado) {
          setProjecao(resultado)
        }
      } catch (excecao) {
        if (!cancelado) {
          setErro(extrairMensagemErro(excecao, 'Não foi possível carregar a projeção do mês'))
        }
      }
    }

    carregar()
    return () => {
      cancelado = true
    }
  }, [])

  if (projecao === null) {
    return erro ? <p className="text-sm text-red-600 dark:text-red-400">{erro}</p> : null
  }

  const fim = new Date(`${projecao.fim}T00:00:00`)
  const dia = fim.getDate()
  const semGastoDoDiaADia = projecao.gastoDoDiaADia === 0 && projecao.diasDeGasto > 0

  return (
    <section aria-labelledby="titulo-projecao" className={`space-y-4 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="titulo-projecao" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Projeção do mês
        </h2>
        <span className={`text-sm ${NEUTRO}`}>
          até {fim.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}
        </span>
      </div>

      <dl className="grid gap-2 sm:grid-cols-2 sm:gap-4">
        <Leitura rotulo="Se nada mais entrar" valor={projecao.semNovasReceitas} />
        <Leitura rotulo="Ganhando a meta" valor={projecao.comAMeta} />
      </dl>

      <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
        <p>
          {projecao.diasDeTrabalho === 0 ? (
            'Não há mais dias de trabalho neste mês: as duas leituras são a mesma.'
          ) : (
            <>
              {projecao.diasDeTrabalho === 1 ? 'Falta 1 dia' : `Faltam ${projecao.diasDeTrabalho} dias`} de trabalho neste
              mês (hoje conta, se for um deles).
            </>
          )}
        </p>
        {projecao.comAMeta > 0 && projecao.ganho > 0 && (
          <p>O que sobra ganhando a meta não é todo livre: ela também junta para o que vence no mês que vem.</p>
        )}
      </div>

      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-md font-medium text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-emerald-400">
          Ver a conta
        </summary>
        <dl className="mt-3 space-y-1">
          <Parcela rotulo="Saldo de hoje" valor={projecao.saldoAtual} />
          {projecao.agendado !== 0 && <Parcela rotulo={`Já lançado com data até o dia ${dia}`} valor={projecao.agendado} />}
          <Parcela rotulo={`Planejadas até o dia ${dia}, com as atrasadas`} valor={-projecao.planejadas} />
          {projecao.dizimo > 0 && <Parcela rotulo="Dízimo a pagar" valor={-projecao.dizimo} />}
          {projecao.gastoDoDiaADia > 0 && (
            <Parcela
              rotulo={`Gasto do dia a dia (${projecao.diasDeGasto} ${projecao.diasDeGasto === 1 ? 'dia' : 'dias'}, pela média dos últimos 30)`}
              valor={-projecao.gastoDoDiaADia}
            />
          )}
          <Parcela rotulo="Se nada mais entrar" valor={projecao.semNovasReceitas} total />
          {projecao.diasDeTrabalho > 0 && (
            <>
              {projecao.pendente > 0 && <Parcela rotulo="Pendente da meta, uma vez" valor={projecao.pendente} />}
              <Parcela
                rotulo={`Meta de ${formatarMoeda(projecao.metaPorDia)} × ${projecao.diasDeTrabalho} ${projecao.diasDeTrabalho === 1 ? 'dia' : 'dias'}`}
                valor={projecao.ganho - projecao.pendente}
              />
              {projecao.dizimoDoGanho > 0 && <Parcela rotulo="Dízimo sobre esse ganho" valor={-projecao.dizimoDoGanho} />}
              <Parcela rotulo="Ganhando a meta" valor={projecao.comAMeta} total />
            </>
          )}
        </dl>
        {semGastoDoDiaADia && (
          <p className={`mt-3 text-xs ${NEUTRO}`}>
            O gasto do dia a dia não entrou: não há categorias dele escolhidas no Planejamento, ou não houve gasto nelas.
          </p>
        )}
      </details>
    </section>
  )
}

function Leitura({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 sm:block">
      <dt className={`text-sm ${NEUTRO}`}>{rotulo}</dt>
      <dd className={`font-semibold tabular-nums sm:mt-0.5 sm:text-lg ${valor < 0 ? NEGATIVO : 'text-slate-900 dark:text-slate-100'}`}>
        {formatarMoeda(valor)}
      </dd>
    </div>
  )
}

function Parcela({ rotulo, valor, total = false }: { rotulo: string; valor: number; total?: boolean }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 ${
        total
          ? 'border-t border-slate-900/10 pt-1 pb-2 font-semibold text-slate-900 dark:border-white/10 dark:text-slate-100'
          : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <dt className="min-w-0">{rotulo}</dt>
      {/* `|| 0` tira o sinal do zero negativo, que sairia como "-R$ 0,00". */}
      <dd className="shrink-0 tabular-nums">{formatarMoeda(valor || 0)}</dd>
    </div>
  )
}
