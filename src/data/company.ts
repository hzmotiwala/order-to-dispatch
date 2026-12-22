/**
 * Everything the app knows about Foxglove Building Supply, a made-up distributor.
 * Replace this file to use the app with your own customers, catalog and trucks.
 * Weights and pack sizes are rounded.
 */

/** The sample data is set on one fixed day, so "Thursday" always means the same date. */
export const TODAY = "2027-03-09";
export const NOW_LABEL = "Tuesday, March 9, 2027, 10:40 AM";

export const UNITS = ["each", "bundle", "square", "lift", "pallet"] as const;
export type Unit = (typeof UNITS)[number];

export interface Product {
  sku: string;
  name: string;
  /** What one piece is called on a pick list. */
  piece: string;
  /** Pounds per piece. */
  weight: number;
  /** Feet. Decides which trucks fit. */
  length: number;
  /** How many pieces are in each unit a customer might order by. */
  pack: Partial<Record<Unit, number>>;
}

export const PRODUCTS: Product[] = [
  { sku: "STUD-248", name: "2x4x8 SPF stud", piece: "stud", weight: 10, length: 8, pack: { each: 1, lift: 208 } },
  { sku: "LUM-2612", name: "2x6x12 SPF lumber", piece: "board", weight: 22, length: 12, pack: { each: 1, lift: 128 } },
  { sku: "LUM-21016", name: "2x10x16 SPF lumber", piece: "board", weight: 48, length: 16, pack: { each: 1, lift: 64 } },
  { sku: "PT-448", name: "4x4x8 pressure-treated post", piece: "post", weight: 28, length: 8, pack: { each: 1, lift: 80 } },
  { sku: "LVL-1220", name: "1-3/4 x 11-7/8 LVL beam, 20 ft", piece: "beam", weight: 120, length: 20, pack: { each: 1 } },
  { sku: "OSB-716", name: "7/16 OSB sheathing, 4x8", piece: "sheet", weight: 46, length: 8, pack: { each: 1, lift: 80 } },
  { sku: "PLY-34", name: "3/4 CDX plywood, 4x8", piece: "sheet", weight: 70, length: 8, pack: { each: 1, lift: 44 } },
  { sku: "DRY-128", name: "1/2 drywall, 4x8", piece: "sheet", weight: 52, length: 8, pack: { each: 1, lift: 50 } },
  { sku: "DRY-5812", name: "5/8 Type X drywall, 4x12", piece: "sheet", weight: 105, length: 12, pack: { each: 1, lift: 30 } },
  { sku: "MUD-45", name: "All-purpose joint compound, 4.5 gal", piece: "pail", weight: 60, length: 2, pack: { each: 1, pallet: 48 } },
  { sku: "SHG-CHR", name: "Architectural shingles, charcoal", piece: "bundle", weight: 75, length: 4, pack: { each: 1, bundle: 1, square: 3, pallet: 42 } },
  { sku: "SHG-WWD", name: "Architectural shingles, weathered wood", piece: "bundle", weight: 75, length: 4, pack: { each: 1, bundle: 1, square: 3, pallet: 42 } },
  { sku: "UND-10", name: "Synthetic roof underlayment, 10-square roll", piece: "roll", weight: 25, length: 4, pack: { each: 1, pallet: 36 } },
  { sku: "INS-R13", name: "R-13 wall insulation, bag", piece: "bag", weight: 30, length: 4, pack: { each: 1, pallet: 12 } },
  { sku: "CON-80", name: "Concrete mix, 80 lb bag", piece: "bag", weight: 80, length: 3, pack: { each: 1, pallet: 42 } },
  { sku: "REB-420", name: "#4 rebar, 20 ft", piece: "bar", weight: 13, length: 20, pack: { each: 1, bundle: 100 } },
  { sku: "NAIL-16D", name: "16d framing nails, 50 lb box", piece: "box", weight: 50, length: 1, pack: { each: 1 } },
];

export interface Customer {
  id: string;
  name: string;
  people: string;
  creditHold: boolean;
}

export const CUSTOMERS: Customer[] = [
  { id: "ridgeline", name: "Ridgeline Builders", people: "Dev Okafor, Pat Lindqvist", creditHold: false },
  { id: "kestrel", name: "Kestrel Roofing", people: "Marisol Vega", creditHold: false },
  { id: "tidewell", name: "Tidewell Homes", people: "Joan Abara", creditHold: false },
  { id: "oakmont", name: "Oakmont Remodeling", people: "Rick Sorensen", creditHold: true },
];

export interface Town {
  name: string;
  /** Drive time from the yard. */
  minutes: number;
}

export const TOWNS: Town[] = [
  { name: "Millrace", minutes: 15 },
  { name: "Fort Alder", minutes: 25 },
  { name: "Cedar Gap", minutes: 35 },
  { name: "Port Lowry", minutes: 50 },
];

export interface Truck {
  id: string;
  name: string;
  maxWeight: number;
  maxLength: number;
  /** Has a crane that can set material on a roof. */
  rooftop: boolean;
}

/** Smallest first. The first one that can do the job gets it. */
export const TRUCKS: Truck[] = [
  { id: "van", name: "Cargo van", maxWeight: 3_000, maxLength: 10, rooftop: false },
  { id: "box", name: "Box truck with liftgate", maxWeight: 10_000, maxLength: 24, rooftop: false },
  { id: "flatbed", name: "Flatbed with forklift", maxWeight: 46_000, maxLength: 48, rooftop: false },
  { id: "boom", name: "Boom truck", maxWeight: 20_000, maxLength: 24, rooftop: true },
];

export const productBySku = new Map(PRODUCTS.map((p) => [p.sku, p]));
export const customerById = new Map(CUSTOMERS.map((c) => [c.id, c]));
