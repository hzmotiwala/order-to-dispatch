"use client";

import { useId } from "react";
import { CUSTOMERS, PRODUCTS, TOWNS, UNITS } from "@/data/company";
import type { CheckResult, IssueField } from "@/lib/check";
import { formatPounds } from "@/lib/format";
import { isUnit, type OrderDraft, type OrderLine, type QuotedField } from "@/lib/order";

interface Props {
  order: OrderDraft;
  check: CheckResult;
  /** Set once the order is approved. The job can't be edited after that. */
  jobId: string | null;
  onChange: (order: OrderDraft) => void;
  onApprove: (check: CheckResult) => void;
  onOpenBoard: () => void;
}

export function Ticket({ order, check, jobId, onChange, onApprove, onOpenBoard }: Props) {
  /** A value typed by a person has no quote, so the quote check skips it. */
  const edit = (field: QuotedField, changes: Partial<OrderDraft>) =>
    onChange({ ...order, ...changes, quotes: { ...order.quotes, [field]: null } });
  const editLine = (index: number, changes: Partial<OrderLine>) =>
    onChange({ ...order, lines: order.lines.map((line, i) => (i === index ? { ...line, ...changes, quote: null } : line)) });
  const blank = (value: string) => value.trim() === "" ? null : value;

  const stops = check.issues.filter((issue) => issue.level === "stop").length;
  const issues = (field: IssueField) => <Issues check={check} field={field} />;

  return (
    <div className="ticket">
      <div className={`verdict ${jobId ? "sent" : check.ready ? "ready" : "stopped"}`} role="status">
        {jobId
          ? `Approved as ${jobId}`
          : check.ready
            ? "Ready to dispatch"
            : `${stops} ${stops === 1 ? "thing" : "things"} to fix first`}
      </div>

      <fieldset disabled={jobId !== null}>
        <Field label="Customer" issues={issues("customer")}>
          {(id) => (
            <select id={id} value={order.customerId ?? ""} onChange={(e) => edit("customer", { customerId: blank(e.target.value) })}>
              <option value="">Not matched</option>
              {CUSTOMERS.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="PO number" issues={issues("po")}>
          {(id) => <input id={id} maxLength={40} value={order.po ?? ""} onChange={(e) => edit("po", { po: blank(e.target.value) })} />}
        </Field>
        <Field label="Street" issues={issues("address")}>
          {(id) => (
            <input id={id} maxLength={100} value={order.street ?? ""} onChange={(e) => edit("address", { street: blank(e.target.value) })} />
          )}
        </Field>
        <Field label="Town">
          {(id) => (
            <select id={id} value={order.town ?? ""} onChange={(e) => edit("address", { town: blank(e.target.value) })}>
              <option value="">Not matched</option>
              {TOWNS.map((town) => (
                <option key={town.name}>{town.name}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Date" issues={issues("date")}>
          {(id) => <input id={id} type="date" value={order.date ?? ""} onChange={(e) => edit("date", { date: blank(e.target.value) })} />}
        </Field>
        <Field label="Unload" issues={issues("placement")}>
          {(id) => (
            <select
              id={id}
              value={order.placement}
              onChange={(e) => edit("placement", { placement: e.target.value === "rooftop" ? "rooftop" : "ground" })}
            >
              <option value="ground">On the ground</option>
              <option value="rooftop">On the roof</option>
            </select>
          )}
        </Field>
        <Field label="From" issues={issues("window")}>
          {(id) => (
            <input id={id} type="time" value={order.windowStart ?? ""} onChange={(e) => edit("window", { windowStart: blank(e.target.value) })} />
          )}
        </Field>
        <Field label="Until">
          {(id) => (
            <input id={id} type="time" value={order.windowEnd ?? ""} onChange={(e) => edit("window", { windowEnd: blank(e.target.value) })} />
          )}
        </Field>
        <Field label="Site contact" issues={issues("contact")}>
          {(id) => (
            <input id={id} maxLength={60} value={order.contactName ?? ""} onChange={(e) => edit("contact", { contactName: blank(e.target.value) })} />
          )}
        </Field>
        <Field label="Phone">
          {(id) => (
            <input
              id={id}
              type="tel"
              maxLength={30}
              value={order.contactPhone ?? ""}
              onChange={(e) => edit("contact", { contactPhone: blank(e.target.value) })}
            />
          )}
        </Field>

        <div className="items">
          <h3>Items</h3>
          {order.lines.map((line, index) => {
            const { product, pieces, weight } = check.lines[index] ?? { product: null, pieces: null, weight: null };
            return (
              <div className="item" key={index}>
                <div className="item-row">
                  <input
                    aria-label={`Quantity of item ${index + 1}`}
                    type="number"
                    min={1}
                    value={line.quantity ?? ""}
                    onChange={(e) => editLine(index, { quantity: e.target.value === "" ? null : Number(e.target.value) })}
                  />
                  <select
                    aria-label={`Unit of item ${index + 1}`}
                    value={line.unit ?? ""}
                    onChange={(e) => editLine(index, { unit: isUnit(e.target.value) ? e.target.value : null })}
                  >
                    <option value="">unit</option>
                    {UNITS.map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                  <select
                    aria-label={`Item ${index + 1}`}
                    className="product"
                    value={line.sku ?? ""}
                    onChange={(e) => editLine(index, { sku: blank(e.target.value) })}
                  >
                    <option value="">Not matched</option>
                    {PRODUCTS.map((p) => (
                      <option key={p.sku} value={p.sku}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="remove"
                    aria-label={`Remove item ${index + 1}`}
                    onClick={() => onChange({ ...order, lines: order.lines.filter((_, i) => i !== index) })}
                  >
                    ×
                  </button>
                </div>
                <p className="aside">
                  {line.quote ? `“${line.quote}”` : "Entered by hand"}
                  {product && pieces !== null && weight !== null && (
                    <>
                      {" → "}
                      {pieces.toLocaleString("en-US")} {product.piece}
                      {pieces === 1 ? "" : product.piece.endsWith("x") ? "es" : "s"}, {formatPounds(weight)}
                    </>
                  )}
                </p>
                {issues(`line-${index}`)}
              </div>
            );
          })}
          <button
            type="button"
            className="link"
            onClick={() => onChange({ ...order, lines: [...order.lines, { sku: null, quantity: null, unit: "each", quote: null }] })}
          >
            Add an item
          </button>
        </div>
      </fieldset>

      {order.notes && (
        <p className="driver-notes">
          <strong>For the driver:</strong> {order.notes}
        </p>
      )}
      <Load check={check} />
      {jobId ? (
        <button type="button" className="primary" onClick={onOpenBoard}>
          See it on the board
        </button>
      ) : (
        <button type="button" className="primary" disabled={!check.ready} onClick={() => onApprove(check)}>
          Approve for dispatch
        </button>
      )}
    </div>
  );
}

function Load({ check }: { check: CheckResult }) {
  const { truck, totalWeight, driveMinutes } = check;
  return (
    <div className="load">
      <div className="load-line">
        <strong>{truck ? truck.name : "No truck yet"}</strong>
        <span>
          {formatPounds(totalWeight)}
          {truck && ` of ${formatPounds(truck.maxWeight)}`}
        </span>
      </div>
      <div className="bar">
        <div style={{ width: truck ? `${Math.max(2, (totalWeight / truck.maxWeight) * 100)}%` : 0 }} />
      </div>
      {driveMinutes !== null && <p className="aside">{driveMinutes} minutes from the yard</p>}
      <Issues check={check} field="load" />
    </div>
  );
}

function Issues({ check, field }: { check: CheckResult; field: IssueField }) {
  return check.issues
    .filter((issue) => issue.field === field)
    .map((issue) => (
      <p key={issue.message} className={`issue ${issue.level}`}>
        {issue.message}
      </p>
    ));
}

function Field({ label, issues, children }: { label: string; issues?: React.ReactNode; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {issues}
    </div>
  );
}
