"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Table,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { InfoButton } from "@/components/ui/info-button"
import { getInfoContent } from "@/lib/info-content"
import { resolverIntegracaoBi } from "@/lib/bi/integracao-bi"
import { formatarValor } from "@/app/(dashboard)/bi/integracoes/faturamento/components/utils"

const ITENS_POR_PAGINA = 50

interface PedidoDetalhe {
  empresa: string
  pedido: string
  cliente: string
  romaneio: string
  valor_nota: number
  metros: number
  qtde_rolos: number
}

interface RespostaDetalhe {
  paginacao: {
    total: number
    pagina: number
    por_pagina: number
    total_paginas: number
  }
  itens: PedidoDetalhe[]
}

export default function PedidosRomaneioSemFaturamentoDetalhePage() {
  const pathname = usePathname()
  const info = getInfoContent(pathname)
  const [pagina, setPagina] = useState(1)

  const {
    data: integracoes,
    isLoading: loadingIntegracoes,
  } = useQuery({
    queryKey: ["bi-integracao-listar"],
    queryFn: async () => {
      const res = await fetch("/api/integracao/listar?tela=bi")
      if (!res.ok) throw new Error("Erro ao listar integrações")
      return res.json()
    },
  })

  const integracao = resolverIntegracaoBi(
    integracoes,
    "Pedidos Separados Aguardando Faturamento"
  )

  const {
    data: resultado,
    isFetching,
    refetch,
  } = useQuery<RespostaDetalhe>({
    queryKey: ["pedidos-romaneio-detalhe", integracao?.id, pagina],
    queryFn: async () => {
      if (!integracao) throw new Error("Integração não encontrada")
      const qs = new URLSearchParams({
        pagina: String(pagina),
        por_pagina: String(ITENS_POR_PAGINA),
      })
      const res = await fetch(
        `/api/integracao/${integracao.id}/detalhe/crm/pedidos-romaneio-sem-faturamento/detalhe?${qs}`
      )
      if (!res.ok) throw new Error("Erro ao carregar pedidos")
      return res.json()
    },
    enabled: Boolean(integracao),
  })

  const totalPaginas = Math.max(1, resultado?.paginacao.total_paginas ?? 1)
  const paginaAtual = Math.min(pagina, totalPaginas)

  const irParaPagina = useCallback(
    (n: number) => {
      if (n < 1 || n > totalPaginas) return
      setPagina(n)
    },
    [totalPaginas]
  )

  if (loadingIntegracoes) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-3">
          <RefreshCw className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full mx-auto" />
          <p className="text-sm text-slate-500">Carregando integrações de BI...</p>
        </div>
      </div>
    )
  }

  if (!integracao) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300">
        Integração &quot;Pedidos Separados Aguardando Faturamento&quot; não encontrada.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/bi/integracoes"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ArrowLeft size={16} />
            Voltar para BI Integrações
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Pedidos Separados Aguardando Faturamento
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pedidos com romaneio gerado que ainda não foram faturados
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching} className="gap-2">
            {isFetching && <RefreshCw className="w-4 h-4 animate-spin" />}
            {!isFetching && <RefreshCw size={16} />}
            Atualizar
          </Button>
        </div>
      </div>

      {isFetching && (
        <div className="flex items-center justify-center py-10">
          <p className="text-sm text-slate-500">Carregando pedidos...</p>
        </div>
      )}

      {!isFetching && resultado && (
        <>
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-500 dark:text-slate-400">
              {resultado.paginacao.total} pedido(s) &middot; página {paginaAtual} de{" "}
              {totalPaginas}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => irParaPagina(paginaAtual - 1)}
                disabled={paginaAtual <= 1}
              >
                <ChevronLeft size={14} />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => irParaPagina(paginaAtual + 1)}
                disabled={paginaAtual >= totalPaginas}
              >
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Empresa
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Pedido
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Cliente
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Romaneio
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Valor
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Metros
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Rolos
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {resultado.itens.map((item) => (
                  <tr
                    key={`${item.empresa}|${item.pedido}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.empresa}
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.pedido}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 truncate max-w-xs">
                      {item.cliente || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.romaneio || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatarValor(item.valor_nota)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.metros.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.qtde_rolos.toLocaleString("pt-BR")}
                    </td>
                  </tr>
                ))}
                {resultado.itens.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                      Nenhum pedido encontrado nesta página
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Exibindo{" "}
              {((paginaAtual - 1) * ITENS_POR_PAGINA + 1) || 0}
              {" - "}
              {Math.min(paginaAtual * ITENS_POR_PAGINA, resultado.paginacao.total)}
              de {resultado.paginacao.total}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
