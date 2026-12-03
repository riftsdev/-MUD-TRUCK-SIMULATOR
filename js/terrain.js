// Terreno deformável + classes de lama (módulo puro, sem Three.js)
export const MUD=[
 {name:'Terra firme',depth:0,drag:0,grip:1},
 {name:'Lama superficial',depth:.06,drag:.25,grip:.8},
 {name:'Barro molhado',depth:.18,drag:.6,grip:.55},
 {name:'Lama profunda',depth:.38,drag:1.2,grip:.35},
 {name:'Atoleiro extremo',depth:.65,drag:2.4,grip:.2}];
export class Terrain{
 constructor(size=200,res=257){
  this.size=size;this.res=res;this.cell=size/(res-1);
  this.base=new Float32Array(res*res);this.def=new Float32Array(res*res);
  this.mud=new Uint8Array(res*res);this.dirty=new Set();
  this.patches=[[0,-50,9,4],[0,-50,18,3],[0,-50,28,2],[35,25,12,2],[35,25,20,1],[-40,10,10,3],[-40,10,18,2]];
  for(let j=0;j<res;j++)for(let i=0;i<res;i++){
   const x=i*this.cell-size/2,z=j*this.cell-size/2,k=j*res+i;
   this.base[k]=Math.sin(x*.05)*Math.cos(z*.04)*2.2+Math.sin(x*.013+z*.02)*4;
   let c=0;for(const[p,q,r,m]of this.patches)if(m>c&&Math.hypot(x-p,z-q)<r)c=m;
   this.mud[k]=c;}
 }
 ij(x,z){return[(x+this.size/2)/this.cell,(z+this.size/2)/this.cell];}
 near(x,z){let[i,j]=this.ij(x,z);i=Math.max(0,Math.min(this.res-1,Math.round(i)));j=Math.max(0,Math.min(this.res-1,Math.round(j)));return j*this.res+i;}
 heightAt(x,z){
  let[fi,fj]=this.ij(x,z);const n=this.res-1;fi=Math.max(0,Math.min(n-.001,fi));fj=Math.max(0,Math.min(n-.001,fj));
  const i=fi|0,j=fj|0,u=fi-i,v=fj-j,r=this.res,h=k=>this.base[k]+this.def[k];
  const a=j*r+i;return h(a)*(1-u)*(1-v)+h(a+1)*u*(1-v)+h(a+r)*(1-u)*v+h(a+r+1)*u*v;}
 mudAt(x,z){return this.mud[this.near(x,z)];}
 depthAt(x,z){return -this.def[this.near(x,z)];}
 // afunda o solo em torno de (x,z) até maxDepth; nunca "levanta" o que já está mais fundo
 deform(x,z,rad,amt,maxDepth){
  const[ci,cj]=this.ij(x,z),rc=Math.ceil(rad/this.cell),r=this.res;
  for(let j=Math.round(cj)-rc;j<=Math.round(cj)+rc;j++)for(let i=Math.round(ci)-rc;i<=Math.round(ci)+rc;i++){
   if(i<0||j<0||i>=r||j>=r)continue;
   const d=Math.hypot((i-ci)*this.cell,(j-cj)*this.cell);if(d>rad)continue;
   const k=j*r+i,w=1-d/rad;
   if(this.def[k]>-maxDepth){this.def[k]=Math.max(this.def[k]-amt*w,-maxDepth);this.dirty.add(k);}}
 }
}
