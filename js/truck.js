// Física do caminhão 6x4 (módulo puro): torque, câmbio, aderência por roda, diferencial, resistência da lama
import{MUD}from'./terrain.js';
const G=9.81,R=.5,FD=4.1,GEARS=[9,5.5,3.5,2.3,1.5,1],AX=[2.6,-.6,-1.9],WB=4.5;
export class Truck{
 constructor(t,x=0,z=60,yaw=Math.PI){
  Object.assign(this,{t,x,z,yaw,v:0,y:0,pitch:0,roll:0,steer:0,gear:1,rpm:800,mass:14000,wet:1,
   engineOn:true,diffLock:false,drive:1,shiftT:0,stuckT:0,stuck:false});
  this.cy=new Float32Array(6);this.cls=new Uint8Array(6);this.dep=new Float32Array(6);
  this.slip=new Float32Array(6);this.spin=new Float32Array(6);this.wp=[...Array(6)].map(()=>[0,0]);
  this.y=t.heightAt(x,z)+R;
 }
 step(dt,inp){
  const{t,mass:m}=this,fx=Math.sin(this.yaw),fz=Math.cos(this.yaw),sx=fz,sz=-fx;
  this.steer+=(inp.steer*.5-this.steer)*Math.min(1,dt*6);
  // amostra do solo sob cada roda
  for(let i=0;i<6;i++){const a=AX[i>>1],s=i&1?-1:1;
   const wx=this.x+fx*a+sx*s,wz=this.z+fz*a+sz*s;this.wp[i][0]=wx;this.wp[i][1]=wz;
   this.cy[i]=t.heightAt(wx,wz);this.cls[i]=t.mudAt(wx,wz);this.dep[i]=t.depthAt(wx,wz);}
  // reverso/freio a partir do pedal único S
  let th=Math.max(0,inp.throttle),br=inp.brake||0;
  if(inp.throttle<0){if(this.v>.5)br=Math.max(br,-inp.throttle);else{this.gear=-1;th=-inp.throttle;}}
  else if(this.gear<0&&inp.throttle>0&&this.v>-.5)this.gear=1;
  if(inp.reverse&&this.v<.5){this.gear=-1;th=Math.max(th,inp.reverseAmt??1);}
  const ratio=GEARS[Math.abs(this.gear)-1];
  // câmbio automático por rpm calculada da velocidade
  const rpmV=Math.abs(this.v)/R*ratio*FD*30/Math.PI;this.shiftT-=dt;
  if(this.gear>0&&this.shiftT<=0&&!inp.manual){
   if(rpmV>2100&&this.gear<6){this.gear++;this.shiftT=.5;}else if(rpmV<1000&&this.gear>1){this.gear--;this.shiftT=.5;}}
  const drv=this.drive?[1,2]:[2];let nd=drv.length*2;
  const load=mass_load(m);
  const mu=i=>MUD[this.cls[i]].grip*this.wet;
  // torque
  const wavg=[...drv].reduce((s,a)=>s+Math.abs(this.spin[a*2])+Math.abs(this.spin[a*2+1]),0)/nd;
  this.rpm=Math.max(800,Math.min(2300,Math.max(rpmV,wavg*ratio*FD*30/Math.PI)));
  const c=Math.max(.35,1-((this.rpm-1400)/1200)**2*.6);
  const lim=this.rpm>=2290?0:1;
  const Fd=this.engineOn?1900*c*ratio*FD*.9/R*th*lim:0;
  const share=Fd/nd;let Fx=0;this.slip.fill(0);
  for(const a of drv){const L=a*2,Rr=a*2+1,cl=mu(L)*load,cr=mu(Rr)*load;
   if(this.diffLock){const cap=cl+cr,q=share*2/cap,f=Math.min(share*2,cap*(q>1?.85:1));Fx+=f;
    if(q>1){this.slip[L]=this.slip[Rr]=Math.min(1,q-1);}}
   else{const cm=Math.min(cl,cr),f=Math.min(share,cm*(share>cm?.85:1));Fx+=f*2;
    if(share>cm){const sl=Math.min(1,share/cm-1);if(cl<=cm*1.05)this.slip[L]=sl;if(cr<=cm*1.05)this.slip[Rr]=sl;}}}
  // resistência: rolagem + lama + aerodinâmica + freios
  let res=0;const spd=Math.abs(this.v);
  for(let i=0;i<6;i++){const M=MUD[this.cls[i]],d=Math.max(this.dep[i],M.depth*.5);res+=load*(.02+M.drag*d*.35);}
  res+=.5*1.2*6*3.2*spd*spd;
  const Fb=Math.min(1,br+(inp.hand?.4:0))*mass_w(m)*.6;
  const dir=this.gear<0?-1:1,F=dir*Fx,tot=res+Fb,s0=Math.sign(this.v);
  if(spd<.05){if(Math.abs(F)<=tot)this.v=0;else this.v+=(F-Math.sign(F)*tot)/m*dt;}
  else{this.v+=(F-s0*tot)/m*dt;if(Math.sign(this.v)!==s0&&Math.abs(F)<tot)this.v=0;}
  // direção: perde esterço com baixa aderência dianteira e velocidade
  const fg=Math.max(.2,(mu(0)+mu(1))/2),sa=this.steer/(1+spd*.08);
  this.yaw-=this.v/WB*Math.tan(sa)*(.4+.6*fg)*dt;
  this.x=Math.max(-98,Math.min(98,this.x+Math.sin(this.yaw)*this.v*dt));
  this.z=Math.max(-98,Math.min(98,this.z+Math.cos(this.yaw)*this.v*dt));
  // rodas giram (patinam) e afundam o terreno
  for(let i=0;i<6;i++){this.spin[i]=this.v/R*(1+this.slip[i]*2.5)+(this.slip[i]>0?3*this.slip[i]*dir:0);
   const M=MUD[this.cls[i]];if(M.depth>0){const act=Math.abs(this.v)*.3+this.slip[i]*2+.1;
    t.deform(this.wp[i][0],this.wp[i][1],.7,dt*act*M.depth*.5,M.depth*(.7+1.5*this.slip[i]));}}
  // atitude do chassi pela altura das rodas
  const q=i=>this.cy[i],fr=(q(0)+q(1))/2,rr=(q(2)+q(3)+q(4)+q(5))/4;
  this.pitch=Math.atan2(fr-rr,WB-.0);
  this.roll=Math.atan2((q(0)+q(2)+q(4)-q(1)-q(3)-q(5))/3,2);
  const ty=(fr+rr)/2+R;this.y+=(ty-this.y)*Math.min(1,dt*10);
  this.stuck=th>.5&&spd<.3&&(this.stuckT+=dt)>2;if(!(th>.5&&spd<.3))this.stuckT=0;
 }
}
const mass_load=m=>m*G/6,mass_w=m=>m*G;
