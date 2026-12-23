"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { ScrollText } from "lucide-react"
import type { QueryLogs } from "@/app/api/admin/logs/route"

const ACAO_LABEL: Record<string, string> = {
  criar: "Criação",
  editar: "Edição",
  excluir: "Exclusão",
  revelar_senha: "Senha revelada",
  revelar_secret: "Secret revelado",
  revelar_falha: "Revelação negada",
  criar_link: "Link adicionado",
  editar_link: "Link editado",
  excluir_link: "Link excluído",
}

export function CofreLogsCard() {
  const { data, isLoading } = useQuery<QueryLogs>({
    queryKey: ["cofre-logs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/logs?tipo=COFRE&limite=8", { cache: "no-store" })
      if (!res.ok) throw new Error("Erro ao carregar logs")
      return res.json()
    },
  })

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
          <ScrollText size={17} className="text-indigo-600" />
          Logs do Cofre
        </h2>
        <Link
          href="/admin/logs"
          className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Ver todos os logs
        </Link>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando logs...</p>
      ) : !data?.itens?.length ? (
        <p className="text-sm text-slate-500">Nenhum evento registrado ainda.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.itens.map((log) => (
            <li key={log.id} className="flex flex-wrap items-center gap-2 py-2 text-xs first:pt-0 last:pb-0">
              <span
                className={`rounded-md px-2 py-0.5 font-medium ${
                  log.acao === "revelar_falha"
                    ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                    : log.acao.startsWith("revelar")
                      ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {ACAO_LABEL[log.acao] ?? log.acao}
              </span>
              <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-300">
                {log.descricao}
              </span>
              {log.usuarioNome && (
                <span className="text-slate-400">por {log.usuarioNome}</span>
              )}
              <span className="text-slate-400">
                {log.createdAt
                  ? new Date(log.createdAt).toLocaleString("pt-BR")
                  : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
