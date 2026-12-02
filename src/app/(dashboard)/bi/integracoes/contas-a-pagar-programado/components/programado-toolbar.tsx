"use client"

import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { FiltroCombo, type OpcaoFiltro } from "@/components/ui/filtro-combo"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  FORMATAR,
  type FiltrosProgramado,
  type MesProgramado,
} from "@/lib/bi/contas-pagar-programado-detalhe"

export interface OpcoesProgramado {
  fornecedor: OpcaoFiltro[]
  empresa: OpcaoFiltro[]
  situacao: OpcaoFiltro[]
}

interface Props {
  filtros: FiltrosProgramado
  onChange: (patch: Partial<FiltrosProgramado>) => void
  busca: string
  onBuscaChange: (valor: string) => void
  onLimpar: () => void
  totalItens: number
  totalFiltro: number
  opcoes: OpcoesProgramado
  meses: MesProgramado[]
  periodo: string
}

export function ProgramadoToolbar({
  filtros,
  onChange,
  busca,
  onBuscaChange,
  onLimpar,
  totalItens,
  totalFiltro,
  opcoes,
  meses,
  periodo,
}: Props) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <FiltroCombo
          id="cpp-fornecedor"
          rotulo="Fornecedor"
          opcoes={opcoes.fornecedor}
          valor={filtros.fornecedor}
          onChange={(valor) => onChange({ fornecedor: valor })}
          vazio="Todos"
          formatarValor={FORMATAR.valor}
        />
        <FiltroCombo
          id="cpp-empresa"
          rotulo="Empresa"
          opcoes={opcoes.empresa}
          valor={filtros.empresa}
          onChange={(valor) => onChange({ empresa: valor })}
          vazio="Todas"
          formatarValor={FORMATAR.valor}
        />
        <FiltroCombo
          id="cpp-situacao"
          rotulo="Situação"
          opcoes={opcoes.situacao}
          valor={filtros.situacao}
          onChange={(valor) => onChange({ situacao: valor })}
          vazio="Todas"
          formatarValor={FORMATAR.valor}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor="cpp-mes">Mês de vencimento</Label>
          <select
            id="cpp-mes"
            className="h-9 w-full rounded-lg border border-input bg-white px-2 text-sm text-slate-900 dark:bg-slate-800 dark:text-slate-100"
            value={filtros.mes}
            onChange={(e) => onChange({ mes: e.target.value })}
          >
            <option value="">Todos os meses</option>
            {meses.map((mes) => (
              <option key={mes.mes} value={mes.mes}>
                {mes.rotulo} — {FORMATAR.valor(mes.valor)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-1">
          <Label htmlFor="cpp-busca">Buscar nos títulos</Label>
          <div className="relative">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="cpp-busca"
              className="pl-9"
              placeholder="documento, fornecedor, referente..."
              value={busca}
              onChange={(e) => onBuscaChange(e.target.value)}
            />
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={onLimpar}
          className="mt-auto gap-2"
        >
          <X className="h-4 w-4" />
          Limpar filtros
        </Button>
      </div>

      <p
        role="status"
        aria-label={`${totalFiltro} de ${totalItens} parcelas no filtro`}
        className="mt-3 text-xs text-slate-500 dark:text-slate-400"
      >
        <strong className="text-slate-700 dark:text-slate-200">
          {FORMATAR.numero(totalFiltro)}
        </strong>{" "}
        {totalFiltro === 1 ? "parcela no filtro" : "parcelas no filtro"}
        {totalFiltro !== totalItens && (
          <span className="text-slate-400"> de {FORMATAR.numero(totalItens)} carregadas</span>
        )}
        <span className="text-slate-400"> · {periodo}</span>
      </p>
    </div>
  )
}
