"use client"

import { useQuery } from "@tanstack/react-query"
import { InfoButton } from "@/components/ui/info-button"
import { getInfoContent } from "@/lib/info-content"
import Link from "next/link"
import { useMemo, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import {
  PlusCircle,
  Target,
  Search,
  LayoutGrid,
  Table,
  Columns,
  Users,
  User,
  Pencil,
  Trash2,
  Settings2,
  Activity,
  Inbox,
  Archive,
  ArchiveRestore,
} from "lucide-react"
import { toast } from "sonner"
import { FloatableKanban } from "@/components/crm/floatable-kanban"
import OportunidadesKanban from "@/components/crm/oportunidades-kanban"
import ListFilters, { useListFilters } from "@/components/ui/list-filters"
import { ConfirmModal } from "@/components/ui/confirm-modal"
import { OportunidadePedidoResumo } from "@/components/crm/oportunidade-pedido-resumo"
import { useStatuses, hexToRgba } from "@/hooks/use-statuses"
import { STATUS_OPORTUNIDADE_PADRAO } from "@/lib/crm/status-oportunidade"
import { VerificarPedidosFaturados } from "@/components/crm/verificar-pedidos-faturados"
import type { Oportunidade } from "./types"

type FiltroArquivado = "ativas" | "arquivadas" | "todas"

async function fetchOportunidades(
  mine: boolean,
  arquivado: FiltroArquivado
): Promise<Oportunidade[]> {
  const params = new URLSearchParams()
  if (mine) params.set("mine", "true")
  if (arquivado === "arquivadas") params.set("arquivado", "true")
  if (arquivado === "todas") params.set("arquivado", "todos")
  const query = params.toString()
  const res = await fetch(`/api/crm/oportunidades${query ? `?${query}` : ""}`)
  if (!res.ok) throw new Error("Falha ao carregar")
  return res.json()
}

export default function OportunidadesPage() {
  const router = useRouter()
  const pathname = usePathname()
  const info = getInfoContent(pathname)
  const [modo, setModo] = useState<"cards" | "tabela" | "kanban">("kanban")

  const [visitasFilter, setVisitasFilter] = useState<"todas" | "minhas">("todas")
  const [arquivadoFilter, setArquivadoFilter] = useState<FiltroArquivado>("ativas")
  const [deleteTarget, setDeleteTarget] = useState<Oportunidade | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteBlocked, setDeleteBlocked] = useState(false)

  const { statuses } = useStatuses("OPORTUNIDADE")

  const statusLookup = useMemo(
    () => (statuses.length > 0 ? statuses : STATUS_OPORTUNIDADE_PADRAO),
    [statuses]
  )

  const statusOptions = useMemo(
    () => statusLookup.map((s) => ({ value: s.nome, label: s.rotulo || s.nome })),
    [statusLookup]
  )

  const labelDoStatus = (nome: string) => statusLookup.find((s) => s.nome === nome)?.rotulo || nome

  const corDoStatus = (nome: string) => statusLookup.find((s) => s.nome === nome)?.cor || "#94a3b8"

  const {
    data: oportunidades,
    isLoading,
    refetch,
  } = useQuery<Oportunidade[]>({
    queryKey: ["crm-oportunidades", visitasFilter, arquivadoFilter],
    queryFn: () => fetchOportunidades(visitasFilter === "minhas", arquivadoFilter),
    retry: 1,
  })

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleteLoading(true)
    setDeleteBlocked(false)
    try {
      const res = await fetch(`/api/crm/oportunidades/${deleteTarget.id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Erro ao excluir")
      toast.success("Oportunidade excluída com sucesso")
      setDeleteTarget(null)
      refetch()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir oportunidade")
      setDeleteTarget(null)
    } finally {
      setDeleteLoading(false)
    }
  }

  const filterState = useListFilters(
    {
      searchFields: ["titulo", "empresaNome", "clienteNome", "responsavelNome"],
      statusOptions,
      dateField: "createdAt",
    },
    oportunidades || []
  )
  const filteredData = filterState.filtered

  function formatarMoeda(valor: string | null | undefined) {
    if (!valor) return "-"
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
      Number(valor)
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            Oportunidades{info && <InfoButton content={info} />}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isLoading
              ? "Carregando..."
              : `${filteredData.length} de ${(oportunidades || []).length} total`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shadow-sm"
            role="group"
            aria-label="Filtro de responsável"
          >
            <button
              type="button"
              aria-pressed={visitasFilter === "todas"}
              onClick={() => setVisitasFilter("todas")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                visitasFilter === "todas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Users size={14} aria-hidden="true" />
              Todas
            </button>
            <button
              type="button"
              aria-pressed={visitasFilter === "minhas"}
              onClick={() => setVisitasFilter("minhas")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                visitasFilter === "minhas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <User size={14} aria-hidden="true" />
              Minhas
            </button>
          </div>
          <div
            className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shadow-sm"
            role="group"
            aria-label="Filtro de arquivamento"
          >
            <button
              type="button"
              aria-pressed={arquivadoFilter === "ativas"}
              onClick={() => setArquivadoFilter("ativas")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                arquivadoFilter === "ativas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Inbox size={14} />
              Ativas
            </button>
            <button
              type="button"
              aria-pressed={arquivadoFilter === "arquivadas"}
              onClick={() => setArquivadoFilter("arquivadas")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                arquivadoFilter === "arquivadas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Archive size={14} />
              Arquivadas
            </button>
            <button
              type="button"
              aria-pressed={arquivadoFilter === "todas"}
              onClick={() => setArquivadoFilter("todas")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                arquivadoFilter === "todas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <ArchiveRestore size={14} />
              Todas
            </button>
          </div>
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shadow-sm">
            <button
              type="button"
              aria-pressed={modo === "cards"}
              onClick={() => setModo("cards")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                modo === "cards"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <LayoutGrid size={14} />
              Cards
            </button>
            <button
              type="button"
              aria-pressed={modo === "tabela"}
              onClick={() => setModo("tabela")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                modo === "tabela"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Table size={14} />
              Tabela
            </button>
            <button
              type="button"
              aria-pressed={modo === "kanban"}
              onClick={() => setModo("kanban")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                modo === "kanban"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Columns size={14} />
              Kanban
            </button>
          </div>
          <Link
            href="/perfil/menus?statusTipo=OPORTUNIDADE"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Settings2 size={14} />
            Status
          </Link>
          <VerificarPedidosFaturados
            label="Verificar faturados"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            onConvertido={() => refetch()}
          />
          <Link
            href="/comercial/crm/saude-prospeccao"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Activity size={14} aria-hidden="true" />
            Saúde da Prospecção
          </Link>
          <Link
            href="/comercial/crm/oportunidades/novo"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors shadow-sm"
          >
            <PlusCircle size={14} />
            Nova Oportunidade
          </Link>
        </div>
      </div>

      {(modo === "tabela" || modo === "cards") && (
        <ListFilters
          config={{
            searchFields: ["titulo", "empresaNome", "clienteNome", "responsavelNome"],
            statusOptions,
            dateField: "createdAt",
          }}
          data={oportunidades || []}
          filterState={filterState}
          placeholder="Buscar por título ou pessoa..."
        />
      )}

      {modo === "cards" &&
        (isLoading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-20 text-center">
            <Target className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-3" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Nenhuma oportunidade encontrada
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredData.map((op) => {
              const cor = corDoStatus(op.status)
              return (
                <article
                  key={op.id}
                  className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/comercial/crm/oportunidades/${op.id}`}
                        className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:underline"
                      >
                        {op.titulo}
                      </Link>
                      <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                        {op.empresaNome || op.clienteNome || "—"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className="inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: hexToRgba(cor, 0.12),
                          borderColor: hexToRgba(cor, 0.35),
                          color: cor,
                        }}
                      >
                        {labelDoStatus(op.status)}
                      </span>
                      {op.arquivado && (
                        <span className="inline-flex shrink-0 rounded-full border border-slate-300 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:border-slate-600 dark:text-slate-400">
                          Arquivada
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Valor estimado
                    </p>
                    <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {formatarMoeda(op.valorEstimado)}
                    </p>
                  </div>

                  <div className="mt-2">
                    <OportunidadePedidoResumo
                      temPedidoVenda={op.temPedidoVenda}
                      statusPedidoVenda={op.statusPedidoVenda}
                      valorFaturado={op.valorFaturado}
                    />
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex justify-between gap-3">
                      <span>Responsável</span>
                      <span className="text-right text-slate-700 dark:text-slate-200">
                        {op.responsavelNome || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>Probabilidade</span>
                      <span className="text-slate-700 dark:text-slate-200">{op.probabilidade ?? 0}%</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>Previsão</span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {op.dataFechamentoPrevista
                          ? new Date(op.dataFechamentoPrevista).toLocaleDateString("pt-BR")
                          : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>Cadastro</span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {op.createdAt ? new Date(op.createdAt).toLocaleDateString("pt-BR") : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <Link
                      href={`/comercial/crm/oportunidades/${op.id}`}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                    >
                      Ver
                    </Link>
                    <Link
                      href={`/comercial/crm/oportunidades/${op.id}?edit=true`}
                      className="inline-flex items-center gap-1 text-xs text-amber-600 hover:underline"
                      title="Editar oportunidade"
                    >
                      <Pencil size={12} />
                      Editar
                    </Link>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                      title="Excluir oportunidade"
                      onClick={() => {
                        setDeleteTarget(op)
                        setDeleteBlocked(false)
                      }}
                    >
                      <Trash2 size={12} />
                      Excluir
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ))}

      {modo === "tabela" && (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {isLoading ? (
              <div className="flex justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : filteredData.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Target className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-3" />
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Nenhuma oportunidade encontrada
                </p>
              </div>
            ) : (
              <div className="overflow-auto max-h-[70vh]">
                <table className="w-full">
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Título
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Pessoa
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap hidden sm:table-cell">
                        Valor Est.
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap hidden sm:table-cell">
                        Pedido / Faturamento
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Status
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap hidden md:table-cell">
                        Responsável
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap hidden sm:table-cell">
                        Prob.
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-left text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap hidden sm:table-cell">
                        Data
                      </th>
                      <th className="px-2 py-2 md:px-4 md:py-3 text-right text-[10px] md:text-xs font-medium text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredData.map((op) => (
                      <tr key={op.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-2 py-2 md:px-4 md:py-3 text-xs md:text-sm font-medium text-slate-900 dark:text-slate-200 whitespace-nowrap">
                          <Link
                            href={`/comercial/crm/oportunidades/${op.id}`}
                            className="hover:underline"
                          >
                            {op.titulo}
                          </Link>
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 text-xs md:text-sm text-slate-500">
                          {op.empresaNome || op.clienteNome || "—"}
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 text-xs md:text-sm text-slate-500 hidden sm:table-cell whitespace-nowrap">
                          {formatarMoeda(op.valorEstimado)}
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 hidden sm:table-cell">
                          <OportunidadePedidoResumo
                            temPedidoVenda={op.temPedidoVenda}
                            statusPedidoVenda={op.statusPedidoVenda}
                            valorFaturado={op.valorFaturado}
                          />
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3">
                          {(() => {
                            const cor = corDoStatus(op.status)
                            return (
                              <span
                                className="inline-flex text-[10px] px-1.5 md:px-2 py-0.5 rounded-full font-medium border"
                                style={{
                                  backgroundColor: hexToRgba(cor, 0.12),
                                  borderColor: hexToRgba(cor, 0.35),
                                  color: cor,
                                }}
                              >
                                {labelDoStatus(op.status)}
                              </span>
                            )
                          })()}
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 text-xs md:text-sm text-slate-500 hidden md:table-cell">
                          {op.responsavelNome || "—"}
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 text-xs md:text-sm text-slate-500 hidden sm:table-cell">
                          {op.probabilidade ?? 0}%
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 text-xs md:text-sm text-slate-500 whitespace-nowrap hidden sm:table-cell">
                          {op.createdAt ? new Date(op.createdAt).toLocaleDateString("pt-BR") : "—"}
                        </td>
                        <td className="px-2 py-2 md:px-4 md:py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/comercial/crm/oportunidades/${op.id}?edit=true`}
                              className="p-1 text-slate-400 hover:text-blue-600 rounded transition-colors"
                              title="Editar oportunidade"
                            >
                              <Pencil size={15} />
                            </Link>
                            <button
                              type="button"
                              className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                              title="Excluir oportunidade"
                              onClick={() => {
                                setDeleteTarget(op)
                                setDeleteBlocked(false)
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {modo === "kanban" &&
        (isLoading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <FloatableKanban tipo="OPORTUNIDADE">
            <OportunidadesKanban
              oportunidades={oportunidades || []}
              filtroArquivado={arquivadoFilter}
              onAtualizar={() => refetch()}
            />
          </FloatableKanban>
        ))}

      <ConfirmModal
        open={deleteTarget !== null}
        title="Excluir oportunidade?"
        message={`Tem certeza que deseja excluir a oportunidade "${deleteTarget?.titulo || ""}"?`}
        subMessage="Todas as propostas vinculadas a esta oportunidade também serão excluídas."
        confirmLabel="Excluir"
        variant="danger"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteTarget(null)
          setDeleteBlocked(false)
        }}
      />
    </div>
  )
}
