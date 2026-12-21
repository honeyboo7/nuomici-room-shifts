// Room data for Open Them in Order — or the Room Shifts.
// 6 themed rooms x 3 numbered locks = 18 locks. Every lock carries 3 clues
// (54 in all): the first clue card is shown large in the room and its dot
// row says where this lock sits in the opening order; the other two clues
// confirm the code digits. 36 inventory items are handed out, two per lock.
// Each room also names the shift rule that fires when a lock is opened out
// of order: clues move, codes reset, or the dependency order flips.

export const SHIFT_RULES = {
  clues: {
    id: "clues",
    name: "CLUES MOVE",
    text: "Clue cards swap places. Read them again.",
  },
  codes: {
    id: "codes",
    name: "CODES RESET",
    text: "Every closed lock re-dials its code.",
  },
  order: {
    id: "order",
    name: "ORDER FLIPS",
    text: "The locks now depend on each other backwards.",
  },
};

function lock(id, name, spot, code, item, bonus, clues) {
  return { id, name, spot, code, item, bonus, clues };
}

function clue(icon, title, text) {
  return { icon, title, text };
}

export const ROOMS = [
  {
    id: "study",
    name: "The Study",
    theme: "study",
    shiftRule: "clues",
    order: [2, 1, 3],
    palette: {
      wall: "#274b5c", wallDark: "#17303d", floor: "#5a3d2b", floorDark: "#3d281b",
      trim: "#c9973f", accent: "#ffcf6e", glow: "#ffe9a8", rug: "#7a2e43",
    },
    locks: [
      lock(1, "Cabinet", "cabinet", "715", "Brass Key", "Ink Bottle", [
        clue("clock", "Stopped clock", "The clock stopped at 7:15. Its hands point at the cabinet."),
        clue("book", "Dog-eared page", "Page 7 is folded, then page 1, then page 5."),
        clue("arrow", "Painting arrow", "The painted arrow aims left, at the cabinet."),
      ]),
      lock(2, "Safe", "safe", "248", "Silver Gear", "Wax Seal", [
        clue("dots", "Rug pattern", "Two gold dots, four red, eight blue — woven in a row."),
        clue("candle", "Candle stubs", "Two tall candles, four short, eight melted flat."),
        clue("moon", "Window moon", "The moon hangs over the safe, first of all."),
      ]),
      lock(3, "Door", "door", "391", "Exit Token", "Ribbon", [
        clue("key", "Key shadow", "Three keys cast one shadow shaped like 9, then 1."),
        clue("bell", "Desk bell", "Ring it three times, wait nine, ring once."),
        clue("star", "Star chart", "The last star circled is the door star."),
      ]),
    ],
  },
  {
    id: "conservatory",
    name: "The Conservatory",
    theme: "plants",
    shiftRule: "codes",
    order: [1, 3, 2],
    palette: {
      wall: "#1f4d3a", wallDark: "#123326", floor: "#4c3a28", floorDark: "#332619",
      trim: "#d9b45b", accent: "#b7e26b", glow: "#eaffb0", rug: "#2e6b57",
    },
    locks: [
      lock(1, "Potting Cabinet", "cabinet", "426", "Glass Seed", "Copper Trowel", [
        clue("leaf", "Four leaves", "Four leaves open first, two buds, six seeds."),
        clue("drop", "Watering can", "Four drips, two drips, six drips. In that rhythm."),
        clue("sun", "Sun patch", "Morning light touches the cabinet before anything."),
      ]),
      lock(2, "Seed Safe", "safe", "813", "Moon Pollen", "Amber Bead", [
        clue("flower", "Eight petals", "Eight petals, one heart, three fallen on the soil."),
        clue("bee", "Bee trail", "The bee loops the safe last, as if saving it."),
        clue("dots", "Pebble row", "Eight white pebbles, one black, three grey."),
      ]),
      lock(3, "Glass Door", "door", "572", "Vine Key", "Pressed Fern", [
        clue("vine", "Climbing vine", "Five tendrils reach the door, seven leaves, two buds."),
        clue("arrow", "Snail trail", "A silver trail points at the door, second in line."),
        clue("moon", "Glass moon", "Moonlight pools at the door before the safe."),
      ]),
    ],
  },
  {
    id: "clocktower",
    name: "The Clocktower",
    theme: "gears",
    shiftRule: "order",
    order: [3, 1, 2],
    palette: {
      wall: "#3d2c52", wallDark: "#271b38", floor: "#4a3428", floorDark: "#301f16",
      trim: "#e0a83e", accent: "#ffc46e", glow: "#ffe2a0", rug: "#5b2e4d",
    },
    locks: [
      lock(1, "Gear Cabinet", "cabinet", "604", "Iron Cog", "Oil Flask", [
        clue("gear", "Six teeth", "Six teeth bite, none rest, four turn free."),
        clue("clock", "Second clock", "It ticks after the great bell, before the safe."),
        clue("arrow", "Pendulum swing", "The pendulum leans toward the cabinet."),
      ]),
      lock(2, "Bell Safe", "safe", "927", "Bell Clapper", "Chime Rod", [
        clue("bell", "Nine chimes", "Nine chimes, two echoes, seven fades."),
        clue("dots", "Rivet count", "Nine rivets top, two sides, seven along the base."),
        clue("moon", "Tower moon", "The moon leaves the safe for last."),
      ]),
      lock(3, "Tower Door", "door", "158", "Tower Key", "Rope Coil", [
        clue("star", "First star", "One star, five clouds, eight sparks — door first."),
        clue("key", "Hanging keys", "The door key hangs highest, ahead of the rest."),
        clue("candle", "Lantern", "One flame, five moths, eight shadows."),
      ]),
    ],
  },
  {
    id: "kitchen",
    name: "The Kitchen",
    theme: "kitchen",
    shiftRule: "clues",
    order: [2, 3, 1],
    palette: {
      wall: "#5c2e35", wallDark: "#3c1d23", floor: "#5a4030", floorDark: "#3a291d",
      trim: "#e8b04b", accent: "#ffb26e", glow: "#ffe0ae", rug: "#8a4a2e",
    },
    locks: [
      lock(1, "Pantry", "cabinet", "734", "Honey Jar", "Cinnamon Stick", [
        clue("flame", "Seven flames", "Seven blue flames, three pots, four lids."),
        clue("book", "Recipe card", "The pantry recipe is written last, in red."),
        clue("dots", "Tile dots", "Seven tiles, three cracked, four whole."),
      ]),
      lock(2, "Ice Safe", "safe", "269", "Frost Pearl", "Silver Spoon", [
        clue("drop", "Two drips", "Two drips, six icicles, nine frost stars."),
        clue("moon", "Fridge moon", "A crescent magnet sticks to the safe, first."),
        clue("arrow", "Steam arrow", "Steam curls toward the safe before the door."),
      ]),
      lock(3, "Back Door", "door", "481", "Garden Key", "Herb Bundle", [
        clue("leaf", "Four herbs", "Four herbs, eight leaves, one sprig for the door."),
        clue("bell", "Dinner bell", "It rings for the door second, never first."),
        clue("key", "Hook shadow", "The door key's shadow falls between the others."),
      ]),
    ],
  },
  {
    id: "observatory",
    name: "The Observatory",
    theme: "stars",
    shiftRule: "codes",
    order: [1, 2, 3],
    palette: {
      wall: "#232a5e", wallDark: "#151a3d", floor: "#3d3350", floorDark: "#282035",
      trim: "#c9a44e", accent: "#9fd8ff", glow: "#d6f2ff", rug: "#2e3a7a",
    },
    locks: [
      lock(1, "Chart Cabinet", "cabinet", "312", "Star Chart", "Brass Compass", [
        clue("star", "Three stars", "Three bright stars, one dim, two blinking."),
        clue("book", "Open atlas", "The atlas opens at the cabinet page, first."),
        clue("arrow", "Comet tail", "The comet points at the cabinet."),
      ]),
      lock(2, "Lens Safe", "safe", "658", "Crystal Lens", "Moonstone", [
        clue("moon", "Six moons", "Six moon phases, five craters, eight rays."),
        clue("dots", "Constellation", "Six stars, five lines, eight faint points."),
        clue("gear", "Telescope gear", "It turns to the safe second."),
      ]),
      lock(3, "Dome Door", "door", "947", "Dome Key", "Meteor Chip", [
        clue("sun", "Dawn line", "Nine rays, four clouds, seven birds at dawn."),
        clue("key", "Key constellation", "The door key is drawn last on the chart."),
        clue("bell", "Signal bell", "Nine soft rings end the night watch."),
      ]),
    ],
  },
  {
    id: "toyroom",
    name: "The Toy Room",
    theme: "toys",
    shiftRule: "order",
    order: [3, 2, 1],
    palette: {
      wall: "#5e2a4d", wallDark: "#3d1b33", floor: "#5a3d2b", floorDark: "#3d281b",
      trim: "#ffb3d1", accent: "#ffd166", glow: "#fff0b3", rug: "#7a3a5e",
    },
    locks: [
      lock(1, "Toy Cabinet", "cabinet", "826", "Wind-up Mouse", "Marble Bag", [
        clue("dots", "Eight blocks", "Eight blocks, two towers, six scattered."),
        clue("bell", "Music box", "It plays the cabinet tune last of all."),
        clue("arrow", "Train track", "The little train ends at the cabinet."),
      ]),
      lock(2, "Piggy Safe", "safe", "593", "Golden Coin", "Button Jar", [
        clue("star", "Five stickers", "Five stars, nine dots, three hearts on the piggy."),
        clue("candle", "Birthday candles", "Five lit, nine unlit, three blown out."),
        clue("moon", "Night light", "It glows toward the safe, second."),
      ]),
      lock(3, "Playroom Door", "door", "174", "Rainbow Key", "Paper Crown", [
        clue("key", "First key", "One big key, seven small, four tiny — door first."),
        clue("flower", "Paper flowers", "One red, seven pink, four white by the door."),
        clue("sun", "Painted sun", "The painted sun rises over the door."),
      ]),
    ],
  },
];

export const TOTALS = {
  rooms: ROOMS.length,
  locks: ROOMS.reduce((sum, room) => sum + room.locks.length, 0),
  clues: ROOMS.reduce(
    (sum, room) => sum + room.locks.reduce((s, l) => s + l.clues.length, 0),
    0,
  ),
  items: ROOMS.reduce((sum, room) => sum + room.locks.length * 2, 0),
  shiftRules: Object.keys(SHIFT_RULES).length,
};

export function lockById(room, id) {
  return room.locks.find((l) => l.id === id);
}
