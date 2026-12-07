"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  DndContext,
  DragOverlay,
  useDraggable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { X } from "lucide-react"
import { OportunidadePedidoResumo } from "@/components/crm/oportunidade-pedido-resumo"
import { ConfirmModal } from "@/components/ui/confirm-modal"
import { useStatuses, statusExibidosNoKanban, type StatusConfig } from "@/hooks/use-statuses"
import { STATUS_OPORTUNIDADE_PADRAO } from "@/lib/crm/status-oportunidade"
import {
  validarCamposObrigatoriosOportunidade,
  normalizarStatusOportunidade,
} from "@/lib/crm/validacao-oportunidade"
import {
  podeArquivarOportunidade,
  statusFechadoOportunidade,
} from "@/lib/crm/arquivamento-oportunidade"
import { DroppableColumn, KanbanSkeleton } from "./kanban-column"
import { DecisaoAutomacaoModal } from "./decisao-automacao-modal"
import { CamposObrigatoriosOportunidadeModal } from "./campos-obrigatorios-oportunidade-modal"
import type { DecisaoPendente } from "@/lib/crm/automacoes-crm"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

interface OportunidadeCard {
  id: number
  titulo: string
  valorEstimado: string | null
  temPedidoVenda?: boolean
  statusPedidoVenda?: string | null
  valorFaturado?: string | number | null
  probabilidade: number | null
  empresaNome: string | null
  clienteNome: string | null
  responsavelNome: string | null
  status: string
  arquivado?: boolean
  updatedAt?: string | Date
}

type FiltroArquivado = "ativas" | "arquivadas" | "todas"

type KanbanStatus = StatusConfig

const valorFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })

function formatar(valor: string | null | undefined) {
  if (!valor) return null
  return valorFormatter.format(Number(valor))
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
      {(oportunidade.empresaNome || oportunidade.clienteNome) && (
        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
          {oportunidade.empresaNome || oportunidade.clienteNome}
        </p>
      )}
      {oportunidade.valorEstimado && (
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
          {formatar(oportunidade.valorEstimado)}
        </p>
      )}
      <div className="mt-2">
        <OportunidadePedidoResumo
          temPedidoVenda={oportunidade.temPedidoVenda}
          statusPedidoVenda={oportunidade.statusPedidoVenda}
          valorFaturado={oportunidade.valorFaturado}
        />
      </div>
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

export default function OportunidadesKanban({
  oportunidades,
  filtroArquivado = "ativas",
  onAtualizar,
}: {
  oportunidades: OportunidadeCard[]
  filtroArquivado?: FiltroArquivado
  onAtualizar?: () => void
}) {
  const { statuses, loading: statusLoading } = useStatuses("OPORTUNIDADE")
  const [activeCard, setActiveCard] = useState<OportunidadeCard | null>(null)
  const [data, setData] = useState<OportunidadeCard[]>(oportunidades)
  const [arquivandoId, setArquivandoId] = useState<number | null>(null)
  const [colunaArquivarTodos, setColunaArquivarTodos] = useState<{
    status: string
    rotulo: string
  } | null>(null)
  const [arquivandoTodos, setArquivandoTodos] = useState(false)

  useEffect(() => {
    setData(oportunidades)
  }, [oportunidades])

  const [showMotivoPerda, setShowMotivoPerda] = useState(false)
  const [motivoPerda, setMotivoPerda] = useState("")
  const [pendingMove, setPendingMove] = useState<{
    id: number
    status: string
    statusAntigo: string
  } | null>(null)
  const [decisaoPendente, setDecisaoPendente] = useState<DecisaoPendente | null>(null)
  const [pendingDecision, setPendingDecision] = useState<{
    id: number
    status: string
    statusAntigo: string
    motivoPerda?: string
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

  const hasStatuses = statuses.length > 0
  const effectiveStatuses: KanbanStatus[] = hasStatuses ? statuses : STATUS_OPORTUNIDADE_PADRAO
  const effectiveLoading = statusLoading && !hasStatuses

  const getLabelSafe = (nome: string) => {
    if (hasStatuses) {
      const s = statuses.find((s: StatusConfig) => s.nome === nome)
      return s?.rotulo || nome
    }
    return STATUS_OPORTUNIDADE_PADRAO.find((s) => s.nome === nome)?.rotulo || nome
  }

  const exibir = data.length > 0 ? data : oportunidades

  const colunas = statusExibidosNoKanban(effectiveStatuses).map((col: KanbanStatus) => ({
    ...col,
    cards: (data.length > 0 ? data : oportunidades).filter(
      (o: OportunidadeCard) => normalizarStatusOportunidade(o.status) === col.nome
    ),
  }))

  const arquivaveisNaColuna = (status: string) =>
    data.filter(
      (o) => normalizarStatusOportunidade(o.status) === status && podeArquivarOportunidade(o)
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

      setData((prev) =>
        filtroArquivado === "todas"
          ? prev.map((o) => (o.id === oportunidade.id ? { ...o, arquivado } : o))
          : prev.filter((o) => o.id !== oportunidade.id)
      )
      toast.success(arquivado ? "Oportunidade arquivada" : "Oportunidade desarquivada")
      onAtualizar?.()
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

      setData((prev) =>
        filtroArquivado === "todas"
          ? prev.map((o) => (elegiveis.includes(o.id) ? { ...o, arquivado: true } : o))
          : prev.filter((o) => !elegiveis.includes(o.id))
      )
      toast.success(`${payload?.arquivados ?? elegiveis.length} oportunidade(s) arquivada(s)`)
      onAtualizar?.()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao arquivar oportunidades")
    } finally {
      setArquivandoTodos(false)
    }
  }

  const handleDragStart = (event: any) => {
    const card = event.active.data.current?.oportunidade
    if (card) setActiveCard(card)
  }
  const handleDragEnd = async (event: any) => {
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
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === oportunidade.id ? { ...o, status: novoStatus } : o
        )
      )
      return
    }

    setData((prev) =>
      prev.map((o: OportunidadeCard) =>
        o.id === oportunidade.id ? { ...o, status: novoStatus } : o
      )
    )

    try {
      const res = await fetch(`/api/crm/oportunidades/${oportunidade.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: novoStatus }),
      })
      const payload = await res.json().catch(() => null)
      if (res.status === 409 && payload?.decisaoPendente) {
        setDecisaoPendente(payload.decisaoPendente)
        setPendingDecision({ id: oportunidade.id, status: novoStatus, statusAntigo })
        toast.info(payload.error)
        return
      }
      if (!res.ok) {
        throw new Error(payload?.error || "Erro ao alterar status")
      }
      toast.success(`Oportunidade movida para ${getLabelSafe(novoStatus)}`)
      for (const aviso of payload?.automacao?.avisos || []) toast.info(aviso)
    } catch (err: unknown) {
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === oportunidade.id ? { ...o, status: statusAntigo } : o
        )
      )
      toast.error(err instanceof Error ? err.message : "Erro ao mover oportunidade")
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
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === id ? { ...o, status: novoStatus } : o
        )
      )
      return
    }

    setData((prev) =>
      prev.map((o: OportunidadeCard) =>
        o.id === id ? { ...o, status: novoStatus } : o
      )
    )

    try {
      const res = await fetch(`/api/crm/oportunidades/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: novoStatus, valorEstimado, probabilidade }),
      })
      const payload = await res.json().catch(() => null)
      if (res.status === 409 && payload?.decisaoPendente) {
        setDecisaoPendente(payload.decisaoPendente)
        setPendingDecision({ id, status: novoStatus, statusAntigo })
        toast.info(payload.error)
        return
      }
      if (!res.ok) {
        throw new Error(payload?.error || "Erro ao alterar status")
      }
      toast.success(`Oportunidade movida para ${getLabelSafe(novoStatus)}`)
      for (const aviso of payload?.automacao?.avisos || []) toast.info(aviso)
    } catch (err: unknown) {
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === id ? { ...o, status: statusAntigo } : o
        )
      )
      toast.error(err instanceof Error ? err.message : "Erro ao mover oportunidade")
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
      const payload = await res.json().catch(() => null)
      if (res.status === 409 && payload?.decisaoPendente) {
        setDecisaoPendente(payload.decisaoPendente)
        setPendingDecision({
          id: pendingMove.id,
          status: pendingMove.status,
          statusAntigo: pendingMove.statusAntigo,
          motivoPerda: motivoPerda.trim(),
        })
        toast.info(payload.error)
        setShowMotivoPerda(false)
        setMotivoPerda("")
        setPendingMove(null)
        return
      }
      if (!res.ok) throw new Error(payload?.error || "Erro ao confirmar perda")
      toast.success("Oportunidade marcada como Perdida")
      for (const aviso of payload?.automacao?.avisos || []) toast.info(aviso)
    } catch (err: unknown) {
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === pendingMove.id ? { ...o, status: pendingMove.statusAntigo } : o
        )
      )
      toast.error(err instanceof Error ? err.message : "Erro ao confirmar perda")
    }
    setShowMotivoPerda(false)
    setMotivoPerda("")
    setPendingMove(null)
  }

  function cancelarPerda() {
    if (pendingMove) {
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === pendingMove.id ? { ...o, status: pendingMove.statusAntigo } : o
        )
      )
    }
    setShowMotivoPerda(false)
    setMotivoPerda("")
    setPendingMove(null)
  }

  async function confirmarDecisao(valor: string) {
    if (!pendingDecision) return
    try {
      const res = await fetch(`/api/crm/oportunidades/${pendingDecision.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: pendingDecision.status,
          motivoPerda: pendingDecision.motivoPerda,
          decisao: valor,
        }),
      })
      const payload = await res.json().catch(() => null)
      if (!res.ok) throw new Error(payload?.error || "Erro ao aplicar decisão")
      toast.success("Automação aplicada com sucesso")
      for (const aviso of payload?.automacao?.avisos || []) toast.info(aviso)
      setDecisaoPendente(null)
      setPendingDecision(null)
    } catch (err: unknown) {
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === pendingDecision.id ? { ...o, status: pendingDecision.statusAntigo } : o
        )
      )
      toast.error(err instanceof Error ? err.message : "Erro ao aplicar decisão")
      setDecisaoPendente(null)
      setPendingDecision(null)
    }
  }

  function cancelarDecisao() {
    if (pendingDecision) {
      setData((prev) =>
        prev.map((o: OportunidadeCard) =>
          o.id === pendingDecision.id ? { ...o, status: pendingDecision.statusAntigo } : o
        )
      )
    }
    setDecisaoPendente(null)
    setPendingDecision(null)
  }

  if (effectiveLoading) {
    return <KanbanSkeleton />
  }

  return (
    <div className="flex flex-col h-[calc(100vh-280px)]">
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex-1 min-h-0 flex gap-4 overflow-x-auto pb-2">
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
                        setColunaArquivarTodos({ status: col.nome, rotulo: col.rotulo || col.nome })
                      }
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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
              {(activeCard.empresaNome || activeCard.clienteNome) && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeCard.empresaNome || activeCard.clienteNome}
                </p>
              )}
              <div className="mt-2">
                <OportunidadePedidoResumo
                  temPedidoVenda={activeCard.temPedidoVenda}
                  statusPedidoVenda={activeCard.statusPedidoVenda}
                  valorFaturado={activeCard.valorFaturado}
                />
              </div>
            </div>
          </DragOverlay>
        )}
      </DndContext>

      <DialogPrimitive.Root
        open={showMotivoPerda}
        onOpenChange={(next) => {
          if (!next) cancelarPerda()
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white dark:bg-slate-900 shadow-xl border border-slate-200 dark:border-slate-800 p-6 outline-none">
            <div className="flex items-center justify-between mb-4">
              <DialogPrimitive.Title className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Motivo da Perda
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label="Fechar"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} className="text-slate-400" />
              </DialogPrimitive.Close>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
              Informe o motivo pelo qual esta oportunidade foi perdida:
            </p>
            <textarea
              value={motivoPerda}
              onChange={(e) => setMotivoPerda(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 min-h-[100px] resize-none"
              placeholder="Ex: Cliente optou por concorrente, orçamento acima do esperado..."
              aria-label="Motivo da perda"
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
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <DecisaoAutomacaoModal
        open={!!decisaoPendente}
        titulo="Decisão necessária"
        mensagem={decisaoPendente?.mensagem || ""}
        opcoes={(decisaoPendente?.opcoes || []).map((opcao) => ({
          valor: opcao.valor,
          rotulo: opcao.rotulo,
          descricao: opcao.descricao,
        }))}
        onEscolher={confirmarDecisao}
        onCancel={cancelarDecisao}
      />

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
