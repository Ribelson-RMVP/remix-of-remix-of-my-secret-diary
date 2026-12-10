CREATE OR REPLACE FUNCTION public.guard_paypal_storage_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.kind <> 'storage' THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text, 0));
  IF EXISTS (SELECT 1 FROM public.plan_entitlements e WHERE e.user_id = NEW.user_id AND e.storage_pack_until > now() AND e.storage_pack_bytes <> NEW.pack_gb::bigint * 1073741824) THEN
    RAISE EXCEPTION 'Já tens outro pacote de espaço ativo. Renova-o ou espera que termine.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.paypal_orders o WHERE o.user_id = NEW.user_id AND o.kind = 'storage' AND o.status = 'created' AND o.id <> NEW.id AND o.pack_gb <> NEW.pack_gb) THEN
    RAISE EXCEPTION 'Tens uma compra de outro pacote por concluir. Verifica esse pagamento antes de escolher outro.';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_paypal_storage_order() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_paypal_storage_order() TO service_role;
CREATE TRIGGER guard_paypal_storage_order BEFORE INSERT ON public.paypal_orders FOR EACH ROW EXECUTE FUNCTION public.guard_paypal_storage_order();

CREATE OR REPLACE FUNCTION public.apply_paypal_capture(p_order uuid, p_capture text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.paypal_orders;
BEGIN
  SELECT * INTO o FROM public.paypal_orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido desconhecido'; END IF;
  IF o.status = 'completed' THEN
    IF o.capture_id <> p_capture THEN RAISE EXCEPTION 'Confirmação diferente'; END IF;
    RETURN;
  END IF;
  IF o.paypal_id IS NULL OR p_capture IS NULL OR length(p_capture) = 0 THEN RAISE EXCEPTION 'Confirmação em falta'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(o.user_id::text, 0));
  INSERT INTO public.plan_entitlements(user_id) VALUES (o.user_id) ON CONFLICT DO NOTHING;
  IF o.kind = 'pro' THEN
    IF o.months NOT IN (1,6,12) THEN RAISE EXCEPTION 'Período inválido'; END IF;
    UPDATE public.plan_entitlements SET pro_until = greatest(coalesce(pro_until, now()), now()) + make_interval(months => o.months) WHERE user_id = o.user_id;
  ELSIF o.kind = 'storage' THEN
    IF o.pack_gb NOT IN (5,10,20) THEN RAISE EXCEPTION 'Pacote inválido'; END IF;
    IF EXISTS (SELECT 1 FROM public.plan_entitlements e WHERE e.user_id = o.user_id AND e.storage_pack_until > now() AND e.storage_pack_bytes <> o.pack_gb::bigint * 1073741824) THEN
      RAISE EXCEPTION 'O pacote já pago foi preservado. Esta confirmação precisa de revisão antes de alterar o espaço.';
    END IF;
    UPDATE public.plan_entitlements SET storage_pack_until = CASE WHEN storage_pack_bytes = o.pack_gb::bigint * 1073741824 AND storage_pack_until > now() THEN storage_pack_until ELSE now() END + make_interval(months => 1), storage_pack_bytes = o.pack_gb::bigint * 1073741824 WHERE user_id = o.user_id;
  ELSE
    UPDATE public.plan_entitlements SET extra = extra + o.quantity WHERE user_id = o.user_id;
  END IF;
  UPDATE public.paypal_orders SET capture_id = p_capture, status = 'completed' WHERE id = p_order;
END $$;
REVOKE ALL ON FUNCTION public.apply_paypal_capture(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_paypal_capture(uuid, text) TO service_role;