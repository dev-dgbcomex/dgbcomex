"use client"

import { useState, type FormEvent } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Copy, Eye, Loader2, Lock, ShieldCheck, X } from "lucide-react"
import { toast } from "sonner"

interface ConfirmarSenhaModalProps {
  open: boolean
  contaId: number
  contaNome: string
  campo: "senha" | "secret" | null
  onClose: () => void
}

export function ConfirmarSenhaModal({
  open,
  contaId,
  contaNome,
  campo,
  onClose,
}: ConfirmarSenhaModalProps) {
  const [senhaAdmin, setSenhaAdmin] = useState("")
  const [valor, setValor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState("")

  function fechar() {
    setSenhaAdmin("")
    setValor(null)
    setErro("")
    setLoading(false)
    onClose()
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    if (!campo || !senhaAdmin) return
    setLoading(true)
    setErro("")
    try {
      const res = await fetch(`/api/admin/contas-servicos/${contaId}/revelar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senhaAdmin, campo }),
        cache: "no-store",
      })
      const data = await res.json()
      if (!res.ok) {
        setErro(data.error || "Não foi possível revelar o segredo")
        return
      }
      setValor(String(data.valor ?? ""))
      setSenhaAdmin("")
    } catch {
      setErro("Erro de conexão ao revelar o segredo")
    } finally {
      setLoading(false)
    }
  }

  async function copiar() {
    if (valor == null) return
    try {
      await navigator.clipboard.writeText(valor)
      toast.success("Copiado para a área de transferência")
    } catch {
      toast.error("Não foi possível copiar")
    }
  }

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) fechar()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
          onClick={fechar}
        />
        <DialogPrimitive.Popup className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none">
          <div className="relative w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl animate-fade-in">
            <DialogPrimitive.Close
              aria-label="Fechar"
              onClick={fechar}
              className="absolute right-3 top-3 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              <X size={18} />
            </DialogPrimitive.Close>

            <div className="p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                {valor == null ? <ShieldCheck size={22} /> : <Eye size={22} />}
              </div>
              <DialogPrimitive.Title className="text-lg font-semibold text-slate-900 dark:text-slate-50 mb-1">
                {valor == null
                  ? `Confirmar senha para revelar ${campo === "secret" ? "secret" : "senha"}`
                  : `${campo === "secret" ? "Secret" : "Senha"} de ${contaNome}`}
              </DialogPrimitive.Title>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {valor == null
                  ? "Digite sua própria senha de administrador. Esta ação ficará registrada nos logs do cofre."
                  : "O valor fica visível apenas enquanto este modal estiver aberto e é apagado ao fechar."}
              </p>

              {valor == null ? (
                <form onSubmit={confirmar} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="senha-admin-cofre"
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Sua senha de administrador
                    </label>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="senha-admin-cofre"
                        type="password"
                        autoComplete="current-password"
                        value={senhaAdmin}
                        onChange={(e) => setSenhaAdmin(e.target.value)}
                        placeholder="Digite sua senha"
                        className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                        autoFocus
                      />
                    </div>
                  </div>
                  {erro && (
                    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                      {erro}
                    </p>
                  )}
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={fechar}
                      disabled={loading}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !senhaAdmin}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {loading && <Loader2 size={14} className="animate-spin" />}
                      Revelar
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-5 space-y-3">
                  <label
                    htmlFor="valor-revelado-cofre"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Valor revelado
                  </label>
                  <textarea
                    id="valor-revelado-cofre"
                    readOnly
                    value={valor}
                    rows={3}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-sm text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={fechar}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Fechar e apagar
                    </button>
                    <button
                      type="button"
                      onClick={copiar}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      <Copy size={14} />
                      Copiar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
