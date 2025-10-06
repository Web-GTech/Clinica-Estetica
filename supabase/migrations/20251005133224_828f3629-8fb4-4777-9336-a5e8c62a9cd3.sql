-- Remover constraints existentes e recriar com ON DELETE CASCADE para clientes
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_client_id_fkey;
ALTER TABLE public.bioimpedance DROP CONSTRAINT IF EXISTS bioimpedance_client_id_fkey;
ALTER TABLE public.queue DROP CONSTRAINT IF EXISTS queue_service_id_fkey;
ALTER TABLE public.service_items DROP CONSTRAINT IF EXISTS service_items_service_id_fkey;

-- Recriar com CASCADE
ALTER TABLE public.services
ADD CONSTRAINT services_client_id_fkey 
FOREIGN KEY (client_id) 
REFERENCES public.clients(id) 
ON DELETE CASCADE;

ALTER TABLE public.bioimpedance
ADD CONSTRAINT bioimpedance_client_id_fkey 
FOREIGN KEY (client_id) 
REFERENCES public.clients(id) 
ON DELETE CASCADE;

-- Garantir que quando um serviço for deletado, suas dependências também sejam
ALTER TABLE public.queue
ADD CONSTRAINT queue_service_id_fkey 
FOREIGN KEY (service_id) 
REFERENCES public.services(id) 
ON DELETE CASCADE;

ALTER TABLE public.service_items
ADD CONSTRAINT service_items_service_id_fkey 
FOREIGN KEY (service_id) 
REFERENCES public.services(id) 
ON DELETE CASCADE;