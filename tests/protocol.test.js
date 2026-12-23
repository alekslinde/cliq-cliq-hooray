import test from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../docs/protocol.js';

test('frames carry length + 1, then the command', () => {
  assert.equal(p.hex(p.frame(p.CMD.GET)), '01 10');
  assert.equal(p.hex(p.frame(p.CMD.SET, [0xff, 0xff, 0, 1])), '05 11 ff ff 00 01');
});
test('parse drops trailing bytes and rejects runts', () => {
  assert.deepEqual(p.parse(Uint8Array.of(2, 0x20, 7, 99)), { cmd: 0x20, payload: [7] });
  assert.equal(p.parse(Uint8Array.of(1)), null);
  assert.equal(p.parse(Uint8Array.of(0, 0)), null);
});
test('unpairing keeps the other settings', () => {
  const c = p.unpair([0x12, 0x34, 1, 5]);
  assert.deepEqual(c, [255, 255, 1, 5]);
  assert.equal(p.isPaired(c), false);
  assert.equal(p.isPaired([0xff, 0, 0, 0]), true);
});
test('modes round-trip on new and old firmware', () => {
  const fresh = [0, 0, 1, 0x46, 0, (24 << 3) | 2, (10 << 3) | 1, 5];
  const old = [2, 60, 0, 1, 1, 2, 0, 4];
  assert.equal(p.looksOld(fresh), false);
  assert.equal(p.looksOld(old), true);
  assert.deepEqual(p.encodeMode(p.decodeMode(fresh, false), false), fresh);
  assert.deepEqual(p.encodeMode(p.decodeMode(old, true), true), old);
});
test('names are limited to 18 bytes', () => {
  assert.deepEqual(p.encodeName(' Bob '), [66, 111, 98]);
  assert.throws(() => p.encodeName(''));
  assert.throws(() => p.encodeName('é'.repeat(10)));
});
test('the firmware update command is never exposed', () => {
  assert.ok(!Object.values(p.CMD).includes(0x40));
});
