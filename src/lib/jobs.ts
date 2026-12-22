import { z } from "zod";
import { CUSTOMERS } from "@/data/company";
import { STATUSES, type Delivery } from "@/data/deliveries";
import type { CheckResult } from "./check";
import { formatWindow } from "./format";
import type { OrderDraft } from "./order";

/** Turns an approved order into a delivery for the board. */
export function toDelivery(id: string, order: OrderDraft, check: CheckResult): Delivery {
  if (!check.ready || !order.customerId || !order.date || !check.truck) throw new Error("This order isn't ready.");
  return {
    id,
    customerId: order.customerId,
    po: order.po,
    address: `${order.street}, ${order.town}`,
    date: order.date,
    window: formatWindow(order.windowStart, order.windowEnd),
    status: "scheduled",
    update: "Just approved by dispatch.",
    truck: check.truck.name,
    items: check.lines.map((line) => `${line.pieces} x ${line.product?.name}`),
  };
}

/**
 * Jobs approved in this browser. There is no database, so the browser sends them
 * along with a question. They only ever reach the visitor who sent them.
 */
export const ApprovedJobs = z
  .array(
    z.object({
      id: z.string().max(12),
      customerId: z.enum(CUSTOMERS.map((c) => c.id)),
      po: z.string().max(40).nullable(),
      address: z.string().max(160),
      date: z.iso.date(),
      window: z.string().max(40),
      status: z.enum(STATUSES),
      update: z.string().max(160),
      truck: z.string().max(40),
      items: z.array(z.string().max(80)).max(30),
    }),
  )
  .max(10);
