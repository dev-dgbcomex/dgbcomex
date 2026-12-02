"use client"

import { ChevronDown, ChevronRight } from "lucide-react"
import {
  FORMATAR,
  SITUACAO_PROGRAMADO_CLASSE,
  participacaoProgramado,
  rotuloDocumentoProgramado,
  rotuloSituacao,
  type GrupoFornecedorProgramado,
} from "@/lib/bi/contas-pagar-programado-detalhe"

interface Props {
  grupo: GrupoFornecedorProgramado
  expandido: boolean
  totalGeral: number
  onExpandir: (chave: string) => void
}

export function ProgramadoFornecedorCard({ grupo, expandido, totalGeral, onExpandir }: Props) {
  const participacao = participacaoProgramado(grupo.valor, totalGeral)

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-3 p-3">
        <button
          type="button"
          onClick={() => onExpandir(grupo.chave)}
          aria-expanded={expandido}
          aria-label={`Ver títulos de ${grupo.razao_social}`}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {expandido ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {grupo.razao_social}
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              {grupo.fornecedor} · {grupo.parcelas}{" "}
              {grupo.parcelas === 1 ? "parcela" : "parcelas"} · {grupo.documentos}{" "}
              {grupo.documentos === 1 ? "documento" : "documentos"} ·{" "}
              {participacao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do recorte
            </span>
          </span>
        </button>

        <span
          className="text-sm font-semibold text-slate-900 dark:text-slate-100"
          title="Valor bruto das parcelas"
        >
          {FORMATAR.valor(grupo.valor)}
        </span>
      </div>

      {expandido && (
        <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-900/50">
              <tr>
                {["Vencimento", "Documento", "Situação", "Referente"].map((titulo) => (
                  <th
                    key={titulo}
                    className="px-3 py-2 text-left font-medium tracking-wider text-slate-500 uppercase"
                  >
                    {titulo}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-medium tracking-wider text-slate-500 uppercase">
                  Valor da parcela
                </th>
                <th className="px-3 py-2 text-right font-medium tracking-wider text-slate-500 uppercase">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {grupo.itens.map((item, indice) => (
                <tr key={`${grupo.chave}-${item.documento}-${item.parcela}-${indice}`}>
                  <td className="px-3 py-1.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {FORMATAR.data(item.vencimento)}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {rotuloDocumentoProgramado(item)}
                    {item.emissao && (
                      <span className="block text-[10px] text-slate-400">
                        Emissão {FORMATAR.data(item.emissao)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-medium ${SITUACAO_PROGRAMADO_CLASSE[item.situacao]}`}
                    >
                      {rotuloSituacao(item.situacao)}
                    </span>
                    {item.dias_atraso > 0 && (
                      <span className="block text-[10px] text-red-600 dark:text-red-400">
                        {item.dias_atraso} {item.dias_atraso === 1 ? "dia" : "dias"} em atraso
                      </span>
                    )}
                  </td>
                  <td className="max-w-52 truncate px-3 py-1.5 text-slate-600 dark:text-slate-300">
                    {item.referente || "—"}
                  </td>
                  <td className="px-3 py-1.5 text-right whitespace-nowrap font-medium text-slate-700 dark:text-slate-200">
                    {FORMATAR.valor(item.valor_parcela)}
                  </td>
                  <td className="px-3 py-1.5 text-right whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {FORMATAR.valor(item.valor_saldo)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-slate-900/50">
              <tr className="font-medium text-slate-900 dark:text-slate-100">
                <td className="px-3 py-2" colSpan={4}>
                  Total de {grupo.razao_social}
                </td>
                <td className="px-3 py-2 text-right">{FORMATAR.valor(grupo.valor)}</td>
                <td className="px-3 py-2" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
