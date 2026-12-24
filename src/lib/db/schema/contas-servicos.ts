import {
  pgTable,
  serial,
  integer,
  varchar,
  text,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core"
import { usuarios } from "./usuarios"

export const contasServicos = pgTable(
  "contas_servicos",
  {
    id: serial("id").primaryKey(),
    tipo: varchar("tipo", { length: 40 }).notNull().default("outro"),
    nome: varchar("nome", { length: 120 }).notNull(),
    descricao: text("descricao"),
    observacao: text("observacao"),
    usuario: varchar("usuario", { length: 255 }),
    senha: text("senha"),
    secret: text("secret"),
    url: varchar("url", { length: 500 }),
    porta: integer("porta"),
    ativo: boolean("ativo").notNull().default(true),
    criadoPorId: integer("criado_por_id").references(() => usuarios.id, { onDelete: "set null" }),
    criadoPorNome: varchar("criado_por_nome", { length: 255 }),
    atualizadoPorId: integer("atualizado_por_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    atualizadoPorNome: varchar("atualizado_por_nome", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t: any) => [index("idx_contas_servicos_tipo").on(t.tipo)]
)

export const contasServicosLinks = pgTable(
  "contas_servicos_links",
  {
    id: serial("id").primaryKey(),
    contaId: integer("conta_id")
      .notNull()
      .references(() => contasServicos.id, { onDelete: "cascade" }),
    titulo: varchar("titulo", { length: 150 }).notNull(),
    url: text("url").notNull(),
    tipo: varchar("tipo", { length: 30 }).notNull().default("link"),
    observacao: text("observacao"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t: any) => [index("idx_contas_servicos_links_conta").on(t.contaId)]
)

export type ContaServico = typeof contasServicos.$inferSelect
export type NewContaServico = typeof contasServicos.$inferInsert
export type ContaServicoLink = typeof contasServicosLinks.$inferSelect
export type NewContaServicoLink = typeof contasServicosLinks.$inferInsert
