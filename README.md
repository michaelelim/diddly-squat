# You Don't Know Diddly Squat

A multiplayer quiz show for the whole family, rebuilt from the 2020 React capstone as a static site with QR joins and no backend.

- Host on a laptop, tablet, or phone. The host browser owns the game state.
- Players join with a 6-character room code, a link, or by scanning the lobby QR code.
- Phones talk through a public MQTT relay over secure WebSockets. No accounts, no install, no server.
- Modern Mafia/Acrobattle-inspired UI on the indigo bokeh background, with local Outfit font and chunky answer buttons.
- Three rounds per game: Warm-Up (5 questions, +100 / -75), Double Points (5 questions, +200 / -150), and Final Showdown (3 questions, +300 / -225).
- A wrong answer removes that choice and locks that player out for the rest of the question. A correct answer gets a double-length reveal and shows the right choice in the modal and answer grid.
- A score recap shows between rounds, and the winner screen shows the full final scoreboard.
- Everyone gets one Sucker lollipop per round: force another player to answer; if they are wrong, the sucker takes the points they lost.
- 315 questions in the bundled bank; each game randomly picks 13.

## Run locally

```sh
python3 -m http.server 8099
```

Open `http://localhost:8099` in a browser. A phone on the same network can use your computer's LAN address, or open the live GitHub Pages URL.

## Audio

Host-only modern EDM music, sound effects and game-show announcer voice lines live in `audio/` with `audio/manifest.json`. Lobby, main game and final round each have their own loop, plus effects for start, start/correct/wrong, eliminated choice, round advance, final fanfare and winner. Announcer lines cue the welcome, Round 1, Round 2, Final Showdown, score recap and winner, ducking the music while they speak. Phones stay quiet. Hosts can mute with the Sound on/off button in the top bar.

## Files

- `index.html`, `css/style.css`, `js/app.js` - the app
- `js/net.js` - MQTT transport, room codes, join URL parsing
- `js/questions.js`, `js/questions-extra.js`, `js/questions-more.js` - bundled 315-question bank
- `js/audio.js` - host-only music and sound effects
- `audio/` - EDM music loops, sound effects and manifest
- `vendor/` - MQTT client, QR generator, QR scanner, Animate.css
- `assets/` - local fonts, logo and favicon

## Notes

- Keep the host tab open and awake. Reloading ends the session for everyone.
- Public relay rooms are only as private as the room code. Do not use for sensitive content.
- Room cap is 20 players including the host.
