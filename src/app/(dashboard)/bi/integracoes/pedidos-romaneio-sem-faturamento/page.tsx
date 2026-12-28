"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Table,
  ExternalLink,
  MoreHorizontal,
  Download,
  Loader2,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { getInfoContent } from "@/lib/info-content"
import { InfoButton } from "@/components/ui/info-button"
import { resolverIntegracaoBi } from "@/lib/bi/integracao-bi"
import {
  formatarData,
  formatarValor,
} from "@/app/(dashboard)/bi/integracoes/faturamento/components/utils"
import {
  montarArquivosExportacao,
  nomeArquivoExportacao,
  gerarCsv,
  gerarMarkdown,
  gerarPdfBase64,
  gerarHtmlEmail,
  baixarTexto,
  baixarPdf,
  type DadosExportacao,
} from "@/lib/integracao/exportar-selecionados"
import { toast } from "sonner"

const ITENS_POR_PAGINA = 50
const PEÇAS_POR_PAGINA = 50

function dataBr(d?: string | null): string {
  return d ? formatarData(d.slice(0, 10)) : "—"
}

interface PedidoDetalhe {
  empresa: string
  pedido: string
  cliente: string
  razao_social: string
  romaneio: string
  valor_nota: number
  data_pedido: string
  data_romaneio: string
  metros: number
  qtde_rolos: number
}

interface PecaDetalhe {
  romaneio: string
  nro_peca: string
  produto: string
  cor: string
  desenho: string
  categoria: string
  qtde: number
  peso: number
  vr_unitario: number
  vr_total: number
  largura: string | null
  mts_rolo: number
  item_pedido: number
  situacao: string | null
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

interface RespostaPecas {
  paginacao: {
    total: number
    pagina: number
    por_pagina: number
    total_paginas: number
  }
  itens: PecaDetalhe[]
}

export default function PedidosRomaneioSemFaturamentoDetalhePage() {
  const pathname = usePathname()
  const info = getInfoContent(pathname)
  const [pagina, setPagina] = useState(1)
  /** Modal de peças: qual pedido/item está aberto e quais peças carregar. */
  const [modalAberto, setModalAberto] = useState(false)
  const [modalEmpresa, setModalEmpresa] = useState("")
  const [modalPedido, setModalPedido] = useState("")
  const [modalRomaneio, setModalRomaneio] = useState("")
  const [modalDataPedido, setModalDataPedido] = useState("")
  const [modalMetrosPedido, setModalMetrosPedido] = useState(0)
  const [modalItem, setModalItem] = useState<number | null>(null)
  const [modalPagina, setModalPagina] = useState(1)
  const [pecasCarregando, setPecasCarregando] = useState(false)
  const [pecas, setPecas] = useState<PecaDetalhe[]>([])
  const [pecasTotal, setPecasTotal] = useState(0)
  const [pecasErro, setPecasErro] = useState<string | null>(null)
  const [exportando, setExportando] = useState(false)
  const [enviandoEmail, setEnviandoEmail] = useState(false)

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

  /** Carrega as peças quando o modal abre ou muda o recorte/página. */
  useEffect(() => {
    if (!modalAberto) return
    void carregarPecasModal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalAberto, modalEmpresa, modalPedido, modalRomaneio, modalItem, modalPagina, integracao?.id])

  const {
    data: resultado,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<RespostaDetalhe>({
    queryKey: ["pedidos-romaneio-detalhe", integracao?.id, pagina],
    queryFn: async () => {
      if (!integracao) throw new Error("Integração não encontrada")
      // Busca direto o endpoint paginado de detalhe (não o /executar do card,
      // que devolve apenas o resumo).
      const res = await fetch(
        `/api/integracao/${integracao.id}/detalhe/crm/pedidos-romaneio-sem-faturamento/detalhe?pagina=${pagina}&por_pagina=${ITENS_POR_PAGINA}`
      )
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || err.detail || `Erro ao carregar pedidos (HTTP ${res.status})`)
      }
      const json = await res.json()
      if (!json?.paginacao || !Array.isArray(json?.itens)) {
        throw new Error("Resposta inválida da integração ao carregar pedidos")
      }
      return json as RespostaDetalhe
    },
    enabled: Boolean(integracao),
    retry: false,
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

  /** Abre o modal de peças para o pedido/item informado. */
  const abrirModalPecas = (
    empresa: string,
    pedido: string,
    romaneio: string,
    metrosPedido: number,
    dataPedido: string | null,
    item: number | null
  ) => {
    setModalEmpresa(empresa)
    setModalPedido(pedido)
    setModalRomaneio(romaneio)
    setModalMetrosPedido(metrosPedido)
    setModalDataPedido(dataPedido || "")
    setModalItem(item)
    setModalPagina(1)
    setPecas([])
    setPecasTotal(0)
    setPecasErro(null)
    setModalAberto(true)
  }

  /** Carrega as peças do romaneio para o pedido/item do modal. */
  async function carregarPecasModal() {
    if (!integracao) return
    setPecasCarregando(true)
    setPecasErro(null)
    try {
      const qs = new URLSearchParams({
        empresa: modalEmpresa,
        pedido: modalPedido,
        romaneio: modalRomaneio,
        ...(modalItem !== null ? { item: String(modalItem) } : {}),
        pagina: String(modalPagina),
        por_pagina: String(PEÇAS_POR_PAGINA),
      })
      const res = await fetch(
        `/api/integracao/${integracao.id}/detalhe/crm/pedidos-romaneio-sem-faturamento/detalhe/pecas?${qs}`
      )
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || err.detail || `Erro ao carregar peças (HTTP ${res.status})`)
      }
      const json: RespostaPecas = await res.json()
      if (!json?.paginacao || !Array.isArray(json?.itens)) {
        throw new Error("Resposta inválida da integração ao carregar peças")
      }
      setPecas(json.itens)
      setPecasTotal(json.paginacao.total)
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Erro ao carregar peças"
      setPecasErro(mensagem)
      setPecas([])
      setPecasTotal(0)
      toast.error(mensagem)
    } finally {
      setPecasCarregando(false)
    }
  }

  const totalPaginasPecas = Math.max(1, Math.ceil(pecasTotal / PEÇAS_POR_PAGINA))

  /** Totais da página de peças atualmente carregada no modal. */
  const totaisPecas = {
    qtde: pecas.reduce((s, p) => s + (p.qtde ?? 0), 0),
    peso: pecas.reduce((s, p) => s + (p.peso ?? 0), 0),
    vr_total: pecas.reduce((s, p) => s + (p.vr_total ?? 0), 0),
    metros: pecas.reduce((s, p) => s + (p.qtde ?? 0), 0),
  }

  /** Monta os dados de exportação com as peças atuais. */
  function buildDadosExportacaoPecas(): DadosExportacao {
    const colunas = [
      "nro_peca",
      "produto",
      "cor",
      "desenho",
      "categoria",
      "qtde",
      "peso",
      "vr_total",
      "largura",
      "mts_rolo",
      "item_pedido",
      "situacao",
    ]
    const resumo: Record<string, string | number> = {
      "Total de peças": pecasTotal,
      "Peças na página": pecas.length,
      "Qtde (página)": totaisPecas.qtde.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      "Peso (página)": totaisPecas.peso.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      "Valor (página)": formatarValor(totaisPecas.vr_total),
      "Metros (página)": totaisPecas.metros.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    }
    return {
      titulo: `Peças do Romaneio — Pedido ${modalPedido}`,
      subtitulo: `Empresa ${modalEmpresa} · ${modalItem !== null ? `Item ${modalItem}` : "Todos os itens"}`,
      colunas,
      itens: pecas,
      resumo,
      rodape: "DGBCOMEX — Relatório gerado pelo BI Integrações",
    }
  }

  /** Baixa um único arquivo (CSV / MD / PDF) do navegador. */
  async function baixarArquivoPecas(formato: "csv" | "md" | "pdf") {
    setExportando(true)
    try {
      const dados = buildDadosExportacaoPecas()
      const nomeBase = nomeArquivoExportacao(
        `pecas-romaneio-pedido-${modalPedido}`
      )
      if (formato === "csv") {
        baixarTexto(`${nomeBase}.csv`, gerarCsv(dados), "csv")
        toast.success(`CSV baixado (${pecas.length} peça(s))`)
      } else if (formato === "md") {
        baixarTexto(`${nomeBase}.md`, gerarMarkdown(dados), "md")
        toast.success(`Markdown baixado (${pecas.length} peça(s))`)
      } else {
        const base64 = await gerarPdfBase64(dados)
        baixarPdf(`${nomeBase}.pdf`, base64)
        toast.success(`PDF baixado (${pecas.length} peça(s))`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao exportar")
    } finally {
      setExportando(false)
    }
  }

  /** Gera CSV/MD/PDF e envia por e-mail para o usuário logado. */
  async function enviarEmailPecas() {
    setEnviandoEmail(true)
    try {
      const dados = buildDadosExportacaoPecas()
      const nomeBase = nomeArquivoExportacao(
        `pecas-romaneio-pedido-${modalPedido}`
      )
      const arquivos = await montarArquivosExportacao(dados, nomeBase)
      const res = await fetch("/api/integracao/exportar/enviar-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assunto: `Peças do romaneio — Pedido ${modalPedido}`,
          html: gerarHtmlEmail(dados),
          arquivos,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Erro ao enviar e-mail")
      }
      toast.success(
        `Peças enviadas por e-mail (${arquivos.length} anexo(s))`
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao enviar por e-mail")
    } finally {
      setEnviandoEmail(false)
    }
  }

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
          <h1 className="flex items-center text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            Pedidos Separados Aguardando Faturamento
            {info && <InfoButton content={info} />}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pedidos com romaneio separado que ainda não foram faturados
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

      {isFetching && !resultado && (
        <div className="flex items-center justify-center py-10">
          <p className="text-sm text-slate-500">Carregando pedidos...</p>
        </div>
      )}

      {isError && !resultado && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{error instanceof Error ? error.message : "Erro ao carregar pedidos"}</span>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Tentar novamente
          </Button>
        </div>
      )}

      {resultado && !isError && (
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
                    Pedido
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                    Data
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
                    Peças
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {resultado.itens.map((item) => (
                  <tr
                    key={`${item.empresa}|${item.pedido}|${item.romaneio}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer group"
                    onClick={() =>
                      abrirModalPecas(
                        item.empresa,
                        item.pedido,
                        item.romaneio,
                        item.metros ?? 0,
                        item.data_pedido,
                        null
                      )
                    }
                  >
                    <td className="px-4 py-3 text-sm font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.pedido}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {dataBr(item.data_pedido)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 truncate max-w-xs">
                      {item.razao_social || item.cliente || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.romaneio || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatarValor(item.valor_nota)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {(item.metros ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          abrirModalPecas(
                            item.empresa,
                            item.pedido,
                            item.romaneio,
                            item.metros ?? 0,
                            item.data_pedido,
                            null
                          )
                        }}
                        className="gap-1"
                      >
                        <MoreHorizontal size={14} />
                        Ver peças
                      </Button>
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

      {/* Modal de peças do romaneio */}
      <Dialog open={modalAberto} onOpenChange={setModalAberto}>
        <DialogContent className="max-w-full max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>Peças do Romaneio</DialogTitle>
                <DialogDescription className="flex flex-col gap-1">
                  <span>
                    Pedido {modalPedido} • Data {dataBr(modalDataPedido)}
                    {modalItem !== null ? ` • Item ${modalItem}` : ""}
                  </span>
                  <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    Romaneio: {modalRomaneio}
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Metragem do pedido (romaneio):{" "}
                    {modalMetrosPedido.toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} m
                  </span>
                  {!pecasErro && (
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Metragem exibida (página):{" "}
                      {totaisPecas.metros.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} m
                    </span>
                  )}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {pecasCarregando ? (
            <div className="p-8 flex flex-col items-center justify-center">
              <RefreshCw className="animate-spin w-6 h-6 mb-2" />
              <p className="text-sm text-slate-500">Carregando peças...</p>
            </div>
          ) : pecasErro ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300 space-y-3"
            >
              <p>{pecasErro}</p>
              <Button variant="outline" size="sm" onClick={() => void carregarPecasModal()}>
                Tentar novamente
              </Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg mb-4">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Nº Peça
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Produto
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Cor
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Desenho
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Categoria
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Qtde
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Peso
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Valor Total
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Largura
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Situação
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pecas.map((peca) => (
                      <tr
                        key={`${peca.romaneio}|${peca.nro_peca}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3 text-sm font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.nro_peca}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.produto || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.cor || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.desenho || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.categoria || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {(peca.qtde ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {(peca.peso ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatarValor(peca.vr_total)}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.largura || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {peca.situacao || "—"}
                        </td>
                      </tr>
                    ))}
                    {pecas.length === 0 && (
                      <tr>
                        <td colSpan={10} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                          Nenhuma peça encontrada
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Total de {pecasTotal} peça(s) &middot; página {modalPagina} de {totalPaginasPecas}
                </span>
                {totalPaginasPecas > 1 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setModalPagina((p) => Math.max(1, p - 1))}
                      disabled={modalPagina <= 1}
                      aria-label="Página anterior de peças"
                      className="gap-1"
                    >
                      <ChevronLeft size={14} />
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setModalPagina((p) => Math.min(totalPaginasPecas, p + 1))}
                      disabled={modalPagina >= totalPaginasPecas}
                      aria-label="Próxima página de peças"
                      className="gap-1"
                    >
                      Próxima
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                )}
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg p-3 mb-4">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500">Total de peças</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {pecasTotal}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Peças na página</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {pecas.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Qtde (página)</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {totaisPecas.qtde.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Peso (página)</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {totaisPecas.peso.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Valor (página)</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatarValor(totaisPecas.vr_total)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Metros (página)</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {totaisPecas.metros.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
          <DialogFooter>
            <div className="flex items-center justify-between w-full">
              <Button variant="outline" onClick={() => setModalAberto(false)}>
                Fechar
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void baixarArquivoPecas("csv")}
                  disabled={exportando || pecas.length === 0}
                  className="gap-1"
                >
                  {exportando && <Loader2 size={14} className="animate-spin" />}
                  {!exportando && <Download size={14} />}
                  CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void baixarArquivoPecas("md")}
                  disabled={exportando || pecas.length === 0}
                  className="gap-1"
                >
                  {exportando && <Loader2 size={14} className="animate-spin" />}
                  {!exportando && <FileText size={14} />}
                  MD
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void baixarArquivoPecas("pdf")}
                  disabled={exportando || pecas.length === 0}
                  className="gap-1"
                >
                  {exportando && <Loader2 size={14} className="animate-spin" />}
                  {!exportando && <Table size={14} />}
                  PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void enviarEmailPecas()}
                  disabled={enviandoEmail || pecas.length === 0}
                  className="gap-1"
                >
                  {enviandoEmail && <Loader2 size={14} className="animate-spin" />}
                  {!enviandoEmail && <ExternalLink size={14} />}
                  E-mail
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
