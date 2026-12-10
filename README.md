# Farm Land Island - Android APK Build Guide

## 1. GitHub par Push karke APK kaise banaye:
1. GitHub par ek naya repository banao (e.g., `farmland-game`).
2. Phone me Termux kholo aur is folder me jao:
   ```bash
   git init
   git add .
   git commit -m "Initial Farm Land game"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/farmland-game.git
   git push -u origin main
   ```
3. Push hote hi GitHub ke **Actions** tab me **Build Android APK** workflow apne aap chalega aur 3-4 minute me **FarmLand-Island-APK** download ke liye ready mil jayega!

## 2. Apni Real AdMob ID lagane ke liye:
`npx cap add android` ke baad `android/app/src/main/AndroidManifest.xml` me apna AdMob App ID add karein.
