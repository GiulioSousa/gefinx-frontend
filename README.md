# GeFinX — Frontend

Interface web do **GeFinX**, um gerenciador financeiro pessoal: o usuário cadastra receitas e
despesas classificadas por categoria e acompanha o saldo.

React 19 com Vite e Tailwind, consumindo a API REST que vive em repositório próprio,
[gefinx-backend](https://github.com/GiulioSousa/gefinx-backend). Os dois são independentes de
propósito — o objetivo de médio prazo do projeto é extrair alguns contextos do back-end como
serviços separados.

> Projeto pessoal, de estudo, sem uso comercial.

---

## Versões

Segue o [versionamento semântico](https://semver.org/lang/pt-BR/) e é independente da versão do
[backend](https://github.com/GiulioSousa/gefinx-backend). Uma versão nova só é publicada quando
há mudança de maior impacto, como na estrutura do código ou nas telas e fluxos principais; as
alterações menores se acumulam até lá. Esta seção mostra só as versões mais recentes e é
atualizada automaticamente a cada release.

<!-- versoes:inicio -->

Versão atual: **0.3.0**. Histórico completo no [CHANGELOG](CHANGELOG.md).

### 0.3.0 — 04/12/2026

Etiquetas, dízimo e a sessão fora do `localStorage`. Cada despesa planejada aceita até três
etiquetas, e o filtro aceita várias. O dízimo do mês aparece abaixo do custo diário, com a barra do
quanto o saldo cobre, e pode ser pago em frações. O JWT fica só na memória da página: ao recarregar,
a sessão volta pelo cookie de renovação, e as requisições que chegam com o token vencido são
repetidas depois de uma única renovação. Em desenvolvimento, a API passa pelo proxy do Vite.
Requer o backend 0.3.0.

**Funcionalidades**

- **auth:** guarda o jwt na memoria e renova a sessao pelo cookie
- **planejamento:** mostra o dizimo abaixo do custo diario com a barra do saldo
- **planejamento:** mostra o dizimo no plano e paga em fracoes
- **planejamento:** permite marcar ate tres etiquetas e filtrar por varias

### 0.2.0 — 09/11/2026

Custo diário na meta, e uma meta que acompanha cada lançamento. O cartão da meta passa a mostrar só
a meta do dia e as receitas de hoje, sem barra de progresso; a barra fica só nas despesas
planejadas. Um cartão novo, Custo diário, mostra a média de cada categoria escolhida nos últimos 30
dias, pelos dias em que houve gasto nela, e abre a escolha das categorias. Requer o backend 0.2.0.

**Funcionalidades**

- **api:** reconhece o custo diario e as receitas de hoje no planejamento
- **planejamento:** mostra a media de cada categoria do custo diario
- **planejamento:** mostra o custo diario e so a meta e as receitas no cartao

### 0.1.0 — 09/11/2026

Primeira versão marcada do GeFinX. Reúne a interface construída até aqui em React 19 com Vite e
Tailwind: painel, transações, contas, planejamento e relatórios, com tema claro e escuro e
navegação adaptada ao celular.

**Funcionalidades**

- **auth:** login por usuário e senha, troca de senha, saída de todos os dispositivos e aviso quando a sessão expira
- **painel:** saldo em destaque, contas em cartões, movimentação por mês ou pelos últimos dias e lançamento direto
- **transacoes:** formulário em modal com máscara de valor, transferência entre contas, filtros, paginação e seletor de período
- **contas:** saldo por conta, com renomear e excluir num menu ancorado
- **categorias:** cadastro com editar e excluir num menu ancorado
- **planejamento:** meta diária, pagamento pelo cartão, histórico com desfazer, recorrência, parcelamento, etiquetas e selo "vence hoje"
- **relatorios:** receitas, despesas e categorias mês a mês
- **layout:** tema claro e escuro, vidro líquido nos cartões, barra de abas no celular e confirmações em modal próprio

<!-- versoes:fim -->

---

## Requisitos

| | Versão usada |
|---|---|
| Node | 24.14.1 |
| npm | 11.12.1 |

E o back-end no ar em `http://localhost:8080` — sem ele, só as telas públicas carregam.

---

## Como rodar

```bash
npm install
cp .env.example .env.local
npm run dev
```

A aplicação sobe em `http://localhost:5173`. O cliente chama sempre `/api`, relativo, e o proxy
do Vite (`vite.config.ts`) repassa essas chamadas para o back-end, na 8080 por padrão ou no
endereço de `API_DESENVOLVIMENTO`, no `.env.local`.

A mesma origem é obrigatória, e não comodidade: a sessão se renova por um cookie `HttpOnly` e
`SameSite=Strict`, que o navegador só envia para a própria origem da página.

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com HMR |
| `npm run build` | Checagem de tipos (`tsc -b`) e build de produção |
| `npm run preview` | Serve o build gerado |
| `npm run lint` | Oxlint |
| `npm run auditoria` | `npm audit --audit-level=high` |

### Build de produção

O endereço da API é sempre **`/api`, relativo**: o proxy serve o `dist/` e a API sob o mesmo
domínio, e é isso que permite ao navegador enviar o cookie de renovação da sessão.

> **O build continua no servidor.** A antiga `VITE_API_URL` era embutida no bundle, e um build
> feito aqui levava `http://localhost:8080` para produção. Ela não existe mais, e a
> `API_DESENVOLVIMENTO` não tem o prefixo `VITE_`, então não vai para o bundle; o CI confere isso
> a cada push. O roteiro de deploy segue buildando no servidor.

As rotas são do React Router, então o servidor precisa devolver o `index.html` para qualquer
caminho (`try_files $uri $uri/ /index.html` no nginx). Sem isso, recarregar `/transacoes` dá 404.

---

## Stack

| Camada | Escolha |
|---|---|
| UI | React 19.2 |
| Build | Vite 8.2 |
| Linguagem | TypeScript 6.0 |
| Estilo | Tailwind CSS 4.3, via plugin `@tailwindcss/vite` |
| HTTP | axios 1.19 |
| Rotas | react-router-dom 7.18 |
| Lint | Oxlint |

Estilização é 100% Tailwind. O `index.css` importa o framework e acrescenta só o que o tema
escuro exige: o `@custom-variant` que prende o `dark:` a uma classe em vez da media query, e o
`color-scheme` de cada tema.

---

## Tema claro e escuro

O tema segue a preferência do sistema até o usuário discordar dela pelo botão do cabeçalho —
presente também no login, que fica fora do `Layout`. A partir da primeira troca,
a escolha vai para `localStorage` sob a chave `tema` e passa a vencer o sistema; enquanto não
houver escolha gravada, uma mudança do sistema no meio da sessão é acompanhada na hora.

Quem decide é o `ContextoTema`, que escreve a classe `dark` no `<html>`. Duas peças menos
óbvias sustentam isso:

- **Um script síncrono no `index.html`** aplica a classe antes da primeira pintura. Fazer isso
  num efeito do React deixaria a tela piscar branca a cada carregamento para quem usa o escuro —
  o app monta depois do primeiro quadro. É a mesma regra do contexto, repetida de propósito, e
  falha em silêncio se o `localStorage` estiver bloqueado.
- **`color-scheme` no `index.css`**, acompanhando a classe. Sem ele, a barra de rolagem, a lista
  aberta de um `<select>` e o calendário do `<input type="date">` continuam brancos por dentro
  da tela escura: nenhuma classe do Tailwind alcança esses controles do navegador.

Cada classe de cor tem uma irmã `dark:` no mesmo elemento — não há inversão automática. O
mapeamento completo, com hex e contrastes medidos, está em PALETA.md.

---

## Estrutura

```
src/
├── api/          # clienteApi (axios + interceptors), autenticacaoApi, categoriasApi,
│                 # transacoesApi, sessoesApi, erros
├── contextos/    # ContextoAutenticacao — sessão em localStorage;
│                 # ContextoTema — claro/escuro, com o sistema como padrão
├── componentes/  # Layout, RotaProtegida, BotaoDeTema, FormularioTransacao,
│                 # FormularioCategoria, ErroDeCampo
├── paginas/      # Login, Painel, Transacoes, Contas, Categorias
└── tipos/        # contratos compartilhados com a API
```

### Rotas

| Rota | Acesso |
|---|---|
| `/login` | pública |
| `/` (painel), `/transacoes`, `/categorias` | protegida por `RotaProtegida` |

Qualquer caminho desconhecido redireciona para `/`.

---

## Como a autenticação funciona

Não há tela de cadastro: sem verificação de e-mail, ela deixava qualquer um que abrisse o
endereço criar conta e usar o sistema. As contas nascem no banco, por quem opera — ver
`db/criar-usuario.sql` no repositório do back-end. O login pede **usuário e senha**, e nada mais.

O token JWT vem do back-end no login e é guardado em `localStorage`, junto com o nome de usuário.
Dois interceptors do axios, em `src/api/clienteApi.ts`, cuidam do resto:

- **Na requisição**: anexa `Authorization: Bearer <token>` quando há token guardado.
- **Na resposta**: ao ver um `401`, encerra a sessão e manda o usuário ao login com um aviso.
  As rotas `/auth/**` são excluídas dessa regra — ali um `401` significa senha errada, resposta
  esperada do formulário, e não sessão expirada.

O cabeçalho traz **"Sair de todos"**, que chama `DELETE /api/sessoes` e invalida todo token já
emitido para aquela conta, não só a cópia local.

> O token em `localStorage` é acessível a JavaScript e, portanto, exposto a XSS. A alternativa —
> cookie `httpOnly` — mudaria o desenho da autenticação e está registrada como decisão em aberto.

---

## Tratamento de erro

A API responde erro em formato uniforme, com uma `mensagem` geral e um mapa `erros` por campo:

```json
{ "momento": "...", "status": 400, "mensagem": "Dados inválidos",
  "erros": { "senha": "Esta senha é comum demais e seria adivinhada rápido; escolha outra" } }
```

`ErroDeFormulario`, em `src/api/erros.ts`, carrega os dois lados através da fronteira página →
formulário, e seu construtor estático aceita tanto a exceção crua do axios quanto um erro já
convertido — o que permite usá-lo dos dois lados sem que o chamador saiba em qual está.

Na tela, cada mensagem aparece **sob o campo que a provocou**, via `ErroDeCampo`. Quando há erro
de campo o aviso geral some: ele diria "Dados inválidos" logo acima da linha que já diz qual dado
e por quê. Erro sem campo — `409` de nome duplicado, `429` de limite excedido — continua no aviso
geral, que é onde ele cabe.

---

## Convenções

Componentes, funções, variáveis e rotas em **português**, acompanhando o back-end. As exceções são
os nomes que vêm das bibliotecas (`useState`, `NavLink`) e os scripts padrão do Vite.

---

## Limitações conhecidas

- **Sem testes automatizados.** O back-end tem 148; aqui, nenhum.
- **Sem refresh token**: a sessão dura 24h e acaba, sem renovação silenciosa.
