# Lensed Black Hole Implementation Plan

**Goal**

Render a thin, warm-white accretion disk whose lensed images follow the COSMOS flight camera.

**Architecture**

Use Bruneton's two Schwarzschild lookup textures and WebGL 2 tracing functions. Shade both intersections with a shared procedural disk material, composite against a directional star field and write scene depth for foreground Three.js objects. End the optical view under the existing transit cover before the camera reaches the horizon.

**Tech stack**

Astro, TypeScript, Three.js, GLSL and local binary textures.

- [x] Put the two lookup textures and their BSD notice in `public/black-hole/`. Load and validate their little-endian RG32F payloads in `src/cosmos/blackHoleOptics.ts`.
- [x] Replace the volume shell with a lensed sky and disk in `src/cosmos/BlackHole.ts` and `src/cosmos/shaders/black-hole.frag.glsl`. Use the active camera's inverse projection and retain scene depth and reduced motion.
- [x] Wire camera state and resource disposal into `src/cosmos/UniverseScene.ts`. Update `scripts/cosmos-accretion.test.mjs` to check the shipped tables and reject malformed data.
- [x] Run the Node tests, ESLint, Astro check and the static build. Compare the opening, approach and near shots in Chromium, then verify transit reset and portrait reduced motion.

The 80% approach comparison used the same flight path for the warm-white and amber palettes. The warm-white palette is the default. Desktop Chromium and 390 × 844 portrait emulation each completed a loop with zero browser errors. Portrait frame intervals were sampled on desktop Intel Arc hardware.
