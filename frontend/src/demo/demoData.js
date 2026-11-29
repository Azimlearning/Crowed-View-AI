// Seats mapped by hand on the stabilised recording (see scripts/build_demo_assets.py).
export const DEMO_FRAME = { width: 1100, height: 566 };

const seat = (id, x, y, width, height) => ({ id, x, y, width, height });

export const DEMO_SEATS = [
  {
    name: 'VIP', // the table with people
    seats: [
      seat('V1', 828, 8, 104, 160),
      seat('V2', 625, 130, 115, 175),
      seat('V3', 915, 215, 115, 190),
      seat('V4', 650, 385, 110, 140),
    ],
  },
  {
    name: 'Standard', // the empty table
    seats: [
      seat('S1', 385, 140, 105, 110),
      seat('S2', 378, 252, 108, 100),
      seat('S3', 360, 420, 115, 140),
      seat('S4', 60, 335, 135, 180),
    ],
  },
];

export const DEMO_ZONES = [
  { name: 'VIP', actionableSeconds: 5 },
  { name: 'Standard', actionableSeconds: 8 },
];

export const DEMO_LAYOUTS = {
  'Both tables': DEMO_SEATS,
  'Occupied table only': [DEMO_SEATS[0], { name: 'Standard', seats: [] }],
};

// Written by hand for the demo. The local app generates these with Gemini.
export const DEMO_SUGGESTIONS = {
  VIP: [
    '1. [Venue] Offer the free front seats to guests waiting on the standby list.',
    '2. [Venue] Ask an usher to check whether the empty chair is being held for someone.',
    '3. [Energy] Keep lighting and cooling at full level only around the seats still in use.',
  ],
  Standard: [
    '1. [Energy] Dim the lights over this table until someone sits down.',
    '2. [Energy] Lower the cooling load on this side of the room.',
    '3. [Venue] Direct new arrivals to this table first so the venue fills evenly.',
  ],
  default: [
    '1. [Venue] Move guests together so one section can be closed.',
    '2. [Energy] Reduce lighting and cooling in the unused section.',
    '3. [Venue] Tell staff the area is free for new arrivals.',
  ],
};
