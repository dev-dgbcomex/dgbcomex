"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { usePathname } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, Download, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InfoButton } from "@/components/ui/info-button"
import BotaoImportarApi from "@/components/integracao/BotaoImportarApi"
import { KpiCard } from "@/components/ui/kpi-card"
import { getInfoContent } from "@/lib/info-content"
import { resolverIntegracaoBi } from "@/lib/bi/integracao-bi"
import {
  FILTROS_PROGRAMADO_VAZIOS,
  FORMATAR,
  agruparProgramadoPorEmpresa,
  agruparProgramadoPorFornecedor,
  agruparProgramadoPorSituacao,
  filtrarProgramado,
  fornecedorProgramado,
  mesesDisponiveisProgramado,
  rotuloSituacao,
  seriePorMesProgramado,
  totalProgramado,
  type DetalheContasPagarProgramado,
  type FiltrosProgramado,
  type ItemProgramado,
} from "@/lib/bi/contas-pagar-programado-detalhe"
import { ProgramadoCharts } from "./components/programado-charts"
import { ProgramadoFornecedorCard } from "./components/programado-fornecedor-card"
import { ProgramadoToolbar, type OpcoesProgramado } from "./components/programado-toolbar"
import { exportarCsvProgramado } from "./components/programado-csv"

interface IntegracaoBi {
  id: number
  nome: string
  baseUrl: string
}

function opcoesDe(itens: ItemProgramado[]): OpcoesProgramado {
  const fornecedor = new Map<string, OpcoesProgramado["fornecedor"][number]>()
  const empresa = new Map<string, OpcoesProgramado["empresa"][number]>()
  const situacao = new Map<string, OpcoesProgramado["situacao"][number]>()

  for (const item of itens) {
    const nomeFornecedor = fornecedorProgramado(item)
    const fornecedorAtual = fornecedor.get(nomeFornecedor) ?? {
      rotulo: nomeFornecedor,
      codigo: item.fornecedor,
      ocorrencias: 0,
      valor: 0,
    }
    fornecedorAtual.ocorrencias += 1
    fornecedorAtual.valor += item.valor_parcela
    fornecedor.set(nomeFornecedor, fornecedorAtual)

    const nomeEmpresa = item.empresa || "—"
    const empresaAtual = empresa.get(nomeEmpresa) ?? {
      rotulo: nomeEmpresa,
      ocorrencias: 0,
      valor: 0,
    }
    empresaAtual.ocorrencias += 1
    empresaAtual.valor += item.valor_parcela
    empresa.set(nomeEmpresa, empresaAtual)

    const nomeSituacao = rotuloSituacao(item.situacao)
    const situacaoAtual = situacao.get(nomeSituacao) ?? {
      rotulo: nomeSituacao,
      codigo: item.situacao,
      ocorrencias: 0,
      valor: 0,
    }
    situacaoAtual.ocorrencias += 1
    situacaoAtual.valor += item.valor_parcela
    situacao.set(nomeSituacao, situacaoAtual)
  }

  const ordenar = <T extends { valor: number; rotulo: string }>(mapa: Map<string, T>) =>
    [...mapa.values()].sort(
      (a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, "pt-BR")
    )

  return {
    fornecedor: ordenar(fornecedor),
    empresa: ordenar(empresa),
    situacao: [...situacao.values()],
  }
}

export default function ContasPagarProgramadoDetalhePage() {
  const pathname = usePathname()
  const info = getInfoContent(pathname)
  const [filtros, setFiltros] = useState<FiltrosProgramado>(FILTROS_PROGRAMADO_VAZIOS)
  const [busca, setBusca] = useState("")
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set())

  const { data: integracoes } = useQuery<IntegracaoBi[]>({
    queryKey: ["bi-integracao-listar"],
    queryFn: async () => {
      const res = await fetch("/api/integracao/listar?tela=bi")
      if (!res.ok) throw new Error("Falha ao listar integrações")
      const corpo = await res.json()
      return Array.isArray(corpo) ? corpo : (corpo.integracoes ?? [])
    },
    staleTime: 600000,
  })

  const integracao = useMemo(
    () =>
      resolverIntegracaoBi(
        integracoes,
        "Contas a Pagar Programado",
        /contas-a-pagar-programado/i
      ),
    [integracoes]
  )

  const { data: detalhe, isLoading, isFetching, error, refetch } =
    useQuery<DetalheContasPagarProgramado>({
      queryKey: ["contas-pagar-programado-detalhe", integracao?.id],
      enabled: Boolean(integracao?.id),
      queryFn: async () => {
        const res = await fetch(
          `/api/integracao/${integracao!.id}/detalhe/contas-pagar-programado-detalhe`
        )
        if (!res.ok) {
          const corpo = await res.json().catch(() => null)
          throw new Error(corpo?.detail ?? corpo?.error ?? `Falha na API (${res.status})`)
        }
        return res.json()
      },
    })

  async function importarDaApi() {
    const resultado = await refetch()
    if (resultado.error) throw resultado.error
  }

  const itens = useMemo(
    () => (detalhe ? filtrarProgramado(detalhe.itens, filtros, busca) : []),
    [detalhe, filtros, busca]
  )
  const grupos = useMemo(() => agruparProgramadoPorFornecedor(itens), [itens])
  const total = useMemo(() => totalProgramado(itens), [itens])
  const serie = useMemo(() => seriePorMesProgramado(itens), [itens])
  const porEmpresa = useMemo(() => agruparProgramadoPorEmpresa(itens), [itens])
  const porSituacao = useMemo(() => agruparProgramadoPorSituacao(itens), [itens])
  const meses = useMemo(
    () => mesesDisponiveisProgramado(detalhe?.itens ?? []),
    [detalhe]
  )
  const opcoes = useMemo(() => opcoesDe(detalhe?.itens ?? []), [detalhe])

  const empresasGrafico = useMemo(
    () =>
      porEmpresa.map((grupo) => ({
        ...grupo,
        rotulo: grupo.rotulo === "—" ? "—" : `Empresa ${grupo.rotulo}`,
      })),
    [porEmpresa]
  )

  const fornecedoresGrafico = useMemo(
    () =>
      grupos.map((grupo) => ({
        chave: grupo.chave,
        rotulo: grupo.razao_social,
        parcelas: grupo.parcelas,
        documentos: grupo.documentos,
        valor: grupo.valor,
      })),
    [grupos]
  )

  const parcelasMes = useMemo(() => {
    if (!detalhe) return 0
    return detalhe.itens.filter((item) => item.vencimento?.startsWith(detalhe.referencia.mes))
      .length
  }, [detalhe])

  const limpar = () => {
    setFiltros(FILTROS_PROGRAMADO_VAZIOS)
    setBusca("")
    setExpandidos(new Set())
  }

  const alternar = (chave: string) => {
    setExpandidos((atual) => {
      const proximo = new Set(atual)
      if (proximo.has(chave)) proximo.delete(chave)
      else proximo.add(chave)
      return proximo
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/bi/integracoes"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </Link>
          <div>
            <h1 className="flex items-center text-xl font-semibold text-slate-900 dark:text-slate-100">
              Contas a Pagar Programado — Títulos em aberto
              {info && <InfoButton content={info} />}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Títulos em aberto no ERP a partir de {FORMATAR.data(detalhe?.referencia.inicio_mes)}.
              O valor é a <strong>parcela bruta</strong> (<code>Valor_Parcela</code>), como no
              card; o saldo aparece em cada título.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => exportarCsvProgramado(itens, detalhe?.referencia.mes ?? "atual")}
            disabled={!itens.length}
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </Button>
          <Button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-2"
            title="Busca os títulos novamente no ERP"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            Recarregar do ERP
          </Button>
          <BotaoImportarApi tela="bi" integracao={integracao} aoImportar={importarDaApi} />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          <p>{error instanceof Error ? error.message : "Erro ao carregar"}</p>
          <p className="mt-1 text-xs">
            Os botões acima continuam disponíveis para tentar de novo. Nada foi apagado.
          </p>
        </div>
      )}

      {detalhe && (
        <ProgramadoToolbar
          filtros={filtros}
          onChange={(patch) => setFiltros((atual) => ({ ...atual, ...patch }))}
          busca={busca}
          onBuscaChange={setBusca}
          onLimpar={limpar}
          totalItens={detalhe.itens.length}
          totalFiltro={itens.length}
          opcoes={opcoes}
          meses={meses}
          periodo={`Vencimentos de ${FORMATAR.data(detalhe.referencia.inicio_mes)} em diante`}
        />
      )}

      {isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Carregando títulos do ERP…
        </div>
      )}

      {detalhe && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard
              rotulo="Títulos a pagar"
              periodo="Vencimentos do mês em diante"
              valor={FORMATAR.numero(detalhe.totais.documentos)}
              detalhe={`${FORMATAR.numero(detalhe.totais.parcelas)} parcelas`}
              statusLabel="títulos a pagar"
            />
            <KpiCard
              rotulo="Total a pagar"
              periodo="Valor bruto das parcelas"
              valor={FORMATAR.valor(detalhe.totais.valor)}
              detalhe="mesma base do card"
              statusLabel="total a pagar"
            />
            <KpiCard
              rotulo="Títulos a pagar no mês"
              periodo={detalhe.referencia.periodo}
              valor={FORMATAR.numero(detalhe.totais.documentos_mes)}
              detalhe={`${FORMATAR.numero(parcelasMes)} parcelas no mês`}
              statusLabel="títulos a pagar no mês"
            />
            <KpiCard
              rotulo="A pagar no mês"
              periodo={detalhe.referencia.periodo}
              valor={FORMATAR.valor(detalhe.totais.valor_mes)}
              detalhe="valor bruto das parcelas"
              statusLabel="valor a pagar no mês"
            />
            <KpiCard
              rotulo="Vencidos no mês"
              periodo={`Vencimento antes de ${FORMATAR.data(detalhe.referencia.hoje)}`}
              valor={FORMATAR.numero(detalhe.totais.documentos_vencidos_mes)}
              detalhe={`${FORMATAR.valor(detalhe.totais.valor_vencidos_mes)} em parcelas vencidas`}
              statusLabel="vencidos no mês"
            />
          </div>

          <ProgramadoCharts
            meses={serie}
            fornecedores={fornecedoresGrafico}
            empresas={empresasGrafico}
            situacoes={porSituacao}
          />

          <section aria-label="Fornecedores" className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Fornecedores
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {FORMATAR.numero(grupos.length)}{" "}
                {grupos.length === 1 ? "fornecedor" : "fornecedores"} ·{" "}
                {FORMATAR.valor(total)}
              </span>
              {grupos.length > 0 && (
                <div className="ml-auto flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setExpandidos(new Set(grupos.map((grupo) => grupo.chave)))}
                  >
                    Expandir todos
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandidos(new Set())}
                    disabled={!expandidos.size}
                  >
                    Recolher
                  </Button>
                </div>
              )}
            </div>

            {grupos.map((grupo) => (
              <ProgramadoFornecedorCard
                key={grupo.chave}
                grupo={grupo}
                expandido={expandidos.has(grupo.chave)}
                totalGeral={total}
                onExpandir={alternar}
              />
            ))}

            {grupos.length === 0 && (
              <p className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                Nenhum título com esses filtros. Ajuste a busca, o fornecedor, a empresa, a
                situação ou o mês de vencimento.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
