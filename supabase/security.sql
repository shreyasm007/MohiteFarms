BEGIN;

DO $$
DECLARE
  missing_table text;
BEGIN
  SELECT name INTO missing_table
  FROM unnest(ARRAY['categories', 'products', 'product_variants', 'shipping_config', 'orders', 'order_items']) AS required(name)
  WHERE to_regclass('public.' || name) IS NULL
  LIMIT 1;
  IF missing_table IS NOT NULL THEN
    RAISE EXCEPTION 'Missing public.%: check that the SQL Editor is open in the Supabase project used by the app and that its schema is installed.', missing_table;
  END IF;
END $$;

DROP POLICY IF EXISTS "Authenticated users can create orders" ON public.orders;
DROP POLICY IF EXISTS "Authenticated users can create order items" ON public.order_items;
GRANT SELECT ON public.categories, public.products, public.product_variants, public.shipping_config TO anon, authenticated;
GRANT SELECT ON public.orders, public.order_items TO authenticated;
GRANT ALL ON public.categories, public.products, public.product_variants, public.shipping_config, public.orders, public.order_items TO service_role;
DO $$ BEGIN
  IF to_regprocedure('public.decrement_stock(uuid,integer)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.decrement_stock(uuid, integer) FROM PUBLIC, anon, authenticated;
  END IF;
END $$;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;

CREATE OR REPLACE FUNCTION public.checkout_security_ready()
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT true;
$$;
REVOKE ALL ON FUNCTION public.checkout_security_ready() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.checkout_security_ready() TO service_role;

CREATE OR REPLACE FUNCTION public.place_cod_order(p_order jsonb, p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  item record;
  new_order public.orders%ROWTYPE;
BEGIN
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Invalid items';
  END IF;

  FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
    product_id uuid, variant_id uuid, product_name text, variant_name text,
    quantity integer, unit_price numeric, total_price numeric
  ) ORDER BY variant_id LOOP
    IF item.quantity IS NULL OR item.quantity < 1 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    UPDATE public.product_variants v SET stock = v.stock - item.quantity
      FROM public.products p
      WHERE v.id = item.variant_id AND v.product_id = item.product_id AND p.id = v.product_id
        AND v.is_active AND p.is_active AND v.stock >= item.quantity;
    IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient stock or inactive product'; END IF;
  END LOOP;

  INSERT INTO public.orders (user_id, customer_name, customer_email, customer_phone,
    address_line1, address_line2, city, state, pincode, subtotal, shipping_charge,
    cod_charge, total, payment_method, payment_status, status)
  VALUES ((p_order->>'user_id')::uuid, p_order->>'customer_name', p_order->>'customer_email', p_order->>'customer_phone',
    p_order->>'address_line1', p_order->>'address_line2', p_order->>'city', p_order->>'state', p_order->>'pincode',
    (p_order->>'subtotal')::numeric, (p_order->>'shipping_charge')::numeric, (p_order->>'cod_charge')::numeric,
    (p_order->>'total')::numeric, 'cod', 'pending', 'confirmed') RETURNING * INTO new_order;

  INSERT INTO public.order_items (order_id, product_id, variant_id, product_name, variant_name, quantity, unit_price, total_price)
    SELECT new_order.id, product_id, variant_id, product_name, variant_name, quantity, unit_price, total_price
    FROM jsonb_to_recordset(p_items) AS x(product_id uuid, variant_id uuid, product_name text, variant_name text,
      quantity integer, unit_price numeric, total_price numeric);
  RETURN jsonb_build_object('order_id', new_order.id, 'order_number', new_order.order_number);
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_paid_order(p_razorpay_order_id text, p_payment_id text, p_signature text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  current_order public.orders%ROWTYPE;
  item record;
  shortage boolean := false;
  available integer;
BEGIN
  SELECT * INTO current_order FROM public.orders WHERE razorpay_order_id = p_razorpay_order_id FOR UPDATE;
  IF NOT FOUND OR current_order.payment_method <> 'online' THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF current_order.payment_status = 'paid' THEN
    IF current_order.razorpay_payment_id <> p_payment_id THEN RAISE EXCEPTION 'Payment mismatch'; END IF;
    RETURN jsonb_build_object('order_id', current_order.id, 'order_number', current_order.order_number);
  END IF;
  IF current_order.payment_status = 'refunded' THEN RAISE EXCEPTION 'Order already refunded'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = current_order.id) THEN RAISE EXCEPTION 'Order has no items'; END IF;
  FOR item IN SELECT variant_id, quantity FROM public.order_items WHERE order_id = current_order.id ORDER BY variant_id LOOP
    SELECT stock INTO available FROM public.product_variants WHERE id = item.variant_id FOR UPDATE;
    IF NOT FOUND THEN
      shortage := true;
    ELSE
      IF available < item.quantity THEN shortage := true; END IF;
      UPDATE public.product_variants SET stock = GREATEST(0, stock - item.quantity) WHERE id = item.variant_id;
    END IF;
  END LOOP;
  UPDATE public.orders SET payment_status = 'paid', status = 'confirmed', razorpay_payment_id = p_payment_id,
    razorpay_signature = COALESCE(p_signature, razorpay_signature),
    notes = CASE WHEN shortage THEN concat_ws(E'\n', NULLIF(notes, ''), 'Stock shortage: review and contact customer.') ELSE notes END
    WHERE id = current_order.id;
  RETURN jsonb_build_object('order_id', current_order.id, 'order_number', current_order.order_number);
END;
$$;

REVOKE ALL ON FUNCTION public.place_cod_order(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finalize_paid_order(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_cod_order(jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.finalize_paid_order(text, text, text) TO service_role;

COMMIT;