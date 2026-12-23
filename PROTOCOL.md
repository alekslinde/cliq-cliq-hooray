# Cliq / Rayo tail light: Bluetooth protocol

Source: static analysis of the Android apps HauteGrid/SmartGrid 3.0.5 (`rayo.hauteworks.com`) and SBL Plus (`com.sblplus`). The framing code is identical in both. The app built on it has connected to and worked with one physical light, but not every command below has been checked individually on hardware.

## Transport
Bluetooth LE, Nordic UART Service. The app does no bonding, PIN or encryption step.

| Role | UUID |
|---|---|
| Service | `6E400001-B5A3-F393-E0A9-E50E24DCCA9E` |
| Write (phone to light) | `6E400002-…` |
| Notify (light to phone) | `6E400003-…` |

Frame: `[payload length + 1] [command] [payload…]`. No checksum. Replies use the same frame and echo the command.

## Commands
| Cmd | Meaning | Payload |
|---|---|---|
| `10` | Get settings | none; reply is the same 4 bytes as `11` |
| `11` | Set settings | `owner_hi owner_lo theft flags` |
| `12` | Rename | UTF-8, max 18 bytes |
| `20` | Get mode | `mode` (0–3); reply is the same 8 bytes as `21` |
| `21` | Set mode | `mode brightness brake_on brake_cfg sync top mid bottom` |
| `30` | Status (sent by the light) | `battery% light_on mode theft_detected` |
| `40` | Enter firmware update mode | none. **Avoid: the app's firmware server did not respond** |
| `60` | Factory reset | none |

`flags`: bit 0 light on, 1 eco, 2 auto sleep, 3 ambient light (not supported on Cliq). Firmware below 3.0 uses only bit 0.

`owner`: 16-bit tag for the paired phone. `FF FF` means unpaired.

`brake_cfg` (3.0+): bits 0–1 sensitivity (0 low, 2 high), 2–3 duration (0 short, 2 long), 4–5 brightness (0 high, 2 low), 6–7 pattern (0 static, 1 burst, 3 blink).

LED byte (3.0+): `brightness (0–31) << 3 | pattern`. Patterns: 0 constant, 1 glow, 2 blink, 3 surge, 4 burst, 5 off. Below 3.0 the LED byte is just the pattern, and `brightness` (0–100) applies to all three.

## Examples
| Action | Bytes |
|---|---|
| Read settings | `01 10` |
| Unpair, light on (clears eco, sleep and theft) | `05 11 FF FF 00 01` |
| Unpair, light off (clears eco, sleep and theft) | `05 11 FF FF 00 00` |
| Read mode 1 | `02 20 00` |
| Factory reset | `01 60` |

## Advertisement
Manufacturer data, after the company ID:

| Bytes | Meaning |
|---|---|
| 0–1 | `48 57` ("HW") |
| 2–3 | owner tag, `FF FF` if unpaired |
| 4 | 1 if light is on |
| 6 | battery % |
| 8–11 | hardware version, little-endian |
| 12–15 | firmware version, little-endian (30 = 3.0) |

"Pairing" is only this tag. The app hides lights carrying another phone's tag, so a light can be paired to a phone that no longer has the app. Whether the light itself also refuses other phones is unknown.
