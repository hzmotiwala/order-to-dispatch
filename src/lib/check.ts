import {
  customerById, productBySku, TODAY, TOWNS, TRUCKS, type Product, type Truck,
} from "@/data/company";
import { DELIVERIES } from "@/data/deliveries";
import { formatDate, isRealDate } from "./format";
import type { OrderDraft, OrderLine, QuotedField } from "./order";
import { containsDigits, containsQuote, quantityIsInQuote } from "./quotes";

export type IssueField = QuotedField | "load" | `line-${number}`;

export interface Issue {
  /** "stop" keeps the order from being approved. "note" is worth a look. */
  level: "stop" | "note";
  field: IssueField;
  message: string;
}

export interface CheckedLine {
  product: Product | null;
  /** Quantity converted to single pieces. */
  pieces: number | null;
  weight: number | null;
}

export interface CheckResult {
  issues: Issue[];
  lines: CheckedLine[];
  totalWeight: number;
  /** The smallest truck that can do the job, or null if none can or something is missing. */
  truck: Truck | null;
  driveMinutes: number | null;
  ready: boolean;
}

/**
 * Decides whether an order can go to dispatch. These are plain rules, with no AI,
 * so the same order always gets the same answer. It runs in the browser again
 * after every edit.
 */
export function checkOrder(order: OrderDraft, source: string, takenPos: string[] = []): CheckResult {
  const issues: Issue[] = [];
  const stop = (field: IssueField, message: string) => issues.push({ level: "stop", field, message });
  const note = (field: IssueField, message: string) => issues.push({ level: "note", field, message });

  const customer = order.customerId ? customerById.get(order.customerId) : undefined;
  if (!customer) stop("customer", "No matching customer account.");
  else if (customer.creditHold) stop("customer", `${customer.name} is on credit hold. Accounting has to release it first.`);

  if (!order.po) note("po", "No PO number.");
  else if (isPoTaken(order.po, order.customerId, takenPos)) stop("po", `PO ${order.po} is already on another delivery.`);

  if (!order.street) stop("address", "No street address.");
  const town = TOWNS.find((t) => t.name === order.town);
  if (!town) stop("address", "No town in the delivery area.");

  checkDate(order.date, stop);
  checkWindow(order, stop, note);
  if (!order.contactPhone) note("contact", "No phone number for the site.");

  if (order.lines.length === 0) stop("load", "No items.");
  const lines = order.lines.map((line, i) => checkLine(line, `line-${i}`, stop));

  checkQuotes(order, source, stop);

  const complete = lines.length > 0 && lines.every((line) => line.weight !== null);
  const totalWeight = lines.reduce((sum, line) => sum + (line.weight ?? 0), 0);
  const truck = complete ? pickTruck(order, lines, totalWeight, stop) : null;

  return {
    issues,
    lines,
    totalWeight,
    truck,
    driveMinutes: town?.minutes ?? null,
    ready: !issues.some((issue) => issue.level === "stop"),
  };
}

type AddIssue = (field: IssueField, message: string) => void;

function isPoTaken(po: string, customerId: string | null, takenPos: string[]): boolean {
  const same = (other: string | null) => other?.trim().toUpperCase() === po.trim().toUpperCase();
  return takenPos.some(same) || DELIVERIES.some((d) => d.customerId === customerId && same(d.po));
}

function checkDate(date: string | null, stop: AddIssue) {
  if (!date) return stop("date", "No delivery date.");
  if (!isRealDate(date)) return stop("date", "That isn't a real date.");
  if (date <= TODAY) return stop("date", "The earliest delivery is tomorrow.");
  if (new Date(`${date}T00:00:00Z`).getUTCDay() === 0) stop("date", `No deliveries on Sundays (${formatDate(date)}).`);
}

function checkWindow(order: OrderDraft, stop: AddIssue, note: AddIssue) {
  const { windowStart: start, windowEnd: end } = order;
  if (!start && !end) return note("window", "No delivery window, so any time from 7 AM to 5 PM.");
  if (start && end && start >= end) return stop("window", "The window ends before it starts.");
  if ((start && start >= "17:00") || (end && end <= "07:00")) stop("window", "Trucks run from 7 AM to 5 PM.");
}

function checkLine(line: OrderLine, field: IssueField, stop: AddIssue): CheckedLine {
  const product = (line.sku && productBySku.get(line.sku)) || null;
  if (!product) stop(field, "Not in the catalog. Pick an item or remove the line.");
  if (line.quantity === null) stop(field, "No quantity.");
  else if (!Number.isInteger(line.quantity) || line.quantity < 1) stop(field, "The quantity has to be a whole number.");
  if (!product || line.quantity === null || !Number.isInteger(line.quantity) || line.quantity < 1) {
    return { product, pieces: null, weight: null };
  }
  const perUnit = line.unit && product.pack[line.unit];
  if (!perUnit) {
    stop(field, line.unit ? `${product.name} isn't sold by the ${line.unit}.` : "No unit.");
    return { product, pieces: null, weight: null };
  }
  const pieces = line.quantity * perUnit;
  return { product, pieces, weight: pieces * product.weight };
}

const QUOTED: { field: QuotedField; label: string; has: (o: OrderDraft) => unknown }[] = [
  { field: "customer", label: "customer", has: (o) => o.customerId },
  { field: "po", label: "PO number", has: (o) => o.po },
  { field: "address", label: "address", has: (o) => o.street ?? o.town },
  { field: "date", label: "date", has: (o) => o.date },
  { field: "window", label: "delivery window", has: (o) => o.windowStart ?? o.windowEnd },
  { field: "contact", label: "site contact", has: (o) => o.contactName ?? o.contactPhone },
  { field: "placement", label: "rooftop request", has: (o) => o.placement === "rooftop" },
];

/** Every value Claude read has to point at words that are really in the order. */
function checkQuotes(order: OrderDraft, source: string, stop: AddIssue) {
  for (const { field, label, has } of QUOTED) {
    const quote = order.quotes[field];
    if (has(order) && quote !== null && !containsQuote(source, quote)) {
      stop(field, `Couldn't find this ${label} in the order. Check it.`);
    }
  }
  // These are copied, not interpreted, so the value itself has to be there too.
  if (order.po && order.quotes.po !== null && !containsQuote(source, order.po)) {
    stop("po", `The order doesn't say ${order.po}. Check it.`);
  }
  if (order.contactPhone && order.quotes.contact !== null && !containsDigits(source, order.contactPhone)) {
    stop("contact", `The order doesn't say ${order.contactPhone}. Check it.`);
  }
  order.lines.forEach((line, i) => {
    if (line.quote === null) return;
    if (!containsQuote(source, line.quote)) stop(`line-${i}`, "Couldn't find this item in the order. Check it.");
    else if (line.quantity !== null && !quantityIsInQuote(line.quantity, line.quote)) {
      stop(`line-${i}`, `The order doesn't say ${line.quantity} here. Check the quantity.`);
    }
  });
}

function pickTruck(order: OrderDraft, lines: CheckedLine[], weight: number, stop: AddIssue): Truck | null {
  const rooftop = order.placement === "rooftop";
  const longest = Math.max(...lines.map((line) => line.product?.length ?? 0));
  // The boom truck is kept for rooftop work.
  const fleet = TRUCKS.filter((truck) => truck.rooftop === rooftop);
  const truck = fleet.find((t) => weight <= t.maxWeight && longest <= t.maxLength) ?? null;
  if (!truck) {
    const limit = Math.max(...fleet.map((t) => t.maxWeight));
    stop("load", `${weight.toLocaleString("en-US")} lb is over the ${limit.toLocaleString("en-US")} lb limit for one ${rooftop ? "rooftop " : ""}load. Split the order.`);
  }
  return truck;
}
