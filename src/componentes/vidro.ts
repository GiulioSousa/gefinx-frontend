/*
  O vidro da interface em três níveis de elevação, e não um material só. Profundidade é
  hierarquia: o que está no fundo, o que é cartão e o que flutua por cima de tudo. Até aqui a
  linha de tabela, o cartão do saldo e a barra de abas usavam o mesmo material, e por isso
  nenhum deles dizia em que altura estava.

  Em cada nível, de fora para dentro: o fio branco de 0,5px, que delimita a peça; a sombra de
  contato, curta e fechada, que a encosta na página; a sombra ambiente, larga e aberta, que a
  levanta; o desfoque com saturação do que passa por trás; e a luz incidindo sobre a peça — o aro
  com espessura, que refrata a borda, o bisel, que lhe dá parede, e o reflexo especular em 45
  graus. Tudo isso vem da classe `vidro-luz` do `index.css`, onde a fonte de luz está descrita; a
  borda de 1px saiu, porque o aro faz o trabalho dela com espessura e direção.

  Escala e elevação são eixos separados, e por isso há classe para cada um: a força da luz vem do
  tamanho da peça — uma pílula de 40px recebe a diagonal inteira do aro, um cartão de 700px só as
  quinas —, e a sombra vem de onde a peça está. A barra de abas junta as duas pontas: luz de peça
  miúda, sombra de flutuante.

  É só o material. Forma e espaçamento ficam com quem usa, e o reflexo herda o arredondamento
  de quem o carrega, para servir tanto à pílula da barra quanto ao cartão. O `isolate` faz de
  cada peça um contexto de empilhamento próprio, e é isso que deixa o `-z-10` pôr o reflexo
  entre o fundo e o conteúdo: sem ele, o gradiente branco pintaria por cima do texto.

  Quem pede ao sistema menos transparência recebe o fundo opaco — nos dois temas, o que antes
  só acontecia no claro.

  **O desfoque (`backdrop-filter`) só vai no que flutua sobre conteúdo**: a barra de abas, o
  modal e o menu. O cartão, a pílula e o cabeçalho ficam sem ele, porque atrás deles só passa o
  campo da página, um gradiente liso que desfocado continua igual. E o desfoque é, de longe, o
  efeito mais caro da interface: medido num celular emulado, compor um quadro da rolagem levava
  31 a 34 ms com ele nos cartões, e 2 ms sem — para 60 quadros por segundo, o teto é 16,7 ms. O
  custo cresce com a área desfocada, e os cartões cobrem quase a tela inteira. O fixed do
  reflexo, o ruído, as sombras e o aro, medidos um a um, custavam pouco.
*/

/*
  Nível 0 — superfície. O que afunda em vez de levantar: cabeçalho de tabela, trilho de barra,
  campo de formulário. Sem desfoque e sem sombra, porque não está acima de nada.
*/
export const SUPERFICIE = 'bg-slate-900/[0.03] dark:bg-white/[0.03]'

/*
  Nível 1 — o cartão, o material mais comum da interface.

  O fundo escuro era `slate-900/10` sobre uma página `slate-950`: medido no canvas, o cartão
  ficava um ponto por canal acima do fundo, razão de 1.01, e toda a separação vinha da borda e
  da sombra. Com `white/[0.06]` sobre o campo, a razão vai a 1.08 — ainda discreta, mas visível.

  Sem desfoque: ver o começo deste arquivo.
*/
export const VIDRO = [
  'vidro-luz',
  'bg-vidro/78 dark:bg-vidro/[0.06]',
  '[@media(prefers-reduced-transparency:reduce)]:bg-vidro/95 dark:[@media(prefers-reduced-transparency:reduce)]:bg-slate-900',
].join(' ')

/*
  Nível 2 — o que flutua: a barra de abas, o modal, o menu de uma linha e o botão flutuante.
  Aqui o desfoque pesado se paga, porque só há uma dessas peças na tela de cada vez e ela
  realmente tem conteúdo passando por baixo. É o único nível que o leva, com a barra de abas.
*/
export const VIDRO_FLUTUANTE = [
  'vidro-luz vidro-luz-forte',
  'bg-vidro/86 dark:bg-vidro/[0.09] backdrop-blur-xl backdrop-saturate-200',
  '[@media(prefers-reduced-transparency:reduce)]:bg-vidro/95 dark:[@media(prefers-reduced-transparency:reduce)]:bg-slate-900',
].join(' ')

/**
 * O vidro das peças miúdas: a pílula do período, a bolha da aba ativa, o que tem uns 40px de
 * altura. Mesma luz do cartão, em escala — ver `.vidro-luz-miudo` no `index.css`.
 */
export const VIDRO_MIUDO = [
  'vidro-luz vidro-luz-miudo',
  'bg-vidro/78 dark:bg-vidro/[0.06]',
  '[@media(prefers-reduced-transparency:reduce)]:bg-vidro/95 dark:[@media(prefers-reduced-transparency:reduce)]:bg-slate-900',
].join(' ')

/*
  A bolha que marca a opção ativa sobre o vidro: a aba da barra do celular e o período
  escolhido no seletor. Só o material, como o VIDRO — tamanho e forma ficam com quem usa.
  Mora aqui, e não em cada lugar, porque os contrastes da PALETA.md foram medidos com ela, e
  uma cópia que mudasse sozinha invalidaria a medição sem ninguém notar.
*/
export const BOLHA = ['vidro-luz vidro-luz-miudo', 'bg-vidro/78 dark:bg-vidro/15'].join(' ')

/**
 * A barra de abas do celular: miúda como a pílula, solta como o modal — ver
 * `.vidro-luz-miudo-solto` no `index.css`.
 */
export const BARRA_DE_ABAS = [
  'vidro-luz vidro-luz-miudo vidro-luz-miudo-solto',
  'bg-vidro/86 dark:bg-vidro/[0.09] backdrop-blur-xl backdrop-saturate-200',
  '[@media(prefers-reduced-transparency:reduce)]:bg-vidro/95 dark:[@media(prefers-reduced-transparency:reduce)]:bg-slate-900',
].join(' ')

/**
 * A barra que atravessa a janela: cabeçalho. Mostra uma beirada só, a de baixo, e é lá que vai
 * a dupla de linhas do cartão — ver `.vidro-barra` no `index.css`. Sem desfoque: ela rola com a
 * página, e nada passa por baixo dela.
 */
export const BARRA = [
  'vidro-barra',
  'bg-vidro/70 dark:bg-vidro/[0.04]',
  '[@media(prefers-reduced-transparency:reduce)]:bg-vidro/95 dark:[@media(prefers-reduced-transparency:reduce)]:bg-slate-900',
].join(' ')

/*
  Uma linha de lista que abre um menu ao toque — transação, conta, categoria. Sem os botões
  de Editar e Excluir à vista, é o realce que diz que a linha responde: ao passar o mouse, e
  enquanto o menu dela está aberto, para que se saiba de qual linha ele é. Escurece com alfa,
  e não com uma cor cheia, para não apagar o vidro por baixo.

  O estado aberto vem do `aria-expanded` quando a linha é um botão, e de um `data-aberta`
  quando é uma linha de tabela, que não pode ser botão.
*/
export const LINHA_TOCAVEL = [
  'cursor-pointer transition-colors',
  'hover:bg-slate-900/5 dark:hover:bg-white/5',
  'aria-expanded:bg-slate-900/5 dark:aria-expanded:bg-white/10',
  'data-aberta:bg-slate-900/5 dark:data-aberta:bg-white/10',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-500',
].join(' ')
