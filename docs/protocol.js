// Cliq / Rayo wire format. See PROTOCOL.md. Pure functions only, so they can be tested without a light.
export const SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const WRITE = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
export const NOTIFY = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
// 0x40 (enter firmware update mode) is left out on purpose: no firmware server answers any more.
export const CMD = { GET: 0x10, SET: 0x11, NAME: 0x12, GET_MODE: 0x20, SET_MODE: 0x21, STATUS: 0x30, RESET: 0x60 };
export const PATTERNS = ['Constant', 'Glow', 'Blink', 'Surge', 'Burst', 'Off'];
export const FLAG = { light: 1, eco: 2, sleep: 4 };

export const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');

export const frame = (cmd, payload = []) => Uint8Array.from([payload.length + 1, cmd, ...payload]);

export function parse(bytes) {
  if (bytes.length < 2 || bytes[0] < 1) return null;
  return { cmd: bytes[1], payload: [...bytes.slice(2, 1 + bytes[0])] };
}

export const isPaired = (config) => !(config[0] === 0xff && config[1] === 0xff);
export const unpair = (config) => [0xff, 0xff, ...config.slice(2)];

// Firmware before 3.0 stores bare pattern numbers plus one shared 0-100 brightness.
export const looksOld = (m) => m[1] > 0 && m.slice(5, 8).every((b) => b <= 4);

export function decodeMode(m, old) {
  return {
    mode: m[0], brightness: m[1], brake: m[2] === 1, sync: m[4] === 1, brakeRaw: m[3],
    sensitivity: m[3] & 3, duration: (m[3] >> 2) & 3, brakeBrightness: (m[3] >> 4) & 3, brakePattern: (m[3] >> 6) & 3,
    leds: m.slice(5, 8).map((b) => (old ? { pattern: b, level: null } : { pattern: b & 7, level: b >> 3 })),
  };
}

export function encodeMode(s, old) {
  const brake = old ? s.brakeRaw : s.sensitivity | (s.duration << 2) | (s.brakeBrightness << 4) | (s.brakePattern << 6);
  return [s.mode, old ? s.brightness : 0, +s.brake, brake, +s.sync,
    ...s.leds.map((l) => (old ? l.pattern : (l.level << 3) | l.pattern))];
}

export function encodeName(name) {
  const bytes = new TextEncoder().encode(name.trim());
  if (!bytes.length || bytes.length > 18) throw Error('Name must be 1 to 18 characters (fewer with emoji or accents)');
  return [...bytes];
}
