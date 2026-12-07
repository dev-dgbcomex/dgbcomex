ALTER TABLE public.crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado boolean NOT NULL DEFAULT false;
ALTER TABLE public.crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado_em timestamp;
ALTER TABLE public.crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado_por integer REFERENCES usuarios(id) ON DELETE SET NULL;
ALTER TABLE public.crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado_por_nome varchar(255);

CREATE INDEX IF NOT EXISTS idx_crm_oportunidades_arquivado ON public.crm_oportunidades (arquivado);
