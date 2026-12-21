import type { DizimoDoMes, FracaoDoDizimo } from '../tipos'

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatarDia(data: string): string {
  return new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

interface DetalheDoDizimoProps {
  dizimo: DizimoDoMes
  aoPagar: () => void
  aoDesfazer: (fracao: FracaoDoDizimo) => void
  aoConfigurar: () => void
}

/**
 * A conta do mês por inteiro — receitas, o que desconta, a base e os 10% —, o que veio sem pagar
 * dos meses passados, as frações pagas e o que falta. O que passa do devido somado ao anterior
 * aparece como oferta, e não como crédito: não abate o mês seguinte.
 */
export function DetalheDoDizimo({ dizimo, aoPagar, aoDesfazer, aoConfigurar }: DetalheDoDizimoProps) {
  const oferta = Math.max(0, dizimo.pago - dizimo.devido - dizimo.anterior)

  return (
    <div className="space-y-4">
      <dl className="space-y-1 text-sm">
        <Linha rotulo="Receitas do mês" valor={dizimo.receitas} />
        <Linha rotulo="Despesas que descontam" valor={-dizimo.deducoes} />
        <Linha rotulo="Base" valor={dizimo.base} destaque />
        <Linha rotulo="Dízimo (10%)" valor={dizimo.devido} destaque />
        {dizimo.anterior > 0 && <Linha rotulo="Não pago nos meses anteriores" valor={dizimo.anterior} />}
        <Linha rotulo="Pago" valor={dizimo.pago} />
        {oferta > 0 && <Linha rotulo="Oferta (acima do devido)" valor={oferta} />}
        <Linha rotulo="Restante" valor={dizimo.restante} destaque />
      </dl>

      <section aria-labelledby="titulo-fracoes" className="space-y-2">
        <h3 id="titulo-fracoes" className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Frações pagas
        </h3>
        {dizimo.pagamentos.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma fração paga neste mês.</p>
        ) : (
          <ul className="divide-y divide-slate-900/10 text-sm dark:divide-white/10">
            {dizimo.pagamentos.map((fracao) => (
              <li key={fracao.transacaoId} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900 dark:text-slate-100">{formatarMoeda(fracao.valor)}</span>
                  <span className="block truncate text-slate-500 dark:text-slate-400">
                    {formatarDia(fracao.data)}
                    {fracao.conta && <> · {fracao.conta}</>}
                    {fracao.categoria && <> · {fracao.categoria}</>}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => aoDesfazer(fracao)}
                  className="shrink-0 rounded-md px-2 py-1 text-sm text-red-600 hover:bg-red-600/10 dark:text-red-400"
                >
                  Desfazer
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={aoPagar}
          data-foco-inicial
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Pagar fração
        </button>
        <button
          type="button"
          onClick={aoConfigurar}
          className="rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          Configurar
        </button>
      </div>
    </div>
  )
}

function Linha({ rotulo, valor, destaque = false }: { rotulo: string; valor: number; destaque?: boolean }) {
  const classe = destaque ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={classe}>{rotulo}</dt>
      <dd className={`shrink-0 ${classe}`}>{formatarMoeda(valor)}</dd>
    </div>
  )
}
