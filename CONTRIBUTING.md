# Contributing

Thanks for helping! This is a small project; keep changes small and focused.

## Setup

Node 20+ for the tests and Python 3 for the local server. Nothing to install.

```bash
npm start   # http://localhost:8050
npm test
```

Until you connect, the page runs against a pretend light, so you don't need a real one.

## Light reports

The most useful contribution is a **light report**: say which light you have, which browser you used and whether it worked, and paste the log.

## Pull requests

- No dependencies and no build step.
- Keep the Bluetooth format in `docs/protocol.js`, with a test in `tests/`.
- Don't add the firmware update command (`0x40`): it could strand people's lights.
- When you change a file in `docs/`, bump `CACHE` in `docs/sw.js`.
- Update `CHANGELOG.md` under "Unreleased".
- By contributing you agree your work is released under the MIT license.
