"use client"

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { ChartCard, ChartCardBody } from "@/components/ui/chart-card"
import { ChartTooltip } from "@/components/ui/chart-tooltip"
import {
  FORMATAR,
  type GrupoProgramado,
  type MesProgramado,
} from "@/lib/bi/contas-pagar-programado-detalhe"

const CORES = ["#0f766e", "#1d4ed8", "#b45309", "#7c3aed", "#be123c", "#0369a1", "#4d7c0f"]
const ALTURA = "min-h-[260px]"
const TOP = 8

interface Props {
  meses: MesProgramado[]
  fornecedores: GrupoProgramado[]
  empresas: GrupoProgramado[]
  situacoes: GrupoProgramado[]
}

function Legenda({ dados }: { dados: GrupoProgramado[] }) {
  const total = dados.reduce((soma, item) => soma + item.valor, 0)
  return (
    <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
      {dados.map((item, indice) => (
        <li key={item.chave} className="flex items-center gap-2 text-xs">
          <span
            className="size-2.5 shrink-0 rounded-sm"
            style={{ backgroundColor: CORES[indice % CORES.length] }}
          />
          <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
            {item.rotulo}
          </span>
          <span className="shrink-0 text-slate-400">
            {total > 0
              ? `${((item.valor / total) * 100).toLocaleString("pt-BR", {
                  maximumFractionDigits: 1,
                })}%`
              : "0%"}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function ProgramadoCharts({ meses, fornecedores, empresas, situacoes }: Props) {
  const topFornecedores = fornecedores.slice(0, TOP).map((item) => ({
    rotulo: item.rotulo,
    valor: item.valor,
  }))

  const dadosEmpresa = empresas.map((item, indice) => ({
    ...item,
    fill: CORES[indice % CORES.length],
  }))

  return (
    <div className="grid auto-rows-fr gap-4 lg:grid-cols-2">
      <ChartCard title="Contas a pagar por mês" dracula className="h-full">
        <ChartCardBody className={ALTURA}>
          <div role="img" aria-label="Gráfico de contas a pagar por mês" className="h-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={meses} margin={{ bottom: 8 }}>
                <defs>
                  <linearGradient id="gradProgramadoMes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f766e" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#0f766e" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="rotulo"
                  tick={{ fontSize: 10 }}
                  stroke="#94a3b8"
                  interval="preserveStartEnd"
                />
                <YAxis
                  yAxisId="valor"
                  tick={{ fontSize: 10 }}
                  stroke="#94a3b8"
                  tickFormatter={(v) => FORMATAR.valor(Number(v))}
                />
                <YAxis
                  yAxisId="parcelas"
                  orientation="right"
                  tick={{ fontSize: 10 }}
                  stroke="#94a3b8"
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      formatter={(v, nome) =>
                        nome === "Parcelas" ? `${v} parcelas` : FORMATAR.valor(Number(v))
                      }
                    />
                  }
                />
                <Area
                  yAxisId="valor"
                  type="monotone"
                  dataKey="valor"
                  name="Valor"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  fill="url(#gradProgramadoMes)"
                />
                <Line
                  yAxisId="parcelas"
                  type="monotone"
                  dataKey="parcelas"
                  name="Parcelas"
                  stroke="#b45309"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCardBody>
      </ChartCard>

      <ChartCard title="Contas a pagar por fornecedor (top 8)" dracula className="h-full">
        <ChartCardBody className={ALTURA}>
          <div role="img" aria-label="Gráfico de contas a pagar por fornecedor" className="h-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topFornecedores} layout="vertical" margin={{ left: 8, right: 24 }}>
                <defs>
                  <linearGradient id="gradProgramadoFornecedor" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#1d4ed8" />
                    <stop offset="100%" stopColor="#1d4ed8" stopOpacity={0.45} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10 }}
                  stroke="#94a3b8"
                  tickFormatter={(v) => FORMATAR.valor(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="rotulo"
                  tick={{ fontSize: 10 }}
                  stroke="#94a3b8"
                  width={140}
                  tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)}
                />
                <Tooltip
                  cursor={{ fill: "#94a3b8", fillOpacity: 0.08 }}
                  content={<ChartTooltip formatter={(v) => FORMATAR.valor(Number(v))} />}
                />
                <Bar
                  dataKey="valor"
                  name="Valor"
                  fill="url(#gradProgramadoFornecedor)"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCardBody>
      </ChartCard>

      <ChartCard title="Participação por empresa" dracula className="h-full">
        <ChartCardBody className={ALTURA}>
          <div role="img" aria-label="Gráfico de participação por empresa" className="h-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dadosEmpresa}
                  dataKey="valor"
                  nameKey="rotulo"
                  innerRadius="45%"
                  outerRadius="78%"
                  paddingAngle={2}
                  stroke="#fff"
                  strokeWidth={2}
                >
                  {dadosEmpresa.map((entrada) => (
                    <Cell key={entrada.chave} fill={entrada.fill} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip formatter={(v) => FORMATAR.valor(Number(v))} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCardBody>
        {empresas.length > 0 && <Legenda dados={empresas} />}
      </ChartCard>

      <ChartCard title="Situação dos títulos" dracula className="h-full">
        <ChartCardBody className={ALTURA}>
          <div role="img" aria-label="Gráfico de situação dos títulos" className="h-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={situacoes} margin={{ bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis
                  tick={{ fontSize: 10 }}
                  stroke="#94a3b8"
                  tickFormatter={(v) => FORMATAR.valor(Number(v))}
                />
                <Tooltip
                  cursor={{ fill: "#94a3b8", fillOpacity: 0.08 }}
                  content={<ChartTooltip formatter={(v) => FORMATAR.valor(Number(v))} />}
                />
                <Bar dataKey="valor" name="Valor" radius={[6, 6, 0, 0]}>
                  {situacoes.map((entrada, indice) => (
                    <Cell key={entrada.chave} fill={CORES[indice % CORES.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCardBody>
        {situacoes.length > 0 && <Legenda dados={situacoes} />}
      </ChartCard>
    </div>
  )
}
