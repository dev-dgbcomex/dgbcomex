"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react"
import { InfoButton } from "@/components/ui/info-button"
import { ConfirmModal } from "@/components/ui/confirm-modal"
import { getInfoContent } from "@/lib/info-content"
import {
  CATEGORIAS_CONTA,
  SERVICOS,
  servicosPorCategoria,
  type ContaServicoDTO,
} from "@/lib/contas-servicos"
import { ServicoLogo } from "./components/servico-logo"
import { CofreLogsCard } from "./components/cofre-logs-card"

export default function ContasServicosPage() {
  const info = getInfoContent("/admin/configuracoes/contas")
  const queryClient = useQueryClient()
  const [contas, setContas] = useState<ContaServicoDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [tipo, setTipo] = useState("")
  const [excluir, setExcluir] = useState<ContaServicoDTO | null>(null)
  const [excluindo, setExcluindo] = useState(false)

  async function carregar() {
    try {
      const res = await fetch("/api/admin/contas-servicos", { cache: "no-store" })
      if (!res.ok) throw new Error("Erro ao carregar")
      setContas(await res.json())
    } catch {
      toast.error("Erro ao carregar contas de serviços")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [])

  const filtradas = contas.filter((c) => {
    if (tipo && c.tipo !== tipo) return false
    if (!busca.trim()) return true
    const termo = busca.toLowerCase()
    return [
      c.nome,
      c.usuario ?? "",
      c.descricao ?? "",
      c.observacao ?? "",
      c.tipo,
      SERVICOS[c.tipo]?.label ?? "",
      c.url ?? "",
      c.porta != null ? String(c.porta) : "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(termo)
  })

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    try {
      const res = await fetch(`/api/admin/contas-servicos/${excluir.id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Erro ao excluir conta")
        return
      }
      toast.success("Conta excluída")
      setExcluir(null)
      await carregar()
      queryClient.invalidateQueries({ queryKey: ["cofre-logs"] })
    } catch {
      toast.error("Erro de conexão ao excluir conta")
    } finally {
      setExcluindo(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/configuracoes"
            aria-label="Voltar para Configurações"
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Settings className="text-indigo-600" size={22} />
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                Contas de Serviços
              </h1>
              {info && <InfoButton content={info} />}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Cofre de credenciais de serviços e equipamentos — acesso restrito a administradores
            </p>
          </div>
        </div>
        <Link
          href="/admin/configuracoes/contas/nova"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={16} />
          Nova Conta
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, usuário, descrição..."
            aria-label="Buscar contas"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          aria-label="Filtrar por serviço ou equipamento"
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-sm outline-none focus:border-indigo-500"
        >
          <option value="">Todos os serviços e equipamentos</option>
          {CATEGORIAS_CONTA.map((categoria) => (
            <optgroup key={categoria.id} label={categoria.label}>
              {servicosPorCategoria(categoria.id).map(([key, s]) => (
                <option key={key} value={key}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-500">
          <Loader2 size={20} className="mr-2 animate-spin" />
          Carregando contas...
        </div>
      ) : filtradas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 py-12 text-center">
          <KeyRound size={28} className="mx-auto mb-2 text-slate-400" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {contas.length === 0 ? "Nenhuma conta cadastrada" : "Nenhuma conta corresponde ao filtro"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Cadastre contas de Google, Microsoft, GitHub, Vercel ou equipamentos como Router,
            Servidor e DVD.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtradas.map((conta) => (
            <article
              key={conta.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-indigo-300 dark:hover:border-indigo-800 transition-colors"
            >
              <div className="flex items-start gap-3">
                <ServicoLogo tipo={conta.tipo} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/configuracoes/contas/${conta.id}`}
                      className="truncate font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      {conta.nome}
                    </Link>
                    {!conta.ativo && (
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-500">
                        Inativa
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {SERVICOS[conta.tipo]?.label ?? conta.tipo}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    href={`/admin/configuracoes/contas/${conta.id}`}
                    aria-label={`Abrir conta ${conta.nome}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                  >
                    <Eye size={15} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setExcluir(conta)}
                    aria-label={`Excluir conta ${conta.nome}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {conta.usuario && (
                <p className="mt-3 truncate text-xs text-slate-600 dark:text-slate-400">
                  {conta.usuario}
                </p>
              )}
              {(conta.url || conta.porta != null) && (
                <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
                  {[conta.url, conta.porta != null ? `porta ${conta.porta}` : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {conta.descricao && (
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{conta.descricao}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-600 dark:text-slate-300">
                  {conta.temSenha ? <EyeOff size={11} /> : <Eye size={11} />}
                  {conta.temSenha ? "Senha protegida" : "Sem senha"}
                </span>
                {conta.temSecret && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-amber-700 dark:text-amber-400">
                    <EyeOff size={11} />
                    Secret protegido
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <CofreLogsCard />

      <ConfirmModal
        open={Boolean(excluir)}
        title="Excluir conta de serviço"
        message={`Excluir "${excluir?.nome ?? ""}" e todos os links vinculados?`}
        subMessage="Esta ação não pode ser desfeita e será registrada nos logs do cofre."
        confirmLabel="Excluir"
        loading={excluindo}
        onConfirm={confirmarExclusao}
        onCancel={() => setExcluir(null)}
      />
    </div>
  )
}
