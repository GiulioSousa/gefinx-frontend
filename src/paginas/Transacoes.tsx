import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useConfirmacao } from '../contextos/ContextoConfirmacao'
import type { Categoria, Conta, FiltroTransacoes, Transacao } from '../tipos'
import { listarCategorias } from '../api/categoriasApi'
import { listarContas } from '../api/contasApi'
import * as transacoesApi from '../api/transacoesApi'
import type { DadosTransacao } from '../api/transacoesApi'
import { BotaoFlutuante } from '../componentes/BotaoFlutuante'
import { FiltroDeTransacoes } from '../componentes/FiltroDeTransacoes'
import { FormularioTransacao } from '../componentes/FormularioTransacao'
import { MenuFlutuante, OpcaoDoMenu } from '../componentes/MenuFlutuante'
import { Modal } from '../componentes/Modal'
import { SeletorDePeriodo } from '../componentes/SeletorDePeriodo'
import { ValorDaTransacao } from '../componentes/ValorDaTransacao'
import { descreverIntervalo, intervaloDoPeriodo, mesAtual, type Periodo } from '../componentes/periodo'
import { LINHA_TOCAVEL, VIDRO } from '../componentes/vidro'
import { ErroDeFormulario, extrairMensagemErro, foiCancelada } from '../api/erros'

/** O mesmo padrão da API. Cabe numa tela sem rolagem longa e sobra folga até o teto de 100. */
const TAMANHO_DA_PAGINA = 20

function formatarData(data: string): string {
  return new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR')
}

/** O recorte com que outra tela abre esta, no `state` da navegação. `mes` é `2026-10`. */
export interface RecorteDeTransacoes {
  mes: string
  tipo: 'RECEITA' | 'DESPESA'
  categoriaId: number
}

function periodoDoMes(mes: string): Periodo {
  const [ano, numero] = mes.split('-').map(Number)
  return { tipo: 'mes', ano, mes: numero - 1 }
}

export function Transacoes() {
  const recorte = useLocation().state as RecorteDeTransacoes | null
  const [transacoes, setTransacoes] = useState<Transacao[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [contas, setContas] = useState<Conta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const confirmar = useConfirmacao()
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [transacaoEmEdicao, setTransacaoEmEdicao] = useState<Transacao | undefined>(undefined)
  const [mostrarFiltro, setMostrarFiltro] = useState(false)
  const [menu, setMenu] = useState<{ transacao: Transacao; ancora: HTMLElement } | null>(null)

  const [pagina, setPagina] = useState(0)
  // A lista abre no mês corrente, como o painel. O período mora no mesmo filtro que os outros
  // recortes — o modal mostra as datas dele em "De" e "Até", e "Limpar filtros" o apaga junto.
  // `periodo` só lembra qual atalho produziu essas datas; fica nulo quando elas foram
  // escolhidas à mão, ou apagadas. Quem vem de uma categoria do relatório traz o mês, o tipo e
  // ela já escolhidos, e daí em diante são filtros como os outros.
  const [periodo, setPeriodo] = useState<Periodo | null>(() => (recorte ? periodoDoMes(recorte.mes) : mesAtual()))
  const [filtro, setFiltro] = useState<FiltroTransacoes>(() =>
    recorte
      ? { ...intervaloDoPeriodo(periodoDoMes(recorte.mes)), tipo: recorte.tipo, categoriaId: recorte.categoriaId }
      : intervaloDoPeriodo(mesAtual()),
  )
  const [totalItens, setTotalItens] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)

  /**
   * O `signal` não é detalhe: mudar dois filtros em seguida põe duas buscas no ar, e sem
   * cancelar a anterior é a resposta mais lenta que pinta a tela, não a mais recente. Isso
   * foi observado de verdade — a lista mostrava o recorte do filtro anterior enquanto a URL
   * pedida já era a certa, de modo que a tela discordava do que o usuário tinha acabado de
   * escolher, sem nenhum sinal de erro.
   */
  const carregarTransacoes = useCallback(async (signal?: AbortSignal) => {
    setCarregando(true)
    try {
      const resultado = await transacoesApi.listarTransacoes(
        pagina,
        TAMANHO_DA_PAGINA,
        filtro,
        signal,
      )
      setTransacoes(resultado.itens)
      setTotalItens(resultado.totalItens)
      setTotalPaginas(resultado.totalPaginas)

      // Excluir o último item de uma página deixaria a tela vazia com o histórico cheio,
      // parecendo que os lançamentos sumiram. Recuar uma página devolve o usuário ao lugar
      // onde ainda há o que ver.
      if (resultado.itens.length === 0 && pagina > 0) {
        setPagina(pagina - 1)
      }
    } catch (excecao) {
      // Cancelada é o caminho normal de quem trocou de filtro: quem a substituiu vai
      // desligar o "Carregando" quando chegar, e um aviso aqui seria erro inventado.
      if (foiCancelada(excecao)) {
        return
      }
      setErro(extrairMensagemErro(excecao, 'Não foi possível carregar as transações'))
    } finally {
      if (!signal?.aborted) {
        setCarregando(false)
      }
    }
  }, [pagina, filtro])

  /** Categorias e contas não mudam com a página nem com o filtro: são buscadas uma vez. */
  useEffect(() => {
    async function carregarReferencias() {
      try {
        const [categoriasObtidas, contasObtidas] = await Promise.all([
          listarCategorias(),
          listarContas(),
        ])
        setCategorias(categoriasObtidas)
        setContas(contasObtidas)
      } catch (excecao) {
        setErro(extrairMensagemErro(excecao, 'Não foi possível carregar categorias e contas'))
      }
    }
    carregarReferencias()
  }, [])

  // Recarrega quando a página ou o filtro mudam — que são exatamente as duas coisas que
  // alteram o recorte pedido ao servidor, e as mesmas que definem esta função. A limpeza
  // aborta a busca anterior, para que só a do recorte atual chegue à tela.
  useEffect(() => {
    const controlador = new AbortController()
    carregarTransacoes(controlador.signal)
    return () => controlador.abort()
  }, [carregarTransacoes])

  /**
   * Toda mudança de filtro volta para a primeira página. Sem isso, quem estivesse na página
   * 4 e filtrasse por um recorte de duas páginas cairia num vazio, e concluiria que o filtro
   * não encontrou nada.
   */
  function aplicarFiltro(novoFiltro: FiltroTransacoes) {
    // Datas mexidas no modal deixam de ser o mês ou os últimos dias que o seletor dizia.
    // Mantê-lo aceso ali descreveria um recorte que não é mais o da lista.
    if (novoFiltro.dataInicio !== filtro.dataInicio || novoFiltro.dataFim !== filtro.dataFim) {
      setPeriodo(null)
    }
    setFiltro(novoFiltro)
    setPagina(0)
    setMostrarFiltro(false)
  }

  /** Troca só as datas: tipo, conta e categoria escolhidos no modal continuam valendo. */
  function escolherPeriodo(novo: Periodo) {
    setPeriodo(novo)
    setFiltro((atual) => ({ ...atual, ...intervaloDoPeriodo(novo) }))
    setPagina(0)
  }

  function fecharFormulario() {
    setMostrarFormulario(false)
    setTransacaoEmEdicao(undefined)
  }

  function abrirNovoFormulario() {
    setTransacaoEmEdicao(undefined)
    setMostrarFormulario(true)
  }

  function abrirEdicao(transacao: Transacao) {
    setTransacaoEmEdicao(transacao)
    setMostrarFormulario(true)
  }

  // Tocar de novo na transação que abriu o menu o fecha; tocar em outra o leva para ela.
  function alternarMenu(transacao: Transacao, ancora: HTMLElement) {
    setMenu((atual) => (atual?.transacao.id === transacao.id ? null : { transacao, ancora }))
  }

  async function salvar(dados: DadosTransacao) {
    try {
      if (transacaoEmEdicao) {
        await transacoesApi.atualizarTransacao(transacaoEmEdicao.id, dados)
      } else {
        await transacoesApi.criarTransacao(dados)
      }
      fecharFormulario()
      // O aviso descrevia uma falha anterior que o salvamento acabou de tornar passado.
      // Deixá-lo na tela faz a interface afirmar algo que já não é verdade.
      setErro('')
      await carregarTransacoes()
    } catch (excecao) {
      // Ver Categorias.tsx: a conversão para Error descartava o mapa por campo.
      throw ErroDeFormulario.de(excecao, 'Não foi possível salvar a transação')
    }
  }

  async function excluir(id: number) {
    if (!(await confirmar({ titulo: 'Excluir transação', mensagem: 'Excluir esta transação? Isso não pode ser desfeito.', confirmar: 'Excluir', perigosa: true }))) {
      return
    }
    try {
      await transacoesApi.excluirTransacao(id)
      setErro('')
      await carregarTransacoes()
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível excluir a transação'))
    }
  }

  // O número sobre o funil conta só o que está escondido no modal. As datas ficam de fora
  // porque estão sempre à vista no seletor, abaixo do título; contá-las deixaria o aviso aceso
  // desde a abertura da tela, e ele deixaria de avisar alguma coisa.
  const { tipo, contaId, categoriaId } = filtro
  const quantidadeDeFiltros = [tipo, contaId, categoriaId].filter((valor) => valor !== undefined).length
  const temFiltro = quantidadeDeFiltros > 0
  const temPeriodo = filtro.dataInicio !== undefined || filtro.dataFim !== undefined
  const primeiroDaPagina = totalItens === 0 ? 0 : pagina * TAMANHO_DA_PAGINA + 1
  const ultimoDaPagina = pagina * TAMANHO_DA_PAGINA + transacoes.length
  const rotuloDoFiltro = temFiltro
    ? `Filtrar transações (${quantidadeDeFiltros} ${quantidadeDeFiltros === 1 ? 'filtro ativo' : 'filtros ativos'})`
    : 'Filtrar transações'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Transações</h1>

        <div className="flex items-center gap-1">
          {/* As categorias moram aqui, e não numa aba: são o cadastro de que as transações
              dependem, visitado de vez em quando. Com o nome escrito, como o botão Contas do
              Planejamento — só o ícone de etiqueta não diria para onde leva. */}
          <Link
            to="/transacoes/categorias"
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
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            Categorias
          </Link>

          {/*
            Com os filtros escondidos num modal, a lista filtrada pareceria a lista inteira. O
            número sobre o ícone é o que avisa que há um recorte — e quantos. Fundo verde 700,
            e não 600: branco sobre o 600 fica abaixo de AA (ver PALETA.md).
          */}
          <button
            type="button"
            onClick={() => setMostrarFiltro(true)}
            title={rotuloDoFiltro}
            aria-label={rotuloDoFiltro}
            className={`relative rounded-md p-2 ${
              temFiltro
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            } hover:bg-slate-100 dark:hover:bg-slate-800`}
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
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            {temFiltro && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-700 px-1 text-[11px] leading-none font-semibold text-white"
              >
                {quantidadeDeFiltros}
              </span>
            )}
          </button>
        </div>
      </div>

      <SeletorDePeriodo
        periodo={periodo}
        aoMudar={escolherPeriodo}
        descricaoForaDosAtalhos={descreverIntervalo(filtro.dataInicio, filtro.dataFim)}
      />

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      {carregando ? (
        <p className="text-slate-500 dark:text-slate-400">Carregando...</p>
      ) : transacoes.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {temFiltro
            ? 'Nenhuma transação encontrada para esses filtros.'
            : temPeriodo
              ? 'Nenhuma transação neste período.'
              : 'Nenhuma transação cadastrada ainda.'}
        </p>
      ) : (
        <div className={`rounded-lg ${VIDRO}`}>
          {/*
            Cartões abaixo de `sm`, tabela a partir dali. Não é preferência estética: a
            tabela pede 606px e um celular de 375px oferece 343, então Data, Valor e Ações
            ficavam fora da área visível — e o `overflow-hidden` que arredondava os cantos
            impedia rolar até elas. O valor do lançamento, que é o dado principal aqui,
            simplesmente não aparecia, e não havia como editar nem excluir pelo celular.

            Editar e Excluir não ficam à vista em nenhuma das duas: tocar na transação abre o
            menu com eles, ancorado nela.
          */}
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 sm:hidden">
            {transacoes.map((transacao) => (
              <li key={transacao.id}>
                {/* O cartão inteiro é o botão, e por isso só leva `span`: parágrafo e `div`
                    não cabem dentro de um botão. */}
                <button
                  type="button"
                  onClick={(evento) => alternarMenu(transacao, evento.currentTarget)}
                  aria-haspopup="true"
                  aria-expanded={menu?.transacao.id === transacao.id}
                  className={`${LINHA_TOCAVEL} block w-full p-4 text-left`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{transacao.descricao}</span>
                    <ValorDaTransacao
                      tipo={transacao.tipo}
                      valor={transacao.valor}
                      className="shrink-0 text-right"
                    />
                  </span>

                  <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
                    {transacao.nomeCategoria ?? '—'} ·{' '}
                    {transacao.nomeContaDestino
                      ? `${transacao.nomeConta} → ${transacao.nomeContaDestino}`
                      : transacao.nomeConta}
                  </span>

                  <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
                    {formatarData(transacao.dataTransacao)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <table className="hidden w-full text-left text-sm sm:table">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="rounded-tl-lg px-4 py-2 font-medium">Descrição</th>
                <th className="px-4 py-2 font-medium">Categoria</th>
                <th className="px-4 py-2 font-medium">Conta</th>
                <th className="px-4 py-2 font-medium">Data</th>
                <th className="rounded-tr-lg px-4 py-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transacoes.map((transacao) => (
                // Ver Contas.tsx: a linha abre o menu, e a descrição é o botão que o teclado
                // e o leitor de tela alcançam.
                <tr
                  key={transacao.id}
                  onClick={(evento) => alternarMenu(transacao, evento.currentTarget)}
                  data-aberta={menu?.transacao.id === transacao.id ? '' : undefined}
                  className={LINHA_TOCAVEL}
                >
                  <td className="px-4 py-2 text-slate-900 dark:text-slate-100">
                    <button
                      type="button"
                      aria-haspopup="true"
                      aria-expanded={menu?.transacao.id === transacao.id}
                      className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                    >
                      {transacao.descricao}
                    </button>
                  </td>
                  <td className="px-4 py-2 text-slate-500 dark:text-slate-400">{transacao.nomeCategoria ?? '—'}</td>
                  <td className="px-4 py-2 text-slate-500 dark:text-slate-400">
                    {transacao.nomeContaDestino
                      ? `${transacao.nomeConta} → ${transacao.nomeContaDestino}`
                      : transacao.nomeConta}
                  </td>
                  <td className="px-4 py-2 text-slate-500 dark:text-slate-400">{formatarData(transacao.dataTransacao)}</td>
                  <td className="px-4 py-2 text-right">
                    <ValorDaTransacao tipo={transacao.tipo} valor={transacao.valor} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {primeiroDaPagina}–{ultimoDaPagina} de {totalItens}
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setPagina(pagina - 1)}
                disabled={pagina === 0}
                className="rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {pagina + 1} de {totalPaginas}
              </span>
              <button
                onClick={() => setPagina(pagina + 1)}
                disabled={pagina + 1 >= totalPaginas}
                className="rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sempre na página, mesmo com o modal aberto: é para ele que o foco volta ao fechar. */}
      <BotaoFlutuante rotulo="Nova transação" onClick={abrirNovoFormulario} />

      {menu && (
        <MenuFlutuante
          rotulo={`Ações da transação ${menu.transacao.descricao}`}
          ancora={menu.ancora}
          aoFechar={() => setMenu(null)}
        >
          <OpcaoDoMenu
            aoEscolher={() => {
              setMenu(null)
              abrirEdicao(menu.transacao)
            }}
          >
            Editar
          </OpcaoDoMenu>
          <OpcaoDoMenu
            perigosa
            aoEscolher={() => {
              setMenu(null)
              excluir(menu.transacao.id)
            }}
          >
            Excluir
          </OpcaoDoMenu>
        </MenuFlutuante>
      )}

      {mostrarFormulario && (
        <Modal
          titulo={transacaoEmEdicao ? 'Editar transação' : 'Nova transação'}
          aoFechar={fecharFormulario}
          fecharAoTocarFora={false}
        >
          <FormularioTransacao
            categorias={categorias}
            contas={contas}
            transacaoInicial={transacaoEmEdicao}
            aoSalvar={salvar}
            aoCancelar={fecharFormulario}
          />
        </Modal>
      )}

      {mostrarFiltro && (
        <Modal titulo="Filtrar transações" aoFechar={() => setMostrarFiltro(false)}>
          <FiltroDeTransacoes
            filtro={filtro}
            contas={contas}
            categorias={categorias}
            aoAplicar={aplicarFiltro}
            aoCancelar={() => setMostrarFiltro(false)}
          />
        </Modal>
      )}
    </div>
  )
}
