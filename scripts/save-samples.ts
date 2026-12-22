import { writeFile } from "node:fs/promises";
import { askClaude, MODEL } from "@/lib/claude";
import { buildSavedSamples } from "@/lib/save-samples";

// Calls Claude about 20 times. Costs around a cent with the default model.
const saved = await buildSavedSamples(askClaude);
await writeFile("src/data/saved.json", `${JSON.stringify(saved, null, 2)}\n`);
console.log(`Saved ${Object.keys(saved.readings).length} orders and their answers, using ${MODEL}.`);
