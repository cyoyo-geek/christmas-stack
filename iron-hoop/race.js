// World units are metres. Lane changes keep their momentum when the player swerves.
export const spacing=2.24, radius=.79, charge=9;
export const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
export const scoreOf=r=>Math.floor(r.distance)+r.bonus;
export function createRace(random=Math.random){
  const r={distance:0,speed:9.3,spin:0,x:0,y:0,vy:0,vx:0,lane:0,health:3,chain:0,coins:0,
    combo:0,peak:0,bonus:0,boost:0,grace:0,shake:0,tilt:0,next:22,index:0,route:0,
    objects:[],random,ended:false};
  for(const z of [6,10,14])r.objects.push({type:'coin',z,lane:0});
  fill(r);
  return r;
}
function fill(r){
  const add=(type,z,lane)=>r.objects.push({type,z,lane});
  while(r.next<r.distance+100){
    const n=r.index++,old=r.route;
    let lane=n===0?-1:n===1?0:n===2?1:old===0?(r.random()<.5?1:-1):0;
    const jump=n%5===2;
    const double=n>3&&n%3===1;
    if(jump){
      lane=old;
      add('bar',r.next,0);
    }else{
      add('crate',r.next,old);
      if(double)add('crate',r.next,-lane-old);
    }
    for(const dz of [-3.4,0,3.4])add('coin',r.next+dz,lane);
    r.route=lane;
    r.next+=Math.max(16,21-n*.27);
  }
}
export function move(r,dir){
  r.lane=limit(r.lane+dir,-1,1);
}
export function jump(r){
  if(r.y>.001||r.vy>0||r.ended)return false;
  r.vy=7.5;return true;
}
export function step(r,dt,event){
  if(r.ended)return;
  const fast=r.boost>0;
  r.boost=Math.max(r.boost-dt,0);r.grace=Math.max(0,r.grace-dt);r.shake=Math.max(0,r.shake-3*dt);
  const speed=9.3+Math.min(10.8,r.distance/73)+(fast?6.4:0);
  r.speed+=(speed-r.speed)*(1-Math.exp(-4*dt));
  r.vx+=((r.lane*spacing-r.x)*252-r.vx*28)*dt;
  r.x+=r.vx*dt;r.tilt+=(-limit(r.vx*.041,-.51,.51)-r.tilt)*(1-Math.exp(-13*dt));
  r.vy-=20*dt;
  r.y=Math.max(0,r.y+r.vy*dt);if(!r.y)r.vy=0;
  r.distance+=r.speed*dt;r.spin-=r.speed*dt/radius;
  for(const o of r.objects){
    if(o.done)continue;
    const dz=o.z-r.distance,dx=Math.abs(o.lane*spacing-r.x);
    if(o.type==='coin'){
      if(Math.abs(dz)<.68&&(fast||dx<.86)){
        o.done=true;r.coins++;r.combo++;r.peak=Math.max(r.combo,r.peak);
        r.bonus+=fast?30:10;
        if(!fast&&++r.chain>=charge){
          r.boost=3.2;r.chain=0;event('boost');
        }else event('coin');
      }else if(dz<-.68){o.done=true;r.combo=0}
      continue;
    }
    if(dz>.42)continue;
    o.done=true;
    if(fast){
      r.bonus+=50;event('smash');
    }else if(!r.grace&&(o.type==='bar'?r.y<.59:dx<1.04&&r.y<1.53)){
      r.health--;r.chain=0;r.combo=0;r.shake=1;r.speed*=.6;r.grace=1.22;
      event('crash');if(!r.health){r.ended=true;return}
    }else if(!r.grace&&(o.type==='bar'||dx<1.36)){
      r.bonus+=25;event('close');
    }
  }
  while(r.objects.length&&r.objects[0].z<r.distance-7)r.objects.shift();
  fill(r);
}
