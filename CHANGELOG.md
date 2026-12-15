# Changelog

## [0.4.0](https://github.com/GiulioSousa/gefinx-frontend/compare/v0.3.0...v0.4.0) (2026-12-15)


### Funcionalidades

* **layout:** da profundidade ao vidro com campo, luz e niveis de elevacao ([13d14f0](https://github.com/GiulioSousa/gefinx-frontend/commit/13d14f0ba17d68ba91c0054524cec65901a54918))
* **painel:** resume o relatorio e os gastos por categoria ([63632f0](https://github.com/GiulioSousa/gefinx-frontend/commit/63632f0f238a79ee1c08d08cb2d0bdf8a78defb8))
* **planejamento:** poe o resumo ao lado da meta e os cartoes em duas colunas ([3463907](https://github.com/GiulioSousa/gefinx-frontend/commit/3463907d9dbf608607b40830e3d6f731926e2a5e))


### Desempenho

* **layout:** tira a luz presa a janela das telas de toque ([04b5df4](https://github.com/GiulioSousa/gefinx-frontend/commit/04b5df4a26d09e2145d57e8a0066ebfcde3a6631))
* **layout:** tira o desfoque dos cartoes e deixa so nas pecas flutuantes ([a8889c3](https://github.com/GiulioSousa/gefinx-frontend/commit/a8889c37d24103924758d422608cb628d61891b2))

## [0.3.0](https://github.com/GiulioSousa/gefinx-frontend/compare/v0.2.0...v0.3.0) (2026-12-04)

Etiquetas, dízimo e a sessão fora do `localStorage`. Cada despesa planejada aceita até três
etiquetas, e o filtro aceita várias. O dízimo do mês aparece abaixo do custo diário, com a barra do
quanto o saldo cobre, e pode ser pago em frações. O JWT fica só na memória da página: ao recarregar,
a sessão volta pelo cookie de renovação, e as requisições que chegam com o token vencido são
repetidas depois de uma única renovação. Em desenvolvimento, a API passa pelo proxy do Vite.
Requer o backend 0.3.0.

### Funcionalidades

* **auth:** guarda o jwt na memoria e renova a sessao pelo cookie ([4506272](https://github.com/GiulioSousa/gefinx-frontend/commit/45062722fadf8114f7efdff62b58257401542af1))
* **planejamento:** mostra o dizimo abaixo do custo diario com a barra do saldo ([9ec00ba](https://github.com/GiulioSousa/gefinx-frontend/commit/9ec00bad6ec9617abc9b041fdea637e049d523c3))
* **planejamento:** mostra o dizimo no plano e paga em fracoes ([929dbd6](https://github.com/GiulioSousa/gefinx-frontend/commit/929dbd6befb57bf0dd63485a8f9d1349ea1dd51f))
* **planejamento:** permite marcar ate tres etiquetas e filtrar por varias ([50ab2b7](https://github.com/GiulioSousa/gefinx-frontend/commit/50ab2b7061d5c3af4ca503b793edd9ba61c77e9a))

## [0.2.0](https://github.com/GiulioSousa/gefinx-frontend/compare/v0.1.0...v0.2.0) (2026-11-09)

Custo diário na meta, e uma meta que acompanha cada lançamento. O cartão da meta passa a mostrar só
a meta do dia e as receitas de hoje, sem barra de progresso; a barra fica só nas despesas
planejadas. Um cartão novo, Custo diário, mostra a média de cada categoria escolhida nos últimos 30
dias, pelos dias em que houve gasto nela, e abre a escolha das categorias. Requer o backend 0.2.0.

### Funcionalidades

* **api:** reconhece o custo diario e as receitas de hoje no planejamento ([659dc7e](https://github.com/GiulioSousa/gefinx-frontend/commit/659dc7edaebad1dce9d33d73f56ca0b68fa84713))
* **planejamento:** mostra a media de cada categoria do custo diario ([19bc6e3](https://github.com/GiulioSousa/gefinx-frontend/commit/19bc6e30cac1d3d531c78c7cc0f2c145feafaabc))
* **planejamento:** mostra o custo diario e so a meta e as receitas no cartao ([bfcdb73](https://github.com/GiulioSousa/gefinx-frontend/commit/bfcdb73b5508a108d6fd54c2814aa3810b839754))

## [0.1.0](https://github.com/GiulioSousa/gefinx-frontend/releases/tag/v0.1.0) (2026-11-09)

Primeira versão marcada do GeFinX. Reúne a interface construída até aqui em React 19 com Vite e
Tailwind: painel, transações, contas, planejamento e relatórios, com tema claro e escuro e
navegação adaptada ao celular.

### Funcionalidades

* **auth:** login por usuário e senha, troca de senha, saída de todos os dispositivos e aviso quando a sessão expira
* **painel:** saldo em destaque, contas em cartões, movimentação por mês ou pelos últimos dias e lançamento direto
* **transacoes:** formulário em modal com máscara de valor, transferência entre contas, filtros, paginação e seletor de período
* **contas:** saldo por conta, com renomear e excluir num menu ancorado
* **categorias:** cadastro com editar e excluir num menu ancorado
* **planejamento:** meta diária, pagamento pelo cartão, histórico com desfazer, recorrência, parcelamento, etiquetas e selo "vence hoje"
* **relatorios:** receitas, despesas e categorias mês a mês
* **layout:** tema claro e escuro, vidro líquido nos cartões, barra de abas no celular e confirmações em modal próprio
