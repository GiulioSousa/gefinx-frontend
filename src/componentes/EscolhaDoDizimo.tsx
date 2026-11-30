import { useState, type FormEvent } from 'react'
import type { ConfiguracaoDoDizimo } from '../tipos'
import { extrairMensagemErro } from '../api/erros'

const CAMPO =
  'w-full rounded-md border border-slate-300 dark:border-slate-700 dark:bg-slate-800 px-3 py-2 text-sm dark:text-slate-100 focus:border-emerald-500 focus:outline-none'

interface EscolhaDoDizimoProps {
  configuracao: ConfiguracaoDoDizimo
  /** O dia que o servidor considera hoje: o mês dele é o início sugerido. */
  hoje: string
  /** `inicio` nulo desativa. As categorias vão inteiras, como a API espera. */
  aoSalvar: (inicio: string | null, categoriasDeduzidas: number[]) => Promise<void>
  aoCancelar: () => void
}

/**
 * Liga o dízimo, diz desde que mês ele vale e quais despesas descontam da base. A caixa
 * marcada diz "desconta" — como no custo diário, uma categoria nova não baixa o dízimo sem
 * ninguém marcá-la.
 *
 * É um rascunho, aplicado de uma vez no Salvar, como as outras escolhas do planejamento.
 */
export function EscolhaDoDizimo({ configuracao, hoje, aoSalvar, aoCancelar }: EscolhaDoDizimoProps) {
  const [ativo, setAtivo] = useState(configuracao.inicio !== null)
  const [inicio, setInicio] = useState(configuracao.inicio ?? hoje.slice(0, 7))
  const [deduzidas, setDeduzidas] = useState(
    () => new Set(configuracao.categorias.filter((categoria) => categoria.deduzida).map((categoria) => categoria.id)),
  )
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  function alternar(id: number) {
    setDeduzidas((atual) => {
      const nova = new Set(atual)
      if (nova.has(id)) {
        nova.delete(id)
      } else {
        nova.add(id)
      }
      return nova
    })
  }

  async function aoSubmeter(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    if (ativo && !inicio) {
      setErro('Escolha o mês de início')
      return
    }
    setSalvando(true)
    try {
      await aoSalvar(
        ativo ? inicio : null,
        configuracao.categorias.filter((categoria) => deduzidas.has(categoria.id)).map((categoria) => categoria.id),
      )
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível salvar o dízimo'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={aoSubmeter} className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        10% das receitas de cada mês, de todas as contas, menos as despesas marcadas abaixo. Vence no último dia do mês
        e entra no planejamento como uma despesa, que pode ser paga em frações. O saldo inicial de uma conta não conta
        como receita.
      </p>

      <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-900 dark:text-slate-100">
        <input
          type="checkbox"
          checked={ativo}
          onChange={() => setAtivo((atual) => !atual)}
          data-foco-inicial
          className="h-4 w-4 accent-emerald-600"
        />
        Calcular o dízimo
      </label>

      {ativo && (
        <>
          <div>
            <label htmlFor="inicio-do-dizimo" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              A partir de
            </label>
            <input
              id="inicio-do-dizimo"
              type="month"
              value={inicio}
              onChange={(evento) => setInicio(evento.target.value)}
              required
              className={CAMPO}
            />
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Despesas que descontam</legend>
            {configuracao.categorias.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Nenhuma categoria de despesa cadastrada. Crie as categorias em Transações.
              </p>
            ) : (
              <div className="space-y-1">
                {configuracao.categorias.map((categoria) => (
                  <label
                    key={categoria.id}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm text-slate-900 hover:bg-slate-900/5 dark:text-slate-100 dark:hover:bg-white/5"
                  >
                    <input
                      type="checkbox"
                      checked={deduzidas.has(categoria.id)}
                      onChange={() => alternar(categoria.id)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    {categoria.nome}
                  </label>
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              As frações pagas do dízimo nunca descontam, mesmo que a categoria delas esteja marcada.
            </p>
          </fieldset>
        </>
      )}

      {!ativo && configuracao.inicio !== null && (
        <p className="text-sm text-amber-700 dark:text-amber-300">
          O dízimo sai do planejamento. As frações já pagas continuam em Transações.
        </p>
      )}

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={salvando}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {salvando ? 'Salvando...' : 'Salvar'}
        </button>
        <button
          type="button"
          onClick={aoCancelar}
          className="rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}
