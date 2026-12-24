"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Pencil,
  ShieldCheck,
  User2,
} from "lucide-react"
import { InfoButton } from "@/components/ui/info-button"
import { getInfoContent } from "@/lib/info-content"
import { ehUrlClicavel, SERVICOS, type ContaServicoDTO } from "@/lib/contas-servicos"
import type { ContaServicoLink } from "@/lib/db/schema/contas-servicos"
import { ServicoLogo } from "../components/servico-logo"
import { ContaForm } from "../components/conta-form"
import { ConfirmarSenhaModal } from "../components/confirmar-senha-modal"
import { LinksCard } from "../components/links-card"
import { CofreLogsCard } from "../components/cofre-logs-card"

type DetalheConta = ContaServicoDTO & { links: ContaServicoLink[] }

export default function DetalheContaServicoPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const info = getInfoContent("/admin/configuracoes/contas/[id]")
  const [conta, setConta] = useState<DetalheConta | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState("")
  const [editando, setEditando] = useState(false)
  const [revelarCampo, setRevelarCampo] = useState<"senha" | "secret" | null>(null)

  const carregar = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/contas-servicos/${id}`, { cache: "no-store" })
      const data = await res.json()
      if (!res.ok) {
        setErro(data.error || "Conta não encontrada")
        return
      }
      setConta(data)
      setErro("")
    } catch {
      setErro("Erro de conexão ao carregar conta")
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    carregar()
  }, [carregar])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500">
        <Loader2 size={20} className="mr-2 animate-spin" />
        Carregando conta...
      </div>
    )
  }

  if (erro || !conta) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/configuracoes/contas"
          className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline"
        >
          <ArrowLeft size={15} />
          Voltar
        </Link>
        <p role="alert" className="text-sm text-red-600">
          {erro || "Conta não encontrada"}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/configuracoes/contas"
          aria-label="Voltar para Contas de Serviços"
          className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft size={20} />
        </Link>
        <ServicoLogo tipo={conta.tipo} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-2xl font-bold text-slate-900 dark:text-slate-50">
              {conta.nome}
            </h1>
            {info && <InfoButton content={info} />}
            {!conta.ativo && (
              <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-500">
                Inativa
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {SERVICOS[conta.tipo]?.label ?? conta.tipo}
            {conta.criadoPorNome ? ` · criada por ${conta.criadoPorNome}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditando((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Pencil size={14} />
          {editando ? "Fechar edição" : "Editar"}
        </button>
      </div>

      {editando && (
        <section className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            Editar dados da conta
          </h2>
          <ContaForm
            conta={conta}
            onSalvo={(atualizada) => {
              setConta((prev) => ({
                ...(prev as DetalheConta),
                ...atualizada,
              }))
              setEditando(false)
            }}
            onCancelar={() => setEditando(false)}
          />
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck size={17} className="text-indigo-600" />
            Credenciais
          </h2>

          <div className="flex items-center gap-2 text-sm">
            <User2 size={15} className="text-slate-400" />
            <span className="text-slate-500">Usuário:</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {conta.usuario || "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950 p-3">
            <div className="flex items-center gap-2 text-sm">
              <EyeOff size={15} className="text-slate-400" />
              <span className="text-slate-600 dark:text-slate-300">Senha</span>
              <span className="font-mono text-xs text-slate-400">
                {conta.temSenha ? "••••••••" : "Não cadastrada"}
              </span>
            </div>
            {conta.temSenha && (
              <button
                type="button"
                onClick={() => setRevelarCampo("senha")}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Eye size={12} />
                Revelar
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950 p-3">
            <div className="flex items-center gap-2 text-sm">
              <KeyRound size={15} className="text-slate-400" />
              <span className="text-slate-600 dark:text-slate-300">Secret / 2FA</span>
              <span className="font-mono text-xs text-slate-400">
                {conta.temSecret ? "••••••••" : "Não cadastrado"}
              </span>
            </div>
            {conta.temSecret && (
              <button
                type="button"
                onClick={() => setRevelarCampo("secret")}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Eye size={12} />
                Revelar
              </button>
            )}
          </div>

          {conta.url && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Globe size={15} className="text-slate-400" />
              <span className="text-slate-500">Endereço:</span>
              <code className="break-all rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                {conta.url}
              </code>
              {ehUrlClicavel(conta.url) && (
                <a
                  href={conta.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Abrir site do serviço
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          )}
          {conta.porta != null && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">Porta:</span>
              <code className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                {conta.porta}
              </code>
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            Para revelar qualquer segredo é exigida sua senha de administrador; cada revelação fica
            registrada nos logs.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Descrição e Observação
          </h2>
          <div>
            <p className="text-xs font-medium text-slate-500">Descrição</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
              {conta.descricao || "—"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Observação</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
              {conta.observacao || "—"}
            </p>
          </div>
          {(conta.criadoPorNome || conta.atualizadoPorNome) && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 text-[11px] text-slate-400">
              {conta.criadoPorNome && `Criada por ${conta.criadoPorNome}`}
              {conta.atualizadoPorNome && ` · Atualizada por ${conta.atualizadoPorNome}`}
            </div>
          )}
        </section>
      </div>

      <LinksCard
        contaId={conta.id}
        links={conta.links ?? []}
        onAlterado={() => {
          carregar()
        }}
      />

      <CofreLogsCard />

      <ConfirmarSenhaModal
        open={Boolean(revelarCampo)}
        contaId={conta.id}
        contaNome={conta.nome}
        campo={revelarCampo}
        onClose={() => setRevelarCampo(null)}
      />
    </div>
  )
}
