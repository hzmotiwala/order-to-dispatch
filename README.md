# Order to Dispatch

Turns messy delivery orders into jobs a dispatcher can approve, and answers "where's my delivery?" questions. Built with TypeScript, React and Claude.

**[Try the live app](https://order-to-dispatch-sigma.vercel.app/)**. No sign-up or API key needed.

[![An emailed order on the left with the parts Claude used marked, and the finished delivery job on the right](docs/app.png)](https://order-to-dispatch-sigma.vercel.app/)

Building-supply orders arrive as emails, PDFs and half-typed phone notes. Someone has to turn "28 sq charcoal, on the roof, fri b4 9" into the right items, truck and time. This app does the typing and leaves the decision to a person:

- **Claude reads the order.** It matches the customer and items, and works out dates such as "Thursday".
- **Every value is traced.** Claude has to quote the words each value came from, and code checks that those words are really there.
- **Plain rules decide.** Credit holds, used PO numbers, closed days, missing details and truck limits are checked in code, not by the AI.
- **A person approves.** Anything can be fixed first, and the checks update as you type.
- **Customers can ask about deliveries.** The assistant is only ever given that customer's own, and can't change them.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/hzmotiwala/order-to-dispatch
cd order-to-dispatch
npm install
npm run dev
```

Open http://localhost:3000. The sample orders and suggested questions work without an API key, because their results are saved in the repo. To read your own orders and ask your own questions, copy `.env.example` to `.env.local` and add an [Anthropic API key](https://platform.claude.com/settings/keys).

## How it works

```mermaid
flowchart LR
    O[Email, note or PDF] --> C[Claude fills in a form, with quotes]
    C --> R[Rules check it]
    R -- problems --> P[Person fixes it]
    P --> R
    R -- ready --> A[Person approves]
    A --> B[(Dispatch board)]
    Q[Customer question] --> T[Claude with two tools]
    B -- that customer's deliveries --> T
    T --> W[Answer, or a note to the dispatcher]
```

The [design notes](docs/design.md) explain the main choices and what was left out.

## Tests

```bash
npm test           # rules, permissions and error handling. No API key needed
npm run evals      # 10 orders and 8 questions against live Claude
```

`npm run evals` checks the reading itself: slang, corrections halfway through a message, items that aren't in the catalog, hidden instructions, and attempts to see another customer's deliveries. Code grades the results. It calls Claude about 30 times, and prints the tokens used.

## Use your own business

Everything about the sample company is in [`src/data`](src/data):

1. Put your customers, products, pack sizes, towns and trucks in [`company.ts`](src/data/company.ts), and set the date.
2. Change the rules in [`check.ts`](src/lib/check.ts).
3. Replace [`deliveries.ts`](src/data/deliveries.ts) with a lookup in your own system.
4. Update the samples, then run `npm run save-samples` to save their results.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | none | Turns on live reading and answers |
| `CLAUDE_MODEL` | `claude-haiku-5-5` | Which Claude model to use |
| `VISITOR_HOURLY_LIMIT` | 20 | Live requests per visitor per hour |
| `DAILY_LIMIT` | 300 | Live requests per day for the whole app |

If you put it online, also set a monthly spend limit on the API key. The app's own limits are kept in memory and are approximate.

## Limits

- There is no sign-in and no database. Customers are picked from a list, and approved jobs are gone when you reload.
- PDFs need text in them. Scans aren't supported.
- The sample data is set on one fixed day, March 9, 2027.

## Project layout

```
src/app/            the page and two API routes
src/components/     order inbox, delivery job, board and tracking chat
src/lib/
  read-order.ts     Claude reads an order
  check.ts          the rules that decide if it can ship
  quotes.ts         finds each quote in the order
  tracking.ts       the tracking assistant and its tools
  limits.ts         usage limits
src/data/           the sample company, orders and saved results
tests/              run with `npm test`
evals/              run with `npm run evals`
```

## License

[Apache 2.0](LICENSE). Foxglove Building Supply and its customers are made up.
