-- Criar tabela de senhas/fila
CREATE TABLE IF NOT EXISTS public.queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  queue_number INTEGER NOT NULL,
  queue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT DEFAULT 'waiting',
  called_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(queue_number, queue_date)
);

-- RLS para queue
ALTER TABLE public.queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view queue"
ON public.queue FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert queue"
ON public.queue FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update queue"
ON public.queue FOR UPDATE
TO authenticated
USING (true);

-- Função para gerar próximo número da fila
CREATE OR REPLACE FUNCTION public.get_next_queue_number()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_number INTEGER;
BEGIN
  SELECT COALESCE(MAX(queue_number), 0) + 1 
  INTO next_number
  FROM queue 
  WHERE queue_date = CURRENT_DATE;
  
  RETURN next_number;
END;
$$;