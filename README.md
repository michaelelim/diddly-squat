# You Don't Know Diddly Squat

A multiplayer quiz show for the whole family, rebuilt from the 2020 React capstone as a static site with QR joins and no backend.

- Host on a laptop, tablet, or phone. The host browser owns the game state.
- Players join with a 6-character room code, a link, or by scanning the lobby QR code.
- Phones talk through a public MQTT relay over secure WebSockets. No accounts, no install, no server.
- Old look and rules: indigo background, bokeh blobs, Amaranth and Titillium Web fonts, A-D answer buttons, +100 for correct, -75 and a removed choice for wrong.

## Run locally

```sh
python3 -m http.server 8099
```

Open `http://localhost:8099` in a browser. A phone on the same network can use your computer's LAN address, or open the live GitHub Pages URL.

## Files

- `index.html`, `css/style.css`, `js/app.js` - the app
- `js/net.js` - MQTT transport, room codes, join URL parsing
- `js/questions.js` - bundled question bank
- `vendor/` - MQTT client, QR generator, QR scanner, Animate.css
- `assets/` - local fonts, logo and favicon

## Notes

- Keep the host tab open and awake. Reloading ends the session for everyone.
- Public relay rooms are only as private as the room code. Do not use for sensitive content.
- Room cap is 20 players including the host.
