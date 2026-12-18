// Card catalogue: four suits told apart by colour and shape, never text alone.
// Each card has a mana cost, a power (attack and health in one number),
// one keyword ability, and a glyph portrait drawn from plain characters.

export const SUITS = {
  ember: { id: "ember", name: "Ember", glyph: "▲", beats: "thorn", colorName: "red" },
  tide: { id: "tide", name: "Tide", glyph: "●", beats: "ember", colorName: "blue" },
  thorn: { id: "thorn", name: "Thorn", glyph: "◆", beats: "tide", colorName: "green" },
  star: { id: "star", name: "Star", glyph: "★", beats: null, colorName: "gold" },
};

export const ABILITIES = {
  shield: { name: "Shield", text: "Shield: takes 2 less." },
  pierce: { name: "Pierce", text: "Pierce: spare hits hero." },
  drain: { name: "Drain", text: "Drain: heal for damage." },
  surge: { name: "Surge", text: "Surge: +2 by a suit-mate." },
  thorns: { name: "Thorns", text: "Thorns: reflects 1 damage." },
  swift: { name: "Swift", text: "Swift: strikes before its foe." },
};

// [name, suit, cost, power, ability, glyph, copies in deck]
const CATALOGUE = [
  ["Cinder Imp", "ember", 1, 2, "swift", "♨", 2],
  ["Ash Archer", "ember", 2, 3, "pierce", "➶", 2],
  ["Forge Knight", "ember", 3, 5, "shield", "♞", 2],
  ["Pyre Phoenix", "ember", 5, 8, "drain", "🦅", 1],
  ["Ember Twins", "ember", 3, 4, "surge", "⚔", 2],
  ["Magma Golem", "ember", 6, 10, "shield", "♜", 1],
  ["Puddle Sprite", "tide", 1, 2, "drain", "💧", 2],
  ["Reef Guard", "tide", 2, 4, "shield", "🐚", 2],
  ["Wave Dancer", "tide", 3, 4, "swift", "🌊", 2],
  ["Deep Kraken", "tide", 6, 10, "pierce", "🐙", 1],
  ["Mist Sisters", "tide", 3, 4, "surge", "☁", 2],
  ["Tidal Leviathan", "tide", 5, 8, "thorns", "🐋", 1],
  ["Seedling Scout", "thorn", 1, 2, "surge", "🌱", 2],
  ["Briar Wolf", "thorn", 2, 3, "thorns", "🐺", 2],
  ["Root Warden", "thorn", 4, 7, "shield", "🌳", 2],
  ["Venom Bloom", "thorn", 3, 4, "drain", "🌺", 2],
  ["Thornback Bear", "thorn", 5, 8, "thorns", "🐻", 1],
  ["Elder Treant", "thorn", 6, 11, "shield", "♣", 1],
  ["Comet Page", "star", 2, 3, "swift", "☄", 2],
  ["Moon Oracle", "star", 3, 4, "drain", "☾", 2],
  ["Solar Paladin", "star", 5, 8, "shield", "☀", 1],
  ["Void Jester", "star", 4, 6, "pierce", "♟", 2],
  ["Nova Dragon", "star", 7, 12, "pierce", "🐉", 1],
  ["Twin Comets", "star", 4, 5, "surge", "✧", 1],
];

let nextCardUid = 1;

export function makeCard(template) {
  const [name, suit, cost, power, ability, glyph] = template;
  return {
    uid: nextCardUid++,
    name,
    suit,
    cost,
    power,
    health: power,
    ability,
    glyph,
    justPlayed: false,
  };
}

export function buildDeck() {
  const deck = [];
  for (const template of CATALOGUE) {
    const copies = template[6];
    for (let i = 0; i < copies; i++) deck.push(makeCard(template));
  }
  return deck;
}

export function cardByName(name) {
  const template = CATALOGUE.find((entry) => entry[0] === name);
  if (!template) throw new Error("unknown card: " + name);
  return makeCard(template);
}

export function suitGlyph(suitId) {
  return SUITS[suitId].glyph;
}

export function suitName(suitId) {
  return SUITS[suitId].name;
}

// Damage bonus from the suit wheel: the wheel pays +2, Star pays +1 vs all.
export function suitBonus(attackerSuit, defenderSuit) {
  if (!defenderSuit) return 0;
  if (attackerSuit === "star") return defenderSuit === "star" ? 0 : 1;
  return SUITS[attackerSuit].beats === defenderSuit ? 2 : 0;
}

export function abilityLabel(abilityId) {
  return ABILITIES[abilityId].name;
}

export function abilityText(abilityId) {
  return ABILITIES[abilityId].text;
}

export const LANES = [
  { id: "sky", name: "SKY LANE", hint: "★ strikes +1", favoredSuit: "star" },
  { id: "river", name: "RIVER LANE", hint: "● strikes +1", favoredSuit: "tide" },
  { id: "root", name: "ROOT LANE", hint: "◆ strikes +1", favoredSuit: "thorn" },
];
