import*as THREE from'three';
import{Terrain,MUD}from'./terrain.js';import{Truck}from'./truck.js';
const $=id=>document.getElementById(id);
const T=new Terrain(200,257),truck=new Truck(T,0,60);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9fb4c4);scene.fog=new THREE.Fog(0x9fb4c4,60,260);
const cam=new THREE.PerspectiveCamera(65,1,.3,400);
const rd=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});
const resize=()=>{rd.setPixelRatio(Math.min(devicePixelRatio,1.5));rd.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();};
addEventListener('resize',resize);resize();
scene.add(new THREE.HemisphereLight(0xffffff,0x554433,1.1));
const sun=new THREE.DirectionalLight(0xfff0d0,1.4);sun.position.set(60,100,40);scene.add(sun);
// terreno (cor e altura por vértice; atualizado só onde deformou)
const geo=new THREE.PlaneGeometry(T.size,T.size,T.res-1,T.res-1);geo.rotateX(-Math.PI/2);
const pos=geo.attributes.position,col=new Float32Array(pos.count*3);geo.setAttribute('color',new THREE.BufferAttribute(col,3));
const PAL=[[.28,.42,.2],[.45,.38,.25],[.38,.27,.17],[.27,.18,.11],[.16,.1,.07]];
const paint=k=>{const p=PAL[T.mud[k]],d=1-Math.min(1,-T.def[k]*1.2)*.45;col[k*3]=p[0]*d;col[k*3+1]=p[1]*d;col[k*3+2]=p[2]*d;pos.setY(k,T.base[k]+T.def[k]);};
for(let k=0;k<pos.count;k++)paint(k);geo.computeVertexNormals();
scene.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true})));
// caminhão 6x4 (chassi, cabine, caçamba, 6 rodas individuais, faróis e lanternas)
const box=(w,h,d,c,x,y,z,p)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);p.add(m);return m;};
const body=new THREE.Group();scene.add(body);
box(2.2,.4,8,0x222426,0,.55,0,body);box(2.3,1.9,1.9,0xff7a00,0,1.7,2.9,body);box(2.2,.8,.2,0x88aacc,0,2.1,3.9,body);
box(2.4,1.4,4.4,0xdadada,0,1.45,-1.6,body);
const hl=[-.8,.8].map(x=>box(.4,.25,.1,0xffffcc,x,1.1,3.88,body)),tl=box(2,.2,.1,0xaa0000,0,.9,-3.85,body);
const wheels=[],pivots=[];
for(let i=0;i<6;i++){const a=[2.6,-.6,-1.9][i>>1],s=i&1?-1:1,piv=new THREE.Group(),sp=new THREE.Group();
 const w=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.45,16),new THREE.MeshLambertMaterial({color:0x111}));w.rotation.z=Math.PI/2;sp.add(w);
 box(.5,.15,.15,0x999999,0,0,0,sp);piv.add(sp);piv.position.set(s*1,0,a);body.add(piv);wheels.push(sp);pivots.push(piv);}
// entrada
const K={},M={joy:0,gas:0,brk:0,rev:0,hand:0};let camMode=0,camT=0;const camN=['Externa','Cabine','Capô','Cinemática','Ré'];
addEventListener('keydown',e=>{K[e.code]=1;if(e.code==='KeyC')camMode=(camMode+1)%5;if(e.code==='KeyR')truck.engineOn=!truck.engineOn;
 if(e.code==='KeyT')truck.drive^=1;if(e.code==='KeyL')truck.diffLock=!truck.diffLock;if(e.code==='Space')e.preventDefault();});
addEventListener('keyup',e=>K[e.code]=0);
const hold=(id,k)=>{const el=$(id);el.addEventListener('pointerdown',e=>{M[k]=1;el.classList.add('on');el.setPointerCapture(e.pointerId);});
 const up=()=>{M[k]=0;el.classList.remove('on');};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);};
hold('gas','gas');hold('brk','brk');hold('rev','rev');hold('hand','hand');
const tap=(id,f)=>$(id).addEventListener('pointerdown',f);
tap('trac',()=>truck.drive^=1);tap('diff',()=>truck.diffLock=!truck.diffLock);tap('cam',()=>camMode=(camMode+1)%5);tap('eng',()=>truck.engineOn=!truck.engineOn);
const joy=$('joy'),kn=$('knob');const jm=e=>{const r=joy.getBoundingClientRect();M.joy=Math.max(-1,Math.min(1,(e.clientX-r.left-75)/60));kn.style.left=50+M.joy*50+'px';};
joy.addEventListener('pointerdown',e=>{joy.setPointerCapture(e.pointerId);jm(e);});joy.addEventListener('pointermove',e=>{if(e.buttons||e.pressure)jm(e);});
joy.addEventListener('pointerup',()=>{M.joy=0;kn.style.left='50px';});
const input=()=>({steer:Math.max(-1,Math.min(1,(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0)+M.joy)),
 throttle:(K.KeyW||K.ArrowUp||M.gas?1:0)-(K.KeyS||K.ArrowDown?1:0),brake:M.brk?1:0,reverse:!!M.rev,hand:!!(K.Space||M.hand)});
// laço: física em passo fixo, câmera suave
let last=performance.now(),acc=0,nrm=0;const tmp=new THREE.Vector3(),look=new THREE.Vector3(),cp=new THREE.Vector3(),cl=new THREE.Vector3();
const loc=(x,y,z)=>body.localToWorld(tmp.set(x,y,z)).clone();
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1e3);last=now;acc+=dt;
 for(let n=0;acc>=1/60&&n<4;n++,acc-=1/60)truck.step(1/60,input());
 body.position.set(truck.x,truck.y,truck.z);body.rotation.set(-truck.pitch,truck.yaw,truck.roll,'YXZ');
 for(let i=0;i<6;i++){wheels[i].rotation.x+=truck.spin[i]*dt;pivots[i].position.y=THREE.MathUtils.clamp(truck.cy[i]+.5-truck.y,-.5,.25);
  if(i<2)pivots[i].rotation.y=-truck.steer;}
 const braking=(K.KeyS||M.brk)&&truck.v>.5;tl.material.color.setHex(braking?0xff2222:0x660000);
 if(T.dirty.size){for(const k of T.dirty)paint(k);T.dirty.clear();pos.needsUpdate=true;col.length&&(geo.attributes.color.needsUpdate=true);if((nrm+=dt)>.8){geo.computeVertexNormals();nrm=0;}}
 body.updateMatrixWorld(true);camT+=dt;
 const V=[[0,3.8,-11,0,1.5,8],[-.5,2.65,3.3,-.5,2.5,20],[0,2.3,3.4,0,1.8,20],[Math.sin(camT*.3)*14,4,Math.cos(camT*.3)*14,0,1.5,0],[0,1.6,-4.3,0,1.6,-30]][camMode];
 cp.copy(loc(V[0],V[1],V[2]));cl.copy(loc(V[3],V[4],V[5]));if(camMode===3){cp.set(truck.x+V[0],truck.y+V[1],truck.z+V[2]);cl.set(truck.x,truck.y+1.5,truck.z);}
 cam.position.lerp(cp,camMode===1||camMode===2?.5:Math.min(1,dt*5));look.lerp(cl,Math.min(1,dt*8));cam.lookAt(look);
 const M0=MUD[truck.cls[2]];$('spd').textContent=Math.abs(truck.v*3.6).toFixed(0);$('gear').textContent=truck.gear<0?'R':truck.gear;
 $('rpm').style.width=(truck.rpm-700)/16+'%';
 $('info').innerHTML=`${truck.engineOn?'':'MOTOR OFF · '}${M0.name} · prof. ${(truck.dep[2]*100).toFixed(0)} cm<br>Tração ${truck.drive?'6x4':'4x2'} · Diff ${truck.diffLock?'TRAVADO':'aberto'} · Câm: ${camN[camMode]}<br>Inclin. ${(truck.pitch*57.3).toFixed(0)}°/${(truck.roll*57.3).toFixed(0)}° · Patinagem ${(Math.max(...truck.slip)*100).toFixed(0)}%${truck.stuck?'<br><b style="font-size:14px">ATOLADO!</b>':''}`;
 rd.render(scene,cam);}
requestAnimationFrame(frame);
