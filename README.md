# Farm Island — Android / Three.js

A landscape 3D island farming game built with Three.js, Vite and Capacitor 7.

## Current gameplay systems
- 20 biome/world definitions with unlock progression and separate world crop-bed state.
- Third-person farmer movement with touch joystick and keyboard controls.
- Planting, harvesting, XP, levels, coins, gems and equipment upgrades.
- Persistent crop inventory with sell-to-market flow.
- Livestock purchase and island placement (chickens, cows, sheep).
- Farm construction purchases (windmill, greenhouse and decoration unlocks).
- Island goals, world map, tutorial, local save/load.
- Procedural 3D environment dressing: textured ground, trees, flowers, fences, clouds, barn, crop rows and lighting/shadows.

## Run locally
```bash
npm ci
npm run dev -- --host 0.0.0.0
```
Open the shown local URL. Use landscape orientation. On mobile, keep the Termux server running while previewing.

## Production build
```bash
npm ci
npm run build
```

## Android APK
Push this repository to GitHub `main`. The GitHub Actions workflow builds a debug APK on every push and also supports manual dispatch. Download `Farm-Island-debug-apk` from the completed workflow's Artifacts section.

## Notes
- Game progress is stored locally in browser/app storage on the device. It is not cloud-synced.
- This build uses procedural Three.js models and materials. It improves the 3D scene without requiring external asset downloads. A truly photoreal commercial art direction still needs a separately licensed art pack, custom character/animal models, and device testing.
- Debug APK is for testing/sideloading. A Play Store release requires a separately managed signing key and signed release build.
