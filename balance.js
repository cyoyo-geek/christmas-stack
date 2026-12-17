// A second, independent ruleset. The classic ranking never receives physics scores.
class BalanceStack {
  constructor(canvas, ink, emit) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.ink = ink;
    this.emit = emit;
    this.shapes = [[108,34],[66,50],[86,36],[47,67],[98,28],[54,45],[88,29]];
    this.materials = [
      {label:'松木 · 抓地稳',color:3,friction:.97,density:.0012},
      {label:'冰晶 · 易打滑',color:5,friction:.045,density:.00092},
      {label:'铸铁 · 重心沉',color:4,friction:.75,density:.0029}
    ];
    this.quiet = matchMedia('(prefers-reduced-motion: reduce)');
  }
  start() {
    const {Engine, Bodies, Composite} = Matter;
    this.engine = Engine.create({positionIterations:12, velocityIterations:10});
    this.floor = Bodies.rectangle(0,19,148,38,{isStatic:true,friction:1});
    Composite.add(this.engine.world,this.floor);
    this.items = [];
    this.phase = 'aim';
    this.height = this.level = this.camera = this.time = this.rest = this.remainder = this.axis = 0;
    this.clock = this.record = this.drift = this.amp = 0;
    this.particles = [];
    this.x = 0;
    this.next = 0;
    this.newGift();
    this.paint();
  }
  forecast() {
    const i=this.level%8;
    const direction = Math.floor(this.level/8)%2 ? -1 : 1;
    const gust = i===4 ? .00021*direction : i===5 ? -.00013*direction : 0;
    const label = ['雪夜 · 风平浪静','底座即将移动','底座缓移','风暴将至 · 限时落盒',
      '暴雪 · '+(gust>0?'风向右 →':'← 风向左'),'雷暴 · '+(gust>0?'风向右 →':'← 风向左'),
      '风停了 · 放稳再走','极光 · 安全窗口'][i];
    return {label, gust, scary:i>=3&&i<=5, lightning:i===5, calm:i>=6};
  }
  newGift() {
    this.phase = 'aim';
    const i = this.next;
    this.next = this.level === 0 ? 1 : (2 + Math.floor(Math.random() * (this.shapes.length - 2)));
    const [w,h] = this.shapes[i];
    const [nw,nh] = this.shapes[this.next];
    const matAt=level=>this.materials[[0,0,2,0,1,2,0,1][level%8]];
    const material=matAt(this.level), nextMat=matAt(this.level+1);
    this.aim = {w,h,turn:false,color:material.color,material};
    this.preview = {w:nw,h:nh,color:nextMat.color,material:nextMat};
    this.weather=this.forecast();
    this.beat=1;
    this.strike=this.weather.lightning ? .75 : Infinity;
    this.deadline=this.weather.gust ? (this.weather.lightning ? 6 : 8) : 0;
    this.remaining=this.deadline;
    this.move(this.x);
  }
  rotate() {
    if (this.phase !== 'aim') return;
    this.aim.turn = !this.aim.turn;
    this.move(this.x);
    this.emit('turn');
    this.paint();
  }
  dimensions() {
    return this.aim.turn ? [this.aim.h,this.aim.w] : [this.aim.w,this.aim.h];
  }
  scale() {
    return Math.min(this.canvas.width/320, this.canvas.height/470);
  }
  move(x) {
    if(this.phase !== 'aim') return;
    const bound = 158 - this.dimensions()[0]/2;
    this.x = Math.max(-bound,Math.min(bound,x));
  }
  aimAt(clientX) {
    const r = this.canvas.getBoundingClientRect();
    this.move((clientX-r.left-r.width/2)*this.canvas.width/r.width/this.scale());
  }
  drop() {
    if(this.phase !== 'aim') return;
    const [w,h] = this.dimensions();
    const body = Matter.Bodies.rectangle(this.x,this.dropY()-h/2,w,h,{
      friction:this.aim.material.friction,density:this.aim.material.density,
      frictionStatic:1.3,restitution:.035,frictionAir:.011
    });
    Matter.Composite.add(this.engine.world,body);
    this.items.push({...this.aim,body});
    this.phase = 'fall';
    this.time = this.rest = 0;
    this.axis = 0;
    this.emit('drop');
  }
  dropY() { return -this.height-66; }
  advance(dt) {
    if (this.phase === 'aim') this.move(this.x+this.axis*dt*148);
    this.camera += (this.height-this.camera)*Math.min(1,dt*10);
    this.time += dt;
    if (this.phase==='aim' && this.deadline) {
      this.remaining=Math.max(0,this.remaining-dt);
      if (this.remaining===0) this.drop();
    }
    if (this.phase==='aim' && this.weather.scary && (this.beat-=dt)<=0) {
      this.emit('heartbeat');
      this.beat=this.remaining && this.remaining<3 ? .58 : this.weather.lightning ? .82 : 1.36;
    }
    if (this.phase==='aim' && (this.strike-=dt)<=0) {
      this.emit('thunder');
      window.skyStrike();
      this.strike=4.2;
    }
    // Keep collision resolution independent of screen refresh rate.
    this.remainder += dt;
    const step = 1/120;
    while(this.remainder >= step) {
      this.remainder -= step;
      this.clock+=step;
      const target=this.level<2||this.weather.calm?0:Math.min(19,7+this.level*.9);
      this.amp+=(target-this.amp)*step*1.5;
      this.drift=this.amp*Math.sin(this.clock*1.04);
      Matter.Body.setPosition(this.floor,{x:this.drift,y:19},true);
      if(this.phase==='fall' && this.weather.gust && this.time<.28) {
        const b=this.items.at(-1).body;
        Matter.Body.applyForce(b,b.position,{x:this.weather.gust*b.mass,y:0});
      }
      Matter.Engine.update(this.engine,step*1000);
    }
    const bodies = this.items.map(item=>item.body);
    const slipped = bodies.some(b=>b.position.y > 48 || Math.abs(b.position.x)>195);
    if (this.phase === 'lost') {
      if (this.time > .65) { this.phase='over'; this.emit('end'); }
    } else if (slipped || (this.phase === 'fall' && this.time > 7)) {
      this.reason=slipped?'礼盒滑出了底座！':'礼物塔没能站稳';
      this.time=0;
      this.phase='lost';
      this.emit('miss');
    } else if (this.phase === 'fall') {
      const stable = bodies.every(b => Math.abs(b.velocity.y)<.25 && Math.abs(b.velocity.x)<.62 && b.angularSpeed < .012);
      this.rest = stable ? this.rest+dt : 0;
      if (this.rest > .21) {
        this.height = Math.max(...bodies.flatMap(b=>b.vertices.map(v=>-v.y)));
        this.record = Math.max(this.record, Math.round(this.height));
        this.level++;
        const last = bodies.at(-1);
        if (!this.quiet.matches) {
          for (let i=0;i<16;i++) this.particles.push({
            x:last.position.x, y:last.position.y, vx:(Math.random()-.5)*170,
            vy:-Math.random()*98, life:.32+Math.random()*.27
          });
        }
        this.newGift();
        this.emit('stack');
      }
    }
    this.particles = this.particles.filter(p=>(p.life-=dt)>0);
    for (const p of this.particles) { p.x+=p.vx*dt; p.y+=(p.vy+=dt*190)*dt; }
    if(this.phase !== 'over') this.paint();
  }
  wrapper(g,item,x,y,angle) {
    g.save();
    g.translate(x,y);
    g.rotate(angle+(item.turn ? Math.PI/2 : 0));
    g.scale(1,item.h/19);
    this.ink.box(0,9.5,item.w,item.color,false);
    const left=-item.w/2;
    if (item.material===this.materials[1]) {
      g.fillStyle='#cef6ff75';
      for (const offset of [0,6,item.w-25]) {
        for(let k=0;k<12;k++) g.fillRect(left+offset+3+k,7-k,3,1);
      }
    } else if(item.material===this.materials[2]){
      g.fillStyle='#10133559';g.fillRect(left,-9,item.w,18);
      for (const x of [left+5,-left-8]) for(const y of [-6,4]){
        g.fillStyle='#22234b';g.fillRect(x,y,4,3);
        g.fillStyle='#e2e7ff';g.fillRect(x,y,3,2);
      }
    } else {
      g.fillStyle='#9c471976';
      for(let k=0;k<4;k++) g.fillRect(left+4+k%2*8,-3+k*3,item.w*.22,1);
    }
    g.restore();
  }
  paint() {
    const g=this.g, W=this.canvas.width,H=this.canvas.height, s=this.scale();
    const bottom = Math.max(.83*H, .685*H+this.camera*s);
    g.clearRect(0,0,W,H);
    if(this.phase==='aim' && this.deadline) this.shadow(W,H);
    g.save();
    g.translate(W/2,bottom);
    g.scale(s,s);
    g.save();
    g.translate(this.drift,0);
    g.scale(148/84,1.25);
    this.ink.platform(0,0);
    g.restore();
    for (const item of this.items) {
      const b=item.body;
      if(b.position.y < -(bottom-H)/s+60) this.wrapper(g,item,b.position.x,b.position.y,b.angle);
    }
    if (this.phase==='aim') {
      const [w,h]=this.dimensions();
      const y=this.dropY();
      g.strokeStyle='#ffefacaa'; g.lineWidth=1.4;
      g.setLineDash([3,5]);
      g.beginPath();
      for (const dx of [-w/2,w/2]) {
        g.moveTo(this.x+dx,y);
        g.lineTo(this.x+dx,y+66);
      }
      g.stroke();g.setLineDash([]);
      this.wrapper(g,this.aim,this.x,y-h/2,0);
      // Snow crane and a striped sling above the present.
      const top=y-h;
      g.fillStyle='#ffdfa0';g.fillRect(this.x-1.5,top-20,3,14);
      for (let j=0;j<3;j++) { g.fillStyle='#fb4751';g.fillRect(this.x-1.5,top-19+j*5,3,2); }
      g.fillStyle='#151336';g.fillRect(this.x-11,top-8,22,8);
      g.fillStyle='#ffad2d';g.fillRect(this.x-9,top-6,18,4);
    }
    for(const p of this.particles) this.ink.spark(p.x,p.y,'#ffec7b');
    g.restore();
    const preview=document.getElementById('nextGift');
    if(preview && this.lastPreview!==this.preview) {
      this.lastPreview=this.preview;
      const p=preview.getContext('2d');
      p.clearRect(0,0,120,76);
      const old=this.ink.g;
      try {
        this.ink.g=p;
        this.wrapper(p,this.preview,60,38,0);
      } finally { this.ink.g=old; }
    }
  }
  shadow(w,h) {
    const g=this.g, progress=1-this.remaining/this.deadline;
    const u=Math.min(w/215,h/278);
    g.save();
    g.translate(Math.round(w*.19),Math.round(h*(.56-(this.quiet.matches?0:.19*progress))));
    g.scale(u,u);
    g.globalAlpha=.32+.64*progress;
    g.fillStyle='#080c24';
    // A watchful stag leans out of the trees as the storm timer runs down.
    for (const side of [-1,1]) {
      g.save();g.scale(side,1);
      g.beginPath();g.moveTo(0,-17);g.lineTo(11,-17);g.lineTo(20,-22);g.lineTo(16,-12);
      g.lineTo(10,-9);g.lineTo(8,4);g.lineTo(4,12);g.lineTo(0,12);g.fill();
      g.strokeStyle='#080c24';g.lineWidth=3;
      g.beginPath();g.moveTo(5,-14);g.lineTo(14,-27);g.lineTo(22,-33);g.lineTo(23,-42);
      g.moveTo(13,-27);g.lineTo(12,-38);g.moveTo(20,-32);g.lineTo(27,-34);g.lineTo(30,-39);g.stroke();
      g.fillStyle='#fb4868';g.fillRect(4,-7,6,3);g.fillStyle='#ffe9c8';g.fillRect(5,-6,2,2);
      g.restore();
    }
    g.restore();
  }
}
