// A second, independent ruleset. The classic ranking never receives physics scores.
class BalanceStack {
  constructor(canvas, ink, emit) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.ink = ink;
    this.emit = emit;
    // The first two are the fixed base and opening box. The rest are fair game,
    // including two compound (non-rectangular) shapes unlocked by play.
    this.shapes = [
      {w:108,h:34},{w:66,h:50},{w:86,h:36},{w:47,h:67},
      {w:98,h:28},{w:54,h:45},{w:88,h:29},
      {w:76,h:58,form:'T'},{w:70,h:62,form:'L'}
    ];
    this.materials = [
      {label:'松木 · 抓地稳',color:3,friction:.97,density:.0012},
      {label:'冰晶 · 易打滑',color:5,friction:.045,density:.00092},
      {label:'铸铁 · 重心沉',color:4,friction:.75,density:.0029},
      {label:'铃铛 · 落稳叮当',color:1,friction:.64,density:.0016,bell:true}
    ];
    this.bellSequence=[0,0,2,0,3,2,0,1];
    // Season dial: warm is the exact original curve, cold stacks extra pressure.
    // Keeping warm at 1.0 means the default balance is untouched.
    this.seasons = {
      warm: {amp:1, gust:1, deadline:0, snowEvery:4, windEvery:0, tremor:0},
      cold: {amp:1.3, gust:1, deadline:-1, snowEvery:3, windEvery:9, tremor:.9}
    };
    this.season = 'warm';
    this.boon = null;
    this.quiet = matchMedia('(prefers-reduced-motion: reduce)');
  }
  setSeason(value) { this.season = this.seasons[value] ? value : 'warm'; }
  setBoon(value) { this.boon = value === 'nice' || value === 'naughty' ? value : null; }
  cfg() { return this.seasons[this.season]; }
  start() {
    const {Engine, Bodies, Composite} = Matter;
    this.engine = Engine.create({positionIterations:12, velocityIterations:10});
    this.floor = Bodies.rectangle(0,19,148,38,{isStatic:true,friction:1});
    Composite.add(this.engine.world,this.floor);
    this.items = [];
    this.phase = 'aim';
    this.height = this.level = this.camera = this.time = this.rest = this.remainder = this.axis = 0;
    this.clock = this.record = this.drift = this.amp = 0;
    this.melts = this.boon === 'nice' ? 3 : 2;
    this.steady = this.boon === 'nice' ? 2.4 : 0;
    this.windTimer = this.windPush = 0;
    this.windDir = 1;
    this.verdict = null;
    this.snow = 0;
    this.snowFall = 0;
    this.particles = [];
    this.x = 0;
    this.next = 0;
    this.list = [
      {key:'tower', label:'落稳 5 盒', done:false},
      {key:'melt', label:'用 1 次消融', done:false},
      {key:'shape', label:'放稳 1 个异形', done:false}
    ];
    this.listRewarded = false;
    this.newGift();
    // A naughty verdict is a harmless joke: the opening gift is a bell.
    if (this.boon === 'naughty') {
      this.aim.material = this.materials[3];
      this.aim.color = this.materials[3].color;
    }
    this.captureStanding();
    this.paint();
  }
  forecast() {
    const i=this.level%8;
    const direction = Math.floor(this.level/8)%2 ? -1 : 1;
    // Gusts now pulse on a 2.4s beat (0.8s blow / 1.6s lull) instead of a
    // constant shove. The gust value is the peak force; windAt() gates it.
    const gust = i===4 ? .00015*direction : i===5 ? -.00009*direction : 0;
    const arrow = gust>0 ? '风向右 →' : '← 风向左';
    const label = ['雪夜 · 风平浪静','底座即将移动','底座缓移','风暴将至 · 看风停再放',
      '暴雪 · 间歇阵风 '+arrow,'雷暴 · 间歇阵风 '+arrow,
      '风停了 · 放稳再走','极光 · 安全窗口'][i];
    return {label, gust, gustDir:Math.sign(gust), scary:i>=3&&i<=5, lightning:i===5, calm:i>=6};
  }
  // 0..1 envelope of the 2.4s gust cycle: blow .8s, rest 1.6s. Read by both
  // the physics force and the HUD meter, so what you see is what pushes.
  windAt() {
    if (!this.weather || !this.weather.gust) return 0;
    if (this.steady > 0) return 0; // a melt/verdict window grants full immunity
    const p = this.clock % 2.4;
    return p < .8 ? 1 : 0;
  }
  // Seconds until the next phase flip, for the readable countdown strip.
  windWait() {
    const p = this.clock % 2.4;
    return p < .8 ? .8 - p : 2.4 - p;
  }
  newGift() {
    this.phase = 'aim';
    const i = this.next;
    this.next = this.level === 0 ? 1 : (2 + Math.floor(Math.random() * (this.shapes.length - 2)));
    const shape = this.shapes[i], nextShape = this.shapes[this.next];
    const {w,h} = shape, {w:nw,h:nh} = nextShape;
    const matAt=level=>this.materials[this.bellSequence[level%this.bellSequence.length]];
    const material=matAt(this.level), nextMat=matAt(this.level+1);
    this.aim = {w,h,turn:false,color:material.color,material,form:shape.form||'rect'};
    this.preview = {w:nw,h:nh,turn:false,color:nextMat.color,material:nextMat,form:nextShape.form||'rect'};
    this.weather=this.forecast();
    this.beat=1;
    this.strike=this.weather.lightning ? .75 : Infinity;
    this.deadline=this.weather.gust ? Math.max(5,(this.weather.lightning ? 6 : 8)+this.cfg().deadline) : 0;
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
  // Segments are local rectangles [dx,dy,w,h] around the gift centre, before rotation.
  geometry(item) {
    const {w,h,form} = item;
    if (form === 'T') {
      const bar = Math.max(9, Math.round(h*.36)), stem = Math.max(10, Math.round(w*.36));
      return [[0,-(h-bar)/2,w,bar],[0,bar/2,stem,h-bar]];
    }
    if (form === 'L') {
      const leg = Math.max(10, Math.round(w*.38)), arm = Math.max(9, Math.round(h*.38));
      return [[-(w-leg)/2,0,leg,h],[(w-leg)/2,-(h-arm)/2,w-leg,arm]];
    }
    return [[0,0,w,h]];
  }
  // World-space rectangle specs for a gift at (cx,cy), honouring the 90° turn flag.
  placedSegs(item,cx,cy) {
    const turn = !!item.turn;
    return this.geometry(item).map(([dx,dy,w,h]) =>
      turn ? {x:cx-dy,y:cy+dx,w:h,h:w} : {x:cx+dx,y:cy+dy,w,h});
  }
  scale() {
    return Math.min(this.ink.W/320, this.ink.H/470);
  }
  // Snow piles up every 4 levels; only NEW boxes get slicker, so a tower
  // already standing never changes grip under the player. Floor at .34 avoids
  // boxes that can never rest. Storms skip a level to keep them meaningful.
  snowScale() {
    return Math.max(.34, 1 - this.snow * .13);
  }
  // A readable 0..100 lean index: centre of mass drift, spin and floor sway.
  // Pure HUD readout, never fed back into physics.
  wobble() {
    const bodies=this.items.map(i=>i.body);
    if (!bodies.length) return 0;
    const mean=f=>bodies.reduce((s,b)=>s+f(b),0)/bodies.length;
    const lean=mean(b=>Math.abs(b.position.x-this.floor.position.x))/70;
    const spin=mean(b=>Math.min(1,b.angularSpeed/.05));
    const sway=Math.abs(this.drift)/19;
    return Math.round(Math.min(100,Math.max(0,(lean*.62+spin*.24+sway*.14)*100)));
  }
  markList(key) {
    const entry=this.list?.find(t=>t.key===key && !t.done);
    if (!entry) return;
    entry.done=true;
    this.emit('list');
    if (!this.listRewarded && this.list.every(t=>t.done)) {
      this.listRewarded=true;
      this.melts++;
      this.steady=2.4;
      this.emit('listDone');
    }
  }
  // Story-grade the wreck. Nice falls get a real boon; naughty falls only get
  // a comic first-gift swap, so a loss never makes the next run harder.
  gradeFall() {
    const bodies=this.items.map(i=>i.body);
    const lean=bodies.length ? bodies.reduce((s,b)=>s+Math.abs(b.position.x-this.floor.position.x),0)/bodies.length : 0;
    const tumbled=bodies.filter(b=>b.position.y>48||Math.abs(b.position.x)>195).length;
    return lean<30&&tumbled<=1
      ? {tone:'nice', label:'乖巧名单 · 倒得整整齐齐', gift:'下局多 1 次消融 + 开局免震'}
      : {tone:'naughty', label:'淘气名单 · 哗啦一片', gift:'下局第一盒是铃铛'};
  }
  move(x) {
    if(this.phase !== 'aim') return;
    const bound = 158 - this.dimensions()[0]/2;
    this.x = Math.max(-bound,Math.min(bound,x));
  }
  aimAt(clientX) {
    const r = this.canvas.getBoundingClientRect();
    if (r.width) this.move((clientX-r.left-r.width/2)*this.ink.W/r.width/this.scale());
  }
  drop() {
    if(this.phase !== 'aim') return;
    const [w,h] = this.dimensions();
    const cy = this.dropY()-h/2;
    const grip = this.aim.material.friction * this.snowScale();
    const opts = {
      friction:grip,frictionStatic:Math.max(.4,1.3*this.snowScale()),
      density:this.aim.material.density,restitution:.035,frictionAir:.011
    };
    // Rectangles stay a single body; L/T gifts are compound rigid bodies.
    // Compound parts are positioned in world space around the aim point.
    const specs = this.geometry(this.aim);
    const parts = specs.map(([dx,dy,pw,ph]) => {
      const [ox,oy] = this.aim.turn ? [-dy,dx] : [dx,dy];
      return Matter.Bodies.rectangle(this.x+ox,cy+oy,
        this.aim.turn?ph:pw,this.aim.turn?pw:ph,opts);
    });
    const body = parts.length>1 ? Matter.Body.create({parts,...opts}) : parts[0];
    Matter.Composite.add(this.engine.world,body);
    this.items.push({...this.aim,body});
    this.phase = 'fall';
    this.time = this.rest = 0;
    this.axis = 0;
    this.emit('drop');
    if (this.aim.material.bell) this.emit('bell');
  }
  dropY() { return -this.height-66; }
  melt() {
    // Spend one of two charges to lift the topmost settled box off the stack,
    // relieving an unsafe lean. Level and record never decrease, so this is a
    // rescue valve rather than a score exploit.
    if (this.phase !== 'aim' || this.melts <= 0 || this.items.length < 2) return false;
    const top = this.items.pop();
    Matter.Composite.remove(this.engine.world, top.body);
    this.melts--;
    this.steady = 2.4;
    this.height = Math.max(...this.items.flatMap(i=>i.body.vertices.map(v=>-v.y)));
    this.captureStanding();
    if (!this.quiet.matches) {
      for (let i=0;i<18;i++) this.particles.push({
        x:top.body.position.x, y:top.body.position.y, vx:(Math.random()-.5)*150,
        vy:-Math.random()*70, life:.34+Math.random()*.26
      });
    }
    this.markList('melt');
    this.emit('melt');
    this.paint();
    return true;
  }
  advance(dt) {
    const cfg=this.cfg();
    if (this.phase === 'aim') this.move(this.x+this.axis*dt*148);
    this.camera += (this.height-this.camera)*Math.min(1,dt*10);
    this.time += dt;
    // Cold season gusts on a fixed beat with an alternating, readable side.
    if (cfg.windEvery && this.level>=2 && (this.windTimer+=dt)>=cfg.windEvery) {
      this.windTimer=0;
      this.windDir=-this.windDir;
      this.windPush=.7;
      this.emit('coldWind', this.windDir);
    }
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
      if (this.steady>0) this.steady=Math.max(0,this.steady-step);
      if (this.snowFall>0) this.snowFall=Math.max(0,this.snowFall-step);
      // A windy round halves the floor sway: one hazard at a time, so the
      // player can read the gust instead of fighting two random sources.
      const swayCut=this.weather.gust?.6:1;
      const target=this.level<2||this.weather.calm||this.steady>0?0:Math.min(19,7+this.level*.9)*cfg.amp*swayCut;
      this.amp+=(target-this.amp)*step*1.5;
      this.drift=this.amp*Math.sin(this.clock*1.04);
      const tremor=cfg.tremor&&this.level>=2?cfg.tremor*Math.sin(this.clock*17):0;
      Matter.Body.setPosition(this.floor,{x:this.drift+tremor,y:19},true);
      // Pulsed gust: only during the blow slice of the beat. HUD reads windAt()
      // so the lit phase is exactly the phase that applies force.
      if(this.phase==='fall' && this.windAt()) {
        const b=this.items.at(-1).body;
        Matter.Body.applyForce(b,b.position,{x:this.weather.gust*cfg.gust*b.mass,y:0});
      }
      if (this.windPush>0 && this.steady<=0) {
        this.windPush=Math.max(0,this.windPush-step);
        if (this.phase==='fall') {
          const b=this.items.at(-1).body;
          Matter.Body.applyForce(b,b.position,{x:this.windDir*.0001*b.mass,y:0});
        }
      }
      Matter.Engine.update(this.engine,step*1000);
    }
    const bodies = this.items.map(item=>item.body);
    const slipped = bodies.some(b=>b.position.y > 48 || Math.abs(b.position.x)>195);
    if (this.phase === 'lost') {
      if (this.time > .65) { this.phase='over'; this.emit('end'); }
    } else if (slipped || (this.phase === 'fall' && this.time > 7)) {
      this.reason=slipped?'礼盒滑出了底座！':'礼物塔没能站稳';
      this.verdict=this.gradeFall();
      this.time=0;
      this.phase='lost';
      this.emit('miss');
      // Every bell on the tower rings out when the stack gives way.
      if (this.items.some(i=>i.material.bell)) this.emit('bellCrash');
    } else if (this.phase === 'fall') {
      const stable = bodies.every(b => Math.abs(b.velocity.y)<.25 && Math.abs(b.velocity.x)<.62 && b.angularSpeed < .012);
      this.rest = stable ? this.rest+dt : 0;
      if (this.rest > .21) {
        this.height = Math.max(...bodies.flatMap(b=>b.vertices.map(v=>-v.y)));
        this.record = Math.max(this.record, Math.round(this.height));
        this.level++;
        const prevSnow=this.snow;
        this.snow=Math.min(5,Math.floor(this.level/cfg.snowEvery));
        if (this.snow>prevSnow) this.snowFall=1.1;
        if (this.level>=5) this.markList('tower');
        const form=this.items.at(-1).form;
        if (form && form!=='rect') this.markList('shape');
        const last = bodies.at(-1);
        const quality = this.landingQuality(last, bodies.at(-2) || this.floor);
        this.captureStanding();
        if (!this.quiet.matches) {
          for (let i=0;i<16;i++) this.particles.push({
            x:last.position.x, y:last.position.y, vx:(Math.random()-.5)*170,
            vy:-Math.random()*98, life:.32+Math.random()*.27
          });
        }
        this.newGift();
        this.emit('stack', quality);
      }
    }
    this.particles = this.particles.filter(p=>(p.life-=dt)>0);
    for (const p of this.particles) { p.x+=p.vx*dt; p.y+=(p.vy+=dt*190)*dt; }
    if(this.phase !== 'over') this.paint();
  }
  landingQuality(box, support) {
    const a = box.bounds, b = support.bounds;
    const width = Math.min(a.max.x - a.min.x, b.max.x - b.min.x);
    const overlap = Math.max(0, Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x));
    const alignment = 1 - Math.abs(box.position.x - support.position.x) / (width * 2);
    const lean = Math.abs(Math.sin(box.angle));
    return Math.max(0, Math.min(overlap / width, alignment) - lean * .4);
  }
  captureStanding() {
    this.standing = this.items.map(item => {
      const {angle, position, bounds, parts} = item.body;
      return {...item, body: {
        angle, position: {...position}, bounds: {min: {...bounds.min}, max: {...bounds.max}},
        parts: parts.length > 1 ? [null, ...parts.slice(1).map(part => ({
          vertices: part.vertices.map(({x, y}) => ({x, y}))
        }))] : []
      }};
    });
    this.standingBase = this.drift;
  }
  reviewScene() {
    const baseX = this.standingBase;
    let left = baseX - 74, right = baseX + 74, top = 0, topX = baseX;
    for (const {body} of this.standing) {
      left = Math.min(left, body.bounds.min.x);
      right = Math.max(right, body.bounds.max.x);
      if (body.bounds.min.y < top) {
        top = body.bounds.min.y;
        topX = body.position.x;
      }
    }
    return {left, right, top, bottom: 50, topX, baseX, scale: () => this.scale(), draw: (_, visibleBottom) => {
      const g = this.g;
      if (visibleBottom > 0) {
        g.save();
        g.translate(baseX, 0);
        g.scale(148/84, 1.25);
        this.ink.platform(0, 0, visibleBottom / 1.25);
        g.restore();
      }
      for (const item of this.standing) {
        const b = item.body;
        this.wrapper(g, item, b.position.x, b.position.y, b.angle);
      }
    }};
  }
  wrapper(g,item,x,y,angle) {
    // For a live compound body the physics owns placement, so draw each part
    // from its real vertices. Otherwise (aim/preview) draw local segments.
    if (item.body && item.body.parts.length > 1) {
      for (const part of item.body.parts.slice(1)) this.wrapPart(g,part,item);
      return;
    }
    g.save();
    g.translate(x,y);
    g.rotate(angle+(item.turn ? Math.PI/2 : 0));
    for (const [dx,dy,w,h] of this.geometry(item)) {
      g.save();
      g.translate(dx,dy);
      g.scale(1,h/19);
      this.decorate(g,w,item);
      g.restore();
    }
    g.restore();
  }
  wrapPart(g,part,item) {
    const v = part.vertices;
    const angle=Math.atan2(v[1].y-v[0].y,v[1].x-v[0].x);
    const w=Math.hypot(v[1].x-v[0].x,v[1].y-v[0].y);
    const h=Math.hypot(v[2].x-v[1].x,v[2].y-v[1].y);
    const cx=(v[0].x+v[2].x)/2, cy=(v[0].y+v[2].y)/2;
    g.save();
    g.translate(cx,cy);
    g.rotate(angle);
    g.scale(1,h/19);
    this.decorate(g,w,item);
    g.restore();
  }
  decorate(g,w,item) {
    this.ink.box(0,9.5,w,item.color,false);
    const left=-w/2;
    if (item.material===this.materials[1]) {
      g.fillStyle='#cef6ff75';
      for (const offset of [0,6,w-25]) {
        for(let k=0;k<12;k++) g.fillRect(left+offset+3+k,7-k,3,1);
      }
    } else if(item.material===this.materials[2]){
      g.fillStyle='#10133559';g.fillRect(left,-9,w,18);
      for (const x of [left+5,-left-8]) for(const y of [-6,4]){
        g.fillStyle='#22234b';g.fillRect(x,y,4,3);
        g.fillStyle='#e2e7ff';g.fillRect(x,y,3,2);
      }
    } else if(item.material.bell){
      // A tiny golden bell with a clapper on each bell-gift segment.
      g.fillStyle='#fff0a8';g.fillRect(-4,-7,8,7);
      g.fillStyle='#ffc93c';g.fillRect(-5,-4,10,5);g.fillRect(-3,-8,6,2);
      g.fillStyle='#a8651a';g.fillRect(-1,1,2,3);g.fillRect(-4,3,8,2);
    } else {
      g.fillStyle='#9c471976';
      for(let k=0;k<4;k++) g.fillRect(left+4+k%2*8,-3+k*3,w*.22,1);
    }
    if (this.snow>0) {
      // Snow caps each settled segment; aim/preview are drawn without a body.
      g.fillStyle='#ffffffe0';
      const cap=Math.min(4,1+this.snow);
      g.fillRect(left,-9.5,w,cap);
      g.fillRect(left+3,-9.5-cap,Math.max(2,w*.18),1);
    }
  }
  paint() {
    const g=this.g, W=this.ink.W,H=this.ink.H, s=this.scale();
    const bottom = Math.max(.83*H, .685*H+this.camera*s);
    this.ink.beginFrame();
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
