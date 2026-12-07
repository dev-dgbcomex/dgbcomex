import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  numeric,
  timestamp,
  date,
  boolean,
} from "drizzle-orm/pg-core"
import { usuarios } from "./usuarios"
import { crmVisitantes } from "./crm-visitantes"
import { crmLeads } from "./crm-leads"
import { crmContatos } from "./crm-contatos"
import { clientes } from "./clientes"

export const crmOportunidades = pgTable("crm_oportunidades", {
  id: serial("id").primaryKey(),
  titulo: varchar("titulo", { length: 300 }).notNull(),
  descricao: text("descricao"),
  valorEstimado: numeric("valor_estimado", { precision: 12, scale: 2 }),
  status: varchar("status", { length: 30 }).notNull().default("NOVO"),
  leadId: integer("visitante_id").references(() => crmVisitantes.id),
  empresaId: integer("lead_id").references(() => crmLeads.id),
  clienteId: integer("cliente_id").references(() => clientes.id),
  contatoId: integer("contato_id").references(() => crmContatos.id),
  responsavelId: integer("responsavel_id").references(() => usuarios.id),
  dataFechamentoPrevista: date("data_fechamento_prevista"),
  probabilidade: integer("probabilidade").default(0),
  motivoPerda: text("motivo_perda"),
  arquivado: boolean("arquivado").notNull().default(false),
  arquivadoEm: timestamp("arquivado_em"),
  arquivadoPor: integer("arquivado_por").references(() => usuarios.id, { onDelete: "set null" }),
  arquivadoPorNome: varchar("arquivado_por_nome", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
})

export type CrmOportunidade = typeof crmOportunidades.$inferSelect
export type NewCrmOportunidade = typeof crmOportunidades.$inferInsert
