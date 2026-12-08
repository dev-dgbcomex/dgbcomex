ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS inscricao_estadual varchar(20);
ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS importado_erp boolean NOT NULL DEFAULT false;
ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS importado_erp_em timestamp;
ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS importado_erp_origem varchar(100);

CREATE INDEX IF NOT EXISTS idx_clientes_importado_erp ON public.clientes (importado_erp);
