import { buildScene } from './scene.js';

const $ = id => document.getElementById(id);
const main = document.querySelector('main');
const key = 'cyoyo.lucky-jars.best';
const names = ['红福罐','招财金罐','青色止罐'];
const waves = ['开门红','赶集旺','满堂彩'];
const settings = {
  easy:{pace:1.2,linger:1.19,goals:[7,10,13]},
  normal:{pace:1,linger:1,goals:[9,13,17]},
  hard:{pace:.79,linger:.79,goals:[12,17,23]}
};
const waveLength = 12;
const duration = waveLength*waves.length;
let best = 0;
try { best=Math.max(0,Number(localStorage.getItem(key))||0); } catch {}
$('best').textContent=best;
let audio, sound=true;
function unlock(){
  if(!sound)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  audio??=new Audio();
  audio.resume().catch(()=>{});
}
function soundHit(notes, strike=false){
  if(!sound||audio?.state!=='running')return;
  notes.forEach((hz,i)=>{
    const t=audio.currentTime+i*.043;
    const oscillator=audio.createOscillator(), gain=audio.createGain();
    oscillator.type=i||!strike?'sine':'triangle';
    oscillator.frequency.setValueAtTime(hz,t);
    if(strike&&!i)oscillator.frequency.exponentialRampToValueAtTime(hz*.48,t+.085);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(i?.055:.089,t+.008);
    gain.gain.exponentialRampToValueAtTime(.001,t+.185);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(t);
    oscillator.stop(t+.19);
  });
}

function boot(){
  const board=buildScene($('world'));
  const cells=board.slots.map((slot,i)=>{
    const button=document.createElement('button');
    button.type='button';
    const mark=document.createElement('span');
    mark.className='mark';
    mark.textContent=i+1;
    mark.setAttribute('aria-hidden','true');
    button.append(mark);
    button.hidden=true;
    $('targets').append(button);
    const cell={slot,button,kind:-1,born:0,expires:0};
    button.addEventListener('pointerdown',event=>{
      if(event.button===0)hit(cell,event.pointerType);
    });
    button.addEventListener('click',event=>{if(!event.detail)hit(cell);});
    return cell;
  });
  function layout(){
    const positions=board.layout();
    cells.forEach(({button},i)=>{
      const p=positions[i];
      Object.assign(button.style,{left:p.x+'px',top:p.y+'px',width:Math.max(44,p.width)+'px',height:Math.max(44,p.height)+'px'});
    });
  }
  new ResizeObserver(layout).observe($('world'));
  layout();

  let state='ready', difficulty=settings.normal;
  let time=0, next=0, wave=0, waveCount=0, cleared=0, bonusGiven=false;
  let hits=0, score=0, chain=0, maxChain=0, heat=0, feverEnd=0, lastHit=-9;
  let noticeEnd=0, spawned=0;
  const captions=[];
  function display(cell,kind,preview=false){
    cell.kind=kind;
    cell.button.hidden=preview||kind<0;
    cell.slot.jars.forEach((jar,i)=>{jar.visible=i===kind;});
    if(kind<0)return;
    cell.button.setAttribute('aria-label',names[kind]+'，第 '+(cell.slot.i+1)+' 格');
    cell.slot.jars[kind].scale.setScalar(preview?1:.60);
    cell.born=time;
    const stay=kind===1?1.3:kind===2?2.0:2.22-wave*.24;
    cell.expires=time+stay*difficulty.linger;
  }
  cells.forEach((cell,i)=>display(cell,[0,1,0,2,0,1,0,2,0][i],true));

  function stats(){
    $('score').textContent=score;
    $('time').textContent=Math.max(0,duration-time).toFixed(1);
    $('combo').textContent='连击 '+chain;
    $('heat').value=feverEnd>time?6*(feverEnd-time)/4.2:heat;
    $('heat-label').textContent=feverEnd>time?'双倍':'狂热';
    main.toggleAttribute('data-fever',feverEnd>time);
    $('wave').textContent='第 '+(wave+1)+' / '+waves.length+' 波 · '+waves[wave];
    $('goal').textContent='敲红罐或金罐 '+Math.min(waveCount,difficulty.goals[wave])+' / '+difficulty.goals[wave]+(bonusGiven?' · 达标':'');
    $('progress').max=difficulty.goals[wave];
    $('progress').value=waveCount;
  }
  function message(value, seconds=1.5){
    $('notice').textContent=value;
    noticeEnd=time+seconds;
  }
  function popup(cell,value,bad){
    const label=document.createElement('span');
    label.className='points'+(bad?' bad':'');
    label.textContent=value;
    const p=board.project(cell.slot.center);
    label.style.left=p.x+'px';
    label.style.top=p.y+'px';
    $('fx').append(label);
    captions.push({label,end:time+.71});
  }
  function hit(cell,pointerType){
    if(state!=='playing'||cell.kind<0)return;
    const kind=cell.kind;
    const fever=feverEnd>time;
    board.burst(cell.slot,kind,time*1000,fever);
    display(cell,-1);
    if(kind===2){
      chain=heat=feverEnd=0;
      score=Math.max(0,score-12);
      popup(cell,'−12',true);
      message('青罐碎了 · 连击中断');
      soundHit([188,124],true);
    }else{
      hits++;
      chain++;
      lastHit=time;
      maxChain=Math.max(maxChain,chain);
      const points=((kind===1?25:10)+Math.min(6,chain-1)*2)*(fever?2:1);
      score+=points;
      waveCount++;
      if(!fever){
        heat=Math.min(6,heat+(kind===1?2:1));
        if(heat===6){
          feverEnd=time+4.2;
          heat=0;
          message('满炉狂热 · 4 秒双倍',2.2);
        }
      }
      if(!bonusGiven&&waveCount>=difficulty.goals[wave]){
        bonusGiven=true;
        cleared++;
        score+=30;
        message('本波达标 · 奖励 +30');
      }
      popup(cell,'+'+points+(fever?'  ×2':''),false);
      soundHit([208,540+Math.min(chain,11)*38,kind===1?1210:890],true);
      if(pointerType==='touch'&&kind===1)navigator.vibrate?.(18);
      next=Math.min(next,time+Math.max(.18,(.61-wave*.1)*difficulty.pace));
    }
    stats();
  }
  function spawn(kind){
    const free=cells.filter(cell=>cell.kind<0);
    if(!free.length)return;
    const live=cells.length-free.length;
    if(kind===undefined&&live>=4+wave)return;
    if(kind===undefined){
      spawned++;
      const goldChance=spawned%(wave?7:9)===0;
      const canRisk=live>0&&cells.filter(cell=>cell.kind===2).length<1+wave;
      kind=goldChance?1:canRisk&&Math.random()<.19+wave*.075?2:0;
    }
    display(free[Math.floor(Math.random()*free.length)],kind);
  }
  function menu(title,desc,action,paused=false){
    $('targets').inert=true;
    $('overlay').classList.add('is-modal');
    $('overlay').hidden=false;
    $('title').hidden=$('desc').hidden=false;
    $('title').textContent=title;
    $('desc').textContent=desc;
    $('levels').hidden=paused;
    $('restart').hidden=!paused;
    $('start').textContent=action;
    $('start').focus({preventScroll:true});
  }
  function resume(){
    state='playing';
    $('targets').inert=false;
    $('overlay').hidden=true;
    $('pause').disabled=false;
    $('pause').textContent='暂停';
    $('pause').focus({preventScroll:true});
    unlock();
  }
  function begin(){
    difficulty=settings[document.querySelector('input[name=level]:checked').value];
    time=next=wave=waveCount=cleared=hits=score=chain=maxChain=heat=feverEnd=spawned=0;
    bonusGiven=false;
    lastHit=-9;
    for(const {label} of captions)label.remove();
    captions.length=0;
    cells.forEach(cell=>display(cell,-1));
    board.reset();
    spawn(0);spawn(0);spawn(1);spawn(2);
    next=.73;
    stats();
    resume();
    message('开锣！敲红罐和金罐攒狂热');
  }
  function togglePause(){
    if(state==='paused'){resume();return;}
    if(state!=='playing')return;
    state='paused';
    $('pause').textContent='继续';
    menu('歇一歇','时间、福罐和当前连击已保留。','继续敲',true);
  }
  function finish(){
    state='finished';
    $('pause').disabled=true;
    cells.forEach(cell=>display(cell,-1));
    $('notice').textContent='';
    if(score>best){
      best=score;
      try{localStorage.setItem(key,String(score));}catch{}
      $('best').textContent=best;
    }
    soundHit([440,587,740,880]);
    menu(cleared===3?'满堂彩！':'收槌纳福','得分 '+score+' · 达标 '+cleared+' / 3 波 · 敲中 '+hits+' 罐 · 最长 '+maxChain+' 连击','再敲一局');
  }
  $('start').onclick=()=>state==='paused'?resume():begin();
  $('restart').onclick=begin;
  $('pause').onclick=togglePause;
  $('sound').onclick=()=>{
    sound=!sound;
    $('sound').setAttribute('aria-pressed',String(sound));
    $('sound').textContent=sound?'音效 开':'音效 关';
    if(sound)unlock();
  };
  addEventListener('blur',()=>{if(state==='playing')togglePause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')togglePause();});
  addEventListener('keydown',event=>{
    if(event.repeat)return;
    if(event.code==='Escape')togglePause();
    if(state==='playing'&&/^Digit[1-9]$/.test(event.code))hit(cells[Number(event.code.at(-1))-1]);
  });

  let previous;
  function tick(now){
    const dt=Math.max(0,Math.min(.09,(now-(previous??now))/1000));
    previous=now;
    if(state==='playing'){
      time=Math.min(duration,time+dt);
      const nextWave=Math.min(waves.length-1,Math.floor(time/waveLength));
      if(nextWave!==wave){
        wave=nextWave;
        waveCount=0;
        bonusGiven=false;
        message(waves[wave]+' · 罐子变快了');
        soundHit([320,440,610]);
        spawn(0);spawn(wave===2?1:0);
      }
      if(time>=next){
        spawn();
        next=time+(.78-wave*.16)*difficulty.pace*(feverEnd>time?.67:1);
      }
      for(const cell of cells){
        if(cell.kind<0)continue;
        if(time>=cell.expires){display(cell,-1);continue;}
        const age=time-cell.born;
        const jar=cell.slot.jars[cell.kind];
        const enter=Math.min(1,age/.125);
        const exit=Math.min(1,(cell.expires-time)/.18);
        jar.scale.setScalar((1-.40*(1-enter)**2)*(.7+.3*exit));
        jar.rotation.y=Math.sin(age*5)*.15;
        jar.position.y=Math.sin(age*3.8)*.025;
      }
      if(time-lastHit>2.3&&chain>0)chain=0;
      if(noticeEnd<=time)$('notice').textContent='';
      stats();
      if(time>=duration)finish();
    }else if(state==='ready'){
      for(const cell of cells){
        const jar=cell.slot.jars[cell.kind];
        jar.position.y=.07+Math.sin(now*.003+cell.slot.i)*.045;
        jar.rotation.y=Math.sin(now*.002+cell.slot.i*.6)*.16;
      }
    }
    const fxClock=time+(state==='finished'?Math.min(1,(now-(endFrame??=now))/1000):0);
    if(state!=='finished')endFrame=null;
    while(captions.length&&captions[0].end<=fxClock)captions.shift().label.remove();
    board.frame(fxClock*1000,state==='paused'?0:dt,now);
    requestAnimationFrame(tick);
  }
  let endFrame=null;
  requestAnimationFrame(tick);
}
try{boot();}catch(error){
  $('title').hidden=$('desc').hidden=false;
  $('title').textContent='展台暂不可用';
  $('desc').textContent='敲福罐需要支持 WebGL 2 的浏览器。';
  $('levels').hidden=$('start').hidden=true;
  console.error(error);
}
