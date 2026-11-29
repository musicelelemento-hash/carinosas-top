-- ==============================================================================
-- CARIÑOSAS.TOP — Cierra chat_threads/chat_messages a service_role
-- ==============================================================================
-- Las políticas originales de 20260819_real_chat.sql daban a `anon` acceso
-- total (USING true / WITH CHECK true) sin filtrar por session_key, porque
-- Postgres RLS no puede comparar contra un valor que el cliente solo manda en
-- el body de la query REST. En la práctica esto permitía leer TODAS las
-- conversaciones guest↔modelo con la anon key pública, o insertar mensajes
-- suplantando a "model"/"system".
--
-- Igual que booking_requests, audit_logs, etc.: la autorización real se mueve
-- al server action (src/app/actions/chat.ts), que ahora usa supabaseAdmin
-- (service_role, bypassa RLS) y valida modelId/sessionKey + rate limiting. Las
-- políticas de fila dejan de ser el límite de seguridad y pasan a ser defensa
-- en profundidad: solo service_role puede tocar estas tablas.
-- ==============================================================================

DROP POLICY IF EXISTS "anon read own thread" ON public.chat_threads;
DROP POLICY IF EXISTS "anon insert thread" ON public.chat_threads;
DROP POLICY IF EXISTS "anon read own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon insert messages" ON public.chat_messages;

CREATE POLICY "Service Role chat_threads full" ON public.chat_threads
  FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service Role chat_messages full" ON public.chat_messages
  FOR ALL TO service_role USING (true) WITH CHECK (true);
