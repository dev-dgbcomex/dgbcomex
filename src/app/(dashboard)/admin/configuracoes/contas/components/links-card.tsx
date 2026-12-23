"use client"

import { useEffect, useState, type FormEvent } from "react"
import { ExternalLink, FileText, Loader2, Pencil, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { LABEL_TIPO_LINK, TIPOS_LINK, type TipoLink } from "@/lib/contas-servicos"
import type { ContaServicoLink } from "@/lib/db/schema/contas-servicos"
import { ConfirmModal } from "@/components/ui/confirm-modal"

interface LinksCardProps {
  contaId: number
  links: ContaServicoLink[]
  onAlterado?: () => void
}

const VAZIO = { titulo: "", url: "", tipo: "link" as TipoLink, observacao: "" }

export function LinksCard({ contaId, links, onAlterado }: LinksCardProps) {
  const [itens, setItens] = useState<ContaServicoLink[]>(links)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [editando, setEditando] = useState<ContaServicoLink | null>(null)
  const [form, setForm] = useState(VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [excluir, setExcluir] = useState<ContaServicoLink | null>(null)

  useEffect(() => {
    setItens(links)
  }, [links])

  async function recarregar() {
    const res = await fetch(`/api/admin/contas-servicos/${contaId}/links`, { cache: "no-store" })
    if (res.ok) setItens(await res.json())
    onAlterado?.()
  }

  function abrirNovo() {
    setEditando(null)
    setForm(VAZIO)
    setMostrarForm(true)
  }

  function abrirEdicao(link: ContaServicoLink) {
    setEditando(link)
    setForm({
      titulo: link.titulo,
      url: link.url,
      tipo: (TIPOS_LINK.includes(link.tipo as TipoLink) ? link.tipo : "link") as TipoLink,
      observacao: link.observacao ?? "",
    })
    setMostrarForm(true)
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    try {
      const url = editando
        ? `/api/admin/contas-servicos/${contaId}/links/${editando.id}`
        : `/api/admin/contas-servicos/${contaId}/links`
      const res = await fetch(url, {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: form.titulo.trim(),
          url: form.url.trim(),
          tipo: form.tipo,
          observacao: form.observacao.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Erro ao salvar link")
        return
      }
      toast.success(editando ? "Link atualizado" : "Link adicionado")
      setMostrarForm(false)
      setEditando(null)
      setForm(VAZIO)
      await recarregar()
    } catch {
      toast.error("Erro de conexão ao salvar link")
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarExclusao() {
    if (!excluir) return
    try {
      const res = await fetch(`/api/admin/contas-servicos/${contaId}/links/${excluir.id}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Erro ao excluir link")
        return
      }
      toast.success("Link excluído")
      setExcluir(null)
      await recarregar()
    } catch {
      toast.error("Erro de conexão ao excluir link")
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <FileText size={17} className="text-indigo-600" />
            Links e Arquivos ({itens.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Referências para pastas, documentos, repositórios ou arquivos desta conta
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNovo}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={14} />
          Adicionar link
        </button>
      </div>

      {mostrarForm && (
        <form
          onSubmit={salvar}
          className="mb-4 space-y-3 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 p-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="link-titulo" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Título *
              </label>
              <input
                id="link-titulo"
                required
                value={form.titulo}
                onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                placeholder="Ex.: Drive de documentos"
                className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="link-tipo" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tipo
              </label>
              <select
                id="link-tipo"
                value={form.tipo}
                onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value as TipoLink }))}
                className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-sm outline-none focus:border-indigo-500"
              >
                {TIPOS_LINK.map((t) => (
                  <option key={t} value={t}>
                    {LABEL_TIPO_LINK[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="link-url" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              URL *
            </label>
            <input
              id="link-url"
              type="url"
              required
              value={form.url}
              onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="https://drive.google.com/..."
              className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="link-observacao" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Observação
            </label>
            <input
              id="link-observacao"
              value={form.observacao}
              onChange={(e) => setForm((f) => ({ ...f, observacao: e.target.value }))}
              placeholder="O que tem neste link"
              className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setMostrarForm(false)
                setEditando(null)
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <X size={13} />
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {salvando && <Loader2 size={13} className="animate-spin" />}
              {editando ? "Atualizar" : "Adicionar"}
            </button>
          </div>
        </form>
      )}

      {itens.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-6 text-center text-sm text-slate-500">
          Nenhum link cadastrado ainda.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {itens.map((link) => (
            <li key={link.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <span className="mt-0.5 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {LABEL_TIPO_LINK[link.tipo as TipoLink] ?? link.tipo}
              </span>
              <div className="min-w-0 flex-1">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <span className="truncate">{link.titulo}</span>
                  <ExternalLink size={12} className="shrink-0" />
                </a>
                <p className="truncate text-xs text-slate-500">{link.url}</p>
                {link.observacao && (
                  <p className="mt-0.5 text-xs text-slate-500">{link.observacao}</p>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => abrirEdicao(link)}
                  aria-label={`Editar link ${link.titulo}`}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setExcluir(link)}
                  aria-label={`Excluir link ${link.titulo}`}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={Boolean(excluir)}
        title="Excluir link"
        message={`Excluir "${excluir?.titulo ?? ""}"?`}
        confirmLabel="Excluir"
        onConfirm={confirmarExclusao}
        onCancel={() => setExcluir(null)}
      />
    </section>
  )
}
