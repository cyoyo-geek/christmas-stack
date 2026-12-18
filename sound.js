(() => {
  'use strict';

  // Original 6/8 music box tune in D. Each bar holds bass, two inner
  // voices and six eighth notes. A zero lets the last bell ring out.
  const score = [
    [38, 57, 66,  74, 0, 78, 81, 0, 78],
    [43, 59, 67,  79, 0,  0, 74, 0, 71],
    [47, 62, 66,  73,74, 78, 76, 0, 74],
    [45, 61, 64,  73, 0,  0,  0,69, 73],
    [43, 59, 62,  74, 0, 79, 83, 0, 79],
    [42, 57, 62,  81, 0,  0, 78, 0, 74],
    [40, 59, 67,  71,74, 79, 78, 0, 76],
    [45, 61, 64,  76, 0,  0,  0, 0, 69],
    [38, 57, 66,  74, 0, 78, 81, 0, 78],
    [43, 59, 67,  79,81, 83, 86, 0, 83],
    [47, 62, 66,  81, 0, 78, 74, 0, 71],
    [45, 61, 64,  76, 0,  0,  0, 0, 73],
    [43, 59, 62,  74, 0, 76, 79, 0, 83],
    [45, 61, 64,  81, 0,  0, 76,78, 76],
    [38, 57, 66,  74, 0,  0,  0, 0,  0],
    [45, 61, 64,   0, 0, 69, 73, 0, 76]
  ];

  let audio, bell, mix, music, timer, sleepTimer, next, beat = 0;
  let scene = 'home', enabled = true, unlocked = false;
  const hz = n => 440 * 2 ** ((n - 69) / 12);

  function note(bus, wave, pitch, time, duration, level, slide) {
    const voice = audio.createOscillator();
    const gain = audio.createGain();
    if (typeof wave === 'string') voice.type = wave;
    else voice.setPeriodicWave(wave);
    voice.frequency.setValueAtTime(hz(pitch), time);
    if (slide != null) voice.frequency.exponentialRampToValueAtTime(hz(slide), time + duration * .86);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + .007);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    voice.connect(gain).connect(bus);
    voice.start(time);
    voice.stop(time + duration);
  }

  // Filtered noise with a downward sweep and optional flutter, used for the
  // comic "raspberry" taunt. All synthesised locally - no audio assets.
  function noise(bus, time, duration, level, from, to, flutter) {
    const length = Math.ceil(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.15;
    band.frequency.setValueAtTime(from, time);
    band.frequency.exponentialRampToValueAtTime(to, time + duration * .9);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    source.connect(band).connect(gain).connect(bus);
    if (flutter) {
      const lfo = audio.createOscillator();
      const depth = audio.createGain();
      lfo.frequency.value = 18;
      depth.gain.value = 44;
      lfo.connect(depth).connect(band.frequency);
      lfo.start(time);
      lfo.stop(time + duration);
    }
    source.start(time);
    source.stop(time + duration);
  }

  function schedule() {
    if (audio.state !== 'running') return;
    const play = scene === 'play';
    const step = 20 / (play ? 108 : 90);
    // Skip missed time if the tab or audio device stalled.
    next = Math.max(next, audio.currentTime);
    while (next < audio.currentTime + .16) {
      if (play && document.getElementById('app').dataset.night === 'true') {
        const root = [38,38,34,33][Math.floor(beat/8)%4];
        if (beat%4===0) note(music,'sine',root,next,1.75,.075,root-1);
        if (beat%8===2) note(music,bell,root+31,next,1.95,.035);
        next += .31;
        beat++;
        continue;
      }
      const bar = score[Math.floor(beat / 6) % score.length];
      const i = beat % 6;
      const melody = bar[3 + i];
      if (melody) {
        note(music, bell, melody, next, .82, i % 3 ? .043 : .061);
        if (i === 0) note(music, 'sine', melody + 12, next + .015, .27, .014);
      }
      if (i % 3 === 0) {
        note(music, 'triangle', bar[0] + (i ? 7 : 0), next, step * 4, i ? .068 : .105);
      } else {
        const chordTone = bar[i % 3];
        note(music, 'triangle', chordTone, next, step * 2.4, .04);
        if (play && i === 5) note(music, bell, chordTone + 12, next, .18, .017);
      }
      next += step;
      beat++;
    }
  }

  function fade(bus) {
    if (!bus) return;
    bus.gain.setTargetAtTime(0, audio.currentTime, .008);
    setTimeout(() => bus.disconnect(), 70);
  }

  const audible = () => enabled && unlocked && scene !== 'pause' && !document.hidden;

  function sync(fresh = false) {
    clearTimeout(sleepTimer);
    clearInterval(timer);
    fade(music);
    music = null;
    if (fresh || !audible() || audio?.state === 'closed') {
      fade(mix);
      mix = null;
    }
    if (!audible()) {
      const context = audio;
      if (context?.state === 'running' && (!enabled || document.hidden)) {
        sleepTimer = setTimeout(() => {
          if ((!enabled || document.hidden) && context === audio && context.state === 'running') {
            context.suspend().catch(() => {});
          }
        }, 80);
      }
      return;
    }
    if (!audio || audio.state === 'closed') {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        bell = audio.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, .24, .09, .17, 0, .045]));
      } catch {
        audio = null;
        return; // Browsers without Web Audio can still play.
      }
    }
    if (audio.state !== 'running') audio.resume().catch(() => {});
    if (!mix) {
      mix = audio.createGain();
      mix.connect(audio.destination);
    }
    if (scene === 'end' || scene === 'review') return;
    music = audio.createGain();
    music.connect(mix);
    next = audio.currentTime + .04;
    schedule();
    timer = setInterval(schedule, 90);
  }

  // 0 off, 1 light (default), 2 full. Only the taunt layer is gated by this.
  let taunt = 1;
  function setTaunt(value) {
    taunt = Math.max(0, Math.min(2, Number(value) || 0));
  }

  function fx(event, streak = 1, kind = 'normal') {
    if (!mix) return;
    const now = audio.currentTime;
    const chime = (notes, gap, level, delay = 0) => {
      notes.forEach((pitch, i) => note(mix, bell, pitch, now + delay + i * gap, .57, level));
    };
    switch (event) {
      case 'heartbeat':
        note(mix,'sine',40,now,.31,.16,27);
        note(mix,'sine',37,now+.17,.24,.10,26);
        break;
      case 'thunder':
        for (let i=0;i<6;i++) note(mix,'triangle',49-i*2,now+i*.054,.89,.056,23);
        break;
      case 'tap':
        note(mix, 'triangle', 76, now, .105, .12, 84);
        break;
      case 'drop':
        note(mix, 'triangle', 74, now, .21, .10, 49);
        break;
      case 'rough':
      case 'land':
        if (event === 'rough') {
          note(mix, 'sine', 53, now, .17, .24, 31);
          note(mix, 'triangle', 69, now + .023, .064, .07, 38);
          note(mix, 'sine', 42, now + .089, .13, .09, 28);
        } else {
          note(mix, 'sine', 62, now, .2, .18, 42);
          note(mix, 'triangle', 71, now, .068, .095, 67);
        }
        if (kind === 'gold') chime([86, 90], .06, .07, .06);
        else if (kind === 'candy') {
          note(mix, 'sine', 83, now + .05, .22, .09, 95);
          note(mix, 'sine', 88, now + .12, .2, .07);
        } else if (kind === 'ginger') {
          note(mix, 'triangle', 69, now + .04, .14, .09, 76);
          note(mix, 'triangle', 76, now + .13, .13, .07, 81);
        }
        break;
      case 'perfect': {
        const root = [74, 78, 81, 83, 86][Math.min(4, Math.max(0, streak - 1))];
        chime([root, root + 7], .065, .128);
        if (kind === 'gold') chime([88, 93], .055, .075, .13);
        break;
      }
      case 'bonus':
        chime([74, 78, 81, 86, 90], .075, .107, .09);
        if (kind === 'gold') chime([93, 98], .05, .08, .46);
        break;
      case 'streak':
        chime([74, 78, 81, 86, 90, 93], .07, .112, .07);
        chime([86, 93], .045, .08, .52);
        break;
      case 'near':
        note(mix, 'triangle', 72, now, .16, .10, 66);
        note(mix, bell, 79, now + .07, .26, .055);
        break;
      case 'cheer': {
        // Rising bright arpeggio + a little child-like "yay" glide.
        const root = 81 + Math.min(4, Math.max(0, streak - 1)) * 2;
        chime([root, root + 4, root + 7], .055, .085);
        note(mix, 'sine', root + 12, now + .09, .3, .045, root + 19);
        if (taunt >= 2) chime([root + 12, root + 16], .045, .05, .26);
        break;
      }
      case 'taunt': {
        if (!taunt) break; // mood off: no comic layer at all
        // Comic raspberry: filtered noise sweep + a low wobbling buzz.
        // Light is a brief, quiet puff; full adds a second burst and giggle.
        const strength = taunt >= 2 ? 1.35 : 1;
        noise(mix, now, taunt >= 2 ? .24 : .17, .052 * strength, 520, 130, true);
        note(mix, 'sawtooth', 46, now, taunt >= 2 ? .2 : .14, .035 * strength, 33);
        if (taunt >= 2) {
          noise(mix, now + .28, .15, .04, 460, 120, true);
          note(mix, 'triangle', 76, now + .34, .12, .045, 88);
        }
        break;
      }
      case 'boing': {
        // Springy descent that lands flat - the comic fall coda.
        note(mix, 'triangle', 66, now, .26, .1, 43);
        note(mix, 'sine', 57, now + .1, .34, .08, 36);
        if (taunt >= 2) note(mix, 'triangle', 69, now + .2, .2, .05, 45);
        break;
      }
      case 'rescue':
        chime([74, 79, 83, 88], .072, .11, .03);
        break;
      case 'melt':
        // Ice cracking upward, then a soft settling chime.
        for (let i=0;i<4;i++) note(mix,'triangle',88-i*5,now+i*.045,.09,.06,72-i*8);
        chime([81, 88], .077, .07, .2);
        break;
      case 'bell':
        chime([93, 100], .055, .09);
        break;
      case 'bellCrash':
        // Comic cascade of bells as the tower gives way.
        for (let i=0;i<7;i++) note(mix,bell,88-((i*3)%9),now+i*.052,.3,.055,80-i*6);
        chime([74, 69, 64], .085, .085, .38);
        break;
      case 'coldWind':
        // A short low gust, then a high whistle tail.
        for (let i=0;i<4;i++) note(mix,'triangle',52+i*3,now+i*.055,.42,.05,40+i*2);
        note(mix,'sine',84,now+.1,.34,.045,79);
        break;
      case 'listDone':
        chime([74, 78, 81, 86, 88], .068, .105);
        chime([86, 90, 93], .055, .078, .38);
        break;
      case 'save':
        note(mix, 'triangle', 55, now, .32, .12, 81);
        chime([78, 81, 86, 93], .09, .1, .22);
        chime([90, 93], .08, .074, .74);
        break;
      case 'chime':
        // Slow-time shimmer: a downward glass run that feels like time stretching.
        for (let i=0;i<5;i++) note(mix,bell,90-i*3,now+i*.055,.42,.055,88-i*9);
        note(mix,'sine',57,now,.5,.09,40);
        break;
      case 'recharge':
        chime([81, 86, 90, 93], .06, .09);
        break;
      case 'fly':
        // Sleigh-bell whiz: a short high run sweeping past the listener.
        for (let i=0;i<4;i++) note(mix,bell,94-i*4,now+i*.045,.12,.045,84-i*8);
        break;
      case 'catch':
        // Soft pop as the parcel lands in the slot.
        note(mix, 'sine', 74, now, .12, .12, 88);
        note(mix, bell, 92, now + .05, .16, .05);
        break;
      case 'usegift': {
        // Blessing rises, curse dips — signalled by the gift kind.
        const bad = kind === 'banana' || kind === 'ink';
        if (bad) {
          note(mix, 'sawtooth', 58, now, .2, .07, 43);
          note(mix, 'triangle', 64, now + .09, .16, .06, 49);
        } else {
          chime([78, 83, 90], .055, .085);
          note(mix, 'sine', 95, now + .12, .22, .045, 101);
        }
        break;
      }
      case 'blocked':
        // Dull thud: the guard swatted a curse away.
        note(mix, 'sine', 48, now, .18, .14, 38);
        chime([79, 83], .06, .06, .1);
        break;
      case 'rebuild':
        // Slivers tumble away, then a firm re-set chime.
        for (let i=0;i<4;i++) note(mix,'triangle',70-i*6,now+i*.04,.1,.06,52-i*6);
        chime([74, 81, 86], .08, .1, .2);
        break;
      case 'miss':
        note(mix, 'triangle', 73, now, .32, .12, 49);
        note(mix, 'sine', 49, now + .12, .24, .24, 24);
        note(mix, 'triangle', 57, now + .34, .22, .09, 37);
        break;
      case 'collapse': {
        // Collapse grade rides the streak slot: 1 light, 2 tumble, 3 avalanche.
        const tier = Math.max(1, Math.min(3, streak));
        note(mix, 'triangle', 55, now, .34, .13, 36);
        if (tier >= 2) {
          for (let i = 0; i < 3; i++)
            note(mix, 'triangle', 62 - i * 4, now + .09 + i * .075, .22, .1, 44 - i * 5);
        }
        if (tier === 3) {
          note(mix, 'sine', 33, now + .06, .72, .17, 24);
          for (let i = 0; i < 4; i++)
            note(mix, bell, 78 - i * 3, now + .18 + i * .09, .3, .07, 70 - i * 6);
        }
        break;
      }
      case 'record':
        chime([74, 78, 81, 86], .098, .122, .19);
        chime([74, 78, 81], .036, .075, .61);
        break;
    }
  }

  window.Bells = {
    unlock() {
      unlocked = true;
      if (!audible()) return;
      if (!mix || audio.state === 'closed') sync();
      else if (audio.state !== 'running') audio.resume().catch(() => {});
    },
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      sync();
    },
    scene(value, fresh = false) {
      if (scene === value && !fresh) return;
      if (fresh || (scene !== 'pause' && value !== 'pause')) beat = 0;
      scene = value;
      sync(fresh);
    },
    setTaunt,
    fx
  };
  document.addEventListener('visibilitychange', () => sync());
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
})();
