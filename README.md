# Cliq Cliq Hooray

[![CI](https://github.com/alekslinde/cliq-cliq-hooray/actions/workflows/ci.yml/badge.svg)](https://github.com/alekslinde/cliq-cliq-hooray/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[Open the app](https://alekslinde.github.io/cliq-cliq-hooray/)** · A free, unofficial replacement app for **Cliq** and **Rayo** smart bike tail lights by Hauteworks / Smart Bike Lights (SBL), standing in for the **HauteGrid**, **SmartGrid** and **SBL Plus (SBL+)** apps.

Runs in the browser over Web Bluetooth. No account, no server, works offline once installed.

> **Early version.** Built by analysing the original Android apps and tested on a simulated light, not yet confirmed on a real one. [Light reports](https://github.com/alekslinde/cliq-cliq-hooray/issues/new/choose) are very welcome.

## What it does

- Clears an old phone pairing, factory resets and renames the light
- Edits all four modes: each LED's pattern and brightness, brake light and group sync
- Switches the light, eco mode, auto sleep and theft alert on or off
- Shows the battery level

It does not update firmware, on purpose: the original update server no longer answers, so a light could get stuck.

## Browsers

| Device | Use |
|---|---|
| Android | Chrome, Edge or Samsung Internet |
| Windows, macOS, ChromeOS | Chrome or Edge |
| iPhone, iPad | [Bluefy](https://apps.apple.com/app/bluefy-web-ble-browser/id1492822055) (Safari, Chrome, Edge and Firefox can't use Bluetooth there) |

## Development

```bash
npm start   # http://localhost:8050
npm test
```

No dependencies and no build step. The site is `docs/`. The Bluetooth format is in [PROTOCOL.md](PROTOCOL.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Made by [Aleks Linde](https://alekslinde.com/). MIT. Not affiliated with or endorsed by Hauteworks or Smart Bike Lights. Product names belong to their owners.
