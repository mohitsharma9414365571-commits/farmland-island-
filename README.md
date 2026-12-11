# Farm Island — Professional Starter v2

A landscape-first 3D farming game built with Three.js, Vite and Capacitor.

## Included
- 20 biome-themed islands with distinct palettes, scenery and crop names
- 3D character, joystick movement, camera follow and walk animation
- Harvest, plant, coins, gems, upgrades, XP and level progression
- Equipment shop with permanent upgrades
- Per-world progress, unlocks, revisit support and local save
- First-world and per-world tutorial
- World completion rewards and themed loading screen
- No AdMob SDK or advertising code included
- GitHub Actions Android debug APK build

## Run locally
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
```

## Android APK
Push this project to GitHub. Open **Actions → Build Farm Island Android APK → Run workflow**.
Download the `Farm-Island-debug-apk` artifact when the workflow completes.

## Add your game logo
Place your supplied logo at `assets/logo.png`. The current loading screen intentionally uses a separate animated-style 🌱 mark rather than stretching the app icon as a loading image. A custom app launcher icon can be generated and added to the Android project after the first Capacitor build.

## Important production note
This is a complete playable foundation, not a finished commercial-grade asset pack. The 3D world is procedurally modelled using Three.js geometry and lighting. To reach true high-detail HD visuals like a published simulator, replace/add optimized original 3D models, PBR textures, animated character rigs, crop growth stages, sound effects and music. The game is configured for antialiasing, high-DPI rendering and soft shadows, but actual performance and visual quality depend on the Android device GPU.
