import * as THREE from 'three';
import { WORLDS } from './worlds.js';
import './style.css';

const $ = id => document.getElementById(id);
const SAVE_KEY = 'farmIslandProfessionalSave';
const freshSave = {
  world: 0, unlocked: 0, coins: 53, gems: 30, xp: 0, level: 1,
  totalHarvests: 0, upgrades: 0, equipment: [], completed: [], visited: [],
  tutorials: [], inventory: {}, animals: {chickens: 0, cows: 0, sheep: 0}, buildings: [], worldProgress: {}
};
let save;
try { save = { ...freshSave, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; }
catch { save = structuredClone(freshSave); }
save.worldProgress ||= {}; save.inventory ||= {}; save.animals ||= {chickens:0,cows:0,sheep:0}; save.buildings ||= []; save.equipment ||= []; save.completed ||= []; save.visited ||= []; save.tutorials ||= [];
const currentWorld = () => WORLDS[save.world];
const requiredXP = () => save.level * 1000;
const saveGame = () => { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); updateHUD(); };
let scene, camera, renderer, farmer, landGroup, cropObjects = [], clock = new THREE.Clock();
let move = { x: 0, y: 0 }, speed = Math.min(8,5+(save.upgrades||0)*.35), toastTimer, animationFrame;
let worldReady = false;

function mat(color, roughness = 0.86, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function addBox(parent, w, h, d, color, x, y, z, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts.roughness ?? .86, opts.metalness ?? 0));
  mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function addSphere(parent, radius, color, x, y, z, scale = [1,1,1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), mat(color));
  mesh.position.set(x,y,z); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function addTree(parent, x, z, color, style = 0) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,1.15,8), mat(0x80502b));
  trunk.position.y=.58; trunk.castShadow=true; group.add(trunk);
  if (style === 1) {
    for (let k=0;k<3;k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.72-k*.12,1.25,9),mat(color));
      cone.position.y=1.35+k*.48; cone.castShadow=true; group.add(cone);
    }
  } else {
    addSphere(group,.78,color,0,1.55,0,[1,1.08,1]);
    for(let k=0;k<5;k++){const a=k*Math.PI*2/5;addSphere(group,.48,color,Math.cos(a)*.48,1.48+(k%2)*.18,Math.sin(a)*.48,[1,1.05,1]);}
    if (style === 2) for(let j=0;j<8;j++) addSphere(group,.13,0xffc54c,Math.cos(j*.82)*.72,1.45+Math.sin(j*1.1)*.35,Math.sin(j*.82)*.72);
  }
  group.position.set(x,.55,z); parent.add(group);
}
function proceduralTexture(base, speckle, count=1800) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  const ctx=canvas.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,512,512);
  for(let i=0;i<count;i++){ctx.globalAlpha=.08+Math.random()*.18;ctx.fillStyle=speckle;const r=1+Math.random()*3;ctx.beginPath();ctx.arc(Math.random()*512,Math.random()*512,r,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1; const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(5,5);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function addFlower(parent,x,z,color){const g=new THREE.Group();const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.35,6),mat(0x2d8b48));stem.position.y=.18;g.add(stem);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const petal=addSphere(g,.09,color,Math.cos(a)*.11,.38,Math.sin(a)*.11,[1,.65,1]);}addSphere(g,.055,0xffd44d,0,.4,0);g.position.set(x,.82,z);parent.add(g);}
function addFence(parent,x,z,length,rot=0){const g=new THREE.Group();for(let i=0;i<=length;i++){const post=addBox(g,.13,.72,.13,0xf0dfbd,i*.75,.36,0);post.rotation.z=(i%2)*.02;}const rail1=addBox(g,length*.75+.2,.12,.12,0xf8ead0,length*.75/2,.48,0);const rail2=addBox(g,length*.75+.2,.12,.12,0xf8ead0,length*.75/2,.22,0);g.position.set(x,.82,z);g.rotation.y=rot;parent.add(g);}
function addCloud(parent,x,y,z,scale=1){const g=new THREE.Group();[[0,0,0],[.65,.12,0],[-.55,.04,.05],[.15,.35,0]].forEach(([a,b,c])=>addSphere(g,.48,0xffffff,a,b,c,[1,.72,1]));g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);return g;}
function addAnimal(parent,type,x,z){const g=new THREE.Group();const bodyColor=type==='cow'?0xf4f0e6:type==='sheep'?0xf7f4e9:0xffd27b;addSphere(g,type==='chicken'?.25:.43,bodyColor,0,.48,0,type==='chicken'?[1,.9,1]:[1,.78,1.25]);if(type!=='chicken'){addSphere(g,.25,bodyColor,0,.68,.42,[.8,.9,.8]);for(const lx of [-.24,.24])for(const lz of [-.22,.22])addBox(g,.1,.35,.1,0x55483b,lx,.18,lz);if(type==='cow'){for(let i=0;i<4;i++)addSphere(g,.12,0x4a4541,(i%2?1:-1)*.28,.62,(i<2?-.12:.24),[1,.6,.5]);}}else{addSphere(g,.12,0xe44b35,0,.72,.25,[1,.55,1]);for(let i=0;i<2;i++)addBox(g,.05,.22,.05,0xe7a52b,(i-.5)*.14,.2,0);}
 g.position.set(x,.83,z);g.userData.phase=Math.random()*6;parent.add(g);return g;}
function createFarmer() {
  farmer = new THREE.Group();
  const shirt = mat(0x8a43e8), skin = mat(0xf1b58d), pants = mat(0x2454a6), dark = mat(0x4b3428);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.34,.62,5,10),shirt); body.position.y=.95; body.castShadow=true; farmer.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.28,18,14),skin); head.position.y=1.62; head.castShadow=true; farmer.add(head);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.11,20),mat(0xffc12d)); hat.position.y=1.91; farmer.add(hat);
  const legs=[];
  for (const x of [-.16,.16]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.105,.42,4,8),pants); leg.position.set(x,.35,0); leg.castShadow=true; farmer.add(leg); legs.push(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(.22,.13,.32),dark); boot.position.set(x,.09,.08); farmer.add(boot);
  }
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(.09,.38,4,8),skin); armL.position.set(-.42,.95,0); armL.rotation.z=-.3; farmer.add(armL);
  const armR = armL.clone(); armR.position.x=.42; armR.rotation.z=.3; farmer.add(armR);
  farmer.userData.legs=legs; farmer.userData.arms=[armL,armR];
  scene.add(farmer);
}
function createBarn(world) {
  const barn = new THREE.Group();
  addBox(barn,2.8,1.9,2.5,0xf3e8d2,0,1.05,0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.25,1.2,4),mat(world.building));
  roof.rotation.y=Math.PI/4; roof.position.y=2.55; roof.scale.set(1.12,1,1); roof.castShadow=true; barn.add(roof);
  addBox(barn,.8,1.15,0.08,0x80502b,0,.62,1.29);
  addBox(barn,.25,.25,.1,0xffdf72,0,1.65,1.31);
  for(const x of [-.85,.85]){addBox(barn,.48,.48,.09,0x78b9cf,x,1.28,1.3);addBox(barn,.55,.07,.12,0xffffff,x,1.28,1.36);addBox(barn,.07,.55,.12,0xffffff,x,1.28,1.36);}
  addBox(barn,.32,.75,.32,0x9a6540,1.05,2.35,-.65);
  addBox(barn,3,.12,2.7,0xffffff,0,.2,0);
  barn.position.set(-7,.6,-6); landGroup.add(barn);
}
function createWorld(index) {
  const w=WORLDS[index];
  if (landGroup) { scene.remove(landGroup); disposeGroup(landGroup); }
  landGroup=new THREE.Group(); scene.add(landGroup); cropObjects=[];
  scene.background=new THREE.Color(w.sky);
  scene.fog=new THREE.Fog(w.sky,34,85);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(150,150),mat(w.water,.45,.12));
  ocean.rotation.x=-Math.PI/2; ocean.position.y=-.7; landGroup.add(ocean);
  const grassMat=new THREE.MeshStandardMaterial({color:w.grass,map:proceduralTexture('#'+w.grass.toString(16).padStart(6,'0'),'#ffffff'),roughness:1});
  const islandGeo=new THREE.CylinderGeometry(13.5,14.3,1.6,96,5);
  const islandPos=islandGeo.attributes.position;
  for(let i=0;i<islandPos.count;i++){const x=islandPos.getX(i),y=islandPos.getY(i),z=islandPos.getZ(i);if(y>.75){const r=Math.hypot(x,z);islandPos.setY(i,y+.12*Math.sin(x*.55)*Math.cos(z*.48)+.06*Math.sin(r*1.4));}}
  islandGeo.computeVertexNormals();const island = new THREE.Mesh(islandGeo,grassMat);
  island.position.y=-.05; island.receiveShadow=true; island.castShadow=true; landGroup.add(island);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(13.7,14.45,.28,64),mat(w.accent));
  rim.position.y=-.68; landGroup.add(rim);
  // Curved-looking farm paths and a small central plaza.
  addBox(landGroup,2.4,.12,15,0xe9b77c,0,.79,0);
  addBox(landGroup,15,.12,2.4,0xe9b77c,0,.79,0);
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.1,.12,32),mat(0xf5d49b));
  plaza.position.set(0,.86,0); landGroup.add(plaza);
  createBarn(w);
  if(save.buildings.includes('windmill')){const g=new THREE.Group();addBox(g,1.5,2.5,1.3,0xe8e1ce,0,1.3,0);addBox(g,.18,2.5,.18,0x76513a,0,3,0);for(let k=0;k<4;k++){const blade=addBox(g,.13,1.7,.12,0xf7f2df,0,3.6,0);blade.rotation.z=k*Math.PI/2;}g.position.set(7,.8,-6);landGroup.add(g);}
  if(save.buildings.includes('greenhouse')){const g=new THREE.Group();addBox(g,2.6,1.8,2.2,0x9bd8d0,0,.9,0);const roof=new THREE.Mesh(new THREE.ConeGeometry(2,1,4),mat(0x9ad8dc,.3));roof.position.y=2;g.add(roof);g.position.set(7,.8,-6);landGroup.add(g);}
  if(save.buildings.includes('barn')){const g=new THREE.Group();addBox(g,2.4,1.6,2.2,0xf1e6d1,0,.85,0);const roof=new THREE.Mesh(new THREE.ConeGeometry(1.9,1,4),mat(0xc96d45));roof.position.y=1.9;roof.rotation.y=Math.PI/4;g.add(roof);g.position.set(-7,.8,6);landGroup.add(g);}
  // Restore owned buildings and livestock on every visit.
  for(let i=0;i<(save.animals.chickens||0);i++)addAnimal(landGroup,'chicken',-6+(i%4)*1.1,-5+Math.floor(i/4)*1.1);
  for(let i=0;i<(save.animals.cows||0);i++)addAnimal(landGroup,'cow',5+(i%3)*1.3,-5+Math.floor(i/3)*1.4);
  for(let i=0;i<(save.animals.sheep||0);i++)addAnimal(landGroup,'sheep',5+(i%3)*1.3,-8+Math.floor(i/3)*1.4);
  // Premium scene dressing: fences, flower beds, cloud layers and shoreline rocks.
  addFence(landGroup,-5,-8,5,0);addFence(landGroup,4,-8,5,0);addFence(landGroup,-8,-4,4,Math.PI/2);
  for(let i=0;i<34;i++){const a=Math.random()*Math.PI*2,r=7+Math.random()*4;addFlower(landGroup,Math.cos(a)*r,Math.sin(a)*r,[0xffe27a,0xff8fb4,0xffffff,0x9ce6ff][i%4]);}
  for(let i=0;i<7;i++)addCloud(landGroup,-18+i*6,10+(i%3)*2,-20-(i%2)*8,.8+(i%3)*.2);
  // Biome-specific perimeter vegetation.
  for(let n=0;n<22;n++){
    const a=n/22*Math.PI*2, r=9+Math.random()*2.2;
    const style = w.biome==='Snow'||w.biome==='Bamboo'?1:(w.biome==='Orchard'?2:0);
    addTree(landGroup,Math.cos(a)*r,Math.sin(a)*r,w.tree,style);
  }
  for(let n=0;n<16;n++){
    const x=(Math.random()-.5)*19,z=(Math.random()-.5)*19;
    if(Math.abs(x)<5&&Math.abs(z)<5) continue;
    const rock=addSphere(landGroup,.32,w.accent,x,.72,z,[1,.55,.8]);
    rock.rotation.y=Math.random()*Math.PI;
  }
  // Twelve crop beds in a clear, walkable farm plot.
  const progress=save.worldProgress[index] ||= { harvested:0, planted:0, done:false, beds:[] }; progress.beds ||= [];
  for(let row=0;row<3;row++) for(let col=0;col<4;col++){
    const x=-3.9+col*2.05,z=2.4+row*1.85;
    addBox(landGroup,1.72,.17,1.48,w.ground,x,.89,z);
    addBox(landGroup,1.5,.035,1.25,0x69452f,x,.99,z);
    const crop=new THREE.Group();
    const planted=progress.beds[col+row*4]!==false;
    for(let stem=0;stem<3;stem++){
      const stalk=new THREE.Mesh(new THREE.CylinderGeometry(.035,.06,.72,9),mat(0x247d36));stalk.position.set((stem-1)*.28,.36,0);stalk.castShadow=true;crop.add(stalk);
      for(let side of [-1,1]){const leaf=new THREE.Mesh(new THREE.SphereGeometry(.22,12,9),mat(0x49ad43));leaf.scale.set(.75,.22,.42);leaf.position.set((stem-1)*.28+side*.14,.5,side*.12);leaf.rotation.z=side*.5;crop.add(leaf);}
      const fruit=addSphere(crop,.18,w.accent,(stem-1)*.28,.83,.04,[.85,1.15,.85]);
    }
    crop.position.set(x,1.01,z);crop.visible=planted;landGroup.add(crop);
    cropObjects.push({group:crop,ready:planted,planted,position:new THREE.Vector3(x,0,z),bed:{x,z},index:col+row*4});
  }
  farmer.position.set(0,0,7);
  camera.position.set(0,14,19);
  updateHUD();
}
function disposeGroup(group) {
  group.traverse(o=>{if(o.geometry)o.geometry.dispose(); if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});
}
function updateHUD() {
  $('coins').textContent=save.coins.toLocaleString();
  $('gems').textContent=save.gems.toLocaleString();
  $('harvest-count').textContent=save.totalHarvests.toLocaleString();
  const cropTotal=Object.values(save.inventory).reduce((a,b)=>a+b,0);const inv=$('inventory-count');if(inv)inv.textContent=cropTotal;
  $('level-label').textContent=`LEVEL ${save.level}`;
  $('xp-label').textContent=`${save.xp.toLocaleString()} / ${requiredXP().toLocaleString()} XP`;
  $('xp-fill').style.width=`${Math.min(100,save.xp/requiredXP()*100)}%`;
  $('world-label').textContent=`WORLD ${String(save.world+1).padStart(2,'0')} · ${currentWorld().name.toUpperCase()}`;
  const p=save.worldProgress[save.world]||{harvested:0};
  $('mission-count').textContent=`${Math.min(12,p.harvested)}/12`;
  $('mission-fill').style.width=`${Math.min(100,p.harvested/12*100)}%`;
  $('mission-label').textContent=p.done?'Island restored! Explore or revisit':'Harvest 12 crops';
}
function addXP(amount) {
  save.xp+=amount;
  while(save.xp>=requiredXP()){save.xp-=requiredXP();save.level++;showToast(`🎉 LEVEL UP! You reached level ${save.level}`);}
  saveGame();
}
function showToast(message) {
  const el=$('toast'); el.textContent=message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function nearestCrop() {
  return cropObjects.find(c=>c.ready&&farmer.position.distanceTo(c.position)<3.25);
}
function harvest() {
  const crop=nearestCrop();
  if(!crop){showToast('Move closer to a crop field first.');return;}
  crop.ready=false;crop.planted=false;crop.group.visible=false;
  const cropName=currentWorld().crop;save.inventory[cropName]=(save.inventory[cropName]||0)+1;
  const bedProgress=save.worldProgress[save.world] ||= {harvested:0,planted:0,done:false,beds:[]};bedProgress.beds ||= [];bedProgress.beds[crop.index]=false;
  const bonus=save.equipment.includes('golden_gloves')?1:0;
  const tractor=save.equipment.includes('mini_tractor')?2:0;
  const basket=save.equipment.includes('farm_basket')?1:0;
  const reward=1+bonus+tractor+basket;
  const progress=save.worldProgress[save.world] ||= {harvested:0,planted:0,done:false};
  progress.harvested++; save.totalHarvests++;
  save.coins+=5*reward;
  if(save.totalHarvests%5===0) save.gems+=save.equipment.includes('gem_magnet')?2:1;
  const xp=100+(save.equipment.includes('smart_sprinkler')?50:0);
  addXP(xp); updateHUD();
  showToast(`${currentWorld().crop} harvested · +${xp} XP · +${5*reward} coins`);
  if(progress.harvested>=12&&!progress.done) completeWorld();
}
function plant() {
  const empty=cropObjects.find(c=>!c.planted);
  if(!empty){showToast('All crop beds are planted. Harvest crops to continue!');return;}
  if(save.coins<5){showToast('You need 5 coins to plant.');return;}
  save.coins-=5;empty.planted=true;empty.ready=true;empty.group.visible=true;
  const p=save.worldProgress[save.world] ||= {harvested:0,planted:0,done:false,beds:[]};p.beds ||= [];p.beds[empty.index]=true;p.planted++;
  addXP(save.equipment.includes('golden_shovel')?50:25);saveGame();showToast('New crop planted · XP earned');
}
function upgrade() {
  const cost=40+save.upgrades*25;
  if(save.coins<cost){showToast(`You need ${cost} coins for the next upgrade.`);return;}
  save.coins-=cost;save.upgrades++;speed=Math.min(8,speed+.35);addXP(200);
  showToast('Farm boots upgraded · +200 XP');
}
function completeWorld() {
  const idx=save.world, progress=save.worldProgress[idx];
  if(progress.done)return;
  progress.done=true;
  if(!save.completed.includes(idx))save.completed.push(idx);
  save.unlocked=Math.max(save.unlocked,Math.min(WORLDS.length-1,idx+1));
  save.coins+=WORLDS[idx].reward;save.gems+=10;addXP(500);saveGame();
  showLoading(`${currentWorld().name} completed!`,()=>{
    if(idx<WORLDS.length-1){save.world=idx+1;save.visited.push(save.world);saveGame();createWorld(save.world);hideLoading();if(!save.tutorials.includes(save.world))tutorial(save.world);}
    else {hideLoading();showToast('🏆 You restored all 20 islands!');}
  });
}
function showLoading(message,done) {
  $('loading-message').textContent=message;$('loading-screen').classList.remove('hidden');
  $('loading-progress').style.width='0%';
  let start=performance.now();
  const tick=now=>{const p=Math.min(100,(now-start)/1200*100);$('loading-progress').style.width=p+'%';if(p<100)requestAnimationFrame(tick);else done?.();};
  requestAnimationFrame(tick);
}
function hideLoading(){$('loading-screen').classList.add('hidden');}
function openModal(html){$('modal-content').innerHTML=html;$('modal').classList.remove('hidden');}
function closeModal(){$('modal').classList.add('hidden');}
function tutorial(index,manual=false) {
  if(!manual&&save.tutorials.includes(index))return;
  const w=WORLDS[index];
  openModal(`<div class="eyebrow">FARM ISLAND ACADEMY · WORLD ${String(index+1).padStart(2,'0')}</div>
    <h2>${index===0?'Welcome to your farm!':`Welcome to ${w.name}!`}</h2>
    <p>${index===0?'Your adventure starts here. Learn the basics and build your first successful farm.':`This island introduces the ${w.biome.toLowerCase()} biome and ${w.crop.toLowerCase()}. Explore the new scenery and keep growing your farm.`}</p>
    <div class="guide-grid">
      <div><span>🕹️</span><b>Move</b><small>Drag the joystick to explore your island.</small></div>
      <div><span>${w.cropEmoji}</span><b>Harvest</b><small>Stand close to a crop and tap HARVEST.</small></div>
      <div><span>💎</span><b>Upgrade</b><small>Earn gems and unlock useful equipment.</small></div>
    </div>
    <button class="wide-button" id="tutorial-done">LET'S START FARMING</button>`);
  $('tutorial-done').onclick=()=>{if(!save.tutorials.includes(index))save.tutorials.push(index);saveGame();closeModal();};
}
const GEAR=[
  {id:'golden_gloves',name:'Golden Gloves',icon:'🧤',cost:12,desc:'+1 bonus crop reward'},
  {id:'swift_boots',name:'Swift Boots',icon:'🥾',cost:15,desc:'Move around the island faster'},
  {id:'smart_sprinkler',name:'Smart Sprinkler',icon:'💦',cost:20,desc:'+50 XP on every harvest'},
  {id:'mini_tractor',name:'Mini Tractor',icon:'🚜',cost:35,desc:'+2 bonus crop reward'},
  {id:'gem_magnet',name:'Gem Magnet',icon:'🧲',cost:28,desc:'Earn extra gems from harvest milestones'},
  {id:'farm_basket',name:'Harvest Basket',icon:'🧺',cost:42,desc:'A premium farming collection upgrade'},
  {id:'golden_shovel',name:'Golden Shovel',icon:'🥇',cost:55,desc:'Gain extra XP from planting'}
];
function shop() {
  const rows=GEAR.map(g=>`<div class="shop-row"><div class="gear-icon">${g.icon}</div><div class="gear-copy"><b>${g.name}</b><small>${g.desc}</small></div><button data-gear="${g.id}" ${save.equipment.includes(g.id)?'disabled':''}>${save.equipment.includes(g.id)?'OWNED':`💎 ${g.cost}`}</button></div>`).join('');
  openModal(`<div class="eyebrow">ISLAND MARKET</div><h2>Equipment Store</h2><p>Use your gems to unlock permanent farming upgrades. No ads are used.</p>${rows}<div class="balance-line">Your balance <b>💎 ${save.gems}</b></div>`);
  document.querySelectorAll('[data-gear]').forEach(btn=>btn.onclick=()=>{const g=GEAR.find(x=>x.id===btn.dataset.gear);if(save.gems<g.cost){showToast('Not enough gems yet.');return;}save.gems-=g.cost;save.equipment.push(g.id);saveGame();shop();});
}
function worldMap() {
  const cards=WORLDS.map((w,i)=>{const unlocked=i<=save.unlocked,done=save.completed.includes(i);return `<button class="world-card ${i===save.world?'active':''}" data-world="${i}" ${unlocked?'':'disabled'}><span class="world-number">${String(i+1).padStart(2,'0')}</span><b>${w.name}</b><small>${done?'✓ COMPLETED':unlocked?'UNLOCKED':'🔒 LOCKED'}</small></button>`;}).join('');
  openModal(`<div class="eyebrow">YOUR ADVENTURE</div><h2>Explore 20 Islands</h2><p>Return to any island you have unlocked. Your progress is saved separately for every world.</p><div class="world-grid">${cards}</div>`);
  document.querySelectorAll('[data-world]').forEach(btn=>btn.onclick=()=>{const index=Number(btn.dataset.world);save.world=index;if(!save.visited.includes(index))save.visited.push(index);saveGame();closeModal();showLoading(`Sailing to ${WORLDS[index].name}...`,()=>{createWorld(index);hideLoading();if(!save.tutorials.includes(index))tutorial(index);});});
}
function inventoryPanel(){const rows=Object.entries(save.inventory).filter(([,n])=>n>0).map(([name,n])=>`<div class="shop-row"><div class="gear-icon">🌾</div><div class="gear-copy"><b>${name}</b><small>${n} harvested · sell value ${n*8} coins</small></div><button data-sell="${name}">SELL ×${n}</button></div>`).join('');openModal(`<div class="eyebrow">FARM STORAGE</div><h2>Inventory & Produce</h2><p>Your harvested crops are stored here. Sell produce at the island market to fund your farm.</p>${rows||'<p>Your basket is empty. Harvest crops to collect produce.</p>'}<div class="balance-line">Coins <b>🪙 ${save.coins}</b></div>`);document.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{const n=b.dataset.sell,count=save.inventory[n]||0;if(!count)return;save.coins+=count*8;save.inventory[n]=0;saveGame();inventoryPanel();showToast(`Sold ${count} ${n} for ${count*8} coins`);});}
function animalPanel(){const types=[['chickens','🐔','Chicken coop',35,'Decorative livestock'],['cows','🐄','Dairy cow',90,'Decorative livestock'],['sheep','🐑','Sheep pen',70,'Decorative livestock']];const rows=types.map(([id,icon,name,cost,product])=>`<div class="shop-row"><div class="gear-icon">${icon}</div><div class="gear-copy"><b>${name} · ${save.animals[id]||0}</b><small>Produces ${product} · ${cost} coins each</small></div><button data-animal="${id}" data-cost="${cost}">BUY ${cost} 🪙</button></div>`).join('');openModal(`<div class="eyebrow">ANIMAL SANCTUARY</div><h2>Raise farm animals</h2><p>Build your own livestock collection. Animals are placed on your island as animated 3D farm companions.</p>${rows}<div class="balance-line">Your balance <b>🪙 ${save.coins}</b></div>`);document.querySelectorAll('[data-animal]').forEach(b=>b.onclick=()=>{const id=b.dataset.animal,cost=Number(b.dataset.cost);if(save.coins<cost){showToast('Not enough coins.');return;}save.coins-=cost;save.animals[id]=(save.animals[id]||0)+1;saveGame();addAnimal(landGroup,id==='chickens'?'chicken':id==='cows'?'cow':'sheep',-5+Math.random()*10,-7+Math.random()*5);animalPanel();});}
function questPanel(){const p=save.worldProgress[save.world]||{harvested:0};const quests=[['Harvest 12 crops',Math.min(12,p.harvested),12,'🌽'],['Reach level 3',Math.min(3,save.level),3,'⭐'],['Collect 50 produce',Math.min(50,Object.values(save.inventory).reduce((a,b)=>a+b,0)),50,'🧺'],['Visit 5 islands',Math.min(5,save.visited.length),5,'🗺️']];openModal(`<div class="eyebrow">FARMER'S JOURNAL</div><h2>Daily & island goals</h2><p>Complete goals to grow your farm and unlock new islands.</p>${quests.map(([n,v,max,ic])=>`<div class="quest-row"><span>${ic}</span><div><b>${n}</b><small>${v} / ${max}</small><div class="mission-track"><i style="width:${v/max*100}%"></i></div></div></div>`).join('')}<div class="balance-line">Islands unlocked <b>${save.unlocked+1} / ${WORLDS.length}</b></div>`);}
function buildingPanel(){const items=[['barn','🏡','Farmhouse decoration',120],['windmill','🌬️','Windmill',180],['greenhouse','🏠','Glass greenhouse',240]];openModal(`<div class="eyebrow">BUILD & EXPAND</div><h2>Island construction</h2><p>Spend coins on new farm structures. Purchased buildings are saved to your farm.</p>${items.map(([id,ic,n,c])=>`<div class="shop-row"><div class="gear-icon">${ic}</div><div class="gear-copy"><b>${n}</b><small>${save.buildings.includes(id)?'Owned':'Permanent island decoration'}</small></div><button data-building="${id}" data-cost="${c}" ${save.buildings.includes(id)?'disabled':''}>${save.buildings.includes(id)?'OWNED':c+' 🪙'}</button></div>`).join('')}`);document.querySelectorAll('[data-building]').forEach(b=>b.onclick=()=>{const id=b.dataset.building,c=Number(b.dataset.cost);if(save.coins<c){showToast('Not enough coins.');return;}save.coins-=c;save.buildings.push(id);saveGame();if(id==='barn'){const g=new THREE.Group();addBox(g,2.4,1.6,2.2,0xf1e6d1,0,.85,0);const roof=new THREE.Mesh(new THREE.ConeGeometry(1.9,1,4),mat(0xc96d45));roof.position.y=1.9;roof.rotation.y=Math.PI/4;g.add(roof);g.position.set(-7,.8,6);landGroup.add(g);}else if(id==='windmill'){const g=new THREE.Group();addBox(g,1.5,2.5,1.3,0xe8e1ce,0,1.3,0);addBox(g,.18,2.5,.18,0x76513a,0,3,0);g.position.set(7,.8,-6);landGroup.add(g);}else if(id==='greenhouse'){const g=new THREE.Group();addBox(g,2.6,1.8,2.2,0x9bd8d0,.0,.9,0);const roof=new THREE.Mesh(new THREE.ConeGeometry(2,1,4),mat(0x9ad8dc,.3));roof.position.y=2;g.add(roof);g.position.set(7,.8,-6);landGroup.add(g);}buildingPanel();});}
function bindJoystick() {
  const joy=$('joystick'),stick=$('stick');let active=false,center={x:0,y:0};
  const start=e=>{active=true;const r=joy.getBoundingClientRect();center={x:r.left+r.width/2,y:r.top+r.height/2};joy.setPointerCapture?.(e.pointerId);drag(e);};
  const drag=e=>{if(!active)return;const dx0=e.clientX-center.x,dy0=e.clientY-center.y,len=Math.hypot(dx0,dy0)||1,max=43,dx=dx0/len*Math.min(len,max),dy=dy0/len*Math.min(len,max);move={x:dx/max,y:dy/max};stick.style.transform=`translate(${dx}px,${dy}px)`;};
  const end=()=>{active=false;move={x:0,y:0};stick.style.transform='translate(0,0)';};
  joy.addEventListener('pointerdown',start);joy.addEventListener('pointermove',drag);joy.addEventListener('pointerup',end);joy.addEventListener('pointercancel',end);
}
function bindUI() {
  bindJoystick();
  $('harvest-button').onclick=harvest;$('plant-button').onclick=plant;$('upgrade-button').onclick=upgrade;
  $('shop-button').onclick=shop;$('map-button').onclick=worldMap;$('guide-button').onclick=()=>tutorial(save.world,true);
  $('inventory-button').onclick=inventoryPanel;$('animals-button').onclick=animalPanel;$('quests-button').onclick=questPanel;$('build-button').onclick=buildingPanel;
  $('modal-close').onclick=closeModal;$('modal').onclick=e=>{if(e.target===$('modal'))closeModal();};
  window.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='a')move.x=-1;if(e.key==='ArrowRight'||e.key==='d')move.x=1;if(e.key==='ArrowUp'||e.key==='w')move.y=-1;if(e.key==='ArrowDown'||e.key==='s')move.y=1;});
  window.addEventListener('keyup',()=>move={x:0,y:0});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)move={x:0,y:0};});
}
function animate() {
  animationFrame=requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;
  if(move.x||move.y){
    const multiplier=save.equipment.includes('swift_boots')?1.35:1;
    farmer.position.x=THREE.MathUtils.clamp(farmer.position.x+move.x*speed*multiplier*dt,-10.5,10.5);
    farmer.position.z=THREE.MathUtils.clamp(farmer.position.z+move.y*speed*multiplier*dt,-10.5,10.5);
    farmer.rotation.y=Math.atan2(move.x,move.y);
    farmer.userData.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(t*12+i*Math.PI)*.55);
    farmer.userData.arms.forEach((arm,i)=>arm.rotation.x=Math.sin(t*12+i*Math.PI)*.35);
  } else {
    farmer.userData.legs.forEach(leg=>leg.rotation.x=THREE.MathUtils.lerp(leg.rotation.x,0,dt*8));
    farmer.userData.arms.forEach(arm=>arm.rotation.x=THREE.MathUtils.lerp(arm.rotation.x,0,dt*8));
  }
  if(landGroup)landGroup.traverse(o=>{if(o.userData.phase!==undefined)o.position.y=.83+Math.sin(t*2+o.userData.phase)*.035;});
  camera.position.x=THREE.MathUtils.lerp(camera.position.x,farmer.position.x,dt*2.5);
  camera.position.z=THREE.MathUtils.lerp(camera.position.z,farmer.position.z+15,dt*2.5);
  camera.lookAt(farmer.position.x,.2,farmer.position.z-2);
  renderer.render(scene,camera);
}
function init() {
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,180);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  $('scene').appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x6d8d72,2.15));
  const sun=new THREE.DirectionalLight(0xffffff,2.5);sun.position.set(-10,22,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=22;sun.shadow.camera.bottom=-22;scene.add(sun);
  createFarmer();createWorld(save.world);bindUI();
  window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
  try{screen.orientation?.lock?.('landscape').catch(()=>{});}catch{}
  updateHUD();animate();
  const progress=save.worldProgress[save.world]||{done:false};
  if(!save.tutorials.includes(save.world))tutorial(save.world);
  hideLoading();
}
$('loading-screen').classList.remove('hidden');
setTimeout(()=>{init();},350);
