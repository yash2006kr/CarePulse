# Third-Party Notices & Attribution

## Nikaas (`Fire_Evacuation`) — MIT License

CarePulse Part 5 directly reuses and integrates the **Teaching Block (`Block C`) 3D Evacuation Simulation** from `C:\Btech_Projects\Fire_Evacuation` (`https://github.com/thegoodengineers/Nikaas`), licensed under the MIT License:

```text
MIT License

Copyright (c) 2026 TheGoodEngineers (Ayush V U, Bhumika G, Abhijeet, Chirag R H)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Reused Source Files from Nikaas (`Fire_Evacuation`)
All Teaching Block 3D geometry, rendering, pathfinding, animation, audio, and dark HUD components are reused under `frontend/src/sim3d/` and `frontend/src/platform/`:
- `frontend/src/sim3d/Sim3D.tsx` & `sim3d.css` — Original dark operations console HUD, scenario briefing, floor minimap, exits panel, event log, playback & incident controls.
- `frontend/src/sim3d/engine.ts` — Three.js `DrillEngine` (EffectComposer, UnrealBloomPass, RoomEnvironment, OrbitControls, raycasting fire/collapse tools, timeline phases).
- `frontend/src/sim3d/build.ts` & `layout.ts` — Actual Three-Storey Teaching Block (`Block C`) 3D geometry builder, 4 exits, 3 stairwells, rooms, courtyard, and exterior assembly points.
- `frontend/src/sim3d/sim.ts` — Reverse Dijkstra exit distance fields (`D`, step-free `DA`), load-balanced exit assignment, collision avoidance, wheelchair routing/assistance, and CarePulse healthcare occupant category classification.
- `frontend/src/sim3d/effects.ts`, `materials.ts`, `people.ts`, `audio.ts`, `plan.ts`, `load.ts`, `graph.ts`, `build-graph.ts`, `build-temple.ts`, `traced.ts`, `traced3d.ts`, `walk.ts`, `data/*.json` & `frontend/src/platform/walls.ts`.

### Fonts & Addons
- Fonts (`frontend/public/fonts/*.woff2`): Atkinson Hyperlegible, Big Shoulders Display, Bricolage Grotesque — SIL Open Font License.
- Three.js JSM addons (`three/examples/jsm/...`): MIT License.
