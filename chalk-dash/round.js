// All positions are in lane units. The centre of the head can reach ±1.
export const radius=.51;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const duckTime=.88;
export const cooldown=1.14;

export function newRound(){
  return {time:0,shots:0,score:0,hearts:3,grazes:0,chain:0,shield:0,
    x:0,target:0,duck:0,dip:0,shake:0,slow:0,flash:0,
    wait:.82,shot:null,turn:0,ended:false};
}
export function evade(r){
  if(r.dip<=0&&!r.ended) r.dip=cooldown;
}

export function safeAtImpact(r,s){
  const left=s.wind+s.flight-s.age;
  const willDuck=r.dip>0 && cooldown-r.dip+left<duckTime-.15*.68;
  return willDuck||!s.sweep&&s.targets.every(x=>Math.abs(x-r.x)>=radius);
}

// A wave starts with a predictable tell. Subsequent throws shorten the wind-up,
// then introduce low sweeps, pairs with a safe side, and short rapid-fire runs.
function aim(r){
  const n=r.shots, phase=n%8, difficulty=clamp(n/36);
  const sweep=phase===3||phase===7&&n>=15;
  const pair=!sweep && (phase===5||phase===1&&n>10||phase===7);
  const rapid=n>=8&&(phase===2||phase===6);
  const wind=(n<2?.85:rapid?.32:.56)-difficulty*.125;
  const flight=(n<2?.84:rapid?.54:.69)-difficulty*.175;
  const targets=[r.x];
  if(pair) targets.push(clamp(r.x+(r.x>0?-1.04:1.04),-1,1));
  const dir=pair?(targets[0]+targets[1]>=0?-1:1):r.x>0?-1:1;
  return {wind,flight,sweep,pair,rapid,targets,dir,age:0,thrown:false,hit:false,atRisk:false};
}
function impact(r,s,event){
  s.hit=true;
  const gap=Math.min(...s.targets.map(x=>Math.abs(x-r.x)));
  const crouched=r.duck>.68;
  const hurt=s.sweep?!crouched:gap<radius&&!crouched;
  if(hurt){
    r.chain=0;r.shake=.85;
    if(r.shield===3){
      r.shield=0;event('block');return;
    }
    r.hearts--;r.flash=1;event('hit');
    if(!r.hearts)r.ended=true;
    return;
  }
  r.chain++;
  const graze=s.atRisk||(!s.sweep&&!crouched&&gap<radius+.19);
  r.score+=graze?30:10;
  if(graze){
    r.grazes++;
    r.slow=.18;
    if(r.shield<3)r.shield++;
  }
  event(graze?'graze':'pass');
}
export function advance(r,dt,event){
  r.slow=Math.max(0,r.slow-dt);
  r.flash=Math.max(0,r.flash-dt*2.8);
  r.shake=Math.max(0,r.shake-dt*3.5);
  if(r.ended)return;
  if(r.slow)dt*=.42;
  r.time+=dt;
  r.turn=clamp(r.time/.51);
  r.dip=Math.max(0,r.dip-dt);
  const dipTime=cooldown-r.dip;
  r.duck=r.dip?clamp(Math.min(dipTime/.105,(duckTime-dipTime)/.15)):0;
  // A double throw may require crossing both danger zones in one last-second dash.
  const stride=dt*(r.shot?.pair?10.2:7.2);
  r.x+=clamp(r.target-r.x,-stride,stride);
  if(!r.shot){
    r.wait-=dt;
    if(r.wait<=0){r.shot=aim(r);event('aim')}
    return;
  }
  const s=r.shot;
  s.age+=dt;
  const left=s.wind+s.flight-s.age;
  if(!s.thrown&&s.age>=s.wind){s.thrown=true;event('launch')}
  if(left>0&&left<=.205&&!s.checked){
    s.checked=true;
    s.atRisk=r.duck<.68&&(s.sweep||s.targets.some(x=>Math.abs(x-r.x)<radius));
  }
  if(left<=0&&!s.hit)impact(r,s,event);
  if(left<-.185){
    r.shots++;r.shot=null;
    r.wait=r.shots%8===0?.72:r.shots>6?.04:.24;
    if(r.shots%8===0)event('wave');
  }
}
