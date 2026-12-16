(() => {
  'use strict';

  // All positions and velocities use the same pixel grid on phones and desktops.
  const STEP = 19, START_WIDTH = 84, LIMIT = 108;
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
  const ease = v => 1 - (1 - Math.min(1, v)) ** 3;
  const last = items => items[items.length - 1];

  class Tower {
    constructor(canvas, dispatch) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.dispatch = dispatch;
      this.quiet = matchMedia('(prefers-reduced-motion: reduce)');
      this.resize();
    }
    resize() {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      const unit = Math.min(w / 222, h / 274);
      if (!unit) return;
      this.W = this.canvas.width = Math.round(w / unit);
      this.H = this.canvas.height = Math.round(h / unit);
      this.g.imageSmoothingEnabled = false;
      if (this.boxes) this.paint();
    }
    start() {
      this.boxes = [{ x: 0, w: START_WIDTH, i: -1 }];
      this.bits = [];
      this.festival = 0;
      this.level = this.streak = this.longest = this.scroll = this.camera = 0;
      this.bounce = 0;
      this.spawn();
      this.paint();
    }
    spawn() {
      const support = last(this.boxes);
      this.range = LIMIT - support.w / 2;
      this.dir = this.level % 2 ? -1 : 1;
      this.offset = -this.dir * this.range;
      this.speed = Math.min(185, 77 + 5.25 * this.level);
      this.gift = { x: support.x + this.offset, w: support.w, i: this.level % papers.length };
      this.tolerance = Math.max(4.6, 7 - this.level * .1);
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
      this.festival = Math.max(0, this.festival - dt);
      this.bounce = Math.max(0, this.bounce - dt);
      for (const bit of this.bits) {
        bit.age += dt;
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.vy += (bit.w ? 630 : 235) * dt;
      }
      this.bits = this.bits.filter(bit => bit.age < bit.life);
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
          if (this.t >= .195) this.land();
          break;
        case 'settle': {
          const progress = ease(this.t / .18);
          this.scroll = this.oldScroll + progress;
          this.camera = this.oldCamera + (support.x - this.oldCamera) * progress;
          if (this.t >= .18) this.spawn();
          break;
        }
        case 'miss':
          if (this.t >= .63) {
            this.phase = 'over';
            this.dispatch('end');
          }
          break;
      }
      this.paint();
    }
    land() {
      const support = last(this.boxes), gift = this.gift;
      const d = Math.abs(gift.x - support.x);
      const sign = Math.sign(this.offset);
      this.t = 0;
      if (d >= support.w) {
        this.phase = 'miss';
        this.dispatch('miss');
        return;
      }

      const perfect = d <= this.tolerance;
      this.streak = perfect ? this.streak + 1 : 0;
      this.longest = Math.max(this.streak, this.longest);
      const bonus = perfect && this.streak % 3 === 0;
      if (perfect) {
        gift.x = support.x;
        if (bonus) gift.w = Math.min(START_WIDTH + 24, support.w + 24);
      } else {
        // The part above the previous box stays. Its overhang tumbles away.
        this.bits.push({
          x: support.x + sign * (support.w + d) / 2, y: -STEP * this.level,
          w: d, i: gift.i, vx: sign * 40, vy: -15, age: 0, life: 1.25
        });
        gift.w = support.w - d;
        gift.x = support.x + this.offset / 2;
      }
      this.oldScroll = this.scroll;
      this.oldCamera = this.camera;
      this.boxes.push(gift);
      this.gift = null;
      this.level++;
      if (this.level % 25 === 0 && !this.quiet.matches) this.festival = 2.6;
      if (this.boxes.length > 48) this.boxes.shift();
      this.phase = 'settle';
      this.bounce = this.quiet.matches ? 0 : .18;
      this.scatter(gift, perfect, bonus);
      this.dispatch(bonus ? 'bonus' : perfect ? 'perfect' : 'land');
    }
    scatter(box, perfect, bonus) {
      const colors = perfect ? ['#fff8c4','#ffcf2d','#fff'] : ['#b6d8ff','#fff'];
      const count = this.quiet.matches ? 4 : bonus ? 64 : perfect ? 32 : 14;
      for (let i = 0; i < count; i++) {
        const dir = i % 2 ? 1 : -1;
        this.bits.push({
          x: box.x + dir * (bonus ? Math.random() * box.w * .5 : box.w / 2),
          y: -(this.level - 1) * STEP - (bonus ? 8 : 1),
          vx: dir * (14 + Math.random() * (perfect ? 95 : 43)),
          vy: -9 - Math.random() * (bonus ? 122 : perfect ? 76 : 36),
          life: .16 + Math.random() * (perfect ? .62 : .28), age: 0,
          color: colors[i % colors.length], star: perfect && i % 5 === 0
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
    box(x, bottom, width, index, bow = false) {
      const [shade, mid, face, hi, edge, ribbon] = papers[index];
      const w = Math.max(1, Math.round(width)), left = Math.round(x - w / 2), y = Math.round(bottom) - STEP;
      const stripe = Math.min(9, Math.ceil(w / 6)), center = Math.floor(w / 2);
      const r = (a, b, c, d, fill) => this.rect(left + a, y + b, c, d, fill);
      if (w < 6) {
        r(0, 0, w, STEP, shade);
        r(0, 1, Math.max(1, w - 1), STEP - 2, face);
        r(0, 2, w, 2, ribbon);
        return;
      }
      r(0, 0, w, STEP, ink);
      r(1, 1, w-2, 17, shade);
      r(1, 6, w-3, 11, mid);
      r(1, 6, w-4, 10, face);
      r(1, 6, 1, 9, hi);
      for (let k = 5; k < w - 4; k += 9) {
        const yy = k % 2 ? 10 : 13;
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
      r(band, 1, stripe, 17, edge);
      r(band, 1, Math.max(1, stripe - 1), 4, ribbon);
      r(band, 6, Math.max(1, stripe - 1), 11, ribbon);
      r(band, 1, Math.max(1, stripe - 2), 1, cream);
      if (stripe > 4) r(band + 1, 6, 1, 10, cream);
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
    platform(x, y) {
      const l = Math.round(x - START_WIDTH / 2);
      const r = (a,b,w,h,c) => this.rect(l+a,y+b,w,h,c);
      // The cap of the chimney is the landing pad. The masonry continues below the frame.
      r(7, 17, 70, this.H, ink);
      r(9, 17, 66, this.H, '#542242');
      for (let row = 0; row * 8 + y + 19 < this.H; row++) {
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
      r(64, 19, 11, this.H, '#2b0a3566');
      r(9, 19, 2, this.H, '#ffb1734f');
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
    paint() {
      const g = this.g;
      g.clearRect(0,0,this.W,this.H);
      if (this.festival) this.fireworks();
      const left = this.W / 2 - this.camera;
      const anchor = Math.round(this.H * .85);
      const rise = Math.max(0, this.scroll * STEP - this.H * .23);
      const bounce = Math.sin(this.bounce / .18 * Math.PI) * 2;
      const base = Math.round(anchor + rise + bounce);
      const topY = base - this.level * STEP;
      if (base < this.H) this.platform(left, base);
      const start = Math.max(1, this.level - Math.ceil(this.H/STEP));
      for (let i=start; i<=this.level; i++) {
        const box = this.boxes[this.boxes.length - 1 - this.level + i];
        this.box(box.x + left, base - (i-1)*STEP, box.w, box.i);
      }
      if (this.gift) {
        const gift = this.gift, cx = gift.x + left;
        const gap = Math.min(this.H*.205, 92);
        let y = topY - gap;
        if (this.phase === 'swing') {
          const snapped = Math.abs(this.offset) <= this.tolerance && Math.abs(this.offset) < gift.w;
          // The two dotted lines show the footprint of the moving gift.
          for (const side of [-1,1]) {
            const x = cx + side * (gift.w - 1) / 2;
            for (let i = y+3; i < topY-1; i+=5) this.rect(x,i,1,2,snapped ? '#ffec74' : '#cde6ff99');
          }
          for (let i=0; i<4; i++) this.rect(cx-3+i, y+5+i, 7-i*2, 1, snapped ? '#ffe978' : cream);
        } else if (this.phase === 'drop') {
          const t = this.t / .195;
          y += gap * (.2*t+.8*t*t);
        } else {
          y = topY + 450*this.t + 400*this.t*this.t;
        }
        this.box(cx, y, gift.w, gift.i, true);
      }
      for (const b of this.bits) {
        const x = Math.round(b.x + left), y = Math.round(b.y + base);
        if (b.w) {
          g.save();
          g.translate(x, y - STEP/2);
          g.rotate(b.age * 4 * Math.sign(b.vx));
          this.box(0, STEP/2, b.w, b.i);
          g.restore();
        } else {
          g.globalAlpha = Math.min(1, (b.life-b.age)*7);
          if (b.star) this.spark(x,y,b.color);
          else this.rect(x,y,2,2,b.color);
          g.globalAlpha = 1;
        }
      }
    }
  }
  window.Tower = Tower;
})();
