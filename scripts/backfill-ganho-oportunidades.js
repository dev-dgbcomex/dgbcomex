const path = require("node:path")
const { Pool } = require("pg")

require("dotenv").config({ path: path.join(__dirname, "..", ".env.local") })

const STATUS_ELEGIVEIS = ["NOVO", "PROPOSTA", "NEGOCIACAO"]

const SQL_ELEGIVEIS = `
with pedidos as (
  select pv.oportunidade_id,
         count(distinct pv.id)::int as total_pedidos,
         coalesce(sum(pi.valor_total), 0)::float8 as valor_pedidos
  from crm_pedidos_venda pv
  left join crm_pedido_venda_itens pi on pi.pedido_venda_id = pv.id
  where pv.oportunidade_id is not null
  group by pv.oportunidade_id
),
faturamentos as (
  select f.oportunidade_id,
         count(distinct f.id)::int as total_faturamentos,
         coalesce(sum(fi.valor_total), 0)::float8 as valor_faturamentos
  from crm_faturamentos f
  left join crm_faturamento_itens fi on fi.faturamento_id = f.id
  where f.oportunidade_id is not null
  group by f.oportunidade_id
)
select o.id,
       o.titulo,
       o.status,
       o.valor_estimado::float8 as valor_estimado,
       o.lead_id,
       o.cliente_id,
       coalesce(p.total_pedidos, 0) as total_pedidos,
       coalesce(p.valor_pedidos, 0)::float8 as valor_pedidos,
       coalesce(f.total_faturamentos, 0) as total_faturamentos,
       coalesce(f.valor_faturamentos, 0)::float8 as valor_faturamentos
from crm_oportunidades o
left join pedidos p on p.oportunidade_id = o.id
left join faturamentos f on f.oportunidade_id = o.id
where upper(coalesce(o.status, '')) = any($1::text[])
  and (coalesce(p.total_pedidos, 0) > 0 or coalesce(f.total_faturamentos, 0) > 0)
order by o.id
`

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })

function lerArgs() {
  const args = process.argv.slice(2)
  const alvo = args.find((arg) => arg.startsWith("--db="))?.split("=")[1] || "all"
  if (!["neon", "local", "all"].includes(alvo)) {
    throw new Error("--db deve ser neon, local ou all")
  }
  return { aplicar: args.includes("--apply"), alvo }
}

function valorFinal(oportunidade) {
  return Math.max(
    Number(oportunidade.valor_estimado || 0),
    Number(oportunidade.valor_pedidos || 0),
    Number(oportunidade.valor_faturamentos || 0)
  )
}

async function processarBanco(banco, aplicar) {
  const pool = new Pool({ connectionString: banco.url, max: 1 })
  try {
    console.log(`\n[${banco.nome}] buscando oportunidades elegíveis...`)
    const { rows } = await pool.query(SQL_ELEGIVEIS, [STATUS_ELEGIVEIS])

    if (rows.length === 0) {
      console.log(`[${banco.nome}] nenhuma oportunidade a promover`)
      return 0
    }

    for (const oportunidade of rows) {
      const valor = valorFinal(oportunidade)
      console.log(
        `[${banco.nome}] oportunidade ${oportunidade.id} "${oportunidade.titulo}": ${oportunidade.status} → FECHADO_GANHO | pedidos ${oportunidade.total_pedidos} (${moeda.format(Number(oportunidade.valor_pedidos))}) | faturamentos ${oportunidade.total_faturamentos} (${moeda.format(Number(oportunidade.valor_faturamentos))}) | valor ${moeda.format(valor)}`
      )
    }

    if (!aplicar) {
      console.log(`[${banco.nome}] simulação: ${rows.length} oportunidade(s) seriam promovidas`)
      return rows.length
    }

    const client = await pool.connect()
    let promovidas = 0
    try {
      await client.query("BEGIN")
      for (const oportunidade of rows) {
        const valor = valorFinal(oportunidade)
        const atualizada = await client.query(
          `update crm_oportunidades
              set status = 'FECHADO_GANHO',
                  probabilidade = 100,
                  valor_estimado = $2,
                  updated_at = now()
            where id = $1
              and upper(coalesce(status, '')) = any($3::text[])
              and (
                exists (
                  select 1 from crm_pedidos_venda pv
                  where pv.oportunidade_id = crm_oportunidades.id
                )
                or exists (
                  select 1 from crm_faturamentos f
                  where f.oportunidade_id = crm_oportunidades.id
                )
              )`,
          [oportunidade.id, valor, STATUS_ELEGIVEIS]
        )

        if (atualizada.rowCount === 0) {
          console.log(`[${banco.nome}] oportunidade ${oportunidade.id} ignorada: mudou desde a leitura`)
          continue
        }

        const chaveEvento = `backfill-ganho-oportunidade-${oportunidade.id}`
        const descricao = `Oportunidade "${oportunidade.titulo}" promovida automaticamente para ganha com base em pedido/faturamento (backfill)`
        const metadados = {
          chaveEvento,
          oportunidadeId: oportunidade.id,
          statusAnterior: oportunidade.status,
          statusNovo: "FECHADO_GANHO",
          totalPedidos: oportunidade.total_pedidos,
          totalFaturamentos: oportunidade.total_faturamentos,
          valorEstimado: valor,
          origem: "BACKFILL",
        }

        await client.query(
          `insert into crm_timeline_eventos
             (lead_id, cliente_id, tipo, descricao, metadados, data_evento, created_at)
           select o.lead_id, o.cliente_id, 'OPORTUNIDADE', $1, $2::jsonb, now(), now()
           from crm_oportunidades o
           where o.id = $3
             and (o.lead_id is not null or o.cliente_id is not null)
             and not exists (
               select 1
               from crm_timeline_eventos e
               where e.tipo = 'OPORTUNIDADE'
                 and e.metadados->>'chaveEvento' = $4
             )`,
          [descricao, JSON.stringify(metadados), oportunidade.id, chaveEvento]
        )

        promovidas += 1
      }
      await client.query("COMMIT")
    } catch (erro) {
      await client.query("ROLLBACK")
      throw erro
    } finally {
      client.release()
    }

    console.log(`[${banco.nome}] ${promovidas} oportunidade(s) promovida(s)`)
    return promovidas
  } finally {
    await pool.end()
  }
}

async function main() {
  const { aplicar, alvo } = lerArgs()
  const bancos = []

  if (alvo !== "local") {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não configurada")
    bancos.push({ nome: "neon", url: process.env.DATABASE_URL })
  }
  if (alvo !== "neon") {
    if (!process.env.DATABASE_URL_LOCAL) throw new Error("DATABASE_URL_LOCAL não configurada")
    bancos.push({ nome: "local", url: process.env.DATABASE_URL_LOCAL })
  }

  console.log(aplicar ? "Modo: aplicação" : "Modo: simulação (use --apply para gravar)")
  let total = 0
  for (const banco of bancos) {
    total += await processarBanco(banco, aplicar)
  }
  console.log(`\nTotal: ${total} oportunidade(s) ${aplicar ? "promovida(s)" : "a promover"}`)
}

main().catch((erro) => {
  console.error("ERRO:", erro.message)
  process.exit(1)
})
