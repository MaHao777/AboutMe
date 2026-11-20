export const RAY_DEFLECTION_SIZE = [512, 512] as const;
export const RAY_INVERSE_RADIUS_SIZE = [64, 32] as const;

/** The published tables store the dimensions, then interleaved RG float texels. */
export function decodeRayTable(source: ArrayBuffer, width: number, height: number) {
  const expectedLength = width * height * 2;
  if (source.byteLength !== (2 + expectedLength) * 4) {
    throw new Error('Invalid black hole lookup table length');
  }

  const view = new DataView(source);
  if (view.getFloat32(0, true) !== width || view.getFloat32(4, true) !== height) {
    throw new Error('Invalid black hole lookup table dimensions');
  }

  const pixels = new Float32Array(expectedLength);
  for (let index = 0; index < expectedLength; index++) {
    const value = view.getFloat32(8 + index * 4, true);
    if (!Number.isFinite(value)) throw new Error('Invalid black hole lookup table value');
    pixels[index] = value;
  }
  return pixels;
}
