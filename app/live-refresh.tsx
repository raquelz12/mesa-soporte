"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createRefreshScheduler } from "@/lib/refresh-scheduler";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

// Escucha los avisos de cambios en los tickets y vuelve a pedir la página al
// servidor. El aviso no trae datos: lo que se ve lo sigue decidiendo RLS.
// Si la conexión falla, la página funciona igual y se actualiza al recargar.
export function LiveRefresh({ channel: name }: { channel: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const scheduler = createRefreshScheduler(() => router.refresh());
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let cancelled = false;

    async function listen() {
      // Los canales privados comprueban la sesión al entrar.
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase
        .channel(name, { config: { private: true } })
        .on("broadcast", { event: "cambio" }, scheduler.notify)
        .subscribe((status) => {
          // Al conectar y al recuperar la conexión: puede haberse perdido algún aviso.
          if (status === "SUBSCRIBED") scheduler.notify();
        });
    }
    listen().catch((error) => console.warn("Sin tiempo real:", error));

    // A mitad de un arrastre no se recarga: la tarjeta cambiaría de sitio.
    document.addEventListener("dragstart", scheduler.pause);
    document.addEventListener("drop", scheduler.resume);
    document.addEventListener("dragend", scheduler.resume);

    return () => {
      cancelled = true;
      scheduler.dispose();
      document.removeEventListener("dragstart", scheduler.pause);
      document.removeEventListener("drop", scheduler.resume);
      document.removeEventListener("dragend", scheduler.resume);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [name, router]);

  return null;
}
