# Themed Worlds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Give five planets and seventeen moons distinct, content-related details and more room along the flight.

**Architecture:** Keep positions, radii and moon phases in `src/cosmos/universeData.ts`. Build the new surface details into the existing procedural materials so the same spheres drive rendering, picking and orbit clearance.

**Tech Stack:** Astro, TypeScript, Three.js and GLSL.

---

- [x] Arrange the five systems at depths 47, 107, 158, 231 and 225. Stagger moon orbits beyond the visible planet and ring boundaries.
- [x] Refine the brass atlas, optical interference, instrument panels, jade landscape and communication relays in `src/cosmos/planetMaterials.ts`. Differentiate the two planet rings.
- [x] Use the individual subject of each moon to design markings that remain legible against its base in `src/cosmos/Satellite.ts`.
- [x] Run the orbital clearance and controller suites, Astro check, lint and production build. Inspect the flight and focus views on desktop and portrait viewports.
