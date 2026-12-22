import { expect, it } from "vitest";
import { checkOrder } from "@/lib/check";
import { readOrder } from "@/lib/read-order";
import { says, scripted } from "./scripted";

const reading = {
  is_order: true, customer_id: "ridgeline", customer_quote: "Ridgeline", po: null, po_quote: null,
  street: "1 Main St", town: "Millrace", address_quote: "1 Main St, Millrace", date: "2027-03-11", date_quote: null,
  window_start: null, window_end: null, window_quote: null, contact_name: null, contact_phone: null, contact_quote: null,
  placement: "ground", placement_quote: null, notes: null,
  lines: [{ quote: "40 sheets of OSB", sku: "OSB-716", quantity: 40, unit: "each" }],
};
const source = "Ridgeline here. 40 sheets of OSB to 1 Main St, Millrace";

it("turns Claude's reply into an order", async () => {
  const { ask, sent } = scripted(says(JSON.stringify(reading)));
  const order = await readOrder(source, ask);
  expect(order).toMatchObject({ customerId: "ridgeline", town: "Millrace", lines: reading.lines });
  expect(sent[0]?.messages[0]?.content).toContain(source);
});

it("flags a value that came back without a quote", async () => {
  const order = await readOrder(source, scripted(says(JSON.stringify(reading))).ask);
  expect(checkOrder(order, source).issues.filter((i) => i.level === "stop").map((i) => i.field)).toEqual(["date"]);
});

it.each([
  ["a reply cut short", says('{"is_order": true', "max_tokens")],
  ["a refusal", says("", "refusal")],
  ["a schema failure", says("{}", "schema_enforcement_failed")],
  ["broken JSON", says("not json")],
  ["an unknown product", says(JSON.stringify({ ...reading, lines: [{ ...reading.lines[0], sku: "FAKE" }] }))],
  ["a message that isn't an order", says(JSON.stringify({ ...reading, is_order: false }))],
])("gives a clear error for %s", async (_, reply) => {
  await expect(readOrder(source, scripted(reply).ask)).rejects.toMatchObject({ name: "Error", status: expect.any(Number) });
});
