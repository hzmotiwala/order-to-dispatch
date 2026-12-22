import { UNITS, type Unit } from "@/data/company";

export const PLACEMENTS = ["ground", "rooftop"] as const;
export type Placement = (typeof PLACEMENTS)[number];

/**
 * The exact words in the order that a value came from.
 * `null` means a person typed the value, so there is nothing to look up.
 */
export type Quote = string | null;

export interface OrderLine {
  sku: string | null;
  quantity: number | null;
  unit: Unit | null;
  quote: Quote;
}

/** An order as read from the customer's message, before any checks. */
export interface OrderDraft {
  customerId: string | null;
  po: string | null;
  street: string | null;
  town: string | null;
  /** YYYY-MM-DD */
  date: string | null;
  /** HH:MM, 24-hour */
  windowStart: string | null;
  windowEnd: string | null;
  contactName: string | null;
  contactPhone: string | null;
  placement: Placement;
  notes: string | null;
  lines: OrderLine[];
  quotes: { customer: Quote; po: Quote; address: Quote; date: Quote; window: Quote; contact: Quote; placement: Quote };
}

export type QuotedField = keyof OrderDraft["quotes"];

export const isUnit = (value: string): value is Unit => (UNITS as readonly string[]).includes(value);
