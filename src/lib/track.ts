import { supabase } from "@/lib/supabase";

/**
 * CARIÑOSAS.TOP — TRACKING (métricas del bucle viral, sin costo externo)
 * ==============================================================================
 * Registra eventos del usuario en la tabla `tracking_events` de Supabase.
 * Se usa para medir el embudo (K-factor, CVR a WhatsApp, shares, retención)
 * sin depender de Google Analytics ni PostHog.
 *
 * Uso:  await trackEvent("whatsapp_click", { modelId, sessionKey })
 * Es fire-and-forget: nunca bloquea la UI ni lanza error.
 */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

/**
 * Mapea los eventos internos que se disparan desde el cliente a eventos
 * estandar de Meta Pixel, para que si se pauta una campaña en
 * Facebook/Instagram, Meta pueda medir y optimizar la entrega hacia quienes
 * realmente convierten. Solo cubre eventos que pasan por trackEvent() desde
 * un componente cliente ("use client"): los que se disparan desde Server
 * Actions o route handlers (registro de modelo, reservas, pagos VIP) nunca
 * llegan aqui con window definido, asi que se trackean directo con
 * window.fbq(...) en el componente cliente que llama a esa accion.
 */
const META_PIXEL_EVENT_MAP: Record<string, string> = {
  profile_view: "ViewContent",
  whatsapp_cta_click: "Contact",
  concierge_chat_started: "Contact",
};

function trackMetaPixel(event: string, ctx?: Record<string, unknown>): void {
  try {
    if (typeof window === "undefined" || !window.fbq) return;
    const standardEvent = META_PIXEL_EVENT_MAP[event];
    if (standardEvent) {
      window.fbq("track", standardEvent, ctx || {});
    }
  } catch {
    // Fire-and-forget: nunca romper la experiencia por un error de tracking.
  }
}

let cachedSession: string | null = null;

/** Session key estable por dispositivo (no adivinable), en localStorage. */
export function getSessionKey(): string {
  try {
    if (cachedSession) return cachedSession;
    let key = localStorage.getItem("carinosas_session");
    if (!key) {
      key = crypto.randomUUID();
      localStorage.setItem("carinosas_session", key);
    }
    cachedSession = key;
    return key;
  } catch {
    return "";
  }
}

export async function trackEvent(
  event: string,
  ctx?: { modelId?: string; sessionKey?: string; [k: string]: unknown }
): Promise<void> {
  try {
    const sessionKey = ctx?.sessionKey || getSessionKey();
    trackMetaPixel(event, ctx);
    await supabase.from("tracking_events").insert([
      {
        event,
        model_id: (ctx?.modelId as string) || null,
        session_key: sessionKey || null,
        meta: ctx ? JSON.parse(JSON.stringify(ctx)) : {},
      },
    ]);
  } catch {
    // Fire-and-forget: nunca romper la experiencia por un error de tracking.
  }
}
