import { useEffect, useState } from 'react'
import { useConfirmacao } from '../contextos/ContextoConfirmacao'
import type { Conta } from '../tipos'
import * as contasApi from '../api/contasApi'
import type { DadosConta } from '../api/contasApi'
import { FormularioConta } from '../componentes/FormularioConta'
import { MenuFlutuante, OpcaoDoMenu } from '../componentes/MenuFlutuante'
import { LINHA_TOCAVEL, VIDRO } from '../componentes/vidro'
import { ErroDeFormulario, extrairMensagemErro } from '../api/erros'

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function Contas() {
  const [contas, setContas] = useState<Conta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const confirmar = useConfirmacao()
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [contaEmEdicao, setContaEmEdicao] = useState<Conta | undefined>(undefined)
  const [menu, setMenu] = useState<{ conta: Conta; ancora: HTMLElement } | null>(null)

  async function carregarDados() {
    setCarregando(true)
    try {
      setContas(await contasApi.listarContas())
    } catch (excecao) {
      setErro(extrairMensagemErro(excecao, 'Não foi possível carregar as contas'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregarDados()
  }, [])

  function abrirNovoFormulario() {
    setContaEmEdicao(undefined)
    setMostrarFormulario(true)
  }

  function abrirEdicao(conta: Conta) {
    setContaEmEdicao(conta)
    setMostrarFormulario(true)
  }

  async function salvar(dados: DadosConta) {
    // Sem isto, o aviso de uma exclusão recusada continuaria na tela depois de um
    // salvamento bem-sucedido, descrevendo algo que já não é verdade.
    setErro('')
    try {
      if (contaEmEdicao) {
        await contasApi.atualizarConta(contaEmEdicao.id, dados.nome)
      } else {
        await contasApi.criarConta(dados)
      }
      setMostrarFormulario(false)
      setContaEmEdicao(undefined)
      await carregarDados()
    } catch (excecao) {
      // Ver Categorias.tsx: a conversão para Error descartava o mapa por campo.
      throw ErroDeFormulario.de(excecao, 'Não foi possível salvar a conta')
    }
  }

  async function excluir(id: number) {
    if (!(await confirmar({ titulo: 'Excluir conta', mensagem: 'Excluir esta conta? Isso não pode ser desfeito.', confirmar: 'Excluir', perigosa: true }))) {
      return
    }
    setErro('')
    try {
      await contasApi.excluirConta(id)
      await carregarDados()
    } catch (excecao) {
      // Inclui o 409 de conta com transações, que é a recusa esperada e não uma falha.
      setErro(extrairMensagemErro(excecao, 'Não foi possível excluir a conta'))
    }
  }

  if (carregando) {
    return <p className="text-auxiliar">Carregando...</p>
  }

  const total = contas.reduce((soma, conta) => soma + conta.saldo, 0)

  // Tocar de novo na conta que abriu o menu o fecha; tocar em outra o leva para ela.
  function alternarMenu(conta: Conta, ancora: HTMLElement) {
    setMenu((atual) => (atual?.conta.id === conta.id ? null : { conta, ancora }))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-titulo">Contas</h1>
        {!mostrarFormulario && (
          <button
            onClick={abrirNovoFormulario}
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Nova conta
          </button>
        )}
      </div>

      {erro && <p className="text-sm text-negativo">{erro}</p>}

      {mostrarFormulario && (
        <FormularioConta
          contaInicial={contaEmEdicao}
          aoSalvar={salvar}
          aoCancelar={() => {
            setMostrarFormulario(false)
            setContaEmEdicao(undefined)
          }}
        />
      )}

      {contas.length === 0 ? (
        <p className="text-sm text-auxiliar">Nenhuma conta cadastrada.</p>
      ) : (
        <div className={`overflow-x-auto rounded-lg ${VIDRO}`}>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-auxiliar">
              <tr>
                <th className="px-4 py-2 font-medium">Conta</th>
                <th className="px-4 py-2 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linha">
              {contas.map((conta) => (
                // A linha inteira abre o menu de Renomear e Excluir. Uma linha de tabela não
                // pode ser botão, e por isso o nome é: é ele que o teclado e o leitor de tela
                // alcançam, e o clique nele sobe até a linha.
                <tr
                  key={conta.id}
                  onClick={(evento) => alternarMenu(conta, evento.currentTarget)}
                  data-aberta={menu?.conta.id === conta.id ? '' : undefined}
                  className={LINHA_TOCAVEL}
                >
                  <td className="px-4 py-2 text-titulo">
                    <button
                      type="button"
                      aria-haspopup="true"
                      aria-expanded={menu?.conta.id === conta.id}
                      className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                    >
                      {conta.nome}
                    </button>
                  </td>
                  <td
                    className={`px-4 py-2 text-right font-medium ${
                      conta.saldo >= 0 ? 'text-titulo' : 'text-negativo'
                    }`}
                  >
                    {formatarMoeda(conta.saldo)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <tr>
                <td className="px-4 py-2 text-sm font-medium text-rotulo">Consolidado</td>
                <td className={`px-4 py-2 text-right font-semibold ${total >= 0 ? 'text-titulo' : 'text-negativo'}`}>
                  {formatarMoeda(total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {menu && (
        <MenuFlutuante rotulo={`Ações da conta ${menu.conta.nome}`} ancora={menu.ancora} aoFechar={() => setMenu(null)}>
          <OpcaoDoMenu
            aoEscolher={() => {
              setMenu(null)
              abrirEdicao(menu.conta)
            }}
          >
            Renomear
          </OpcaoDoMenu>
          <OpcaoDoMenu
            perigosa
            aoEscolher={() => {
              setMenu(null)
              excluir(menu.conta.id)
            }}
          >
            Excluir
          </OpcaoDoMenu>
        </MenuFlutuante>
      )}
    </div>
  )
}
