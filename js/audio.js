/* ============================================================
   成為沼澤 — 環境聲音系統 / Ambient Audio (Web Audio, 合成)
   無外部音檔；以合成低頻空間聲 + 濾波噪聲床表現
   各章節不同音色，緩慢 crossfade，速度提高時密度增加
   ============================================================ */
(function () {
  let ctx = null;
  let started = false;
  let enabled = false;
  let master, droneGain, noiseGain, droneA, droneB, droneFilter, noiseSrc, noiseFilter, noiseHP;
  let curChapter = -1;

  // 各章節聲音預設
  // droneHz 低頻空間音高；noiseHz 噪聲帶通中心（水/風/交通質地）；
  // noiseQ 帶寬；dGain 低頻量；nGain 噪聲量
  const PRESET = [
    { droneHz: 52,  noiseHz: 420,  noiseQ: 0.6, dGain: 0.16, nGain: 0.05 }, // 00 入口：低頻、水滴、玻璃
    { droneHz: 60,  noiseHz: 1500, noiseQ: 0.5, dGain: 0.13, nGain: 0.14 }, // 01 交通、風雨、海浪
    { droneHz: 70,  noiseHz: 900,  noiseQ: 0.8, dGain: 0.11, nGain: 0.08 }, // 02 街道環境
    { droneHz: 44,  noiseHz: 300,  noiseQ: 1.2, dGain: 0.14, nGain: 0.03 }, // 03 空白、遠風、殘響
    { droneHz: 64,  noiseHz: 700,  noiseQ: 0.9, dGain: 0.10, nGain: 0.06 }, // 04 腳步、人聲、草地
    { droneHz: 48,  noiseHz: 520,  noiseQ: 0.7, dGain: 0.15, nGain: 0.09 }, // 05 水面、樹葉、呼吸
  ];

  function makeNoiseBuffer() {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // 棕噪聲（更柔和、低頻）
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // 低頻 drone（兩個失諧振盪器 + lowpass）
    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 320;
    droneFilter.Q.value = 0.4;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;
    droneFilter.connect(droneGain).connect(master);

    droneA = ctx.createOscillator(); droneA.type = 'sine'; droneA.frequency.value = 52;
    droneB = ctx.createOscillator(); droneB.type = 'triangle'; droneB.frequency.value = 52 * 1.005;
    const dgA = ctx.createGain(); dgA.gain.value = 0.7;
    const dgB = ctx.createGain(); dgB.gain.value = 0.3;
    droneA.connect(dgA).connect(droneFilter);
    droneB.connect(dgB).connect(droneFilter);
    droneA.start(); droneB.start();

    // 緩慢 LFO 讓 drone 呼吸
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(droneGain.gain); lfo.start();

    // 噪聲床（棕噪 → 帶通 + 高通）
    noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = makeNoiseBuffer();
    noiseSrc.loop = true;
    noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 500;
    noiseFilter.Q.value = 0.7;
    noiseHP = ctx.createBiquadFilter();
    noiseHP.type = 'highpass';
    noiseHP.frequency.value = 80;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.05;
    noiseSrc.connect(noiseFilter).connect(noiseHP).connect(noiseGain).connect(master);
    noiseSrc.start();

    started = true;
  }

  function setChapter(i, fast) {
    if (!started || i === curChapter) return;
    curChapter = i;
    const p = PRESET[i] || PRESET[0];
    const t = ctx.currentTime;
    const tc = fast ? 0.5 : 0.9; // setTargetAtTime 時間常數（≈1.5–3s 完成）
    droneA.frequency.setTargetAtTime(p.droneHz, t, tc);
    droneB.frequency.setTargetAtTime(p.droneHz * 1.005, t, tc);
    droneGain.gain.setTargetAtTime(p.dGain, t, tc);
    noiseFilter.frequency.setTargetAtTime(p.noiseHz, t, tc);
    noiseFilter.Q.setTargetAtTime(p.noiseQ, t, tc);
    noiseGain.gain.setTargetAtTime(p.nGain, t, tc);
  }

  // 速度反應：交通/風聲的高頻與密度
  function loop() {
    if (started && enabled) {
      const v = (window.SwampState && window.SwampState.activity) || 0;
      const t = ctx.currentTime;
      const p = PRESET[curChapter] || PRESET[0];
      // 快速 → 噪聲量與高頻提高
      noiseGain.gain.setTargetAtTime(p.nGain * (1 + v * 1.8), t, 0.25);
      noiseHP.frequency.setTargetAtTime(80 + v * 900, t, 0.3);
      noiseFilter.frequency.setTargetAtTime(p.noiseHz * (1 + v * 0.5), t, 0.3);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function setEnabled(on) {
    enabled = on;
    if (on && !started) build();
    if (started) {
      if (ctx.state === 'suspended') ctx.resume();
      master.gain.setTargetAtTime(on ? 0.5 : 0.0, ctx.currentTime, 0.6);
    }
  }

  window.SwampAudio = { setEnabled, setChapter, isEnabled: () => enabled };
})();
