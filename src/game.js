(function(){'use strict';
function aabb(x,y,w,h,x2,y2,w2,h2){return x<x2+w2 && x+w>x2 && y<y2+h2 && y+h>y2;}
function lerp(a,b,t){return a+(b-a)*t;}
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const uiStart=document.getElementById('ui-start');
const uiOver=document.getElementById('ui-over');
const uiHud=document.getElementById('ui-hud');
const seedTrack=document.getElementById('seed-track');
const SHEETS={players:'assets/spritesheet_players.png',tiles:'assets/spritesheet_tiles.png',ground:'assets/spritesheet_ground.png',items:'assets/spritesheet_items.png',enemies:'assets/spritesheet_enemies.png'};
const FRAMES_URL='assets/frames.json';
let frameData={},imgs={};
let dpr=1,cW=0,cH=0,groundY=0;
let state='start',lastTime=0,runTime=0,difficulty=1,speed=230,wonder=false,invul=0;
let score=0,coins=0,gems=0,dist=0;
let platforms=[],itemsArr=[],enemies=[],particles=[],floats=[],clouds=[];
let player={x:110,y:0,vy:0,w:48,h:74,onGround:false,jumps:0,slide:0};
const GRAVITY=1800,JUMP=-720,DOUBLE=-540,BASE_SPEED=230;

function loadJSON(u){return fetch(u).then(r=>r.json());}
function loadImage(s){return new Promise((res)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=s;});}
Promise.all([loadJSON(FRAMES_URL)].concat(Object.values(SHEETS).map(loadImage))).then(([fr,...img])=>{frameData=fr;const k=Object.keys(SHEETS);for(let i=0;i<k.length;i++)imgs[k[i]]=img[i];init();}).catch(e=>{console.error(e);alert('加载资源失败：'+e.message);});

function init(){resize();window.addEventListener('resize',resize,{passive:true});['touchstart','mousedown','keydown'].forEach(type=>window.addEventListener(type,handleInput,{passive:false}));document.getElementById('btn-start').addEventListener('click',startGame);document.getElementById('btn-retry').addEventListener('click',startGame);buildSeeds();resetWorld();lastTime=performance.now();requestAnimationFrame(loop);}
function resize(){dpr=window.devicePixelRatio||1;const r=canvas.parentElement.getBoundingClientRect();cW=r.width;cH=r.height;canvas.width=Math.floor(cW*dpr);canvas.height=Math.floor(cH*dpr);ctx.setTransform(1,0,0,1,0,0);ctx.scale(dpr,dpr);groundY=Math.floor(cH*0.82);if(state!=='playing')player.y=groundY-player.h;}
function loop(ts){const dt=Math.min((ts-lastTime)/1000,0.1)||0;lastTime=ts;if(state==='playing')update(dt);draw();requestAnimationFrame(loop);}
function startGame(){resetWorld(true);state='playing';uiStart.className='ui-overlay hidden';uiOver.className='ui-overlay hidden';uiHud.classList.remove('hidden');}
function endGame(){state='over';uiOver.className='ui-overlay show';document.getElementById('over-score').textContent=Math.floor(score);document.getElementById('over-dist').textContent=Math.floor(dist);document.getElementById('over-coins').textContent=coins;document.getElementById('over-gems').textContent=gems;let g='C';if(coins>50)g='SS';else if(coins>38)g='S';else if(coins>25)g='A';else if(coins>12)g='B';document.getElementById('over-grade').textContent=g;}
function resetWorld(play){score=0;coins=0;gems=0;dist=0;runTime=0;difficulty=1;speed=BASE_SPEED;invul=0;wonder=false;platforms=[];itemsArr=[];enemies=[];particles=[];floats=[];clouds=[];player.vy=0;player.jumps=0;player.h=74;player.slide=0;for(let x=-256;x<cW*1.7;x+=64)addGround(x,groundY,'grassMid');for(let i=0;i<10;i++)clouds.push({x:Math.random()*cW,y:25+Math.random()*cH*0.28,s:0.5+Math.random()*0.9,spd:12+Math.random()*34,col:['#ffffff','#e0c3fc','#c4f2ff'][Math.floor(Math.random()*3)]});player.y=groundY-player.h;if(play)uiHud.classList.remove('hidden');}

function handleInput(e){if(state!=='playing')return;if(e.type==='keydown'){if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')jump(true);if(e.code==='ArrowDown'||e.code==='KeyS')slide();return;} e.preventDefault(); const t=e.touches?e.touches[0]:e;if(t.clientY<cH*0.55)jump(true);else slide();}
function jump(allowDouble){if(player.onGround){player.vy=JUMP;player.onGround=false;player.jumps=1;spawnPart(player.x+player.w/2,player.y+player.h,6,'#fff');}else if(allowDouble&&player.jumps<2){player.vy=DOUBLE;player.jumps++;}}
function slide(){if(player.onGround&&player.slide<=0){player.slide=0.42;}}

function update(dt){runTime+=dt;difficulty=1+Math.min(runTime*0.028,2.5);speed=BASE_SPEED+runTime*18; player.vy+=GRAVITY*dt;player.y+=player.vy*dt;
 if(player.slide>0){player.slide-=dt;player.h=38;}else if(player.h<74)player.h=lerp(player.h,74,0.2);
 if(player.y+player.h>=groundY){player.y=groundY-player.h;player.vy=0;player.onGround=true;player.jumps=0;}else player.onGround=false;
 if(player.y>cH+200)endGame(); invul=Math.max(0,invul-dt);
 const ds=speed*dt;dist+=ds/200;score+=dt*18;
 platforms.forEach(p=>p.x-=ds);itemsArr.forEach(i=>i.x-=ds);enemies.forEach(e=>e.x-=ds);
 clouds.forEach(c=>{c.x-=c.spd*dt;if(c.x<-80)c.x=cW+40;}); clearFar();
 const lead=platforms.length?Math.max(...platforms.map(p=>p.x+p.w)):-200;if(lead<cW*1.7)spawnChunk(lead);
 // collide
 for(const it of itemsArr){const r=it.kind==='coin'?9:14;if(aabb(player.x+6,player.y+4,player.w-12,player.h-8,it.x-r,it.y-r,r*2,r*2)) { collect(it);}}
 for(const e of enemies){if(invul<=0&&aabb(player.x+6,player.y+4,player.w-12,player.h-8,e.x+3,e.y+3,e.w-6,e.h-6))takeHit();}
 // particles & hud
 for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=400*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0);
 for(const f of floats){f.y-=30*dt;f.life-=dt;}floats=floats.filter(f=>f.life>0);
 document.getElementById('hud-score').textContent=Math.floor(score);document.getElementById('hud-dist').textContent=Math.floor(dist);document.getElementById('hud-coins').textContent=coins;document.getElementById('hud-gems').textContent=gems;updateSeeds();}
function clearFar(){platforms=platforms.filter(p=>p.x+p.w>-150);itemsArr=itemsArr.filter(i=>i.x>-100);enemies=enemies.filter(e=>e.x>-150);}
function spawnChunk(sx){const len=Math.floor(6+Math.random()*8);const gapPos=Math.random()<0.26+Math.min(0.05*difficulty,0.14)?Math.floor(2+Math.random()*(len-4)):-1;
 for(let i=0;i<len;i++){if(i===gapPos||i===gapPos+1)continue;addGround(sx+i*64,groundY,i===len-1?'grassRight':'grassMid');}
 if(Math.random()<0.6)addPlatform(sx+len*64*0.55+30,groundY-130,128+Math.random()*160);
 if(Math.random()<0.82)spawnArc(sx+len*64*0.55,groundY-150);
 if(Math.random()<0.48)enemies.push(makeEnemy(sx+len*64,groundY-92));
 if(Math.random()<0.13)itemsArr.push({x:sx+(len-1)*64+25,y:groundY-170,kind:'gem',r:14});}
function addGround(x,y,type){platforms.push({x,y:y-64,w:64,h:64,type:type});}
function addPlatform(x,y,w){for(let i=0;i<w;i+=64)platforms.push({x:x+i,y,w:64,h:18,type:'grassHalf',kind:'plat'});}
function spawnArc(cx,cy){for(let i=0;i<5;i++)itemsArr.push({x:cx+i*30,y:cy-20*Math.sin(i/5*Math.PI),kind:'coin',r:9});}
function makeEnemy(x,y){const kinds=['slimeBlue','slimeGreen','slimePurple','snail','bee','wormGreen','wormPink'];const k=kinds[Math.floor(Math.random()*kinds.length)];return {x,y,k,w:54,h:44};}
function collect(it){if(it.kind==='coin'){coins++;score+=50;spawnPart(it.x,it.y,6,'#ffd700');}else{gems++;score+=200;spawnPart(it.x,it.y,8,'#00f5d4');}it.x=-9999;}
function takeHit(){invul=1.5;spawnPart(player.x+player.w/2,player.y+player.h/2,12,'#ff4d6d');score=Math.max(0,score-200);}
function buildSeeds(){seedTrack.innerHTML='';for(let i=0;i<5;i++){const d=document.createElement('div');d.className='seed-dot';seedTrack.appendChild(d);}}
function updateSeeds(){const n=Math.min(5,Math.floor((score+dist)/3000));const dots=seedTrack.children;for(let i=0;i<5;i++)dots[i].classList.toggle('full',i<n);}
function addFloat(x,y,text,color){floats.push({x,y,text,color,life:1});}

// Rendering
function draw(){ctx.fillStyle=wonder?wonderGradient():normalGradient();ctx.fillRect(0,0,cW,cH);
 drawClouds();drawHills();drawGround();drawItems();drawEnemies();drawPlayer();drawParticles();drawFloats();
 if(invul>0){ctx.fillStyle='rgba(255,255,255,'+(0.25+Math.sin(Date.now()/80)*0.12)+')';ctx.fillRect(0,0,cW,cH);}}
function normalGradient(){const g=ctx.createLinearGradient(0,0,0,cH);g.addColorStop(0,'#4532c4');g.addColorStop(0.55,'#a667ed');g.addColorStop(1,'#ffd5e5');return g;}
function wonderGradient(){const g=ctx.createLinearGradient(0,0,0,cH);g.addColorStop(0,'#2e005e');g.addColorStop(0.55,'#b30084');g.addColorStop(1,'#ff6b3a');return g;}
function drawClouds(){ctx.save();for(const c of clouds){ctx.globalAlpha=0.17+c.s*0.1;ctx.fillStyle=c.col;ctx.beginPath();ctx.arc(c.x,c.y,16*c.s,0,Math.PI*2);ctx.arc(c.x+17*c.s,c.y-6*c.s,20*c.s,0,Math.PI*2);ctx.arc(c.x+35*c.s,c.y,18*c.s,0,Math.PI*2);ctx.fill();}ctx.restore();}
function drawHills(){ctx.fillStyle='rgba(255,255,255,0.06)';ctx.beginPath();for(let x=0;x<=cW;x+=120){const yy=cH*0.72-Math.sin(x/260+runTime*0.2)*30;ctx.lineTo(x,yy);}ctx.lineTo(cW,cH);ctx.lineTo(0,cH);ctx.fill();}
function drawGround(){if(!imgs.ground)return;for(const p of platforms){if(p.kind==='plat'){drawSprite('ground',p.type,p.x,p.y,64,16);}else if(frameData['ground'][p.type]){drawSprite('ground',p.type,p.x,p.y,64,64);}else{drawSprite('ground','grassCenter',p.x,p.y,64,64);}}}
function drawItems(){if(!imgs.items)return;for(const it of itemsArr){if(it.kind==='coin'){const f='coin'+['Bronze','Gold','Silver'][Math.floor(Date.now()/120)%3];drawSprite('items',f,it.x-10,it.y-10,20,20);}else if(it.kind==='gem'){drawSprite('items','gemBlue',it.x-16,it.y-16,32,32);}}}
function drawEnemies(){if(!imgs.enemies)return;for(const e of enemies){let k=e.k;if(k==='slimeBlue'||k==='slimeGreen'||k==='slimePurple'||k==='slimeBlock')k+='_move';else if(k==='snail')k='snail_move';else if(k==='bee')k='bee_move';else if(k==='wormGreen'||k==='wormPink')k+='_move';else k+='_move';drawSprite('enemies',k,e.x,e.y,e.w,e.h);}}
function drawPlayer(){const p=player;let key='alienPink_stand';if(p.slide>0){key='alienPink_duck';}else if(!p.onGround){key='alienPink_jump';}else if(speed>0){key=['alienPink_walk1','alienPink_walk2'][Math.floor(Date.now()/120)%2];}drawSprite('players',key,p.x,p.y,p.w,p.h);}
function drawParticles(){ctx.save();for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.life0);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}ctx.restore();}
function drawFloats(){ctx.save();ctx.font='bold 18px system-ui';ctx.textAlign='center';for(const f of floats){ctx.globalAlpha=Math.max(0,f.life);ctx.fillStyle=f.color||'#fff';ctx.fillText(f.text,f.x,f.y);}ctx.restore();}
function spawnPart(x,y,n,color){for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-0.5)*260,vy:(Math.random()-0.5)*260-80,life:0.6,life0:0.6,color,r:2+Math.random()*4});}
function drawSprite(sheet,name,x,y,w,h){const f=(frameData[sheet]||{})[name];const img=imgs[sheet];if(!f||!img){ctx.fillStyle='#ff00ff';ctx.fillRect(x,y,w,h);return;}try{ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(1,1);ctx.drawImage(img,f.x,f.y,f.w,f.h,-w/2,-h/2,w,h);ctx.restore();}catch(er){}}
})();