import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import type { DetalleOrdenItem, MetodoPago, Order, Stage } from "@/lib/types";
import Board from "@/components/Board";

export const dynamic = "force-dynamic";

// El sitio web (marketplace) guarda pedidos con valores propios, por ejemplo
// stage "procesando" o método de pago "Bold". Aquí se traducen a los que
// entiende el tablero para que nunca se rompa la página.
function normalizeStage(value: unknown): Stage {
  const v = String(value ?? "").toLowerCase();
  if (v === "realizado" || v === "enviado") return v;
  return "preguntar"; // "procesando", "preguntar" o cualquier otro valor
}

function normalizeMetodo(value: unknown): MetodoPago | null {
  const v = String(value ?? "").trim().toLowerCase();
  if (!v) return null;
  if (v === "transferencia") return "transferencia";
  if (v === "link_pago" || v === "link de pago" || v === "bold")
    return "link_pago";
  return null;
}

function normalizeOrder(raw: Record<string, unknown>): Order {
  return {
    ...(raw as unknown as Order),
    stage: normalizeStage(raw.stage),
    metodo_pago: normalizeMetodo(raw.metodo_pago),
    nombre: String(raw.nombre ?? ""),
    owner: String(raw.owner ?? "") as Order["owner"],
    pago_confirmado: raw.pago_confirmado === true,
  };
}

export default async function BoardPage() {
  const session = getSession();
  if (!session) redirect("/login");

  const [ordersRes, detalleRes] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("detalle_orden")
      .select("*")
      .order("created_at", { ascending: true }),
  ]);

  const error = ordersRes.error ?? detalleRes.error;

  if (error) {
    const cause = (error as unknown as { cause?: unknown }).cause;
    const causeMessage =
      cause instanceof Error
        ? cause.message
        : cause
        ? JSON.stringify(cause)
        : null;

    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <p className="text-danger">
            No se pudieron cargar los pedidos: {error.message}
          </p>
          {causeMessage && (
            <p className="mt-2 text-sm text-muted">Detalle: {causeMessage}</p>
          )}
        </div>
      </main>
    );
  }

  const detalleByOrder: Record<string, DetalleOrdenItem[]> = {};
  for (const item of (detalleRes.data ?? []) as DetalleOrdenItem[]) {
    (detalleByOrder[item.order_id] ??= []).push(item);
  }

  return (
    <Board
      initialOrders={(
        (ordersRes.data ?? []) as Record<string, unknown>[]
      ).map(normalizeOrder)}
      initialDetalleByOrder={detalleByOrder}
      currentUser={session.user}
    />
  );
}
