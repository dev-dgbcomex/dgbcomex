"use client"

import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { InfoButton } from "@/components/ui/info-button"
import { getInfoContent } from "@/lib/info-content"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core"
import { Loader2, Plus, X, Inbox, Archive, ArchiveRestore } from "lucide-react"
import { useStatuses, statusExibidosNoKanban } from "@/hooks/use-statuses"
import { STATUS_OPORTUNIDADE_PADRAO } from "@/lib/crm/status-oportunidade"
import { validarCamposObrigatoriosOportunidade } from "@/lib/crm/validacao-oportunidade"
import {
  podeArquivarOportunidade,
  statusFechadoOportunidade,
} from "@/lib/crm/arquivamento-oportunidade"
import { CamposObrigatoriosOportunidadeModal } from "@/components/crm/campos-obrigatorios-oportunidade-modal"
import { ConfirmModal } from "@/components/ui/confirm-modal"
import type { Oportunidade } from "../types"

interface OportunidadeCard {
  id: number
  titulo: string
  valorEstimado: string | null
  probabilidade: number | null
  empresaNome: string | null
  responsavelNome: string | null
  status: string
  arquivado?: boolean
  updatedAt?: string | Date
}

type FiltroArquivado = "ativas" | "arquivadas" | "todas"

function DroppableColumn({
  id,
  children,
  rotulo,
  cor,
  count,
  info,
}: {
  id: string
  children: React.ReactNode
  rotulo: string
  cor: string | null
  count: number
  info?: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col h-full w-72 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 transition-colors shrink-0 ${
        isOver ? "border-blue-400 bg-blue-50 dark:bg-blue-950/30" : ""
      }`}
    >
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: cor || "#94a3b8" }}
        />
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{rotulo}</span>
        {info}
        <span className="ml-auto text-xs font-medium text-slate-400 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
          {count}
        </span>
      </div>
      <div className="flex-1 min-h-0 p-2 space-y-2 overflow-y-auto">{children}</div>
    </div>
  )
}

function DraggableCard({
  oportunidade,
  arrastavel = true,
  filtroArquivado,
  arquivando,
  onArquivar,
  onDesarquivar,
}: {
  oportunidade: OportunidadeCard
  arrastavel?: boolean
  filtroArquivado: FiltroArquivado
  arquivando: boolean
  onArquivar: (oportunidade: OportunidadeCard) => void
  onDesarquivar: (oportunidade: OportunidadeCard) => void
}) {
  const router = useRouter()
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `op-${oportunidade.id}`,
    data: { oportunidade },
  })

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 50,
      }
    : undefined

  const handleClick = () => {
    router.push(`/comercial/crm/oportunidades/${oportunidade.id}`)
  }

  function formatar(valor: string | null | undefined) {
    if (!valor) return null
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
      Number(valor)
    )
  }

  const fechada = statusFechadoOportunidade(oportunidade.status)
  const podeArquivar = podeArquivarOportunidade(oportunidade)
  const mostrarDesarquivar = oportunidade.arquivado === true
  const mostrarArquivar =
    !oportunidade.arquivado && fechada && filtroArquivado !== "arquivadas"

  return (
    <div
      ref={setNodeRef}
      {...(arrastavel ? attributes : {})}
      {...(arrastavel ? listeners : {})}
      style={style}
      onClick={handleClick}
      className={`bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-3 transition-shadow hover:shadow-md ${
        arrastavel ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
      } ${isDragging ? "opacity-50 shadow-lg" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
          #{oportunidade.id}
        </span>
        <div className="flex items-center gap-1">
          {oportunidade.arquivado && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              Arquivada
            </span>
          )}
          <span className="text-[10px] text-slate-400">{oportunidade.responsavelNome || ""}</span>
        </div>
      </div>
      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1 leading-snug line-clamp-2">
        {oportunidade.titulo}
      </p>
      {oportunidade.empresaNome && (
        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{oportunidade.empresaNome}</p>
      )}
      {oportunidade.valorEstimado && (
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
          {formatar(oportunidade.valorEstimado)}
        </p>
      )}
      {(mostrarDesarquivar || mostrarArquivar) && (
        <div className="mt-2 flex justify-end">
          {mostrarDesarquivar ? (
            <button
              type="button"
              disabled={arquivando}
              title="Voltar a oportunidade para a lista ativa"
              onClick={(event) => {
                event.stopPropagation()
                onDesarquivar(oportunidade)
              }}
              onPointerDown={(event) => event.stopPropagation()}
              className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Desarquivar
            </button>
          ) : (
            <button
              type="button"
              disabled={arquivando || !podeArquivar}
              title={
                podeArquivar
                  ? "Arquivar esta oportunidade fechada"
                  : "Só é possível arquivar negócios fechados em meses anteriores"
              }
              onClick={(event) => {
                event.stopPropagation()
                onArquivar(oportunidade)
              }}
              onPointerDown={(event) => event.stopPropagation()}
              className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Arquivar
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function KanbanOportunidadesPage() {
  const pathname = usePathname()
  const info = getInfoContent(pathname)
  const { statuses, loading: statusLoading, getLabel } = useStatuses("OPORTUNIDADE")
  const [oportunidades, setOportunidades] = useState<OportunidadeCard[]>([])
  const [activeCard, setActiveCard] = useState<OportunidadeCard | null>(null)
  const [filtroArquivado, setFiltroArquivado] = useState<FiltroArquivado>("ativas")
  const [arquivandoId, setArquivandoId] = useState<number | null>(null)
  const [colunaArquivarTodos, setColunaArquivarTodos] = useState<{
    status: string
    rotulo: string
  } | null>(null)
  const [arquivandoTodos, setArquivandoTodos] = useState(false)

  const [showMotivoPerda, setShowMotivoPerda] = useState(false)
  const [motivoPerda, setMotivoPerda] = useState("")
  const [pendingMove, setPendingMove] = useState<{
    id: number
    status: string
    statusAntigo: string
  } | null>(null)
  const [showCamposModal, setShowCamposModal] = useState(false)
  const [pendingCampos, setPendingCampos] = useState<{
    id: number
    status: string
    statusAntigo: string
    valorEstimado: string | null
    probabilidade: number | null
    titulo: string
  } | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const { data: dadosCarregados, isLoading: loading, refetch } = useQuery({
    queryKey: ["crm-oportunidades-kanban", filtroArquivado],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filtroArquivado === "arquivadas") params.set("arquivado", "true")
      if (filtroArquivado === "todas") params.set("arquivado", "todos")
      const query = params.toString()
      const res = await fetch(`/api/crm/oportunidades${query ? `?${query}` : ""}`)
      const data = await res.json()
      if (!Array.isArray(data)) throw new Error("Dados inválidos")
      return data.map((o: Oportunidade) => ({
        id: o.id,
        titulo: o.titulo,
        valorEstimado: o.valorEstimado,
        probabilidade: o.probabilidade,
        empresaNome: o.empresaNome,
        responsavelNome: o.responsavelNome,
        status: o.status,
        arquivado: o.arquivado ?? false,
        updatedAt: o.updatedAt,
      })) as OportunidadeCard[]
    },
  })

  useEffect(() => {
    if (dadosCarregados) setOportunidades(dadosCarregados)
  }, [dadosCarregados])

  const statusLookup = statuses.length > 0 ? statuses : STATUS_OPORTUNIDADE_PADRAO

  const colunasBase = statusExibidosNoKanban(statusLookup).map((col) => ({
    ...col,
    cards: oportunidades.filter((o) => o.status === col.nome),
  }))

  const nomesColunas = new Set(colunasBase.map((c) => c.nome))
  const colunasFaltantes = [...new Set(oportunidades.map((o) => o.status))]
    .filter((nome) => !nomesColunas.has(nome))
    .map((nome) => ({
      id: nome,
      nome,
      rotulo: nome,
      tipo: "OPORTUNIDADE",
      cor: null,
      ordem: null,
      ativo: true,
      exibirKanban: true,
      cards: oportunidades.filter((o) => o.status === nome),
    }))

  const colunas = [...colunasBase, ...colunasFaltantes]

  const handleDragStart = (event: DragStartEvent) => {
    const card = event.active.data.current?.oportunidade
    if (card) setActiveCard(card)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveCard(null)

    const { active, over } = event
    if (!over || active.id === over.id) return

    const oportunidade = active.data.current?.oportunidade as OportunidadeCard | undefined
    if (!oportunidade) return

    const novoStatus = over.id as string
    if (oportunidade.status === novoStatus) return

    const statusAntigo = oportunidade.status

    const camposValidos = validarCamposObrigatoriosOportunidade({
      status: novoStatus,
      valorEstimado: oportunidade.valorEstimado,
      probabilidade: oportunidade.probabilidade,
    })

    if (!camposValidos.valido) {
      setPendingCampos({
        id: oportunidade.id,
        status: novoStatus,
        statusAntigo,
        valorEstimado: oportunidade.valorEstimado,
        probabilidade: oportunidade.probabilidade,
        titulo: oportunidade.titulo,
      })
      setShowCamposModal(true)
      return
    }

    if (novoStatus === "FECHADO_PERDIDO") {
      setPendingMove({ id: oportunidade.id, status: novoStatus, statusAntigo })
      setMotivoPerda("")
      setShowMotivoPerda(true)
      setOportunidades((prev) =>
        prev.map((o) => (o.id === oportunidade.id ? { ...o, status: novoStatus } : o))
      )
      return
    }

    setOportunidades((prev) =>
      prev.map((o) => (o.id === oportunidade.id ? { ...o, status: novoStatus } : o))
    )

    try {
      const res = await fetch(`/api/crm/oportunidades/${oportunidade.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: novoStatus }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Erro ao alterar status")
      }
      toast.success(`Oportunidade movida para ${getLabel(novoStatus)}`)
    } catch (err: unknown) {
      setOportunidades((prev) =>
        prev.map((o) => (o.id === oportunidade.id ? { ...o, status: statusAntigo } : o))
      )
      toast.error(err instanceof Error ? err.message : "Erro ao alterar status")
    }
  }

  async function confirmarCampos() {
    if (!pendingCampos) return
    setShowCamposModal(false)
    setPendingCampos(null)

    const { id, status: novoStatus, statusAntigo, valorEstimado, probabilidade, titulo } = pendingCampos

    if (novoStatus === "FECHADO_PERDIDO") {
      setPendingMove({ id, status: novoStatus, statusAntigo })
      setMotivoPerda("")
      setShowMotivoPerda(true)
      setOportunidades((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: novoStatus } : o))
      )
      return
    }

    setOportunidades((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: novoStatus } : o))
    )

    try {
      const res = await fetch(`/api/crm/oportunidades/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: novoStatus, valorEstimado, probabilidade }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Erro ao alterar status")
      }
      toast.success(`Oportunidade movida para ${getLabel(novoStatus)}`)
    } catch (err: unknown) {
      setOportunidades((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: statusAntigo } : o))
      )
      toast.error(err instanceof Error ? err.message : "Erro ao alterar status")
    }
  }

  async function confirmarPerda() {
    if (!pendingMove || !motivoPerda.trim()) return

    try {
      const res = await fetch(`/api/crm/oportunidades/${pendingMove.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "FECHADO_PERDIDO", motivoPerda: motivoPerda.trim() }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Erro ao confirmar perda")
      toast.success("Oportunidade marcada como Perdida")
    } catch (err: unknown) {
      setOportunidades((prev) =>
        prev.map((o) => (o.id === pendingMove.id ? { ...o, status: pendingMove.statusAntigo } : o))
      )
      toast.error(err instanceof Error ? err.message : "Erro ao confirmar perda")
    }
    setShowMotivoPerda(false)
    setMotivoPerda("")
    setPendingMove(null)
  }

  function cancelarPerda() {
    if (pendingMove) {
      setOportunidades((prev) =>
        prev.map((o) => (o.id === pendingMove.id ? { ...o, status: pendingMove.statusAntigo } : o))
      )
    }
    setShowMotivoPerda(false)
    setMotivoPerda("")
    setPendingMove(null)
  }

  const arquivaveisNaColuna = (status: string) =>
    oportunidades.filter(
      (o) => o.status === status && podeArquivarOportunidade(o)
    )

  async function alterarArquivamento(oportunidade: OportunidadeCard, arquivado: boolean) {
    if (arquivandoId !== null) return
    setArquivandoId(oportunidade.id)
    try {
      const res = await fetch(`/api/crm/oportunidades/${oportunidade.id}/arquivar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ arquivado }),
      })
      const payload = await res.json().catch(() => null)
      if (!res.ok) throw new Error(payload?.error || "Erro ao arquivar oportunidade")

      setOportunidades((prev) =>
        filtroArquivado === "todas"
          ? prev.map((o) => (o.id === oportunidade.id ? { ...o, arquivado } : o))
          : prev.filter((o) => o.id !== oportunidade.id)
      )
      toast.success(arquivado ? "Oportunidade arquivada" : "Oportunidade desarquivada")
      refetch()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao arquivar oportunidade")
    } finally {
      setArquivandoId(null)
    }
  }

  async function confirmarArquivarTodos() {
    if (!colunaArquivarTodos) return
    const elegiveis = arquivaveisNaColuna(colunaArquivarTodos.status).map((o) => o.id)
    setColunaArquivarTodos(null)
    if (elegiveis.length === 0) {
      toast.info("Nenhum negócio fechado em meses anteriores para arquivar")
      return
    }

    setArquivandoTodos(true)
    try {
      const res = await fetch("/api/crm/oportunidades/arquivar-todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: colunaArquivarTodos.status }),
      })
      const payload = await res.json().catch(() => null)
      if (!res.ok) throw new Error(payload?.error || "Erro ao arquivar oportunidades")

      setOportunidades((prev) =>
        filtroArquivado === "todas"
          ? prev.map((o) => (elegiveis.includes(o.id) ? { ...o, arquivado: true } : o))
          : prev.filter((o) => !elegiveis.includes(o.id))
      )
      toast.success(`${payload?.arquivados ?? elegiveis.length} oportunidade(s) arquivada(s)`)
      refetch()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao arquivar oportunidades")
    } finally {
      setArquivandoTodos(false)
    }
  }

  if (loading || statusLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen animate-fade-in">
      <div className="flex items-center justify-between shrink-0 px-4 md:px-6 pt-4 md:pt-6 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-lg md:text-2xl font-bold text-slate-900 dark:text-slate-50 truncate">
            Kanban — Oportunidades CRM{info && <InfoButton content={info} />}
          </h1>
          <span className="text-[10px] md:text-xs text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 md:px-2 py-0.5 rounded-full whitespace-nowrap hidden sm:inline">
            Arraste os cards para mover
          </span>
        </div>
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          <div
            className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shadow-sm"
            role="group"
            aria-label="Filtro de arquivamento"
          >
            <button
              type="button"
              aria-pressed={filtroArquivado === "ativas"}
              onClick={() => setFiltroArquivado("ativas")}
              className={`flex items-center gap-1 px-2 py-1 text-[10px] md:text-xs font-medium rounded-md transition-colors ${
                filtroArquivado === "ativas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Inbox size={12} aria-hidden="true" />
              Ativas
            </button>
            <button
              type="button"
              aria-pressed={filtroArquivado === "arquivadas"}
              onClick={() => setFiltroArquivado("arquivadas")}
              className={`flex items-center gap-1 px-2 py-1 text-[10px] md:text-xs font-medium rounded-md transition-colors ${
                filtroArquivado === "arquivadas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Archive size={12} aria-hidden="true" />
              Arquivadas
            </button>
            <button
              type="button"
              aria-pressed={filtroArquivado === "todas"}
              onClick={() => setFiltroArquivado("todas")}
              className={`flex items-center gap-1 px-2 py-1 text-[10px] md:text-xs font-medium rounded-md transition-colors ${
                filtroArquivado === "todas"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <ArchiveRestore size={12} aria-hidden="true" />
              Todas
            </button>
          </div>
          <Link
            href="/comercial/crm/oportunidades"
            className="text-xs md:text-sm text-blue-600 hover:underline"
          >
            Lista
          </Link>
          <Link
            href="/comercial/crm/oportunidades/novo"
            className="inline-flex items-center gap-1 text-xs md:text-sm bg-blue-600 text-white px-2 md:px-3 py-1 md:py-1.5 rounded-lg hover:bg-blue-700"
          >
            <Plus size={14} /> <span className="hidden sm:inline">Nova Oportunidade</span>
            <span className="sm:hidden">Nova</span>
          </Link>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-4 md:px-6 pb-4 md:pb-6">
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex-1 min-h-0 flex gap-4 overflow-x-auto">
            {colunas.map((col) => {
              const arquivaveis = arquivaveisNaColuna(col.nome)
              const fechada = statusFechadoOportunidade(col.nome)
              return (
                <DroppableColumn
                  key={col.nome}
                  id={col.nome}
                  rotulo={col.rotulo || col.nome}
                  cor={col.cor}
                  count={col.cards.length}
                  info={
                    filtroArquivado !== "arquivadas" && fechada && arquivaveis.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setColunaArquivarTodos({
                            status: col.nome,
                            rotulo: col.rotulo || col.nome,
                          })
                        }
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        title={`Arquivar todos os negócios de ${col.rotulo || col.nome} fechados em meses anteriores`}
                      >
                        Arquivar todos
                      </button>
                    ) : null
                  }
                >
                  {col.cards.map((card) => (
                    <DraggableCard
                      key={`op-${card.id}`}
                      oportunidade={card}
                      arrastavel={!card.arquivado}
                      filtroArquivado={filtroArquivado}
                      arquivando={arquivandoId === card.id}
                      onArquivar={(oportunidade) => alterarArquivamento(oportunidade, true)}
                      onDesarquivar={(oportunidade) => alterarArquivamento(oportunidade, false)}
                    />
                  ))}
                </DroppableColumn>
              )
            })}
          </div>

          {activeCard && (
            <DragOverlay>
              <div className="bg-white dark:bg-slate-800 rounded-lg border border-blue-400 shadow-xl p-3 w-72 opacity-90">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                    #{activeCard.id}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900 mt-1">{activeCard.titulo}</p>
                {activeCard.empresaNome && (
                  <p className="text-xs text-slate-500 mt-0.5">{activeCard.empresaNome}</p>
                )}
              </div>
            </DragOverlay>
          )}
        </DndContext>
      </div>

      {showMotivoPerda && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={cancelarPerda}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Motivo da Perda
              </h3>
              <button
                onClick={cancelarPerda}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} className="text-slate-400" />
              </button>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
              Informe o motivo pelo qual esta oportunidade foi perdida:
            </p>
            <textarea
              value={motivoPerda}
              onChange={(e) => setMotivoPerda(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 min-h-[100px] resize-none"
              placeholder="Ex: Cliente optou por concorrente, orçamento acima do esperado..."
              autoFocus
            />
            <div className="flex gap-2 justify-end mt-4">
              <button
                onClick={cancelarPerda}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarPerda}
                disabled={!motivoPerda.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg transition-colors"
              >
                Confirmar Perda
              </button>
            </div>
          </div>
        </div>
      )}

      <CamposObrigatoriosOportunidadeModal
        open={showCamposModal}
        titulo="Preencha antes de mover"
        mensagem="Este estágio exige Valor Estimado e Probabilidade maiores que 1"
        statusDestino={pendingCampos?.status || null}
        oportunidadeId={pendingCampos?.id || null}
        oportunidadeTitulo={pendingCampos?.titulo || null}
        valorAtual={pendingCampos?.valorEstimado}
        probabilidadeAtual={pendingCampos?.probabilidade}
        onConfirm={confirmarCampos}
        onCancel={() => {
          setShowCamposModal(false)
          setPendingCampos(null)
        }}
      />

      <ConfirmModal
        open={colunaArquivarTodos !== null}
        title="Arquivar todos?"
        message={`Arquivar todos os negócios de ${colunaArquivarTodos?.rotulo || ""} fechados em meses anteriores?`}
        subMessage="O status dos negócios não muda. Eles apenas saem da visão ativa e ficam disponíveis no filtro Arquivadas."
        confirmLabel="Arquivar todos"
        loading={arquivandoTodos}
        variant="warning"
        onConfirm={confirmarArquivarTodos}
        onCancel={() => setColunaArquivarTodos(null)}
      />
    </div>
  )
}
