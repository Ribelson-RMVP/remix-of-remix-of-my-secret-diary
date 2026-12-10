-- Pacotes de espaço: +5/+10/+20 GB (2,50 € / 5,00 € / 10,00 € por mês, 0,50 €/GB).
-- Aplicar no Supabase existente para que o serviço aceite os novos tamanhos.
ALTER TABLE public.paypal_orders DROP CONSTRAINT IF EXISTS paypal_orders_pack_gb_check;
ALTER TABLE public.paypal_orders ADD CONSTRAINT paypal_orders_pack_gb_check CHECK (pack_gb IN (0,5,10,20,25,50,100));
-- Já aplicado no Supabase (pacotes +5/+10/+20 GB).
