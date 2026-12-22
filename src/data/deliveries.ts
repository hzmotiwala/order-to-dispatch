export const STATUSES = ["scheduled", "loading", "on the way", "delayed", "delivered"] as const;
export type Status = (typeof STATUSES)[number];

export interface Delivery {
  id: string;
  customerId: string;
  po: string | null;
  address: string;
  date: string;
  window: string;
  status: Status;
  /** The latest update from the yard or the driver. */
  update: string;
  truck: string;
  items: string[];
}

export const DELIVERIES: Delivery[] = [
  {
    id: "D-1041", customerId: "ridgeline", po: "RB-2207", address: "9 Tannery Way, Fort Alder", date: "2027-03-08",
    window: "8:00 AM to 12:00 PM", status: "delivered", update: "Delivered Monday at 9:52 AM. Signed for by P. Lindqvist.",
    truck: "Flatbed with forklift", items: ["416 x 2x4x8 SPF stud", "160 x 7/16 OSB sheathing, 4x8"],
  },
  {
    id: "D-1044", customerId: "ridgeline", po: "RB-2211", address: "310 Orchard St, Cedar Gap", date: "2027-03-09",
    window: "10:00 AM to 12:00 PM", status: "on the way", update: "Left the yard at 10:15 AM. One other stop first. Expected at 11:20 AM.",
    truck: "Box truck with liftgate", items: ["6 x 1-3/4 x 11-7/8 LVL beam, 20 ft", "40 x 2x10x16 SPF lumber"],
  },
  {
    id: "D-1045", customerId: "kestrel", po: "K-880", address: "52 Harbor View Rd, Port Lowry", date: "2027-03-09",
    window: "8:00 AM to 11:00 AM", status: "delayed", update: "Boom truck held by wind above its lifting limit. New estimate is 2:30 PM today.",
    truck: "Boom truck", items: ["96 x Architectural shingles, weathered wood"],
  },
  {
    id: "D-1046", customerId: "tidewell", po: "TH-0419", address: "Lot 14, Heron Loop, Millrace", date: "2027-03-09",
    window: "1:00 PM to 4:00 PM", status: "loading", update: "Being loaded now. Leaves the yard around 12:30 PM.",
    truck: "Flatbed with forklift", items: ["200 x 1/2 drywall, 4x8", "24 x All-purpose joint compound, 4.5 gal"],
  },
  {
    id: "D-1048", customerId: "kestrel", po: null, address: "18 Sawmill Rd, Millrace", date: "2027-03-10",
    window: "7:00 AM to 10:00 AM", status: "scheduled", update: "The driver calls 30 minutes ahead.",
    truck: "Boom truck", items: ["63 x Architectural shingles, charcoal", "3 x Synthetic roof underlayment, 10-square roll"],
  },
  {
    id: "D-1050", customerId: "oakmont", po: "OAK-77", address: "240 Finch Ave, Fort Alder", date: "2027-03-05",
    window: "8:00 AM to 12:00 PM", status: "delivered", update: "Delivered Friday at 11:08 AM. Signed for by R. Sorensen.",
    truck: "Cargo van", items: ["20 x R-13 wall insulation, bag"],
  },
  {
    id: "D-1052", customerId: "tidewell", po: "TH-0422", address: "Lot 9, Heron Loop, Millrace", date: "2027-03-12",
    window: "8:00 AM to 12:00 PM", status: "scheduled", update: "All items are in stock.",
    truck: "Box truck with liftgate", items: ["84 x Concrete mix, 80 lb bag", "50 x #4 rebar, 20 ft"],
  },
];
