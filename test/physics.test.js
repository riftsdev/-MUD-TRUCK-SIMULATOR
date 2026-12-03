import{Terrain,MUD}from'../js/terrain.js';import{Truck}from'../js/truck.js';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
const T=new Terrain(200,257);
// 1) deformação
const h0=T.heightAt(0,0);T.deform(0,0,1,.3,.2);ok(T.heightAt(0,0)<h0-.1&&T.depthAt(0,0)<=.2001,`deform: ${h0.toFixed(3)} -> ${T.heightAt(0,0).toFixed(3)}`);
// 2) classes de lama no mapa
ok(T.mudAt(0,-50)===4&&T.mudAt(0,60)===0,`mapa: centro atoleiro=${MUD[T.mudAt(0,-50)].name}, spawn=${MUD[T.mudAt(0,60)].name}`);
function run(label,x,z,{lock=false,drive=1,secs=15,wet=1,th=1}={}){
 const t=new Truck(new Terrain(200,257),x,z,Math.PI);t.diffLock=lock;t.drive=drive;t.wet=wet;
 let maxSlip=0;for(let i=0;i<secs*60;i++){t.step(1/60,{throttle:th,steer:0});maxSlip=Math.max(maxSlip,...t.slip);}
 const d=Math.hypot(t.x-x,t.z-z);
 console.log(`${label}: v=${(t.v*3.6).toFixed(1)} km/h  dist=${d.toFixed(1)} m  marcha=${t.gear}  rpm=${t.rpm.toFixed(0)}  slip_max=${maxSlip.toFixed(2)}  preso=${t.stuck}`);return t;}
const dry=run('terra firme 15s',0,90);ok(dry.v*3.6>40,'terra firme: passa de 40 km/h');
const a=run('lama profunda diff aberto (acel. 35%)',-40,10,{th:.35});const b=run('lama profunda diff travado (acel. 35%)',-40,10,{lock:true,th:.35});
ok(b.v>=a.v-.01,'diff travado >= diff aberto na lama profunda');
run('lama profunda diff travado (acel. 100%)',-40,10,{lock:true});const c=run('atoleiro extremo (travado)',0,-50,{lock:true});ok(c.v*3.6<10,'atoleiro extremo: caminhão não avança livremente');
const d=run('lama profunda, chuva (wet=.7)',-40,10,{lock:true,wet:.7,th:.35});ok(d.v<=b.v+.01,'chuva reduz desempenho');
const e=run('barro molhado 4x2',35,25,{drive:0});const f=run('barro molhado 6x4',35,25,{drive:1});
ok(f.v>=e.v-.01,'6x4 >= 4x2 no barro');
// 3) trilhas
const tt=new Truck(T,-40,18);for(let i=0;i<600;i++)tt.step(1/60,{throttle:1,steer:0});
let mx=0;for(const k of T.dirty)mx=Math.max(mx,-T.def[k]);ok(T.dirty.size>0,`trilhas: ${T.dirty.size} células deformadas, profundidade máx ${mx.toFixed(2)} m`);
// 4) inclinação em terreno irregular
ok(Number.isFinite(tt.pitch)&&Number.isFinite(tt.roll),`atitude: pitch=${(tt.pitch*57.3).toFixed(1)}° roll=${(tt.roll*57.3).toFixed(1)}°`);
console.log(fail?`\n${fail} FALHA(S)`:'\nTodos os testes passaram');process.exit(fail?1:0);
