// Boot and input: mouse, keyboard, overlays, and the clash show.
// Scenes by hash: #title, #peak (demo board), #win, #lose.

import {
  newDuel, demoDuel, playCard, canPlay, foeTakeTurn, resolveClash,
  startNextRound, finalStats, pushLog,
} from "./engine.js";
import {
  render, showBanner, spawnFloater, laneCenter, heroPoint, shakeLaneCard,
} from "./render.js";
import { sounds, toggleMuted, isMuted } from "./audio.js";

const el = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let state = demoDuel();
let selectedCard = null;
let busy = false;

function refresh(options) {
  render(state, {
    selectedCard,
    onPick: pickCard,
    onLane: chooseLane,
    ...(options || {}),
  });
}

function pickCard(card) {
  if (busy || state.phase !== "player" || state.winner) return;
  if (card.cost > state.you.mana) {
    sounds.denied();
    showBanner("NOT ENOUGH MANA", `${card.name} costs ${card.cost}, you have ${state.you.mana}`, 900);
    return;
  }
  selectedCard = selectedCard && selectedCard.uid === card.uid ? null : card;
  sounds.pick();
  refresh();
}

function chooseLane(lane) {
  if (busy || !selectedCard) return;
  if (!canPlay(state, selectedCard, lane)) {
    sounds.denied();
    if (state.you.board[lane]) {
      showBanner("LANE OCCUPIED", "That lane already holds your card", 850);
    }
    return;
  }
  const card = playCard(state, "you", selectedCard.uid, lane);
  selectedCard = null;
  sounds.play();
  refresh();
  if (card) {
    const point = laneCenter(lane, "you");
    spawnFloater(card.name + "!", point.x - 30, point.y - 14, "info");
  }
}

async function endTurn() {
  if (busy || state.phase !== "player" || state.winner) return;
  busy = true;
  selectedCard = null;
  state.phase = "foe";
  refresh();
  showBanner("MIRA PLAYS", "Her hand was face up — did you bait her?", 950);
  await wait(980);
  const played = foeTakeTurn(state);
  for (const move of played) {
    sounds.deal();
    refresh();
    const point = laneCenter(move.lane, "foe");
    spawnFloater(move.card.name + "!", point.x - 30, point.y - 10, "info");
    await wait(620);
  }
  if (played.length === 0) {
    pushLog(state, "Mira holds her cards this round.");
    refresh();
    await wait(450);
  }
  showBanner("⚔ CLASH ⚔", "Suit wheel, combos and keywords resolve", 900);
  sounds.clash();
  await wait(920);
  const events = resolveClash(state);
  refresh();
  await playEvents(events);
  refresh();
  busy = false;
  if (state.winner) {
    showEndOverlay();
    return;
  }
  startNextRound(state);
  sounds.deal();
  refresh({ dealt: true });
  showBanner(`ROUND ${state.round}`, `Mana ${state.you.maxMana} — your move`, 900);
}

async function playEvents(events) {
  for (const event of events) {
    if (event.kind === "combo") {
      sounds.combo();
      showBanner(
        event.side === "you" ? "SUIT COMBO +2!" : "MIRA COMBOS +2!",
        "Neighbouring allies strike harder",
        950
      );
      await wait(700);
    } else if (event.kind === "hit-card") {
      sounds.clash();
      shakeLaneCard(event.lane, event.side === "you" ? "foe" : "you");
      const point = laneCenter(event.lane, event.side === "you" ? "foe" : "you");
      spawnFloater("-" + event.amount, point.x, point.y);
      await wait(520);
    } else if (event.kind === "hit-hero") {
      sounds.heroHit();
      const defender = event.side === "you" ? "foe" : "you";
      const point = heroPoint(defender);
      spawnFloater("-" + event.amount + " ♥", point.x, point.y);
      refresh();
      await wait(620);
    } else if (event.kind === "heal") {
      sounds.heal();
      const point = heroPoint(event.side);
      spawnFloater("+" + event.amount + " ♥", point.x, point.y, "heal");
      refresh();
      await wait(480);
    } else if (event.kind === "thorns") {
      const point = laneCenter(event.lane, event.side);
      spawnFloater("-1 thorns", point.x - 16, point.y, "info");
      await wait(420);
    }
  }
}

function howToHtml() {
  return (
    '<div class="howto">' +
    "<div><b>1 · PLAY TO LANES</b>Click a card, then a lane. Blue gem = mana cost, dark badge = power and health.</div>" +
    "<div><b>2 · READ MIRA</b>Her hand is face up and her intent is printed. Bait her answer, then punish the open lane.</div>" +
    "<div><b>3 · COMBO SUITS</b>▲ beats ◆, ◆ beats ●, ● beats ▲ for +2. Same-suit neighbours also strike at +2. ★ is wild.</div>" +
    "</div>" +
    "<p>Empty lane? Your card hits Mira herself. Eight rounds, 30 life each — highest life takes the map.</p>"
  );
}

function showOverlay(title, tagline, bodyHtml, startLabel) {
  el("overlay-title").textContent = title;
  el("overlay-tagline").textContent = tagline;
  el("overlay-body").innerHTML = bodyHtml;
  el("btn-start").textContent = startLabel;
  el("overlay").classList.remove("hidden");
}

function hideOverlay() {
  el("overlay").classList.add("hidden");
}

function showTitle() {
  showOverlay(
    "EMBERFALL DUEL",
    "Out-map Mira across three lanes before the eighth bell.",
    howToHtml(),
    "▶ START DUEL"
  );
}

function statsHtml(stats) {
  return (
    '<div class="final-stats">' +
    `<span><b>${stats.yourLife} ♥</b>your life</span>` +
    `<span><b>${stats.foeLife} ♥</b>Mira's life</span>` +
    `<span><b>${stats.damageDealt}</b>hero damage</span>` +
    `<span><b>${stats.combos}</b>suit combos</span>` +
    `<span><b>${stats.rounds}</b>rounds</span>` +
    "</div>"
  );
}

function showEndOverlay() {
  const stats = finalStats(state);
  if (state.winner === "you") {
    sounds.win();
    showOverlay(
      "🏆 VICTORY!",
      "The burning map is yours. Mira folds her charts and bows.",
      statsHtml(stats) + "<p>Every lane, every suit — read perfectly.</p>",
      "▶ REMATCH"
    );
  } else {
    sounds.lose();
    showOverlay(
      "💀 DEFEAT",
      "Mira redraws the border through your camp.",
      statsHtml(stats) + "<p>Her hand was face up the whole time. Bait her answer next duel.</p>",
      "▶ TRY AGAIN"
    );
  }
}

function startDuel(demo) {
  state = demo ? demoDuel() : newDuel();
  selectedCard = null;
  busy = false;
  hideOverlay();
  sounds.deal();
  refresh({ dealt: true });
  if (demo) {
    showBanner("ROUND 5 — DEMO BOARD", "Combo live in the sky and river lanes", 1500);
  }
}

function sceneFromHash() {
  const scene = location.hash.replace("#", "");
  if (scene === "peak") {
    startDuel(true);
  } else if (scene === "win" || scene === "lose") {
    state = demoDuel();
    state.winner = scene === "win" ? "you" : "foe";
    state.phase = "over";
    if (scene === "win") { state.you.life = 24; state.foe.life = 0; }
    else { state.you.life = 0; state.foe.life = 17; }
    selectedCard = null;
    refresh();
    showEndOverlay();
  } else {
    state = demoDuel();
    refresh();
    showTitle();
  }
}

el("btn-end").addEventListener("click", endTurn);
el("btn-start").addEventListener("click", () => startDuel(false));
el("btn-demo").addEventListener("click", () => startDuel(true));
el("btn-new").addEventListener("click", () => startDuel(false));
el("btn-help").addEventListener("click", showTitle);
el("btn-sound").addEventListener("click", () => {
  const muted = toggleMuted();
  el("btn-sound").textContent = muted ? "♪ Muted" : "♪ Sound";
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " " || key === "enter") {
    if (!el("overlay").classList.contains("hidden")) startDuel(false);
    else endTurn();
    event.preventDefault();
  } else if (key >= "1" && key <= "7") {
    const card = state.you.hand[Number(key) - 1];
    if (card) pickCard(card);
  } else if (key === "q") chooseLane(0);
  else if (key === "w") chooseLane(1);
  else if (key === "e") chooseLane(2);
  else if (key === "n") startDuel(false);
  else if (key === "h") showTitle();
  else if (key === "m") el("btn-sound").click();
  else if (key === "escape") {
    selectedCard = null;
    hideOverlay();
    refresh();
  }
});

window.addEventListener("hashchange", sceneFromHash);
sceneFromHash();
