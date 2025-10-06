-- Atualizar tabela de clientes com campos completos de prontuário
ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS birth_date DATE,
ADD COLUMN IF NOT EXISTS cpf TEXT,
ADD COLUMN IF NOT EXISTS address TEXT,
ADD COLUMN IF NOT EXISTS city TEXT,
ADD COLUMN IF NOT EXISTS state TEXT,
ADD COLUMN IF NOT EXISTS zip_code TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact TEXT,
ADD COLUMN IF NOT EXISTS emergency_phone TEXT,
ADD COLUMN IF NOT EXISTS blood_type TEXT,
ADD COLUMN IF NOT EXISTS allergies TEXT,
ADD COLUMN IF NOT EXISTS current_medications TEXT,
ADD COLUMN IF NOT EXISTS medical_history TEXT,
ADD COLUMN IF NOT EXISTS photo_url TEXT;

-- Atualizar tabela de medications para incluir tipo (procedimento ou medicação)
ALTER TABLE public.medications
ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'medication',
ADD COLUMN IF NOT EXISTS price DECIMAL(10,2);

-- Criar tabela de itens de serviço (medicações/procedimentos aplicados)
CREATE TABLE IF NOT EXISTS public.service_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  medication_id UUID NOT NULL REFERENCES public.medications(id) ON DELETE CASCADE,
  quantity INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Atualizar tabela de services
ALTER TABLE public.services
ADD COLUMN IF NOT EXISTS is_surgical BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS service_type TEXT DEFAULT 'medication';

-- RLS policies para service_items
ALTER TABLE public.service_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view service_items"
ON public.service_items FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert service_items"
ON public.service_items FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update service_items"
ON public.service_items FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can delete service_items"
ON public.service_items FOR DELETE
TO authenticated
USING (true);