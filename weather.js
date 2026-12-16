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

  function draw(dt) {
    if (!w || !h) return;
    time += dt;
    ctx.clearRect(0, 0, w, h);
    aurora();
    starlight();
    ctx.fillStyle = '#f1fbff';
    for (const flake of snow) {
      flake.y += flake.vy * dt;
      flake.x += flake.vx * dt;
      if (flake.y > h + 16) { flake.y = 0; flake.x = random() * w; }
      const wave = Math.sin(time * flake.rate + flake.phase) * 4 * flake.size;
      const x = Math.round((flake.x + wave + w + 16) % (w + 16)) - 8;
      const y = Math.round(flake.y) - 8;
      const central = x > .3 * w && x < .7 * w && y > .12 * h;
      ctx.globalAlpha = flake.opacity * (central ? .56 : 1);
      if (flake.size < 3) {
        ctx.fillRect(x, y, flake.size, flake.size);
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
    if (reduced.matches) draw(0);
  };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  resize();
  sync();
})();
