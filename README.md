# KAMPUNG CUP — FINAL HUJAN DERAS

[![Bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/chongphoshun/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/chongphoshun/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A soccer game for the [make.fun bounty](https://make.fun/c/best-soccer-game-20261207-1600): **Make the best soccer game**.

Final kampung, hujan deras, lapangan becek. Kampung Merah lawan Kampung Biru, 5 lawan 5, dua kali 45 menit — dan kalau imbang, adu penalti sampai ada juara. Kau pegang satu pemain (yang berdering kuning, FW-05 di kick-off); rekan dan lawanmu digerakkan AI yang menekan, mengumpan, dan menembak. Lumpur beterbangan tiap tekel, penonton melompat tiap gol.

## How to play

- **WASD / panah** bergerak. Pemain yang kau kendalikan berpindah otomatis ke rekan terdekat bola.
- **Klik mouse** mengumpan ke arah klik; saat adu penalti, klik gawang untuk mengarahkan tembakan, atau klik untuk menyelam saat jadi kiper.
- **Tahan SPASI** untuk menembak — makin lama ditahan, makin keras dan makin tinggi bola naik. Lepas untuk melepaskan tembakan.
- **SHIFT** lari (stamina di bawah pemainmu terkuras, lalu pulih), **X** tekel, **P** jeda, **M** bisu, **ENTER** mulai / main lagi.

Aturannya arcade tapi sungguhan: umpan yang jalan, tembakan yang naik, stamina yang membatasi lari, kiper yang menyelam, gol yang disambut penonton dan konfeti. Bola memantul di pagar lapangan kampung; gol hanya lewat mulut gawang. Seri sesudah 90 menit berarti adu penalti, lima tendangan tiap tim, lalu sudden death.

## Play it

Open `game/index.html` in a desktop browser (or serve `game/` with any static server — `node serve.ts`, then http://localhost:8080). No network, no build step — plain files, vanilla canvas 2D, synthesized sound.

Screenshots are staged with `?shot=kickoff|attack|goal|penalty` — four deterministic states of the same game, each reached by playing the real rules forward with the same autopilot that drives the AI.

## Layout

- `game/src/config.js` — constants, palette, the two teams, the numbered roles
- `game/src/random.js` — the seeded rain, mud and bounces
- `game/src/world.js` — the match: players, the ball, the clock, goals, the shootout
- `game/src/ai.js` — the nine brains you do not control, plus the screenshot autopilot
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — the wet pitch, the crowd, the rain, the scoreboard
- `game/src/audio.js` — synthesized whistle, kicks and crowd
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot and the one loop
- `main.ts` — the hand-in program: copies game/ and screenshots/ to /output and writes dossier.json
