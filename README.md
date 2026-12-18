# Emberfall Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/muhamadfajar160299-ctrl/makefun-entry-best-card-game-20261218/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/muhamadfajar160299-ctrl/makefun-entry-best-card-game-20261218/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original three-lane card duel built for the
[make.fun "Make the best card game" bounty](https://make.fun/c/best-card-game-20261218-0000).

## The game

You are the Ember Runner. Across three lanes — Sky, River, Root — sits
Mira the Cartographer, whose hand lies **face up** and whose intent is
printed on the table. Bait her answer, then punish the lane she leaves open.

- **Four suits, told apart by colour and shape:** ▲ Ember (red) burns
  ◆ Thorn (green), ◆ chokes ● Tide (blue), ● drowns ▲, and ★ Star (gold)
  is wild. Winning the suit wheel pays +2 damage.
- **Every card** shows its mana cost (blue gem), power/health (dark badge),
  suit glyph, and one keyword: Shield, Pierce, Drain, Surge, Thorns, Swift.
- **Suit combos:** neighbouring allies of one suit strike at +2, and each
  lane favours a suit for +1 — so placement is a puzzle every round.
- **Eight rounds, 30 life each.** An unopposed card hits the hero. Mana
  rises each round; both duelists draw two. Highest life takes the map.
- Mouse or keyboard: click a card then a lane, or `1`–`7` + `Q`/`W`/`E`,
  `Space` to end the turn. Sound is synthesised live; nothing loads
  over the network.

Open `game/index.html` in a desktop browser, or serve `game/` with any
static server. `#peak` opens the round-five demo board, `#win` and
`#lose` show the end screens.

## Layout

- `game/index.html` — the table
- `game/src/cards.js` — the card catalogue and suit wheel
- `game/src/engine.js` — turns, mana, Mira's readable AI, lane clashes
- `game/src/render.js` — DOM rendering of hands, lanes, log and banners
- `game/src/audio.js` — WebAudio synth, no audio files
- `game/src/main.js` — input, overlays and the clash show
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json`
- `vendor/makefun-game.ts` — the kit library, unchanged

## License

MIT — see [LICENSE](LICENSE).
