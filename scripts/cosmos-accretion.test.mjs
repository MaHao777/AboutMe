import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';
import {
  decodeRayTable, RAY_DEFLECTION_SIZE, RAY_INVERSE_RADIUS_SIZE,
} from '../src/cosmos/blackHoleOptics.ts';

for (const [name, [width, height]] of [
  ['deflection', RAY_DEFLECTION_SIZE],
  ['inverse_radius', RAY_INVERSE_RADIUS_SIZE],
]) {
  test(`the packaged ${name} table has the expected little-endian RG texels`, () => {
    const file = readFileSync(new URL(`../public/black-hole/${name}.dat`, import.meta.url));
    const source = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    const result = decodeRayTable(source, width, height);
    assert.equal(result.length, width * height * 2);
    assert.equal(result[51], file.readFloatLE(8 + 51 * 4));
    assert.ok(result.some(pixel => pixel > 0));
  });
}

test('truncated or invalid tables are rejected before texture upload', () => {
  const source = new ArrayBuffer(16);
  const view = new DataView(source);
  assert.throws(() => decodeRayTable(source.slice(0, 12), 1, 1), /length/);
  assert.throws(() => decodeRayTable(source, 1, 1), /dimensions/);
  view.setFloat32(0, 1, true);
  view.setFloat32(4, 1, true);
  view.setFloat32(8, Number.NaN, true);
  assert.throws(() => decodeRayTable(source, 1, 1), /value/);
});
