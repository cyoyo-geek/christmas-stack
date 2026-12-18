(() => {
  'use strict';
  const canvas = document.getElementById('weather');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const veil = document.createElement('canvas');
  const lights = veil.getContext('2d');
  const random = Math.random;
  const tau = Math.PI * 2;
  const clamp = n => Math.max(0, Math.min(1, n));
  let w, h, stars, snow, meteor, frame;
  let altitude = 0, time = 0, last = 0, nextMeteor = 6, nextVeil = 0;
  let storm = null, strike = -10, nightLights = false, nightLevel = 0;
  const sky = document.getElementById('sky');
  const palettes = [
    ['#04062a','#0e2562','#413b98','#df699e'],
    ['#071136','#183461','#5565a0','#ffc0a3'],
    ['#020f25','#093451','#157772','#75c59e'],
    ['#080720','#22114c','#61387e','#e07496'],
    ['#020319','#111456','#453393','#9e98fb']
  ];
  function palette() {
    if (!altitude && !storm && !nightLights) { sky.style.background=''; return; }
    const stage = altitude<5 ? 0 : altitude<10 ? 1 : altitude<16 ? 2 : altitude<25 ? 3 : 4;
    const colors = nightLights ? ['#01030f','#0a0a2c','#241352','#7a2f7a'] :
      storm?.scary ? ['#070417','#150f32','#3b2354','#a44667'] :
      storm?.calm ? palettes[2] : palettes[stage];
    sky.style.background='linear-gradient('+colors.join(',')+')';
  }
  window.setStorm = value => {
    storm=value;
    strike=-10;
    palette();
    if (reduced.matches) draw(0);
  };
  // Danger-triggered night lights. Level only drives the blink rate.
  window.setNightLights = (value, level = 0) => {
    if (nightLights === value && nightLevel === level) return;
    nightLights=value;
    nightLevel=level;
    palette();
    if (reduced.matches) draw(0);
  };
  window.skyStrike = () => { if (!reduced.matches) strike=time; };

  canvas.style.imageRendering = 'pixelated';
  ctx.imageSmoothingEnabled = false;

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    // A logical pixel is roughly one snow crystal, even on high-DPI screens.
    const px = Math.max(1, Math.round(Math.sqrt(width * height / 235000)));
    w = canvas.width = Math.round(width / px);
    h = canvas.height = Math.round(height / px);
    ctx.imageSmoothingEnabled = false;
    veil.width = Math.ceil(w / 3);
    veil.height = Math.ceil(h / 3);
    nextVeil = 0;
    meteor = null;

    const portrait = width / height <= .8;
    const density = Math.min(1.6, Math.max(.55, Math.sqrt(width * height / 1280000)));
    stars = Array.from({ length: Math.round(74 * density) }, () => {
      const x = random(), y = random() * (portrait ? .76 : .64);
      const quiet = (x < .25 || x > .75) && y < .12 ||
        Math.abs(x - (portrait ? .76 : .82)) < .055 && Math.abs(y - (portrait ? .13 : .19)) < .085;
      return {
        x: Math.floor(x * w), y: Math.floor(y * h),
        size: quiet ? 0 : random() < .17 ? 1 : 0,
        phase: random() * tau, rate: .9 + random() * 1.7
      };
    });
    // Place the brightest, larger stars along the sides of the play area.
    const beacons = portrait
      ? [[.14,.12], [.935,.34], [.074,.48], [.89,.55], [.18,.61]]
      : [[.065,.255], [.215,.15], [.283,.395], [.185,.50], [.71,.065], [.798,.39], [.945,.285], [.852,.48]];
    beacons.forEach(([x, y], i) => stars.push({
      x: Math.round(x * w), y: Math.round(y * h), size: i % 3 === 0 ? 3 : 2,
      phase: i * 2.4, rate: 1.1 + random()
    }));
    snow = Array.from({ length: Math.round(125 * density) }, (_, i) => {
      const depth = i < Math.round(5 * density) ? 3 : random() < .24 ? 2 : 1;
      return {
        x: random() * (w + 16), y: random() * (h + 16),
        vx: (random() * 6 - 2) * depth / px, vy: (10 + random() * 14) * depth / px,
        size: depth, opacity: .14 + depth * .12 + random() * .31,
        phase: random() * tau, rate: .35 + random() * .75
      };
    });
    draw(0);
  }

  function aurora() {
    if (altitude < 10) return;
    const strength = clamp((altitude - 9) / 10);
    if (time >= nextVeil) {
      nextVeil = time + .125;
      const vw = veil.width, vh = veil.height;
      lights.clearRect(0, 0, vw, vh);
      for (let band = 0; band < 2; band++) {
        const extent = Math.ceil(vh * .32);
        const tint = lights.createLinearGradient(0, -extent, 0, 0);
        tint.addColorStop(0, 'rgba(91,105,254,0)');
        tint.addColorStop(.53, band ? '#a764ff33' : '#238add44');
        tint.addColorStop(.92, band ? '#55b1ff9a' : '#55ffc0c0');
        tint.addColorStop(1, '#34b6ed00');
        lights.fillStyle = tint;
        for (let x = 0; x < vw; x++) {
          const p = x / vw * 7 + band * 3 + time * .23;
          const edge = .35 + .1 * Math.sin(p) + .035 * Math.cos(p * 2.7 + time * .3);
          const ray = .78 + .13 * Math.sin(p * 9) + .09 * Math.cos(p * 22);
          lights.globalAlpha = ray * (band ? .44 : .74);
          lights.setTransform(1, 0, 0, 1, x, Math.round(vh * (edge + band * .12)));
          lights.fillRect(0, -extent, 1, extent);
        }
        lights.resetTransform();
      }
    }
    ctx.globalAlpha = .58 * strength;
    ctx.drawImage(veil, 0, 0, w, h);
  }

  function starlight() {
    for (const { x, y, size, phase, rate } of stars) {
      const glow = (Math.sin(time * rate + phase) + 1) / 2;
      ctx.globalAlpha = .24 + glow * .49;
      ctx.fillStyle = '#b8dcff';
      if (size) {
        const reach = size + (size > 1 && glow > .8 ? 1 : 0);
        ctx.fillRect(x - reach, y, reach * 2 + 1, 1);
        ctx.fillRect(x, y - reach, 1, reach * 2 + 1);
        if (size > 1) {
          ctx.globalAlpha *= .53;
          ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        ctx.fillStyle = '#faffff';
        ctx.globalAlpha = .68 + .32 * glow;
      }
      ctx.fillRect(x, y, 1, 1);
    }
    if (reduced.matches) return;
    if (time >= nextMeteor) {
      meteor = { start: time, x: (.32 + random() * .63) * w, y: random() * h * .18 };
      nextMeteor = time + (altitude >= 20 ? 4 : 10) + random() * 8;
    }
    if (!meteor) return;
    const t = (time - meteor.start) / 1.15;
    if (t >= 1) { meteor = null; return; }
    const dist = t * Math.min(w * .34, h * .45);
    const x = Math.round(meteor.x - dist), y = Math.round(meteor.y + dist * .42);
    for (let j = 0; j < 36; j++) {
      ctx.fillStyle = j ? '#a5d7ff' : '#ffffff';
      ctx.globalAlpha = Math.sin(t * Math.PI) * (1 - j / 36) ** 2;
      ctx.fillRect(x + j, y - Math.round(j * .42), j ? 1 : 2, j ? 1 : 2);
    }
  }

  // Thin mountain ridges turn into a sea of clouds, then night sky above the aurora.
  function horizon(){
    if (altitude<3 && !storm) return;
    const rise=clamp((altitude-3)/14);
    if(altitude<18) {
      for(let k=0;k<2;k++) {
        const rock=k?'#141b45':'#324486';
        ctx.fillStyle=rock;
        ctx.globalAlpha=clamp((18-altitude)/6)*(storm ? .89 : .32*clamp((altitude-3)/4));
        for(let x=0;x<w;x+=2){
          const v=x/w;
          const ridge=.67+.12*k+.053*Math.sin(v*14+k)+.016*Math.sin(v*37+1)+.011*Math.cos(v*62);
          const y=Math.round((ridge+rise*.23)*h);
          ctx.fillRect(x,y,2,h-y);
          const cap=Math.max(1,Math.round(3+Math.cos(x/4)*2+Math.sin(x/12)*2));
          ctx.fillStyle=k?'#546494':'#7186c1';ctx.fillRect(x,y,2,cap);ctx.fillStyle=rock;
        }
      }
      if(storm){
        for(let k=0;k<2;k++){
          ctx.fillStyle=k?'#090f30':'#151c42';
          const band=Math.min(w,h)*.07;
          for(let i=0;i<w+band;i+=Math.ceil(band*.55)) {
            const top=h*(.76+k*.13+rise*.21)+band*Math.sin(i*.4);
            const size=band*(.9+.4*Math.sin(i+3*k));
            for(let tier=0;tier<5;tier++) {
              const spread=Math.round(size*(tier+1)/8);
              ctx.beginPath();ctx.moveTo(i,top+tier*size*.34);
              ctx.lineTo(i-spread,top+(tier*.34+.91)*size);
              ctx.lineTo(i+spread,top+(tier*.34+.91)*size);
              ctx.fill();
            }
            ctx.fillRect(i-size*.52,top+size*2,Math.ceil(size*1.05),h);
          }
        }
      }
    }
    if (altitude>=6) {
      const drift=reduced.matches?0:time*1.8;
      ctx.fillStyle='#b7dafa';
      for (let i=0;i<16;i++){
        const cx=((i*133+drift*(i%2+1))%(w+130))-65;
        const cy=h*(.64+.31*((i*7)%16)/16+.065*Math.sin(altitude*.12));
        ctx.globalAlpha=.065+(i%3)*.028;
        for(let j=0;j<4;j++) ctx.fillRect(Math.floor(cx-21-j*8),Math.floor(cy+j*4),42+j*16,4);
      }
    }
    if (altitude>=19 || storm) {
      const radius=Math.max(8,Math.round(Math.min(w,h)*.074));
      const mx=w*.805, my=h*(.32+Math.min(altitude,30)*.003);
      const ghost=storm?.scary;
      const glow=ctx.createRadialGradient(mx,my,1,mx,my,radius*2.6);
      glow.addColorStop(0,ghost?'#ff477495':'#ffeda977');glow.addColorStop(1,'#ffeac000');
      ctx.globalAlpha=.95;ctx.fillStyle=glow;
      ctx.fillRect(mx-3*radius,my-3*radius,radius*6,radius*6);
      ctx.fillStyle=ghost?'#ff8498':'#fff0bb';
      for(let i=-radius;i<=radius;i++){
        const span=Math.round(Math.sqrt(radius**2-i**2));
        ctx.fillRect(Math.round(mx)-span,Math.round(my)+i,span*2,1);
      }
      ctx.fillStyle=ghost?'#b34268':'#ffc179';ctx.globalAlpha=.37;
      for(const [x,y,r] of [[-.34,.31,.19],[-.05,.52,.11],[.42,-.36,.15],[-.44,-.32,.09]]){
        ctx.beginPath();ctx.arc(mx+x*radius,my+y*radius,r*radius,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle=ghost?'#311d47':'#53639a';ctx.globalAlpha=.6;
      ctx.fillRect(mx-radius*1.65,my+radius*.53,2*radius,2);
      ctx.fillRect(mx-radius*.85,my+radius*.53+2,2.4*radius,2);
    }
    if(storm?.lightning && time-strike<.7 && time>=strike){
      // A single fading branch in the distance, never a full-screen strobe.
      ctx.globalAlpha=.85*(1-(time-strike)/.7);
      ctx.strokeStyle='#d2e3ff';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(.18*w,0);
      for(const [x,y] of [[.21,.1],[.145,.19],[.195,.18],[.11,.32],[.17,.30],[.125,.49]])ctx.lineTo(w*x,h*y);
      ctx.stroke();
      const glow=ctx.createRadialGradient(w*.4,h*.42,0,w*.4,h*.42,h*.6);
      glow.addColorStop(0,'#cbe6ff55');glow.addColorStop(1,'#cbe6ff00');
      ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    }
    ctx.globalAlpha=1;
  }

  // A sagging string of fairy lights across the top of the sky. The higher
  // the tower, the faster the bulbs chase, mirroring the danger beat.
  function stringLights() {
    if (!nightLights) return;
    const colors=['#ff4d5e','#ffd34e','#5cff9d','#66b3ff','#ff7ae0'];
    const sag=h*.085, y0=h*.055;
    ctx.globalAlpha=1;
    ctx.strokeStyle='#181c46';
    ctx.lineWidth=1;
    ctx.beginPath();
    for (let x=0;x<=w;x+=3) {
      const y=y0+sag*Math.sin(Math.PI*x/w);
      if (x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.stroke();
    const count=Math.max(8,Math.round(w/9));
    const speed=2.4+Math.min(6,nightLevel*.22);
    for (let i=0;i<=count;i++) {
      const x=Math.round(i*w/count), y=Math.round(y0+sag*Math.sin(Math.PI*x/w));
      const blink=(Math.sin(time*speed+i*1.7)+1)/2;
      ctx.globalAlpha=.35+.65*blink;
      ctx.fillStyle=colors[i%colors.length];
      ctx.fillRect(x-1,y,3,3);
      if (blink>.82) { ctx.globalAlpha=.2; ctx.fillRect(x-2,y-1,5,5); }
    }
    ctx.globalAlpha=1;
  }

  function draw(dt) {
    if (!w || !h) return;
    time += dt;
    ctx.clearRect(0, 0, w, h);
    aurora();
    horizon();
    starlight();
    stringLights();
    ctx.fillStyle = '#f1fbff';
    for (const flake of snow) {
      flake.y += flake.vy * dt;
      const wind=storm?.gust ? Math.sign(storm.gust)*flake.size*58 : 0;
      flake.x += (flake.vx+wind) * dt;
      flake.x = ((flake.x + 8) % (w + 16) + w + 16) % (w + 16) - 8;
      if (flake.y > h + 16) { flake.y = 0; flake.x = random() * w; }
      const wave = Math.sin(time * flake.rate + flake.phase) * 4 * flake.size;
      const x = Math.round((flake.x + wave + w + 16) % (w + 16)) - 8;
      const y = Math.round(flake.y) - 8;
      const central = x > .3 * w && x < .7 * w && y > .12 * h;
      ctx.globalAlpha = flake.opacity * (central ? .56 : 1);
      if (flake.size < 3 || wind) {
        ctx.fillRect(x, y, flake.size+(wind?3:0), flake.size);
        if(wind && !reduced.matches) {
          ctx.globalAlpha*=.65;
          ctx.fillRect((x+w*.31)%w,(y+h*.43)%h,flake.size+2,1);
        }
      } else {
        ctx.fillRect(x - 3, y, 7, 1);
        ctx.fillRect(x, y - 3, 1, 7);
        for (const k of [-2, 2]) {
          ctx.fillRect(x + k, y - 2, 1, 1);
          ctx.fillRect(x + k, y + 2, 1, 1);
        }
        ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  function animate(now) {
    if (!last || now - last >= 1000 / 30 - 1) {
      draw(last ? Math.min(.1, (now - last) / 1000) : 0);
      last = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (document.hidden) return;
    if (reduced.matches) draw(0);
    else frame = requestAnimationFrame(animate);
  }
  window.setAltitude = level => {
    if (altitude === level) return;
    altitude = level;
    palette();
    if (reduced.matches) draw(0);
  };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  resize();
  sync();
})();
