"use client";

import { useState } from "react";
import type { Delivery } from "@/data/deliveries";
import savedJson from "@/data/saved.json";
import { SAMPLES, type SampleOrder } from "@/data/samples";
import { checkOrder, type CheckResult } from "@/lib/check";
import { toDelivery } from "@/lib/jobs";
import type { OrderDraft } from "@/lib/order";
import type { SavedSamples } from "@/lib/save-samples";
import { post } from "./api";
import { Source } from "./source";
import { Ticket } from "./ticket";

interface Read {
  source: string;
  order: OrderDraft;
  /** False for a saved result. */
  live: boolean;
}

const OWN = "own";
const savedReads: Record<string, Read> = Object.fromEntries(
  Object.entries((savedJson as unknown as SavedSamples).readings).map(([id, reading]) => [id, { ...reading, live: false }]),
);
const FIRST_NEW_ID = 1053;

interface Props {
  jobs: Delivery[];
  onApprove: (job: Delivery) => void;
  onOpenBoard: () => void;
}

export function Orders({ jobs, onApprove, onOpenBoard }: Props) {
  /** A sample's id, or OWN for the visitor's own order. */
  const [openId, setOpenId] = useState(SAMPLES[0]?.id ?? OWN);
  /** Every order read so far, with the visitor's edits. */
  const [reads, setReads] = useState<Record<string, Read>>(savedReads);
  const [jobIds, setJobIds] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sample = SAMPLES.find((item) => item.id === openId);
  const read = reads[openId];
  const jobId = jobIds[openId] ?? null;

  function open(id: string) {
    setOpenId(id);
    setError(null);
  }

  function clearOwn() {
    setReads(({ [OWN]: _, ...rest }) => rest);
    setJobIds(({ [OWN]: _, ...rest }) => rest);
  }

  async function readLive(form: FormData) {
    setBusy(true);
    setError(null);
    try {
      const result = await post<Omit<Read, "live">>("/api/intake", form);
      setReads((current) => ({ ...current, [openId]: { ...result, live: true } }));
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function readSampleLive(item: SampleOrder) {
    const form = new FormData();
    if (item.pdf) form.set("file", await (await fetch(item.pdf)).blob(), "order.pdf");
    else form.set("text", item.text);
    await readLive(form);
  }

  function approve(order: OrderDraft, check: CheckResult) {
    const job = toDelivery(`D-${FIRST_NEW_ID + jobs.length}`, order, check);
    onApprove(job);
    setJobIds({ ...jobIds, [openId]: job.id });
  }

  return (
    <div className="orders">
      <div className="inbox">
        <h2>Inbox</h2>
        <ul>
          {SAMPLES.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={openId === item.id} disabled={busy} onClick={() => open(item.id)}>
                <strong>{item.title}</strong>
                <span>
                  {item.kind}, {item.from}
                </span>
                {jobIds[item.id] && <span className="done">Approved as {jobIds[item.id]}</span>}
              </button>
            </li>
          ))}
          <li>
            <button type="button" aria-pressed={openId === OWN} disabled={busy} onClick={() => open(OWN)}>
              <strong>Try your own</strong>
              <span>Paste text or upload a PDF</span>
            </button>
          </li>
        </ul>
      </div>

      <div className="paper-column">
        <h2>{sample ? `${sample.kind} from ${sample.from}` : "Your order"}</h2>
        {read ? (
          <Source text={read.source} order={read.order} />
        ) : (
          <OwnOrder busy={busy} onRead={readLive} />
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {read && !read.live && sample && !jobId && (
          <p className="aside">
            This is a saved result, so it loads at once.{" "}
            <button type="button" className="link" disabled={busy} onClick={() => readSampleLive(sample)}>
              {busy ? "Reading…" : "Have Claude read it live"}
            </button>
            {sample.pdf && (
              <>
                {" or "}
                <a href={sample.pdf} target="_blank">
                  open the PDF
                </a>
              </>
            )}
            .
          </p>
        )}
        {read?.live && <p className="aside">Claude just read this one live.</p>}
        {read && !sample && (
          <button type="button" className="link" onClick={clearOwn}>
            Read another order
          </button>
        )}
      </div>

      <div className="ticket-column">
        <h2>Delivery job</h2>
        {read ? (
          <Ticket
            order={read.order}
            check={checkOrder(
              read.order,
              read.source,
              // An approved order shouldn't clash with its own PO.
              jobs.flatMap((job) => (job.po && job.id !== jobId ? [job.po] : [])),
            )}
            jobId={jobId}
            onChange={(order) => setReads({ ...reads, [openId]: { ...read, order } })}
            onApprove={(check) => approve(read.order, check)}
            onOpenBoard={onOpenBoard}
          />
        ) : (
          <p className="empty">The job appears here once Claude has read your order. You can fix anything before you approve it.</p>
        )}
      </div>
    </div>
  );
}

function OwnOrder({ busy, onRead }: { busy: boolean; onRead: (form: FormData) => void }) {
  const [text, setText] = useState("");

  return (
    <form
      className="own"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData();
        form.set("text", text);
        onRead(form);
      }}
    >
      <label htmlFor="own-text">Order text</label>
      <textarea
        id="own-text"
        rows={9}
        maxLength={6000}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Hi, it's Pat at Ridgeline. Can you bring 40 sheets of OSB to 12 Mill St, Millrace on Friday morning?"
      />
      <p className="aside">Don&apos;t paste real customer details. The text is sent to Claude to be read.</p>
      <div className="row">
        <button type="submit" className="primary" disabled={busy || !text.trim()}>
          {busy ? "Reading…" : "Read this order"}
        </button>
        <label className="upload">
          <input
            type="file"
            accept="application/pdf"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const form = new FormData();
              form.set("file", file);
              onRead(form);
            }}
          />
          Upload a PDF
        </label>
      </div>
    </form>
  );
}
