import { useEffect, useState } from 'react'
import type { DizimoDoHistorico } from '../tipos'
import { buscarHistoricoDoDizimo } from '../api/planejamentoApi'
import { extrairMensagemErro } from '../api/erros'
import { comMaiuscula, formatarMoeda, mesPorExtenso, NEGATIVO, NEUTRO, POSITIVO } from './formatosDoRelatorio'
import { VIDRO } from './vidro'

/**
 * O dízimo mês a mês: quanto foi devido, quanto se pagou, e o que passou para o mês seguinte. Só os
 * meses do período escolhido na tela, a partir de `desde`; a conta de cada um já vem da API com o
 * que sobrou dos anteriores, inclusive os de antes do período.
 *
 * Sem o dízimo ativo, o cartão não aparece: quem não usa não precisa saber que ele existe aqui.
 */
export function HistoricoDoDizimo({ desde }: { desde: string }) {
  const [historico, setHistorico] = useState<DizimoDoHistorico[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let cancelado = false

    async function carregar() {
      try {
        const resultado = await buscarHistoricoDoDizimo()
        if (!cancelado) {
          setHistorico(resultado)
        }
      } catch (excecao) {
        if (!cancelado) {
          setErro(extrairMensagemErro(excecao, 'Não foi possível carregar o histórico do dízimo'))
        }
      }
    }

    carregar()
    return () => {
      cancelado = true
    }
  }, [])

  if (erro) {
    return <p className="text-sm text-negativo">{erro}</p>
  }

  const meses = (historico ?? []).filter(
    (item) => item.mes >= desde && (item.devido > 0 || item.anterior > 0 || item.pago > 0),
  )
  if (meses.length === 0) {
    return null
  }

  const devido = meses.reduce((total, item) => total + item.devido, 0)
  const pago = meses.reduce((total, item) => total + item.pago, 0)

  return (
    <section aria-labelledby="titulo-dizimo" className={`space-y-3 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <div>
        <h2 id="titulo-dizimo" className="text-base font-semibold text-titulo">
          Dízimo mês a mês
        </h2>
        <p className={`text-sm ${NEUTRO}`}>
          No período: {formatarMoeda(devido)} de dízimo, {formatarMoeda(pago)} pagos.
        </p>
      </div>
      <ul className="divide-y divide-linha-no-vidro text-sm">
        {[...meses].reverse().map((item) => (
          <li key={item.mes} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium text-titulo">{comMaiuscula(mesPorExtenso(item.mes))}</p>
              <p className={`text-xs ${NEUTRO}`}>
                Devido {formatarMoeda(item.devido)}
                {item.anterior > 0 && <> + {formatarMoeda(item.anterior)} de antes</>}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-titulo tabular-nums">Pago {formatarMoeda(item.pago)}</p>
              <Situacao item={item} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** `levado` só existe em mês fechado, e `restante` só no de hoje: nunca os dois. */
function Situacao({ item }: { item: DizimoDoHistorico }) {
  if (item.levado > 0) {
    return <p className={`text-xs ${NEGATIVO}`}>{formatarMoeda(item.levado)} passou adiante</p>
  }
  if (item.restante > 0) {
    return <p className="text-xs text-amber-700 dark:text-amber-400">Falta {formatarMoeda(item.restante)}</p>
  }
  return (
    <p className={`text-xs ${POSITIVO}`}>
      Quitado{item.oferta > 0 && <>, {formatarMoeda(item.oferta)} de oferta</>}
    </p>
  )
}
