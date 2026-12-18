// Rendering: turns duel state into the table the judge sees.
// Cards are DOM, so values stay crisp and legible at thumbnail size.

import { LANES, SUITS, abilityText } from "./cards.js";
import { MAX_ROUNDS, START_LIFE, comboLanes, laneForecast, foeIntent } from "./engine.js";

const el = (id) => document.getElementById(id);

export function cardElement(card, options) {
  const opts = options || {};
  const node = document.createElement("article");
  node.className = `card suit-${card.suit}-card`;
  node.dataset.uid = String(card.uid);
  node.setAttribute("aria-label", `${card.name}, ${SUITS[card.suit].name}, cost ${card.cost}, power ${card.power}`);
  const hurt = card.health < card.power;
  node.innerHTML =
    `<span class="cost" title="Mana cost">${card.cost}</span>` +
    `<span class="suit-tag" title="${SUITS[card.suit].name} suit">${SUITS[card.suit].glyph}</span>` +
    `<div class="art" aria-hidden="true" style="background-image:url('art/${card.name.toLowerCase().replace(/ /g, "-")}.jpg')"></div>` +
    `<div class="cname">${card.name}</div>` +
    `<div class="ability">${abilityText(card.ability)}</div>` +
    `<span class="power${hurt ? " hurt" : ""}" title="Power / health">${card.health}</span>` +
    (opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : "");
  if (opts.dealt) node.classList.add("dealt");
  if (opts.selected) node.classList.add("selected");
  if (opts.unaffordable) node.classList.add("unaffordable");
  return node;
}

function renderHand(container, duelist, options) {
  container.innerHTML = "";
  duelist.hand.forEach((card, index) => {
    const node = cardElement(card, {
      dealt: options.dealt,
      selected: options.selectedUid === card.uid,
      unaffordable: options.checkMana && card.cost > duelist.mana,
      keyHint: options.keyHints ? String(index + 1) : null,
    });
    if (options.onPick) {
      node.addEventListener("click", () => options.onPick(card));
    }
    container.appendChild(node);
  });
  if (duelist.hand.length === 0) {
    const empty = document.createElement("div");
    empty.className = "slot-empty";
    empty.textContent = "∅";
    container.appendChild(empty);
  }
}

function renderLanes(state, options) {
  const lanes = el("lanes");
  lanes.innerHTML = "";
  const youCombos = comboLanes(state.you.board);
  for (let lane = 0; lane < 3; lane++) {
    const forecast = laneForecast(state, lane);
    const section = document.createElement("section");
    section.className = "lane";
    section.dataset.lane = String(lane);
    const targetable =
      options.selectedCard &&
      state.you.board[lane] === null &&
      options.selectedCard.cost <= state.you.mana &&
      state.phase === "player";
    if (targetable) section.classList.add("targetable");
    section.addEventListener("click", () => options.onLane && options.onLane(lane));

    const foeSlot = document.createElement("div");
    foeSlot.className = "slot slot-foe";
    foeSlot.appendChild(
      state.foe.board[lane] ? cardElement(state.foe.board[lane]) : emptySlot("?")
    );

    const badge = document.createElement("div");
    badge.className = "clash-badge " + forecast.verdict;
    badge.textContent =
      forecast.verdict === "empty"
        ? "⚔ CLASH"
        : `⚔ ${forecast.yours} vs ${forecast.hers}`;

    const youSlot = document.createElement("div");
    youSlot.className = "slot slot-you";
    youSlot.appendChild(
      state.you.board[lane]
        ? cardElement(state.you.board[lane])
        : emptySlot(targetable ? "＋" : "·")
    );

    const label = document.createElement("div");
    label.className = "lane-name";
    label.innerHTML = `${LANES[lane].name}<small>${LANES[lane].hint}</small>`;

    section.append(foeSlot, badge, youSlot, label);
    if (youCombos.has(lane)) {
      const tag = document.createElement("span");
      tag.className = "advantage-tag";
      tag.textContent = "COMBO +2";
      tag.style.right = "8px";
      tag.style.bottom = "8px";
      section.appendChild(tag);
    }
    lanes.appendChild(section);
  }
}

function emptySlot(mark) {
  const node = document.createElement("div");
  node.className = "slot-empty";
  node.textContent = mark;
  return node;
}

export function render(state, options) {
  const opts = options || {};
  el("you-hp").textContent = String(Math.max(0, state.you.life));
  el("foe-hp").textContent = String(Math.max(0, state.foe.life));
  el("you-hpbar").style.width = `${Math.max(0, (state.you.life / START_LIFE) * 100)}%`;
  el("foe-hpbar").style.width = `${Math.max(0, (state.foe.life / START_LIFE) * 100)}%`;
  el("round-label").textContent = `ROUND ${state.round} / ${MAX_ROUNDS}`;
  el("round-pips").textContent =
    "●".repeat(state.round) + "○".repeat(Math.max(0, MAX_ROUNDS - state.round));
  el("phase-label").textContent = state.winner
    ? state.winner === "you" ? "Victory!" : "Defeat"
    : state.phase === "player" ? "Your move — play, then end turn" : "Mira is playing…";
  el("you-deck").textContent = `Deck ${state.you.deck.length} · Hand ${state.you.hand.length}`;
  el("foe-deck").textContent = `Deck ${state.foe.deck.length} · Hand ${state.foe.hand.length}`;
  el("intent-text").textContent = state.winner ? "The map is settled." : foeIntent(state);
  el("foe-mana").textContent = `Mira's mana ◆ ${state.foe.mana} / ${state.foe.maxMana}`;
  el("mana-gems").textContent =
    "◆".repeat(state.you.mana) + "◇".repeat(Math.max(0, state.you.maxMana - state.you.mana));
  el("mana-text").textContent = opts.selectedCard
    ? `${opts.selectedCard.name} selected — click a glowing lane (Q/W/E)`
    : `${state.you.mana} / ${state.you.maxMana} — click a card, then a lane`;
  el("btn-end").disabled = state.phase !== "player" || Boolean(state.winner);

  renderHand(el("foe-hand"), state.foe, { dealt: opts.dealt });
  renderHand(el("you-hand"), state.you, {
    dealt: opts.dealt,
    selectedUid: opts.selectedCard ? opts.selectedCard.uid : null,
    checkMana: true,
    keyHints: true,
    onPick: opts.onPick,
  });
  renderLanes(state, opts);
  renderCombo(state);
  renderLog(state);
}

function renderCombo(state) {
  const combos = comboLanes(state.you.board);
  const text = el("combo-text");
  const fill = el("combo-fill");
  if (combos.size >= 2) {
    const suits = [...combos].map((lane) => state.you.board[lane].suit);
    text.textContent = `COMBO LIVE: ${suits[0]} neighbours strike at +2 this clash!`;
    fill.style.width = "100%";
    return;
  }
  const placed = state.you.board.filter(Boolean);
  const mate = state.you.hand.find((card) =>
    placed.some((other) => other.suit === card.suit)
  );
  if (mate && placed.length > 0) {
    text.textContent = `${mate.name} beside a ${mate.suit} ally would light the combo.`;
    fill.style.width = "55%";
  } else if (placed.length > 0) {
    text.textContent = "One ally placed. A same-suit neighbour turns on +2.";
    fill.style.width = "30%";
  } else {
    text.textContent = "Neighbouring allies of one suit strike at +2.";
    fill.style.width = "8%";
  }
}

function renderLog(state) {
  const log = el("battle-log");
  log.innerHTML = "";
  for (const entry of state.log.slice(0, 8)) {
    const item = document.createElement("li");
    item.innerHTML = entry;
    log.appendChild(item);
  }
}

let bannerTimer = null;
export function showBanner(title, subtitle, holdMs) {
  const banner = el("banner");
  banner.innerHTML = title + (subtitle ? `<small>${subtitle}</small>` : "");
  banner.classList.remove("hidden");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.add("hidden"), holdMs || 1400);
}

export function spawnFloater(text, x, y, kind) {
  const node = document.createElement("span");
  node.className = "floater" + (kind ? " " + kind : "");
  node.textContent = text;
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  el("floaters").appendChild(node);
  setTimeout(() => node.remove(), 1200);
}

export function laneCenter(lane, side) {
  const section = document.querySelector(`.lane[data-lane="${lane}"]`);
  if (!section) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const slot = section.querySelector(side === "you" ? ".slot-you" : ".slot-foe");
  const rect = (slot || section).getBoundingClientRect();
  return { x: rect.left + rect.width / 2 - 18, y: rect.top + 12 };
}

export function heroPoint(side) {
  const node = el(side === "you" ? "you-portrait" : "foe-portrait");
  const rect = node.getBoundingClientRect();
  return { x: rect.left + rect.width / 2 - 20, y: rect.top - 6 };
}

export function shakeLaneCard(lane, side) {
  const section = document.querySelector(`.lane[data-lane="${lane}"]`);
  const card = section && section.querySelector(
    (side === "you" ? ".slot-you" : ".slot-foe") + " .card"
  );
  if (card) {
    card.classList.remove("shaking");
    void card.offsetWidth;
    card.classList.add("shaking");
  }
}
