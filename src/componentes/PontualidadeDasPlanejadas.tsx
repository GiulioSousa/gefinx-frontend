import { useEffect, useState, type ReactNode } from 'react'
import type { ContagemDePontualidade, Etiqueta, Pontualidade } from '../tipos'
import { buscarPontualidade, listarEtiquetas } from '../api/planejamentoApi'
import { extrairMensagemErro } from '../api/erros'
import { SeloDaEtiqueta } from './etiquetas'
import { NEUTRO } from './formatosDoRelatorio'
import { VIDRO } from './vidro'

/**
 * Das despesas planejadas que venceram ou foram pagas no período, quantas foram pagas até o dia do
 * prazo. Conta pelo prazo, e não pelo dia do pagamento: a de novembro paga em dezembro é um atraso
 * de novembro. A que ainda não venceu não aparece, porque ainda não é uma coisa nem outra.
 */
export function PontualidadeDasPlanejadas({ meses }: { meses: number }) {
  const [dados, setDados] = useState<{ pontualidade: Pontualidade; etiquetas: Etiqueta[] } | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let cancelado = false

    async function carregar() {
      try {
        const [pontualidade, etiquetas] = await Promise.all([buscarPontualidade(meses), listarEtiquetas()])
        if (!cancelado) {
          setDados({ pontualidade, etiquetas })
          setErro('')
        }
      } catch (excecao) {
        if (!cancelado) {
          setErro(extrairMensagemErro(excecao, 'Não foi possível carregar a pontualidade das planejadas'))
        }
      }
    }

    carregar()
    return () => {
      cancelado = true
    }
  }, [meses])

  if (erro) {
    return <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>
  }
  if (dados === null) {
    return null
  }

  const { total, etiquetas: grupos } = dados.pontualidade
  const quantidade = somar(total)
  // Só o grupo "Sem etiqueta" repetiria o total.
  const temEtiquetas = grupos.some((grupo) => grupo.etiquetaId !== null)

  return (
    <section aria-labelledby="titulo-pontualidade" className={`space-y-3 rounded-lg p-4 sm:p-5 ${VIDRO}`}>
      <h2 id="titulo-pontualidade" className="text-base font-semibold text-slate-900 dark:text-slate-100">
        Planejadas no prazo
      </h2>

      {quantidade === 0 ? (
        <p className={`text-sm ${NEUTRO}`}>Nenhuma despesa planejada foi paga ou venceu nos últimos {meses} meses.</p>
      ) : (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <strong className="text-lg text-slate-900 tabular-nums dark:text-slate-100">{parteNoPrazo(total)}</strong> no prazo:{' '}
            {total.noPrazo} de {quantidade} {quantidade === 1 ? 'despesa' : 'despesas'}.
          </p>
          <Barra contagem={total} />
          <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
            <Linha cor={COR_NO_PRAZO}>{total.noPrazo} no prazo</Linha>
            {total.comAtraso > 0 && (
              <Linha cor={COR_COM_ATRASO}>
                {total.comAtraso} com atraso, em média {descreverDias(total.diasDeAtraso / total.comAtraso)} depois
              </Linha>
            )}
            {total.vencidas > 0 && (
              <Linha cor={COR_VENCIDA}>
                {total.vencidas} {total.vencidas === 1 ? 'vencida e ainda não paga' : 'vencidas e ainda não pagas'}
              </Linha>
            )}
          </ul>

          {temEtiquetas && (
            <details className="text-sm">
              <summary className="w-fit cursor-pointer rounded-md font-medium text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-emerald-400">
                Ver por etiqueta
              </summary>
              <ul className="mt-3 space-y-3">
                {grupos.map((grupo) => {
                  const etiqueta = dados.etiquetas.find((item) => item.id === grupo.etiquetaId)
                  return (
                    <li key={grupo.etiquetaId ?? 'sem'} className="space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0">
                          {etiqueta ? <SeloDaEtiqueta etiqueta={etiqueta} /> : <span className={NEUTRO}>Sem etiqueta</span>}
                        </span>
                        <span className="shrink-0 text-slate-700 tabular-nums dark:text-slate-300">
                          {grupo.contagem.noPrazo} de {somar(grupo.contagem)}
                          <span className={`ml-2 text-xs ${NEUTRO}`}>{parteNoPrazo(grupo.contagem)}</span>
                        </span>
                      </div>
                      <Barra contagem={grupo.contagem} />
                    </li>
                  )
                })}
              </ul>
              <p className={`mt-3 text-xs ${NEUTRO}`}>Uma despesa com duas etiquetas conta nas duas.</p>
            </details>
          )}
        </>
      )}
    </section>
  )
}

const COR_NO_PRAZO = 'bg-emerald-600'
const COR_COM_ATRASO = 'bg-amber-500'
const COR_VENCIDA = 'bg-red-600 dark:bg-red-500'

/** As três partes do todo. Os números estão no texto ao lado, e a barra é só a forma deles. */
function Barra({ contagem }: { contagem: ContagemDePontualidade }) {
  const partes = [
    { cor: COR_NO_PRAZO, quantidade: contagem.noPrazo },
    { cor: COR_COM_ATRASO, quantidade: contagem.comAtraso },
    { cor: COR_VENCIDA, quantidade: contagem.vencidas },
  ].filter((parte) => parte.quantidade > 0)
  return (
    <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
      {partes.map((parte) => (
        <div key={parte.cor} className={parte.cor} style={{ flexGrow: parte.quantidade }} />
      ))}
    </div>
  )
}

function Linha({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-sm ${cor}`} />
      <span>{children}</span>
    </li>
  )
}

function somar(contagem: ContagemDePontualidade): number {
  return contagem.noPrazo + contagem.comAtraso + contagem.vencidas
}

/** Para baixo: 199 de 200 não são 100%. */
function parteNoPrazo(contagem: ContagemDePontualidade): string {
  return `${Math.floor((contagem.noPrazo / somar(contagem)) * 100)}%`
}

function descreverDias(dias: number): string {
  const arredondado = Math.round(dias * 10) / 10
  return `${arredondado.toLocaleString('pt-BR')} ${arredondado === 1 ? 'dia' : 'dias'}`
}
