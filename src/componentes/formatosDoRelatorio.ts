/*
  Os formatos de mês, moeda e variação que a tela de Relatórios e os cartões dela dividem. Os
  meses chegam da API como `2026-10`, e são lidos no calendário de quem usa.
*/

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarMoeda(valor: number): string {
  return moeda.format(valor)
}

/** "+R$ 250,00": o sinal à vista, porque o resultado tanto sobra quanto falta. */
export function formatarComSinal(valor: number): string {
  return valor > 0 ? `+${formatarMoeda(valor)}` : formatarMoeda(valor)
}

export function porcentagem(valor: number): string {
  return `${Math.abs(Math.round(valor)).toLocaleString('pt-BR')}%`
}

export function dataDoMes(mes: string): Date {
  const [ano, numero] = mes.split('-').map(Number)
  return new Date(ano, numero - 1, 1)
}

export function mesCurto(mes: string): string {
  return dataDoMes(mes).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
}

export function mesPorExtenso(mes: string): string {
  return dataDoMes(mes).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

/** "out 2026": a coluna do mês na tabela, estreita para sobrar lugar aos valores no celular. */
export function mesDaTabela(mes: string): string {
  return `${mesCurto(mes)} ${dataDoMes(mes).getFullYear()}`
}

/** Só a primeira letra: o `capitalize` do CSS faria "Outubro De 2026". */
export function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export const POSITIVO = 'text-emerald-700 dark:text-emerald-400'
export const NEGATIVO = 'text-red-600 dark:text-red-400'
export const NEUTRO = 'text-slate-500 dark:text-slate-400'
