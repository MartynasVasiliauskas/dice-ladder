# Dice Ladder

A small dice-and-ladder betting game set in a tavern with the Vox Machina-style party. Place your soul-coin bet on one of four ladder tiers, then watch the dealer roll down the ladder. Each tier burns on its worst faces; if a tier burns, every tier above it burns too.

## The rules

| Tier | Die | Burns on | Pays |
|------|-----|----------|------|
| I    | d10 | 1 or 10  | 1:1  |
| II   | d8  | 1 or 8   | 2:1  |
| III  | d6  | 1 or 6   | 4:1  |
| IV   | d4  | 1 or 4   | 8:1  |

- You start with **10 soul coins**. Bets go up and down in steps of 1, and the minimum bet is 1.
- The other four seats are filled automatically before the dealer rolls.
- The dealer rolls tier I first. If it holds, he moves to tier II, and so on.
- If a tier burns, it and every tier above it burn. Lower tiers keep their wins.
- When you run out of coins, it's game over. Press **Play again** to start over with 10.

## Controls

- **Click a tier card** or press **1–4** to choose a tier and start the round.
- **Less / More** (or **−** / **+**) change your bet. **Max** bets everything, **Min bet** bets 1.
- **Next round** (or **Space**) starts the next round after a result.
- **M** mutes the sound.

## Play it

The game is plain HTML, CSS, and JavaScript with no build step. Browsers only load these files over `http://`, so opening `index.html` by double-clicking it won't work.

### Option 1: Run it on your computer

You need Python 3 installed. From the project folder, run:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. Press Ctrl+C in the terminal to stop it.

### Option 2: Play online

There is no hosted version yet. Until one is set up, use Option 1.

## Project layout

```
index.html        Page layout and styling
src/main.js       Game flow, betting, rolls, and UI
src/table.js      Pixel-art table, characters, coins, and dice drawing
src/ladder.js     Rules: tiers, roll values, and burn logic
src/sound.js      Sound effects (synthesized, no audio files)
src/config.js     Party member list
assets/chars/     Character and dealer art
```

## Notes

- Everyone plays on their own screen. The other seats are simulated, so there is no shared table yet.
- The page is a fixed-size stage that scales to fit the window.
- Sound starts after your first click or key press, which browsers require.
