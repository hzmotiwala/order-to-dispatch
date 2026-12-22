"use client";

import { useState } from "react";
import { CUSTOMERS } from "@/data/company";
import type { Delivery } from "@/data/deliveries";
import savedJson from "@/data/saved.json";
import { SAMPLE_QUESTIONS } from "@/data/samples";
import type { SavedSamples } from "@/lib/save-samples";
import type { DispatcherNote, TrackingAnswer, Turn } from "@/lib/tracking";
import { post } from "./api";

const savedAnswers = (savedJson as unknown as SavedSamples).answers;
/** Older turns are dropped to keep each question cheap. Always odd, so it starts with a question. */
const TURNS_SENT = 7;

interface Exchange {
  question: string;
  reply: TrackingAnswer;
  saved: boolean;
}

export function Track({ jobs, onNotes }: { jobs: Delivery[]; onNotes: (notes: DispatcherNote[]) => void }) {
  const [customerId, setCustomerId] = useState(CUSTOMERS[0]?.id ?? "");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const customerJobs = jobs.filter((job) => job.customerId === customerId);
  // A saved answer only holds while nothing has changed for this customer.
  const canUseSaved = exchanges.every((exchange) => exchange.saved) && customerJobs.length === 0;
  const asked = new Set(exchanges.map((exchange) => exchange.question));
  const suggestions = (SAMPLE_QUESTIONS[customerId] ?? []).filter((q) => !asked.has(q));

  async function send(text: string) {
    const saved = canUseSaved ? savedAnswers[customerId]?.[text] : undefined;
    setError(null);
    if (saved) return finish(text, saved, true);

    setPending(text);
    const history: Turn[] = exchanges.flatMap(({ question: q, reply }) => [
      { role: "user", content: q },
      { role: "assistant", content: reply.answer },
    ]);
    const turns = [...history, { role: "user", content: text }].slice(-TURNS_SENT);
    try {
      finish(text, await post<TrackingAnswer>("/api/ask", { customerId, turns, jobs: customerJobs.slice(-10) }), false);
    } catch (problem) {
      setError((problem as Error).message);
      setQuestion(text);
    } finally {
      setPending(null);
    }
  }

  function finish(text: string, reply: TrackingAnswer, saved: boolean) {
    setExchanges((current) => [...current, { question: text, reply, saved }]);
    if (reply.notes.length > 0) onNotes(reply.notes);
  }

  return (
    <div className="track">
      <div className="signed-in">
        <label htmlFor="customer">Signed in as</label>
        <select
          id="customer"
          value={customerId}
          disabled={pending !== null}
          onChange={(e) => {
            setCustomerId(e.target.value);
            setExchanges([]);
            setError(null);
          }}
        >
          {CUSTOMERS.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </select>
        <p className="aside">
          Claude is only ever given this customer&apos;s deliveries. It can pass a request to the dispatcher, but it can&apos;t
          change a delivery.
        </p>
      </div>

      <div className="chat">
        <div aria-live="polite">
          {exchanges.map(({ question: q, reply, saved }, i) => (
            <div className="exchange" key={i}>
              <p className="question">{q}</p>
              <p className="answer">{reply.answer}</p>
              {reply.notes.length > 0 && <p className="passed-on">Passed to the dispatcher. It&apos;s on the board.</p>}
              <details>
                <summary>What Claude looked up{saved && " (saved answer)"}</summary>
                {reply.lookups.map((lookup, j) => (
                  <pre key={j}>
                    {lookup.tool === "leave_note" ? `Note: ${JSON.stringify(lookup.input)}\n\n` : ""}
                    {lookup.result}
                  </pre>
                ))}
                {reply.lookups.length === 0 && <p className="aside">Nothing.</p>}
              </details>
            </div>
          ))}
          {pending && (
            <div className="exchange">
              <p className="question">{pending}</p>
              <p className="aside">Looking it up…</p>
            </div>
          )}
          {exchanges.length === 0 && !pending && <p className="empty">Ask about a delivery, or start with one of these.</p>}
        </div>

        {suggestions.length > 0 && !pending && (
          <div className="suggestions">
            {suggestions.map((q) => (
              <button key={q} type="button" onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const text = question.trim();
            if (!text || pending) return;
            setQuestion("");
            void send(text);
          }}
        >
          <input
            aria-label="Your question"
            placeholder="Ask about a delivery"
            maxLength={500}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <button type="submit" className="primary" disabled={pending !== null || !question.trim()}>
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
