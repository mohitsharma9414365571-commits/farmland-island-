# Farm Land Island - Android APK Build Guide

## 1. Apna Logo (`Farmland.png`) add karne ke liye:
Phone ke Download folder me jo `Farmland.png` rakhi hai, usko repo folder ke andar `farmland-logo.png` naam se copy karein:
```bash
cp -f /sdcard/Download/Farmland.png ~/farmland_repo/farmland-logo.png
```

## 2. GitHub par Push karke APK kaise banaye:
```bash
cd ~/farmland_repo
git add -A
git commit -m "Add Farm Land logo and fix splash launch"
git push -u origin main
```
