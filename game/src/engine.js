// Duel engine: turns, mana, the readable opponent, and lane clashes.
// Pure rules with no DOM, so a clash can be previewed before it is shown.

import { buildDeck, cardByName, suitBonus, LANES } from "./cards.js";

export const MAX_ROUNDS = 8;
export const START_LIFE = 30;
export const HAND_LIMIT = 7;

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

function shuffle(deck, random) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makeDuelist(name, random) {
  return {
    name,
    life: START_LIFE,
    mana: 3,
    maxMana: 3,
    deck: shuffle(buildDeck(), random),
    hand: [],
    board: [null, null, null],
    damageDealt: 0,
    cardsPlayed: 0,
    combos: 0,
  };
}

export function newDuel(seed) {
  const random = seededRandom(seed || (Date.now() % 2147483647));
  const state = {
    round: 1,
    phase: "player",
    you: makeDuelist("You", random),
    foe: makeDuelist("Mira", random),
    log: [],
    winner: null,
    random,
  };
  drawCards(state.you, 5);
  drawCards(state.foe, 5);
  pushLog(state, "The duel begins. Mira's hand lies face up — read it, then counter it.");
  return state;
}

export function pushLog(state, html) {
  state.log.unshift(html);
  if (state.log.length > 14) state.log.length = 14;
}

export function drawCards(duelist, count) {
  let drawn = 0;
  while (drawn < count && duelist.deck.length > 0 && duelist.hand.length < HAND_LIMIT) {
    duelist.hand.push(duelist.deck.pop());
    drawn++;
  }
  return drawn;
}

export function manaForRound(round) {
  return Math.min(2 + round, 9);
}

export function canPlay(state, card, laneIndex) {
  return (
    state.phase === "player" &&
    !state.winner &&
    card.cost <= state.you.mana &&
    state.you.board[laneIndex] === null
  );
}

export function playCard(state, side, cardUid, laneIndex) {
  const duelist = side === "you" ? state.you : state.foe;
  const index = duelist.hand.findIndex((card) => card.uid === cardUid);
  if (index < 0 || duelist.board[laneIndex] !== null) return null;
  const card = duelist.hand[index];
  if (card.cost > duelist.mana) return null;
  duelist.hand.splice(index, 1);
  duelist.mana -= card.cost;
  card.justPlayed = true;
  duelist.board[laneIndex] = card;
  duelist.cardsPlayed++;
  pushLog(
    state,
    `<b>${duelist.name}</b> plays <b>${card.name}</b> (${card.power}) to the ${LANES[laneIndex].name.toLowerCase()}.`
  );
  return card;
}

// Neighbouring allies of one suit form a combo: each strikes at +2.
export function comboLanes(board) {
  const lanes = new Set();
  for (let i = 0; i < 2; i++) {
    const a = board[i];
    const b = board[i + 1];
    if (a && b && a.suit === b.suit) {
      lanes.add(i);
      lanes.add(i + 1);
    }
  }
  return lanes;
}

export function strikePower(state, side, laneIndex) {
  const duelist = side === "you" ? state.you : state.foe;
  const rival = side === "you" ? state.foe : state.you;
  const card = duelist.board[laneIndex];
  if (!card) return 0;
  const foeCard = rival.board[laneIndex];
  let power = card.power;
  power += suitBonus(card.suit, foeCard ? foeCard.suit : null);
  if (LANES[laneIndex].favoredSuit === card.suit) power += 1;
  if (comboLanes(duelist.board).has(laneIndex)) power += 2;
  if (card.ability === "surge" && hasSuitMate(duelist.board, laneIndex)) power += 2;
  return power;
}

function hasSuitMate(board, laneIndex) {
  const card = board[laneIndex];
  return board.some((other, i) => other && i !== laneIndex && other.suit === card.suit);
}

export function laneForecast(state, laneIndex) {
  const yours = strikePower(state, "you", laneIndex);
  const hers = strikePower(state, "foe", laneIndex);
  if (yours === 0 && hers === 0) return { yours, hers, verdict: "empty" };
  if (yours > hers) return { yours, hers, verdict: "winning" };
  if (hers > yours) return { yours, hers, verdict: "losing" };
  return { yours, hers, verdict: "even" };
}

// Mira is readable on purpose: she always answers your strongest lane first,
// then builds a suit combo, then spends what mana is left on raw power.
// Her face-up hand plus this habit is the puzzle the player counters.
export function foeIntent(state) {
  const affordable = state.foe.hand.filter((card) => card.cost <= state.foe.mana);
  if (affordable.length === 0) return "Mira is out of mana — she will hold her cards.";
  const threat = strongestPlayerLane(state);
  if (threat >= 0 && state.foe.board[threat] === null) {
    return `Mira will answer your ${LANES[threat].name.toLowerCase()} first. Bait her there.`;
  }
  const comboCard = affordable.find((card) =>
    state.foe.board.some((placed) => placed && placed.suit === card.suit)
  );
  if (comboCard) return `Mira hunts a ${comboCard.suit} combo with ${comboCard.name}. Break the pair.`;
  const biggest = affordable.reduce((a, b) => (b.power > a.power ? b : a));
  return `Mira will drop ${biggest.name} (${biggest.power}) into her emptiest lane.`;
}

function strongestPlayerLane(state) {
  let best = -1;
  let bestPower = 0;
  for (let i = 0; i < 3; i++) {
    const power = strikePower(state, "you", i);
    if (power > bestPower && state.foe.board[i] === null) {
      bestPower = power;
      best = i;
    }
  }
  return best;
}

export function foeTakeTurn(state) {
  const played = [];
  let guard = 0;
  while (guard++ < 8) {
    const move = chooseFoeMove(state);
    if (!move) break;
    const card = playCard(state, "foe", move.card.uid, move.lane);
    if (!card) break;
    played.push({ card, lane: move.lane });
  }
  return played;
}

function chooseFoeMove(state) {
  const affordable = state.foe.hand.filter((card) => card.cost <= state.foe.mana);
  const openLanes = [0, 1, 2].filter((lane) => state.foe.board[lane] === null);
  if (affordable.length === 0 || openLanes.length === 0) return null;
  let best = null;
  for (const card of affordable) {
    for (const lane of openLanes) {
      let score = card.power * 2 - card.cost;
      const rival = state.you.board[lane];
      if (rival) {
        score += suitBonus(card.suit, rival.suit) * 3;
        if (card.power + suitBonus(card.suit, rival.suit) >= rival.health) score += 6;
        score += strikePower(state, "you", lane);
      } else {
        score += 4;
      }
      if (LANES[lane].favoredSuit === card.suit) score += 2;
      const neighbours = [lane - 1, lane + 1]
        .map((i) => state.foe.board[i])
        .filter(Boolean);
      if (neighbours.some((placed) => placed.suit === card.suit)) score += 7;
      if (!best || score > best.score) best = { card, lane, score };
    }
  }
  return best;
}

// Resolve every lane at once, returning display events in clash order.
export function resolveClash(state) {
  const events = [];
  const youCombos = comboLanes(state.you.board);
  const foeCombos = comboLanes(state.foe.board);
  if (youCombos.size > 0) {
    state.you.combos++;
    events.push({ kind: "combo", side: "you", lanes: [...youCombos] });
    pushLog(state, "<b>Suit combo!</b> Your neighbouring allies strike at +2.");
  }
  if (foeCombos.size > 0) {
    state.foe.combos++;
    events.push({ kind: "combo", side: "foe", lanes: [...foeCombos] });
    pushLog(state, "<b>Mira combos!</b> Her neighbouring allies strike at +2.");
  }
  for (let lane = 0; lane < 3; lane++) {
    clashLane(state, lane, events);
  }
  for (const duelist of [state.you, state.foe]) {
    duelist.board = duelist.board.map((card) =>
      card && card.health > 0 ? card : null
    );
    for (const card of duelist.board) if (card) card.justPlayed = false;
  }
  checkWinner(state, events);
  return events;
}

function clashLane(state, lane, events) {
  const yours = state.you.board[lane];
  const hers = state.foe.board[lane];
  if (!yours && !hers) return;
  const yourStrike = strikePower(state, "you", lane);
  const herStrike = strikePower(state, "foe", lane);
  const order =
    yours && yours.ability === "swift" && !(hers && hers.ability === "swift")
      ? ["you", "foe"]
      : hers && hers.ability === "swift" && !(yours && yours.ability === "swift")
        ? ["foe", "you"]
        : ["both"];
  if (order[0] === "both") {
    if (yours) strike(state, "you", lane, yourStrike, events);
    if (hers) strike(state, "foe", lane, herStrike, events);
  } else {
    for (const side of order) {
      const attacker = side === "you" ? yours : hers;
      if (attacker && attacker.health > 0) {
        strike(state, side, lane, side === "you" ? yourStrike : herStrike, events);
      }
    }
  }
}

function strike(state, side, lane, amount, events) {
  const attacker = side === "you" ? state.you : state.foe;
  const defender = side === "you" ? state.foe : state.you;
  const card = attacker.board[lane];
  const target = defender.board[lane];
  if (!card || amount <= 0) return;
  let dealt = 0;
  if (target && target.health > 0) {
    let damage = amount;
    if (target.ability === "shield") damage = Math.max(0, damage - 2);
    const before = target.health;
    target.health -= damage;
    dealt = Math.min(damage, before);
    events.push({ kind: "hit-card", side, lane, amount: damage, targetName: target.name });
    pushLog(
      state,
      `<b>${card.name}</b> hits <b>${target.name}</b> for ${damage}` +
        (target.health <= 0 ? " — destroyed!" : ` (${target.health} left).`)
    );
    if (target.ability === "thorns" && target.health > 0) {
      card.health -= 1;
      events.push({ kind: "thorns", side, lane, amount: 1 });
      pushLog(state, `Thorns bite back: <b>${card.name}</b> takes 1.`);
    }
    if (card.ability === "pierce" && target.health < 0) {
      const spare = -target.health;
      defender.life -= spare;
      attacker.damageDealt += spare;
      dealt += spare;
      events.push({ kind: "hit-hero", side, lane, amount: spare, pierce: true });
      pushLog(state, `Pierce! <b>${spare}</b> spare damage reaches ${defender.name}.`);
    }
  } else {
    defender.life -= amount;
    attacker.damageDealt += amount;
    dealt = amount;
    events.push({ kind: "hit-hero", side, lane, amount });
    pushLog(state, `<b>${card.name}</b> strikes ${defender.name} for <b>${amount}</b>!`);
  }
  if (card.ability === "drain" && dealt > 0 && attacker.life < START_LIFE) {
    const healed = Math.min(dealt, START_LIFE - attacker.life);
    attacker.life += healed;
    events.push({ kind: "heal", side, lane, amount: healed });
    pushLog(state, `Drain: ${attacker.name} heals ${healed}.`);
  }
}

function checkWinner(state, events) {
  if (state.you.life <= 0 || state.foe.life <= 0) {
    state.winner = state.foe.life <= 0 && state.you.life > 0 ? "you" : "foe";
    if (state.you.life <= 0 && state.foe.life <= 0) {
      state.winner = state.you.life >= state.foe.life ? "you" : "foe";
    }
  } else if (state.round >= MAX_ROUNDS) {
    state.winner = state.you.life === state.foe.life
      ? (state.you.damageDealt >= state.foe.damageDealt ? "you" : "foe")
      : state.you.life > state.foe.life ? "you" : "foe";
  }
  if (state.winner) {
    state.phase = "over";
    events.push({ kind: "game-over", winner: state.winner });
  }
}

export function startNextRound(state) {
  state.round++;
  for (const duelist of [state.you, state.foe]) {
    duelist.maxMana = manaForRound(state.round);
    duelist.mana = duelist.maxMana;
    drawCards(duelist, 2);
  }
  state.phase = "player";
  pushLog(state, `— Round ${state.round}: mana rises to ${state.you.maxMana}, both draw two. —`);
}

// A crafted round-five board: the demo, and the cover screenshot's peak.
export function demoDuel() {
  const state = newDuel(20261218);
  state.round = 5;
  state.you.life = 24;
  state.foe.life = 17;
  state.you.maxMana = state.you.mana = 4;
  state.foe.maxMana = state.foe.mana = 7;
  state.you.board = [cardByName("Forge Knight"), cardByName("Ember Twins"), cardByName("Wave Dancer")];
  state.foe.board = [cardByName("Briar Wolf"), cardByName("Root Warden"), null];
  state.you.board[0].health = 4;
  state.foe.board[1].health = 5;
  state.you.hand = [
    cardByName("Pyre Phoenix"),
    cardByName("Reef Guard"),
    cardByName("Venom Bloom"),
    cardByName("Comet Page"),
    cardByName("Nova Dragon"),
  ];
  state.foe.hand = [
    cardByName("Deep Kraken"),
    cardByName("Mist Sisters"),
    cardByName("Seedling Scout"),
    cardByName("Void Jester"),
    cardByName("Cinder Imp"),
  ];
  state.you.deck = state.you.deck.slice(0, 11);
  state.foe.deck = state.foe.deck.slice(0, 12);
  state.you.damageDealt = 13;
  state.foe.damageDealt = 6;
  state.you.cardsPlayed = 7;
  state.foe.cardsPlayed = 6;
  state.you.combos = 2;
  state.log = [
    "<b>Suit combo!</b> Forge Knight + Ember Twins strike at +2.",
    "<b>Wave Dancer</b> holds the root lane unopposed — 4 to Mira!",
    "<b>Root Warden</b> shields Mira's river lane (5 left).",
    "Mira answers the sky lane with <b>Briar Wolf</b>.",
    "— Round 5: mana rises to 7, both draw two. —",
  ];
  return state;
}

export function finalStats(state) {
  return {
    yourLife: Math.max(0, state.you.life),
    foeLife: Math.max(0, state.foe.life),
    damageDealt: state.you.damageDealt,
    cardsPlayed: state.you.cardsPlayed,
    combos: state.you.combos,
    rounds: state.round,
  };
}
