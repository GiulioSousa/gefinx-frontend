export type TipoTransacao = 'RECEITA' | 'DESPESA' | 'TRANSFERENCIA'

/** Categoria nunca é TRANSFERENCIA: esse tipo pertence só à transação. */
export type TipoCategoria = 'RECEITA' | 'DESPESA'

export interface Categoria {
  id: number
  nome: string
  tipo: TipoCategoria
}

export interface Conta {
  id: number
  nome: string
  saldo: number
}

export interface Transacao {
  id: number
  descricao: string
  valor: number
  tipo: TipoTransacao
  dataTransacao: string
  categoriaId: number | null
  nomeCategoria: string | null
  contaId: number
  nomeConta: string
  contaDestinoId: number | null
  nomeContaDestino: string | null
}

export interface Saldo {
  totalReceitas: number
  totalDespesas: number
  totalTransferencias: number
  saldo: number
}

export interface ErroApi {
  status: number
  mensagem: string
  erros: Record<string, string>
}

/** O envelope de uma listagem paginada, como a API o devolve. */
export interface Pagina<T> {
  itens: T[]
  pagina: number
  tamanho: number
  totalItens: number
  totalPaginas: number
}

/**
 * Os recortes da listagem de transações. Todo campo é opcional, e ausente significa
 * "não filtra por isso"; os preenchidos se somam.
 *
 * As datas são inclusivas nas duas pontas, no formato ISO que a API espera.
 */
export interface FiltroTransacoes {
  dataInicio?: string
  dataFim?: string
  tipo?: TipoTransacao
  contaId?: number
  categoriaId?: number
}

/**
 * Os recortes do saldo, com o mesmo contrato das datas da listagem. Sem nenhum, o saldo de
 * sempre; com período, os totais e o `saldo` descrevem só o que aconteceu nele — o `saldo`
 * passa a ser o resultado do período, e não o acumulado até a data.
 */
export interface FiltroSaldo {
  contaId?: number
  dataInicio?: string
  dataFim?: string
}

/**
 * De quanto em quanto tempo a despesa volta. Paga, a que se repete põe a próxima no plano, com o
 * mesmo valor e o prazo uma semana ou um mês adiante.
 */
export type Recorrencia = 'SEMANAL' | 'MENSAL'

/**
 * As cores que uma etiqueta pode ter: nomes, e não códigos de cor. O tom de cada uma, nos dois
 * temas, fica em `componentes/etiquetas.tsx`.
 */
export type CorDaEtiqueta =
  | 'ROXO'
  | 'INDIGO'
  | 'AZUL'
  | 'CIANO'
  | 'VERDE'
  | 'AMBAR'
  | 'LARANJA'
  | 'VERMELHO'
  | 'ROSA'
  | 'CINZA'

/**
 * Uma marca de despesa planejada — de que cartão é a compra, ou um agrupamento. Só visual, até
 * três por despesa. `despesas` é quantas ela marca, pendentes e pagas: as que a perdem se ela
 * for excluída.
 */
export interface Etiqueta {
  id: number
  nome: string
  cor: CorDaEtiqueta
  despesas: number
}

/** Um pagamento que ainda vai acontecer. Não é transação, e não mexe no saldo. */
export interface DespesaPlanejada {
  id: number
  descricao: string
  valor: number
  prazo: string
  /** Nula na despesa que não se repete. */
  recorrencia: Recorrencia | null
  /** "2 de 6": o número desta ocorrência e o total; a série para na última. Nulos se não é parcelada. */
  parcela: number | null
  totalDeParcelas: number | null
  /** Até três, sem repetição; vazia na despesa sem etiqueta. */
  etiquetaIds: number[]
}

/**
 * - `VENCE_HOJE`: o prazo é hoje, esteja ela coberta ou não.
 * - `COBERTA`: o saldo de agora paga esta despesa e todas as que vencem antes dela.
 * - `EM_ANDAMENTO`: falta dinheiro, e há dias de trabalho até o prazo.
 * - `SEM_DIAS_DE_TRABALHO`: falta dinheiro e não sobra dia de trabalho antes do prazo, que
 *   ainda não chegou — hoje é domingo e ela vence na segunda, por exemplo.
 * - `ATRASADA`: o prazo passou e ela não foi paga, mesmo que o saldo já a cubra.
 *
 * `ATRASADA` e `VENCE_HOJE`, nessa ordem, ganham do resto: ter o dinheiro não paga a conta, e o
 * prazo de hoje ou de antes é o que pede ação. Quem decide é o servidor.
 */
export type SituacaoDaDespesa =
  | 'VENCE_HOJE'
  | 'COBERTA'
  | 'EM_ANDAMENTO'
  | 'SEM_DIAS_DE_TRABALHO'
  | 'ATRASADA'

/**
 * Uma despesa dentro do plano. As despesas disputam o mesmo saldo, por ordem de prazo:
 * `acumulado` é a soma desta com as que vencem antes, e `falta` é o que o saldo de agora não
 * cobre desse acumulado — por isso pode passar do valor da própria despesa.
 *
 * `porDia` é nulo quando não há dias por onde dividir: coberta, atrasada, vencendo hoje ou
 * sem dia de trabalho. Nas três últimas, o que falta entra inteiro na meta, como `pendente` do
 * plano, e o `porDia` das seguintes já o desconta.
 */
export interface CalculoDoPlano {
  valor: number
  acumulado: number
  falta: number
  diasDeTrabalho: number
  porDia: number | null
  situacao: SituacaoDaDespesa
}

export interface ItemDoPlanejamento extends DespesaPlanejada, CalculoDoPlano {
  dizimo: null
}

/**
 * O dízimo de um mês dentro do plano: disputa o saldo como uma despesa, com o restante como
 * `valor` e o último dia do mês como prazo. Não tem id — não é guardado, é calculado — e
 * `dizimo` é o mês, "2026-12", que liga o item ao detalhe em `Planejamento.dizimos`.
 */
export interface ItemDoDizimo extends CalculoDoPlano {
  id: null
  descricao: string
  prazo: string
  recorrencia: null
  parcela: null
  totalDeParcelas: null
  etiquetaIds: number[]
  dizimo: string
}

/** Uma fração paga do dízimo: uma transação de despesa, que excluir desfaz. */
export interface FracaoDoDizimo {
  transacaoId: number
  valor: number
  data: string
  conta: string | null
  categoria: string | null
}

/**
 * Um mês de dízimo: `receitas − deducoes = base`, e 10% dela é o `devido`. `anterior` é o que os
 * meses passados deixaram de pagar, que passa para o mês seguinte. `restante` é o devido mais o
 * anterior, menos o `pago`, e não fica negativo: o que passa disso é oferta.
 */
export interface DizimoDoMes {
  mes: string
  descricao: string
  prazo: string
  receitas: number
  deducoes: number
  base: number
  devido: number
  anterior: number
  pago: number
  restante: number
  pagamentos: FracaoDoDizimo[]
}

/**
 * Um mês do histórico do dízimo. `levado` é o que um mês fechado deixou de pagar e passou ao
 * seguinte; `restante` só existe no mês de hoje. `oferta` é o que se pagou além do que se devia.
 */
export interface DizimoDoHistorico {
  mes: string
  base: number
  devido: number
  anterior: number
  pago: number
  restante: number
  levado: number
  oferta: number
}

/**
 * Com quanto o mês deve terminar. `semNovasReceitas` é `saldoAtual + agendado − planejadas −
 * dizimo − gastoDoDiaADia`; `comAMeta` soma a ela o `ganho` e tira o `dizimoDoGanho`. O ganho é o
 * `pendente` uma vez, mais `metaPorDia` em cada um dos `diasDeTrabalho` que faltam.
 */
export interface ProjecaoDoMes {
  fim: string
  saldoAtual: number
  agendado: number
  planejadas: number
  dizimo: number
  gastoDoDiaADia: number
  diasDeGasto: number
  semNovasReceitas: number
  diasDeTrabalho: number
  metaPorDia: number
  pendente: number
  ganho: number
  dizimoDoGanho: number
  comAMeta: number
}

/** `vencidas` são as que passaram do prazo e ainda não foram pagas; `diasDeAtraso` é a soma, não a média. */
export interface ContagemDePontualidade {
  noPrazo: number
  comAtraso: number
  vencidas: number
  diasDeAtraso: number
}

/** `etiquetaId` nulo é o grupo das sem etiqueta. Uma despesa com duas etiquetas conta nas duas. */
export interface Pontualidade {
  total: ContagemDePontualidade
  etiquetas: { etiquetaId: number | null; contagem: ContagemDePontualidade }[]
}

/** A configuração: `inicio` ("2026-12") nulo quando não está ativo, e as categorias que descontam. */
export interface ConfiguracaoDoDizimo {
  inicio: string | null
  categorias: { id: number; nome: string; deduzida: boolean }[]
}

/** O que se gastou numa categoria nos 30 dias, em quantos dias distintos, e a média por esses dias. */
export interface MediaDaCategoria {
  categoriaId: number
  total: number
  diasComGasto: number
  porDia: number
}

/**
 * O gasto do dia a dia que a meta cobre, olhando os 30 dias até ontem (`inicio` a `fim`): cada
 * categoria escolhida dividida pelos dias em que houve gasto nela, e `porDia` a soma dessas
 * médias. `categorias` vem da maior média para a menor. Não é despesa planejada: não tem prazo
 * nem pagamento, porque o gasto de verdade já é lançado.
 */
export interface CustoDiario {
  inicio: string
  fim: string
  total: number
  porDia: number
  categorias: MediaDaCategoria[]
}

/**
 * O plano do dia, calculado pelo servidor. `hoje` é o dia que ele considerou, no fuso
 * configurado. A meta acompanha cada lançamento: é quanto ainda falta ganhar por dia, contando
 * o resto de hoje, e já inclui o custo diário. `receitasDeHoje` é a soma das receitas do dia,
 * sem descontar despesas.
 *
 * `pendente` é a parte da meta que não se divide por dias: o que falta das despesas atrasadas
 * ou sem dia de trabalho até o prazo. Fica somado à meta enquanto elas não forem pagas.
 *
 * `custoDiario` é nulo quando nenhuma categoria foi escolhida.
 *
 * `folgaDeHoje` é o motivo de hoje não contar como dia de trabalho — "Domingo", o nome do
 * feriado, a descrição do período —, e nulo quando conta.
 *
 * `itens` mistura despesas e o dízimo do mês, quando tem restante, na ordem do prazo: `dizimo`
 * nulo é despesa.
 */
export interface Planejamento {
  hoje: string
  saldoAtual: number
  receitasDeHoje: number
  metaDiaria: number
  pendente: number
  custoDiario: CustoDiario | null
  prazoDecisivo: string | null
  folgaDeHoje: string | null
  itens: (ItemDoPlanejamento | ItemDoDizimo)[]
  /**
   * O mês de hoje, quitado ou não. Os anteriores não vêm: o que deixaram de pagar já está no
   * `anterior` dele. Vazio sem o dízimo ativo.
   */
  dizimos: DizimoDoMes[]
}

/** Uma categoria de despesa, e se o gasto dela entra no custo diário da meta. */
export interface CategoriaDoPlanejamento {
  id: number
  nome: string
  entraNoCustoDiario: boolean
}

/**
 * Uma despesa do histórico: o que se planejou e o que de fato se pagou, que costumam
 * divergir. Os campos do pagamento só vêm nulos se a transação foi excluída enquanto a página
 * era montada — e excluí-la devolve a despesa ao plano, de onde ela reaparece.
 *
 * `pagaComAtraso` é pagar depois do prazo; no dia do prazo ainda não é atraso.
 */
export interface DespesaPaga {
  id: number
  descricao: string
  valorPlanejado: number
  prazo: string
  transacaoId: number
  valorPago: number | null
  dataPagamento: string | null
  conta: string | null
  categoria: string | null
  pagaComAtraso: boolean
  recorrencia: Recorrencia | null
  parcela: number | null
  totalDeParcelas: number | null
  etiquetaIds: number[]
}

/**
 * O que houve com a próxima ocorrência ao desfazer um pagamento: não havia (`NENHUMA`), saiu do
 * plano por estar como nasceu (`REMOVIDA`), ou ficou por já ter sido editada (`MANTIDA`).
 */
export type DesfechoDaProxima = 'NENHUMA' | 'REMOVIDA' | 'MANTIDA' | 'MANTIDA_NO_PERIODO'

/** Um feriado nacional do ano. `ignorado` é o dia em que se decidiu trabalhar: ele volta a contar. */
export interface FeriadoDoAno {
  data: string
  nome: string
  ignorado: boolean
}

/** Feriado local, folga, férias. Um dia só tem `inicio` e `fim` iguais; os dois contam. */
export interface PeriodoSemTrabalho {
  id: number
  inicio: string
  fim: string
  descricao: string | null
}

/** Os feriados do ano, e os períodos que tocam o ano, inclusive os que o atravessam. */
export interface CalendarioDoAno {
  ano: number
  feriados: FeriadoDoAno[]
  periodos: PeriodoSemTrabalho[]
}

export interface ContaDoPlanejamento {
  id: number
  nome: string
  entraNoPlanejamento: boolean
}

/**
 * Um mês do relatório. `mes` vem como `2026-10`. Transferências não entram: dinheiro que só
 * troca de conta não é receita nem despesa. `saldoAoFim` é o consolidado no último dia do mês.
 */
export interface MesDoRelatorio {
  mes: string
  receitas: number
  despesas: number
  resultado: number
  saldoAoFim: number
}

/**
 * `mediaAnterior` é a média da categoria nos 3 meses antes do mês pedido, dividida só pelos
 * `mesesNaMedia` em que houve algum lançamento — quem começou há pouco não tem a média diluída.
 * Nula quando nenhum desses meses teve movimento.
 */
export interface TotalDaCategoria {
  categoriaId: number
  nome: string
  total: number
  mediaAnterior: number | null
  mesesNaMedia: number
}
