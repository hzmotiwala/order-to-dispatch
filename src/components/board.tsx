import { customerById, TODAY } from "@/data/company";
import type { Delivery } from "@/data/deliveries";
import { formatDate } from "@/lib/format";
import type { DispatcherNote } from "@/lib/tracking";

interface Props {
  deliveries: Delivery[];
  newIds: string[];
  notes: DispatcherNote[];
}

export function Board({ deliveries, newIds, notes }: Props) {
  const groups = [
    { title: "Today", rows: deliveries.filter((d) => d.date === TODAY) },
    { title: "Coming up", rows: deliveries.filter((d) => d.date > TODAY) },
    { title: "Delivered", rows: deliveries.filter((d) => d.date < TODAY) },
  ];

  return (
    <div className="board">
      {groups.map(({ title, rows }) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {rows
              .toSorted((a, b) => a.date.localeCompare(b.date))
              .map((d) => (
                <li key={d.id} className={newIds.includes(d.id) ? "new" : undefined}>
                  <div className="when">
                    <strong>{formatDate(d.date)}</strong>
                    <span>{d.window}</span>
                  </div>
                  <div>
                    <strong>
                      {customerById.get(d.customerId)?.name} <span className="muted">{d.id}</span>
                    </strong>
                    <p>{d.address}</p>
                    <p className="muted">{d.items.join("; ")}</p>
                  </div>
                  <div>
                    <strong className={`status ${d.status.replaceAll(" ", "-")}`}>{d.status}</strong>
                    <p>{d.update}</p>
                    <p className="muted">{d.truck}</p>
                    {notes
                      .filter((note) => note.deliveryId === d.id)
                      .map((note, i) => (
                        <p key={i} className="customer-note">
                          <strong>Customer asks:</strong> {note.message}
                        </p>
                      ))}
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
