(() => {
  'use strict';

  // All positions and velocities use the same pixel grid on phones and desktops.
  const STEP = 19, START_WIDTH = 84, LIMIT = 108;
  const DROP = .195, SETTLE = .18;
  const CATCH = .28, LIFT = .74, RELEASE = .16;
  const ink = '#110e35', cream = '#fff4ba';
  // Wrapping paper: shadow, midtone, face, highlight, ribbon shadow and ribbon.
  const papers = [
    ['#990f32', '#d61838', '#f43542', '#ff8163', '#da681c', '#ffcf35'],
    ['#006048', '#009861', '#12be72', '#66ec97', '#de8020', '#ffdf54'],
    ['#273599', '#235ac2', '#368aee', '#7dd4ff', '#d8d4ff', '#fff9f0'],
    ['#a94223', '#f38617', '#ffbf36', '#ffe477', '#b51647', '#fa3450'],
    ['#5f229c', '#8340ce', '#ad67ed', '#e099ff', '#cc7e26', '#ffdf50'],
    ['#035d73', '#049494', '#14c8b9', '#7efbed', '#db3574', '#ff75a3']
  ];
  // Festive wrapping papers. A gift's kind grants a one-shot boon when landed.
  const festive = {
    gold:   ['#7a4a05', '#b9820f', '#ffd24a', '#fff2a8', '#c8870f', '#fff4c2'],
    candy:  ['#8e1230', '#c81f3e', '#f5475a', '#ff9d94', '#fff', '#fff4f4'],
    ginger: ['#5a2a12', '#8a4a22', '#b8763c', '#e0a86a', '#fff3d8', '#fff']
  };
  // Flying-gift: three blessings and two curses. A courier flies through the
  // gap between the falling box and the tower, and catching it automatically
  // arms the next box. No key press needed, so touch and desktop play alike.
  // Never touches the live box's landing math.
  const GOOD_GIFTS = ['turbo', 'mirror', 'double'];
  const BAD_GIFTS = ['banana', 'ink'];
  const ease = v => 1 - (1 - Math.min(1, v)) ** 3;
  const last = items => items[items.length - 1];
  // Deterministic 0..1 hash from an integer. Every player meets the same
  // pulse schedule, so beat-link rivals face an identical rhythm.
  function hash01(n) {
    let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Every 4th block gets a short speed surge (14%..24%), seeded by its index.
  // The first three blocks stay calm so newcomers can learn the swing first.
  function pulseOf(level) {
    return level >= 3 && (level + 1) % 4 === 0
      ? .14 + hash01((level + 1) / 4) * .1 : 0;
  }

  // A damped impulse reaches each joint later and weaker. The next swing
  // always starts at rest, independent of frame rate or input timing.
  function impulse(age, depth) {
    const lag = depth * .014;
    if (depth >= 5 || age <= lag || age >= SETTLE) return 0;
    const phase = (age - lag) / (SETTLE - lag);
    return Math.sin(phase * 2 * Math.PI) * Math.exp(-1.5 * phase) * .67 ** depth;
  }

  class Tower {
    constructor(canvas, dispatch) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.dispatch = dispatch;
      this.quiet = matchMedia('(prefers-reduced-motion: reduce)');
      this.resize();
    }
    resize() {
      const {width: w, height: h} = this.canvas.getBoundingClientRect();
      const unit = Math.min(w / 222, h / 274);
      const density = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(w * density), height = Math.round(h * density);
      if (!unit || !width || !height || (w === this.cssWidth && h === this.cssHeight && density === this.density)) return false;
      this.cssWidth = w;
      this.cssHeight = h;
      this.density = density;
      this.W = w / unit;
      this.H = h / unit;
      this.canvas.width = width;
      this.canvas.height = height;
      this.g.imageSmoothingEnabled = false;
      return true;
    }
    beginFrame() {
      this.g.setTransform(this.canvas.width / this.W, 0, 0, this.canvas.height / this.H, 0, 0);
      this.g.clearRect(0, 0, this.W, this.H);
    }
    start() {
      this.boxes = [{ x: 0, w: START_WIDTH, i: -1 }];
      this.bits = [];
      this.festival = 0;
      this.level = this.streak = this.longest = this.scroll = this.camera = 0;
      this.score = 0;
      this.rescue = 0;
      this.shield = this.shieldUsed = false;
      this.nextSpeedMul = this.nextToleranceMul = 1;
      this.lastSpecial = -9;
      this.aimSum = this.aimCount = 0;
      // Chime skill: two slow-motion windows per run, rechargeable once at 5 combo.
      this.chime = 0;
      this.chimes = 2;
      this.recharged = false;
      // Flying gifts: one auto-armed modifier per courier. `slot` is the HUD
      // preview of the gift already queued for the next box, cleared on spawn.
      this.fly = null;
      this.slot = null;
      this.boxEffect = null;
      this.nextFlyAt = 5;
      this.badRun = 0;
      this.goodRun = 0;
      this.nextScoreMul = 1;
      this.boxScoreMul = 1;
      this.fall = null;
      this.spawn();
      this.paint();
    }
    // Special gifts start at level 5 and never appear back-to-back.
    pickKind() {
      if (this.level < 5 || this.level - this.lastSpecial < 3) return 'normal';
      const r = Math.random();
      const kind = r < .11 ? 'gold' : r < .19 ? 'candy' : r < .27 ? 'ginger' : 'normal';
      if (kind !== 'normal') this.lastSpecial = this.level;
      return kind;
    }
    // Flying-gift courier. Direction and kind are seeded by the level so all
    // players meet the same gifts at the same time — no skill from randomness.
    // Pity: never more than two curses or four blessings in a row.
    pickFlyKind() {
      let bad;
      if (this.badRun >= 2) bad = false;
      else if (this.goodRun >= 4) bad = true;
      else bad = hash01(this.level * 13 + 5) < .3;
      const pool = bad ? BAD_GIFTS : GOOD_GIFTS;
      const kind = pool[Math.floor(hash01(this.level * 17 + 9) * pool.length)];
      if (bad) { this.badRun++; this.goodRun = 0; }
      else { this.goodRun++; this.badRun = 0; }
      return kind;
    }
    summonFly() {
      const dir = hash01(this.level * 23 + 2) > .5 ? 1 : -1;
      this.fly = {
        kind: this.pickFlyKind(), dir,
        x: dir > 0 ? -22 : this.W + 22,
        // Small deterministic bob around the centre of the drop gap.
        bob: (hash01(this.level * 31 + 4) - .5) * 12,
        age: 0, life: 2.4, caught: false
      };
      this.dispatch('fly', this.fly.kind);
    }
    // A caught gift arms the *next* box automatically. No inventory decision,
    // no key press — catching is the whole interaction. Guard windows still
    // refuse curses so a revive is never punished by an instant speed surge.
    armGift(kind) {
      const bad = BAD_GIFTS.includes(kind);
      if (bad && (this.rescue > 0 || this.chime > 0)) {
        this.dispatch('blocked', kind);
        return false;
      }
      this.slot = kind;
      if (kind === 'turbo') this.nextSpeedMul = .78;
      else if (kind === 'banana') this.nextSpeedMul = 1.22;
      else if (kind === 'mirror') this.nextToleranceMul = 1.5;
      else if (kind === 'ink') this.nextToleranceMul = .8;
      else if (kind === 'double') this.nextScoreMul = 2;
      this.dispatch('usegift', kind);
      return true;
    }
    spawn() {
      const support = last(this.boxes);
      this.range = LIMIT - support.w / 2;
      this.dir = this.level % 2 ? -1 : 1;
      this.offset = -this.dir * this.range;
      const relief = this.rescue > 0;
      if (relief) this.rescue--;
      // Chime window is a second, independent modifier stack. Both mul on top
      // of the base curve; neither touches the landing judgment.
      const chimeOn = this.chime > 0;
      this.speed = Math.min(185, 77 + 5.25 * this.level) *
        (this.nextSpeedMul || 1) * (relief ? .68 : 1) * (chimeOn ? .62 : 1) *
        (1 + pulseOf(this.level));
      this.gift = {
        x: support.x + this.offset, w: support.w,
        i: this.level % papers.length, kind: this.pickKind()
      };
      this.tolerance = Math.max(4.6, 7 - this.level * .1) *
        (this.nextToleranceMul || 1) * (relief ? 1.5 : 1) * (chimeOn ? 1.8 : 1);
      this.nextSpeedMul = this.nextToleranceMul = 1;
      this.boxScoreMul = this.nextScoreMul;
      this.nextScoreMul = 1;
      // The queued gift has now taken effect on this box. Keep its kind as a
      // canvas badge for the whole swing so the invisible multipliers are
      // readable right where the player is looking.
      this.boxEffect = this.slot;
      this.slot = null;
      // A courier may cross the drop gap this turn. Catching it auto-arms the
      // following box. Deterministic 4-6 box cadence for every player.
      if (this.level >= this.nextFlyAt && !this.fly) {
        this.summonFly();
        this.nextFlyAt = this.level + 4 + Math.floor(hash01(this.level * 7 + 1) * 3);
      }
      // Pure readout fields for pulse feedback; never read back by judgment.
      this.pulsing = pulseOf(this.level) > 0;
      this.nextPulse = pulseOf(this.level + 1);
      this.phase = 'swing';
      this.t = 0;
    }
    drop() {
      if (this.phase !== 'swing') return;
      this.phase = 'drop';
      this.t = 0;
      this.dispatch('drop');
    }
    advance(dt) {
      this.t += dt;
      if (this.fall) this.fall.age += dt;
      this.festival = Math.max(0, this.festival - dt);
      if (this.chime > 0) this.chime = Math.max(0, this.chime - dt);
      if (this.fly) {
        const fly = this.fly;
        fly.age += dt;
        fly.x += fly.dir * this.W * .62 * dt;
        // Auto-catch near the centre: the gift arms the next box right away,
        // so touch players never need a keyboard shortcut.
        if (!fly.caught && Math.abs(fly.x - this.W / 2) < this.W * .06) {
          fly.caught = true;
          this.dispatch('catch', fly.kind);
          this.armGift(fly.kind);
        }
        if (fly.x < -30 || fly.x > this.W + 30 || fly.age > fly.life) this.fly = null;
      }
      for (const bit of this.bits) {
        if (bit.delay > 0) { bit.delay -= dt; continue; }
        bit.age += dt;
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.vy += (bit.w ? 630 : 235) * dt;
      }
      if (this.bits.length) this.bits = this.bits.filter(bit => bit.age < bit.life);
      const support = last(this.boxes);
      switch (this.phase) {
        case 'swing':
          this.offset += this.dir * this.speed * dt;
          if (Math.abs(this.offset) > this.range) {
            this.offset = this.dir * (2 * this.range - Math.abs(this.offset));
            this.dir *= -1;
          }
          this.gift.x = support.x + this.offset;
          break;
        case 'drop':
          if (this.t >= DROP) this.land();
          break;
        case 'settle': {
          const progress = ease(this.t / SETTLE);
          this.scroll = this.oldScroll + progress;
          this.camera = this.oldCamera + (support.x - this.oldCamera) * progress;
          if (this.t >= SETTLE) this.spawn();
          break;
        }
        case 'save':
          if (this.t >= (this.quiet.matches ? .32 : CATCH + LIFT + RELEASE)) {
            // Shed the slivers, then rebuild from a winnable width. The caught
            // gift is gone for good; spawn rolls a fresh one from the new top.
            const shed = this.rebuild();
            this.spawn();
            if (shed) this.dispatch('rebuild', shed);
          }
          break;
        case 'miss':
          if (this.t >= .63) {
            this.phase = 'over';
            this.dispatch('end');
          }
          break;
      }
      if (this.phase !== 'over') this.paint();
    }
    land() {
      const support = last(this.boxes), gift = this.gift;
      const d = Math.abs(gift.x - support.x);
      const sign = Math.sign(this.offset);
      this.t = 0;
      if (d >= support.w) {
        if (this.shield) {
          this.shield = false;
          this.shieldUsed = true;
          this.streak = 0;
          this.phase = 'save';
          this.dispatch('save');
          return;
        }
        this.phase = 'miss';
        this.dispatch('miss');
        return;
      }

      const perfect = d <= this.tolerance;
      // Near miss: clipped, but only just — rewarding without breaking the bonus rule.
      const near = !perfect && d <= this.tolerance * 3.2;
      // Aim quality accumulates over landed boxes; miss never counts.
      const quality = Math.max(0, 1 - d / support.w);
      this.aimSum += quality;
      this.aimCount++;
      // A golden bell gifts an extra streak step when nailed perfectly.
      const gold = perfect && gift.kind === 'gold';
      const previous = this.streak;
      this.streak = perfect ? this.streak + 1 + (gold ? 1 : 0) : 0;
      this.longest = Math.max(this.streak, this.longest);
      // A five-streak refunds one chime charge, once per run, capped at two.
      if (this.streak >= 5 && !this.recharged && this.chimes < 2) {
        this.chimes++;
        this.recharged = true;
        this.dispatch('recharge');
      }
      const bonus = Math.floor(this.streak / 3) > Math.floor(previous / 3);
      if (perfect) {
        gift.x = support.x;
        if (bonus) gift.w = Math.min(LIMIT, support.w + 24);
      } else {
        // The part above the previous box stays. Its overhang tumbles away.
        if (!this.quiet.matches) this.bits.push({
          x: support.x + sign * (support.w + d) / 2, y: -STEP * this.level,
          w: d, i: gift.i, kind: gift.kind, vx: sign * 40, vy: -15, age: 0, life: 1.25
        });
        gift.w = support.w - d;
        gift.x = support.x + this.offset / 2;
      }
      // Candy slows the next swing; ginger widens the next perfect window.
      if (gift.kind === 'candy') this.nextSpeedMul = .72;
      else if (gift.kind === 'ginger') this.nextToleranceMul = 1.5;
      this.score += ((perfect ? 100 : near ? 65 : 50) + (bonus ? 200 : 0) +
        (gold ? 150 : gift.kind !== 'normal' ? 50 : 0)) * this.boxScoreMul;
      this.oldScroll = this.scroll;
      this.oldCamera = this.camera;
      this.boxes.push(gift);
      this.gift = null;
      this.level++;
      this.shield = !this.shieldUsed && this.level >= 8 && this.longest > 0;
      // A crumbling tower gets a few easier turns instead of a death spiral.
      if (gift.w < START_WIDTH * .5 && this.rescue === 0) {
        this.rescue = 3;
        this.dispatch('rescue');
      }
      if (this.level % 25 === 0 && !this.quiet.matches) this.festival = 2.6;
      this.phase = 'settle';
      // Every 5th perfect streak (skipping the triple-aligned bonus) lights up the sky.
      const milestone = perfect && this.streak % 5 === 0 && this.streak % 3 !== 0;
      if (milestone && !this.quiet.matches) this.festival = Math.max(this.festival, 1.6);
      this.scatter(gift, perfect, bonus, gift.kind);
      this.dispatch(milestone ? 'streak' : bonus ? 'bonus' : perfect ? 'perfect' : near ? 'near' : 'land',
        gift.kind, perfect ? 1 : quality);
    }
    // Player-triggered slow-motion window. Only usable mid-swing, two charges
    // a run, one refunded at a five-streak. Never touches the landing math.
    chimeNow() {
      if (this.phase !== 'swing' || this.chimes <= 0 || this.chime > 0) return false;
      this.chimes--;
      this.chime = 3;
      // The current box was spawned before the window opened; retune it live.
      this.speed *= .62;
      this.tolerance *= 1.8;
      this.dispatch('chime');
      return true;
    }
    // Revive rebuild: shear the over-narrow slivers off the top so the next
    // box starts from a winnable width. Level and score keep their history;
    // only the physical stack shrinks. Returns the number of boxes shed.
    rebuild() {
      const floor = START_WIDTH * .55;
      let removed = 0;
      while (this.boxes.length > 1 && last(this.boxes).w < floor && removed < 6) {
        const box = this.boxes.pop();
        removed++;
        this.level--;
        if (!this.quiet.matches) this.bits.push({
          x: box.x, y: -(this.boxes.length) * STEP, w: box.w,
          i: box.i, kind: box.kind,
          vx: (Math.random() - .5) * 90, vy: -30 - Math.random() * 45,
          age: 0, life: 1.05
        });
      }
      if (removed) {
        this.rescue = 3;       // a short guard window on the rebuilt top
        this.oldScroll = this.scroll;
        this.oldCamera = this.camera;
        this.scroll = Math.max(0, this.scroll - removed);
        this.camera = last(this.boxes).x;
      }
      return removed;
    }
    // Average aim quality across landed boxes, 0..1. Used for the end-of-run grade.
    accuracy() {
      return this.aimCount ? this.aimSum / this.aimCount : 0;
    }
    // Pure read of the current tower width tier: 0 safe, 1 warning, 2 critical.
    // Cosmetic + HUD only — never feeds back into landing, speed or rescue.
    dangerLevel() {
      const w = last(this.boxes).w;
      return w >= START_WIDTH * .62 ? 0 : w >= START_WIDTH * .4 ? 1 : 2;
    }
    // Cosmetic topple on a real miss. game.js calls this from the miss event,
    // so land(), the judgment and the phase machine stay byte-identical.
    // Tier 1 small, 2 tumble, 3 avalanche — keyed to the run that was lost.
    collapse() {
      const tier = this.longest >= 12 || this.level >= 20 ? 3 :
        this.longest >= 6 || this.level >= 8 ? 2 : 1;
      this.fall = { tier, age: 0 };
      if (this.quiet.matches) return tier;
      this.fall.peel = [0, 3, 8, Math.min(this.level, 18)][tier];
      const n = 5 + tier * 5;
      for (let k = 0; k < n; k++) {
        const box = this.boxes[this.boxes.length - 1 - k];
        if (!box || box.i < 0) break; // never crumble the chimney base
        const side = k % 2 ? 1 : -1;
        this.bits.push({
          x: box.x, y: -(this.level - 1 - k) * STEP,
          w: box.w, i: box.i, kind: box.kind,
          vx: side * (22 + Math.random() * (36 + tier * 26)),
          vy: -30 - Math.random() * (60 + tier * 40),
          age: 0, life: 1.2 + Math.random() * .3,
          delay: k * (.012 + (3 - tier) * .006)
        });
      }
      return tier;
    }
    scatter(box, perfect, bonus, kind = 'normal') {
      if (this.quiet.matches) return;
      const y = -(this.level - 1) * STEP;
      // A short, low spray of snow escapes at both ends of the contact patch.
      for (let i = 0; i < 12; i++) {
        const dir = i % 2 ? 1 : -1;
        this.bits.push({
          x: box.x + dir * box.w / 2, y: y - 1,
          vx: dir * (19 + Math.random() * 52), vy: -8 - Math.random() * 30,
          life: .13 + Math.random() * .16, age: 0,
          color: i % 3 ? '#f2fdff' : '#abe8ff', size: i % 4 < 2 ? 1 : 2
        });
      }
      if (!perfect && kind === 'normal') return;
      const colors = kind === 'gold' ? ['#fff2a8','#ffd24a','#fff'] :
        kind === 'candy' ? ['#ff9aa0','#fff','#ff5470'] :
        kind === 'ginger' ? ['#e8b98a','#fff3d8','#b8763c'] :
        perfect ? ['#fff8c4','#ffcf2d','#fff'] : ['#b6d8ff','#fff'];
      const combo = Math.min(this.streak, 3);
      const count = bonus ? 32 : 8 + combo * 4;
      for (let i = 0; i < count; i++) {
        const dir = i % 2 ? 1 : -1;
        const star = perfect && i % 6 < 2;
        this.bits.push({
          x: box.x + dir * (bonus && !star ? Math.random() * box.w * .5 : box.w / 2),
          y: y - (bonus ? 8 : 2),
          vx: dir * (12 + Math.random() * (31 + combo * 12)),
          vy: -30 - combo * 10 - Math.random() * (bonus ? 64 : 40),
          life: .24 + Math.random() * (bonus ? .4 : .23), age: 0,
          color: colors[i % colors.length], star, size: i % 3 ? 1 : 2
        });
      }
    }
    rect(x, y, w, h, color) {
      this.g.fillStyle = color;
      this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    spark(x, y, color) {
      this.rect(x - 2, y, 5, 1, color);
      this.rect(x, y - 2, 1, 5, color);
      this.rect(x, y, 1, 1, '#fff');
    }
    escort(left, topY, gap) {
      const gift = this.gift, side = Math.sign(this.offset);
      const from = gift.x + left, to = from - this.offset - side * this.range;
      const caught = ease(this.t / CATCH);
      const lift = this.quiet.matches ? 1 : Math.max(0, Math.min(1, (this.t - CATCH) / LIFT));
      const exit = this.quiet.matches ? 0 : Math.max(0, (this.t - CATCH - LIFT) / RELEASE);
      // Lift clear of the tower before crossing it. The gift stops at the next swing's origin.
      const travel = Math.max(0, (lift - .12) / .88);
      const x = from + (to - from) * travel ** 2 * (3 - 2 * travel);
      const y = topY + 25 * caught * (1 - lift) ** 3 - gap * ease(lift) - 9 * Math.sin(Math.PI * lift);
      const entry = side > 0 ? this.W + 60 : -60;
      const outside = side > 0 ? -60 : this.W + 60;
      const sledX = this.quiet.matches ? to + side * 21 :
        x + (entry - from) * (1 - caught) + (outside - to) * exit;
      const sled = this.canvas.ownerDocument?.getElementById('sleigh');
      if (sled?.naturalWidth) {
        this.g.save();
        this.g.translate(Math.round(sledX), Math.round(y + 2));
        this.g.scale(-side, 1);
        this.g.drawImage(sled, -18, 0, 76, 31);
        this.g.restore();
      }
      for (let i = 0; i < 7; i++) {
        const phase = i * 2.4 + (this.quiet.matches ? 0 : this.t * 9);
        this.spark(sledX + side * (18 + 5 * i), y + 18 + 6 * Math.sin(phase), i % 2 ? cream : '#ffd13a');
      }
      this.spark(x - gift.w / 2 - 4, y - 9, '#ffda46');
      this.spark(x + gift.w / 2 + 4, y - 16, cream);
      this.box(x, y, gift.w, gift.i, true, gift.kind);
    }
    fireworks() {
      const colors = ['#ffbd40', '#ff6f8d', '#71fcd6', '#ffdf69', '#b890ff', '#ff8781'];
      colors.forEach((color, i) => {
        const age = 2.6 - this.festival - i*.27;
        if (age < 0 || age > 1.25) return;
        const x = this.W * (i%2 ? .84 : .16);
        const y = this.H * (.2 + .075 * (i%3)) + 24 * age**2;
        this.g.globalAlpha = Math.min(1, (1.25-age)*1.6);
        for (let j=0; j<24; j++) {
          const angle = Math.PI * j / 12 + i;
          const r = (j%2 ? 31 : 45) * (1-Math.exp(-3*age));
          const dx = Math.cos(angle) * r, dy = Math.sin(angle) * r;
          this.rect(x+dx, y+dy, 2, 2, j%2 ? cream : color);
          this.rect(x+dx*.85, y+dy*.85, 1, 1, color);
        }
      });
      this.g.globalAlpha = 1;
    }
    // A box is redrawn at its actual remaining width, including its lid and ribbon.
    box(x, bottom, width, index, bow = false, kind = 'normal', height = STEP) {
      const [shade, mid, face, hi, edge, ribbon] = festive[kind] || papers[index];
      const w = Math.max(1, Math.round(width)), left = Math.round(x - w / 2), y = Math.round(bottom) - height;
      const stripe = Math.min(9, Math.ceil(w / 6)), center = Math.floor(w / 2);
      const r = (a, b, c, d, fill) => this.rect(left + a, y + b, c, d, fill);
      if (w < 6) {
        r(0, 0, w, height, shade);
        r(0, 1, Math.max(1, w - 1), height - 2, face);
        r(0, 2, w, 2, ribbon);
        return;
      }
      r(0, 0, w, height, ink);
      r(1, 1, w-2, height-2, shade);
      r(1, 6, w-3, height-8, mid);
      r(1, 6, w-4, height-9, face);
      r(1, 6, 1, height-10, hi);
      for (let k = 5; k < w - 4; k += 9) {
        const yy = (k % 2 ? 10 : 13) + Math.round((height - STEP) / 2);
        if (Math.abs(k - center) < stripe * .5 + 2) continue;
        if (index % 3 === 1) {
          r(k - 1, yy, 3, 1, hi);
          r(k, yy - 1, 1, 3, hi);
        } else if (index % 3 === 0) r(k, yy, 2, 2, hi);
        else {
          r(k, yy - 1, 1, 1, hi);
          r(k - 1, yy, 1, 1, hi);
          r(k + 1, yy, 1, 1, hi);
          r(k, yy + 1, 1, 1, hi);
        }
      }
      r(1, 1, w-2, 3, face);
      r(1, 1, w-2, 1, hi);
      r(1, 4, w-2, 1, mid);
      const band = center - Math.floor(stripe / 2);
      r(band, 1, stripe, height-2, edge);
      r(band, 1, Math.max(1, stripe - 1), 4, ribbon);
      r(band, 6, Math.max(1, stripe - 1), height-8, ribbon);
      r(band, 1, Math.max(1, stripe - 2), 1, cream);
      if (stripe > 4) r(band + 1, 6, 1, height-9, cream);
      if (kind !== 'normal' && w >= 18) this.emblem(left + center, y, kind);
      if (!bow || w < 14) return;
      // Stepped loops and knot of the bow.
      const n = Math.min(10, center - 1);
      for (let side of [-1,1]) {
        const loop = (a,b,c,d,color) => r(center + (side === 1 ? a : -a-c),b,c,d,color);
        loop(2,-5,n-2,6,ink);
        loop(4,-7,n-5,2,ink);
        loop(3,-4,n-4,4,edge);
        loop(4,-6,n-5,2,ribbon);
        loop(3,-5,2,2,ribbon);
        loop(n-3,-5,2,4,ribbon);
        loop(2,-2,n-3,2,ribbon);
        loop(4,-6,2,1,cream);
        if (n > 7) loop(5,-4,n-8,2,shade);
      }
      r(center-3,-4,6,5,ink);
      r(center-2,-3,4,4,edge);
      r(center-2,-3,3,3,ribbon);
      r(center-2,-3,2,1,cream);
    }
    // Tiny pixel crest on special wrapping, drawn onto the box face.
    emblem(cx, top, kind) {
      const r = (dx, dy, w, h, color) => this.rect(cx + dx, top + dy, w, h, color);
      if (kind === 'gold') {
        r(-3, 4, 7, 6, '#8a4e05');
        r(-2, 5, 5, 4, '#fff3a8');
        r(-1, 9, 2, 2, '#a85e08');
        r(-4, 3, 9, 1, '#fff6c0');
      } else if (kind === 'candy') {
        r(-3, 3, 6, 2, '#fff');
        r(-2, 5, 2, 8, '#fff');
        r(1, 5, 2, 8, '#fff');
        r(-1, 6, 2, 3, '#c81f3e');
        r(-3, 11, 2, 2, '#fff');
      } else if (kind === 'ginger') {
        r(-3, 4, 7, 7, '#5a2a12');
        r(-2, 5, 2, 2, '#fff3d8');
        r(1, 5, 2, 2, '#fff3d8');
        r(-1, 8, 3, 1, '#fff3d8');
        r(-3, 3, 7, 1, '#e8b98a');
      }
    }
    platform(x, y, depth = this.H - y) {
      const l = Math.round(x - START_WIDTH / 2);
      const r = (a,b,w,h,c) => this.rect(l+a,y+b,w,h,c);
      // The cap of the chimney is the landing pad. The masonry continues below the frame.
      r(7, 17, 70, Math.max(0, depth - 17), ink);
      r(9, 17, 66, Math.max(0, depth - 17), '#542242');
      for (let row = 0; row * 8 + 19 < depth; row++) {
        const dy = 19 + row * 8;
        for (let j = 9 - (row%2)*8; j < 75; j+=17) {
          const a = Math.max(9,j), w = Math.min(75,j+16) - a;
          r(a, dy, w, 7, ['#b34b43','#ac3e44','#ce5346'][(j + row) % 3]);
          r(a, dy, w, 1, '#eb7954');
          r(a, dy+6, w, 1, '#862f3b');
          if (w > 10) r(a+3, dy+2, 4, 1, '#d9634b');
        }
      }
      r(9, 19, 66, 4, '#45112b86');
      r(64, 19, 11, Math.max(0, depth - 19), '#2b0a3566');
      r(9, 19, 2, Math.max(0, depth - 19), '#ffb1734f');
      r(2, 1, 80, 18, ink);
      r(4, 8, 76, 9, '#763538');
      r(4, 9, 76, 5, '#ad5638');
      for (let i=6; i<80; i+=11) r(i, 11, 7, 1, '#da7944');
      r(0, 0, 84, 9, ink);
      r(1, 1, 82, 7, '#689cdc');
      r(1, 1, 82, 5, '#c5ecff');
      r(1, 1, 82, 3, '#fff');
      for (let i=3; i<=79; i+=8) {
        r(i, 4, 4, i % 3 === 0 ? 5 : 3, '#d3f4ff');
        r(i, 9, 3, 3, ink);
        r(i, 10, 2, 2, ['#fb5357','#ffe051','#3af3ae'][i%3]);
        r(i, 10, 1, 1, cream);
      }
    }
    // Show where the uncut gift is going, but shade only the part that would stay.
    guide(cx, bottom, top) {
      const d = Math.abs(this.offset), width = this.gift.w;
      const reach = Math.min(width, Math.max(this.tolerance * 3, width * .58));
      if (this.level >= 3 && d >= reach) return;
      const overlap = d < width, aligned = overlap && d <= this.tolerance;
      const w = Math.max(1, Math.round(width)), x = Math.round(cx - w / 2);
      const tint = aligned ? '#ffdf58' : overlap ? '#9decff' : '#ff9f95';
      const g = this.g;
      const fade = this.level < 3 ? 1 : Math.min(1, (reach - d) / Math.max(1, reach * .32));
      g.globalAlpha = fade * (aligned ? .96 : .65);
      for (let y = bottom + 3; y < top - 4; y += 5) {
        this.rect(x, y, 1, 2, tint);
        if (w > 1) this.rect(x + w - 1, y, 1, 2, tint);
      }
      g.globalAlpha = fade;
      for (let i = 0; i < 4; i++) this.rect(cx - 3 + i, bottom + 5 + i, 7 - i * 2, 1, aligned ? tint : cream);
      if (overlap) {
        const span = aligned ? w : Math.max(1, Math.round(width - d));
        const center = cx - this.offset * (aligned ? 1 : .5);
        const start = Math.round(center - span / 2);
        this.rect(start, top, span, 2, '#07123a88');
        this.rect(start, top - 4, span, 3, aligned ? '#ffdb523f' : '#78d7ff29');
        this.rect(start, top - 1, span, 1, tint);
        this.rect(start, top - 4, 1, 3, tint);
        this.rect(start + span - 1, top - 4, 1, 3, tint);
      }
      g.globalAlpha = 1;
    }
    // Gold target band marks the exact perfect window on the support face.
    // Additive overlay only: shows where the hidden tolerance actually is.
    aimTarget(topY) {
      if (this.level < 1) return;
      const support = last(this.boxes);
      const center = Math.round(support.x + this.W / 2 - this.camera);
      const half = Math.max(1, Math.round(this.tolerance));
      this.g.globalAlpha = .34;
      this.rect(center - half, topY - 3, half * 2, 3, '#ffe98a');
      this.rect(center - 1, topY - 5, 2, 2, '#fff6c8');
      this.g.globalAlpha = 1;
    }
    // Two pixel bolts flash beside a surging gift. Canvas only, no gameplay read.
    pulseMark(cx, y) {
      const g = this.g, blink = (this.level % 2) ? 1 : -1;
      g.globalAlpha = .9;
      for (const side of [-1, 1]) {
        const bx = Math.round(cx + side * (this.gift.w / 2 + 4));
        this.rect(bx, Math.round(y) + 3 + blink, 1, 3, '#fff3a8');
        this.rect(bx, Math.round(y) + 8 - blink, 1, 2, '#ffd24a');
      }
      g.globalAlpha = 1;
    }
    // The flying courier: a tiny wrapped parcel crossing the drop gap between
    // the falling box and the tower. Pure canvas decoration; catching and the
    // auto-arm are handled in advance().
    courier(topY, gap) {
      const fly = this.fly;
      if (!fly || fly.caught) return;
      const g = this.g;
      const x = Math.round(fly.x);
      const y = Math.round(topY - gap * .5 + fly.bob + Math.sin(fly.age * 9) * 2);
      const bad = BAD_GIFTS.includes(fly.kind);
      const face = bad ? '#7a1230' : '#b9820f';
      const ribbon = bad ? '#ff6f7d' : '#fff2a8';
      for (let i = 1; i <= 4; i++) {
        g.globalAlpha = .18 * (5 - i);
        this.rect(Math.round(x - fly.dir * i * 7), y + 5, 3, 1, ribbon);
      }
      g.globalAlpha = 1;
      this.rect(x - 8, y - 6, 16, 13, ink);
      this.rect(x - 7, y - 5, 14, 11, face);
      this.rect(x - 7, y - 5, 14, 3, bad ? '#f5475a' : '#ffd24a');
      this.rect(x - 2, y - 6, 4, 13, ribbon);
      this.rect(x - 1, y - 10, 2, 5, ribbon);
      this.spark(x - 11, y - 3, ribbon);
    }
    // A coloured banner above the live box names which gift is active on this
    // very box. Gold = blessing, red = curse. Pure canvas decoration.
    effectMark(cx, top, w) {
      const bad = BAD_GIFTS.includes(this.boxEffect);
      const color = bad ? '#ff6f7d' : '#ffd24a';
      const width = Math.max(6, Math.round(w));
      const l = Math.round(cx - width / 2), c = Math.round(cx);
      this.rect(l - 2, top - 3, width + 4, 1, color);
      this.rect(l - 4, top - 2, 3, 1, color);
      this.rect(l + width + 1, top - 2, 3, 1, color);
      this.rect(c - 5, top - 8, 10, 2, color);
      this.rect(c - 1, top - 11, 2, 3, bad ? cream : '#fff2a8');
      this.spark(c - 11, top - 6, color);
      this.spark(c + 11, top - 6, color);
    }
    // Fine cracks bloom on the top box when the tower enters the critical tier.
    // Pure canvas decoration; never changes width, judgment or state.
    cracks(cx, topY) {
      const g = this.g;
      g.globalAlpha = .5;
      for (const dx of [-4, 1, 5]) this.rect(Math.round(cx + dx), topY + 5, 1, 2, '#3a1030');
      g.globalAlpha = 1;
    }
    reviewScene() {
      let left = -START_WIDTH / 2, right = START_WIDTH / 2;
      for (const box of this.boxes) {
        left = Math.min(left, box.x - box.w / 2);
        right = Math.max(right, box.x + box.w / 2);
      }
      return {
        left, right, top: -this.level * STEP, bottom: 40,
        topX: last(this.boxes).x, baseX: 0, scale: () => 1,
        draw: (visibleTop, visibleBottom) => {
          if (visibleBottom > 0) this.platform(0, 0, visibleBottom);
          const first = Math.max(1, Math.floor(-visibleBottom / STEP));
          const end = Math.min(this.level, Math.ceil(-visibleTop / STEP) + 1);
          for (let i = first; i <= end; i++) {
            const box = this.boxes[i];
            this.box(box.x, -(i - 1) * STEP, box.w, box.i, false, box.kind);
          }
        }
      };
    }
    paintReview(view, progress) {
      const smooth = value => {
        const t = Math.max(0, Math.min(1, value));
        return t * t * (3 - 2 * t);
      };
      const sweep = smooth(progress / .66), zoom = smooth((progress - .66) / .34);
      const overview = Math.min(view.scale(), this.W * .84 / (view.right - view.left),
        this.H * .7 / (view.bottom - view.top));
      const close = view.scale() * 1.2;
      const scale = close + (overview - close) * zoom;
      const followX = view.topX + (view.baseX - view.topX) * sweep;
      const followY = view.top + (view.bottom - view.top) * sweep;
      const overviewY = view.bottom - this.H * .35 / overview;
      const x = followX + ((view.left + view.right) / 2 - followX) * zoom;
      const y = followY + (overviewY - followY) * zoom;
      this.beginFrame();
      this.g.save();
      this.g.translate(this.W / 2, this.H / 2);
      this.g.scale(scale, scale);
      this.g.translate(-x, -y);
      view.draw(y - this.H / (2 * scale), y + this.H / (2 * scale));
      this.g.restore();
    }
    paint() {
      const g = this.g;
      this.beginFrame();
      const animate = !this.quiet.matches;
      // Avalanche shake: a short decaying pixel jitter, ceiling only on tiers 2/3.
      const shake = animate && this.fall && this.fall.age < .62
        ? (1 - this.fall.age / .62) * (this.fall.tier - 1) * 1.35 : 0;
      if (shake) {
        g.save();
        g.translate(Math.round(Math.sin(this.fall.age * 97) * shake),
          Math.round(Math.cos(this.fall.age * 83) * shake * .6));
      }
      if (this.festival && animate) this.fireworks();
      const left = this.W / 2 - this.camera;
      const anchor = Math.round(this.H * .85);
      const rise = Math.max(0, this.scroll * STEP - this.H * .23);
      const base = Math.round(anchor + rise);
      const topY = base - this.level * STEP;
      // Wider drop gap: the courier now flies through it instead of the sky,
      // visually tying the random gift to the stack it will affect. Cosmetic
      // only — DROP timing, tolerance and land() are untouched.
      const gap = Math.min(this.H * .26, 116);
      if (base < this.H) this.platform(left, base);
      const start = Math.max(1, this.level - Math.ceil(this.H/STEP));
      const settling = animate && this.phase === 'settle';
      // Top boxes peel away as their debris takes flight; render-only skip.
      const peeled = this.fall?.peel ? Math.min(this.fall.peel, Math.floor(this.fall.age / .03)) : 0;
      let lower = 0;
      for (let i=start; i<=this.level; i++) {
        if (peeled && i > this.level - peeled) continue;
        const box = this.boxes[i];
        const wave = settling ? impulse(this.t, this.level - i) : 0;
        const top = Math.round(4.5 * wave);
        const slip = box.w >= 6 ? Math.round(wave * this.dir * Math.min(2.7, 1.1 + Math.abs(this.offset) * .05)) : 0;
        // Adjacent boxes share their contact edge, so no seams open up on rebound.
        const bottom = base - (i - 1) * STEP + lower;
        this.box(box.x + left + slip, bottom, box.w, box.i, false, box.kind, STEP + lower - top);
        lower = top;
      }
      if (animate && this.dangerLevel() === 2) this.cracks(Math.round(last(this.boxes).x + left), topY);
      if (animate) this.courier(topY, gap);
      if (this.phase === 'save') {
        this.escort(left, topY, gap);
      } else if (this.gift) {
        const gift = this.gift, cx = gift.x + left;
        let y = topY - gap;
        let height = STEP;
        if (this.phase === 'swing') {
          this.guide(cx, y, topY);
          this.aimTarget(topY);
          if (animate && this.pulsing) this.pulseMark(cx, y);
        } else if (this.phase === 'drop') {
          const t = this.t / DROP;
          y += gap * (animate ? .05 * t + .95 * t * t : t);
          if (animate && t > .4) {
            height += Math.round(2 * t * t);
            const trail = Math.round(13 * t * t);
            for (const side of [-1, 1]) {
              const edge = cx + side * (gift.w / 2 + 2);
              this.rect(edge, y - height - trail, 1, trail, '#c3ecff94');
              this.rect(edge + side * 3, y - height + 3, 1, trail / 2, '#e8fcff60');
            }
          }
        } else {
          y = topY + 450*this.t + 400*this.t*this.t;
        }
        this.box(cx, y, gift.w, gift.i, true, gift.kind, height);
        if (this.boxEffect) this.effectMark(cx, y - height, gift.w);
      }
      if (!animate) return;
      for (const b of this.bits) {
        const x = Math.round(b.x + left), y = Math.round(b.y + base);
        if (b.w) {
          g.save();
          g.translate(x, y - STEP/2);
          g.rotate(b.age * 4 * Math.sign(b.vx));
          this.box(0, STEP/2, b.w, b.i, false, b.kind);
          g.restore();
        } else {
          g.globalAlpha = Math.min(1, (b.life-b.age)*7);
          if (b.star) this.spark(x,y,b.color);
          else this.rect(x,y,b.size,b.size,b.color);
          g.globalAlpha = 1;
        }
      }
      if (shake) g.restore();
    }
  }
  window.Tower = Tower;
})();
