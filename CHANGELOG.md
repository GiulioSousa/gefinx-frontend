# Changelog

## [0.4.0](https://github.com/GiulioSousa/gefinx-frontend/compare/v0.3.0...v0.4.0) (2026-12-23)


### Funcionalidades

* **layout:** da profundidade ao vidro com campo, luz e niveis de elevacao ([13d14f0](https://github.com/GiulioSousa/gefinx-frontend/commit/13d14f0ba17d68ba91c0054524cec65901a54918))
* **layout:** deixa a beirada clara num anel claro so ([e4b44e5](https://github.com/GiulioSousa/gefinx-frontend/commit/e4b44e5c93b2e379251d926b0f9b72712370afac))
* **layout:** espelha no tema claro a beirada de tres bordas ([06f2cfa](https://github.com/GiulioSousa/gefinx-frontend/commit/06f2cfaaddae3a4dc4323f82739d075d5e7f2be2))
* **layout:** inverte o reflexo da borda do cartao claro em sombra ([a39340c](https://github.com/GiulioSousa/gefinx-frontend/commit/a39340c129aade8788048c9f667037124c8e717d))
* **layout:** mantem o botao de adicionar verde nos dois temas ([39cd8c0](https://github.com/GiulioSousa/gefinx-frontend/commit/39cd8c02fc629035caa7cdccfd5766166db2d824))
* **layout:** nomeia o fundo da marca e o foco, e corrige dois contrastes ([b920186](https://github.com/GiulioSousa/gefinx-frontend/commit/b920186391a10a0c02f6768a1c6006934e7eea79))
* **layout:** poe os tres feixes no campo do tema claro ([247b0eb](https://github.com/GiulioSousa/gefinx-frontend/commit/247b0ebe21955d470b73730a3ff0f51d20ac11a7))
* **layout:** separa as cores de significado da cor da marca ([c69af83](https://github.com/GiulioSousa/gefinx-frontend/commit/c69af837fc9b1dbb9e964217aeb2dc6639d98cd5))
* **layout:** troca o tema claro para a paleta azul funda ([c28cfa8](https://github.com/GiulioSousa/gefinx-frontend/commit/c28cfa88110899fd2f3144ac356764c5785cfd25))
* **painel:** resume o relatorio e os gastos por categoria ([63632f0](https://github.com/GiulioSousa/gefinx-frontend/commit/63632f0f238a79ee1c08d08cb2d0bdf8a78defb8))
* **planejamento:** mostra o dizimo que veio dos meses anteriores ([240885c](https://github.com/GiulioSousa/gefinx-frontend/commit/240885c6504898c79a2856b189ecb2c6eed2c82f))
* **planejamento:** poe o resumo ao lado da meta e os cartoes em duas colunas ([3463907](https://github.com/GiulioSousa/gefinx-frontend/commit/3463907d9dbf608607b40830e3d6f731926e2a5e))
* **relatorios:** comeca a tabela no primeiro mes com lancamento ([ac1d380](https://github.com/GiulioSousa/gefinx-frontend/commit/ac1d380ab7b4099ed4ef4008fa3fc09b527a1de0))
* **relatorios:** comeca o grafico no primeiro mes com lancamento ([ef92eee](https://github.com/GiulioSousa/gefinx-frontend/commit/ef92eeea60ed2cbf06ec714528f9e4537d4162c0))
* **relatorios:** projeta o mes e abre as transacoes de cada categoria ([6c50a5e](https://github.com/GiulioSousa/gefinx-frontend/commit/6c50a5e6e741d50feab1d5cb8c0a996a15e2dbc4))
* **relatorios:** resume o periodo e compara cada mes com o anterior ([07fedb1](https://github.com/GiulioSousa/gefinx-frontend/commit/07fedb1cf33545e2ecc9b80e283a7b539c696a33))


### Correções

* **layout:** faz os feixes da borda repetirem, mantendo-os presos a janela ([cf84879](https://github.com/GiulioSousa/gefinx-frontend/commit/cf84879765945f36a037fb7f61541de78d4c10f1))
* **layout:** iguala o fio do vidro entre navegadores e baixa a opacidade ([c13aa6b](https://github.com/GiulioSousa/gefinx-frontend/commit/c13aa6bcb1e9b52a30fa9086754146478bf26da7))
* **layout:** prende os feixes da borda escura ao cartao, e nao a janela ([efb505f](https://github.com/GiulioSousa/gefinx-frontend/commit/efb505fe0150a281e52f48048e8387d4390a5662))
* **planejamento:** limita o resumo do plano ao mes corrente ([78b2e5e](https://github.com/GiulioSousa/gefinx-frontend/commit/78b2e5ee31fd82e4a9159f8978ba4d7b60bbbc52))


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
