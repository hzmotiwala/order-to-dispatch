"use client";

import { useState } from "react";
import { NOW_LABEL } from "@/data/company";
import { DELIVERIES, type Delivery } from "@/data/deliveries";
import type { DispatcherNote } from "@/lib/tracking";
import { Board } from "./board";
import { Orders } from "./orders";
import { Track } from "./track";

const TABS = [
  { id: "orders", label: "Orders" },
  { id: "board", label: "Board" },
  { id: "track", label: "Track a delivery" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const REPO = "https://github.com/hzmotiwala/order-to-dispatch";

export function Desk() {
  const [tab, setTab] = useState<Tab>("orders");
  const [jobs, setJobs] = useState<Delivery[]>([]);
  const [notes, setNotes] = useState<DispatcherNote[]>([]);

  return (
    <>
      <header>
        <div className="wrap masthead">
          <div>
            <h1>Order to Dispatch</h1>
            <p>Claude reads the messy order. Plain rules decide if it can go on a truck.</p>
          </div>
          <a href={REPO}>View the code</a>
        </div>
        <nav className="wrap" aria-label="Sections">
          {TABS.map(({ id, label }) => (
            <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>
              {label}
              {id === "board" && jobs.length > 0 && <span className="count">{jobs.length} new</span>}
            </button>
          ))}
        </nav>
      </header>

      {/* Tabs stay mounted, so switching never loses an edit or a conversation. */}
      <main className="wrap">
        <section hidden={tab !== "orders"}>
          <Orders jobs={jobs} onApprove={(job) => setJobs([...jobs, job])} onOpenBoard={() => setTab("board")} />
        </section>
        <section hidden={tab !== "board"}>
          <Board deliveries={[...jobs, ...DELIVERIES]} newIds={jobs.map((job) => job.id)} notes={notes} />
        </section>
        <section hidden={tab !== "track"}>
          <Track jobs={jobs} onNotes={(added) => setNotes((current) => [...current, ...added])} />
        </section>
      </main>

      <footer className="wrap">
        Foxglove Building Supply and its customers are made up. The sample data is set on {NOW_LABEL}. Approved jobs
        live in this browser tab and are gone when you reload.
      </footer>
    </>
  );
}
