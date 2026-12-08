import { pgTable, serial, varchar, timestamp, boolean } from "drizzle-orm/pg-core"

export const clientes = pgTable("clientes", {
  id: serial("id").primaryKey(),
  nome: varchar("nome", { length: 200 }).notNull(),
  cnpj: varchar("cnpj", { length: 18 }).notNull().unique(),
  razaoSocial: varchar("razao_social", { length: 250 }),
  email: varchar("email", { length: 150 }),
  emailNf: varchar("email_nf", { length: 150 }),
  telefone: varchar("telefone", { length: 20 }),
  celular: varchar("celular", { length: 20 }),
  contato: varchar("contato", { length: 100 }),
  segmento: varchar("segmento", { length: 100 }),
  endereco: varchar("endereco", { length: 300 }),
  cidade: varchar("cidade", { length: 100 }),
  uf: varchar("uf", { length: 2 }),
  inscricaoEstadual: varchar("inscricao_estadual", { length: 20 }),
  status: varchar("status", { length: 30 }).notNull().default("ATIVO"),
  ativo: boolean("ativo").default(true),
  idIntegracao: varchar("id_integracao", { length: 100 }),
  importadoErp: boolean("importado_erp").default(false),
  importadoErpEm: timestamp("importado_erp_em"),
  importadoErpOrigem: varchar("importado_erp_origem", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
})

export type Cliente = typeof clientes.$inferSelect
export type NewCliente = typeof clientes.$inferInsert
