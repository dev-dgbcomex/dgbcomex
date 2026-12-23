"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react"
import { InfoButton } from "@/components/ui/info-button"
import { getInfoContent } from "@/lib/info-content"
import { ContaForm } from "../components/conta-form"

export default function NovaContaServicoPage() {
  const router = useRouter()
  const info = getInfoContent("/admin/configuracoes/contas/nova")

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/configuracoes/contas"
          aria-label="Voltar para Contas de Serviços"
          className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="flex items-center gap-2">
          <KeyRound className="text-indigo-600" size={22} />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Nova Conta</h1>
          {info && <InfoButton content={info} />}
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 text-xs text-indigo-800 dark:text-indigo-300">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
        <span>
          Senhas e secrets são criptografados antes de serem salvos e nunca aparecem nas listagens.
          Para revelar um valor depois, será necessária sua senha de administrador.
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <ContaForm
          onSalvo={(conta) => router.push(`/admin/configuracoes/contas/${conta.id}`)}
          onCancelar={() => router.push("/admin/configuracoes/contas")}
        />
      </div>
    </div>
  )
}
