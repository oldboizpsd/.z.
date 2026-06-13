/* ============================================================
   成為沼澤 — 全站互動狀態系統 / Global Interaction State
   scrollVelocity · pointerVelocity · idleDuration · chapterProgress
   → 寫入 CSS 變數，驅動四種狀態：
   A 快速移動 · B 一般移動 · C 即將停止 · D 深度停留
   ============================================================ */
(function () {
  const root = document.documentElement;
  const body = document.body;

  const S = {
    scrollVelocity: 0,   // 0..1
    pointerVelocity: 0,  // 0..1
    idleDuration: 0,     // 秒
    activity: 0,         // 綜合移動量 0..1
    idle: 0,             // 0..1 停留深度
    state: 'normal',
    reduceMotion: false,
  };
  window.SwampState = S;

  // ---- scroll ----
  let lastScrollY = window.scrollY;
  let scrollAccum = 0;
  let lastInputTime = performance.now();

  function onScroll() {
    const y = window.scrollY;
    scrollAccum += Math.abs(y - lastScrollY);
    lastScrollY = y;
    lastInputTime = performance.now();
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // ---- pointer ----
  let lastX = null, lastY = null;
  let pointerAccum = 0;
  let mx = 0.5, my = 0.5; // normalized 0..1

  function onMove(e) {
    const x = e.clientX, y = e.clientY;
    if (lastX !== null) {
      pointerAccum += Math.hypot(x - lastX, y - lastY);
    }
    lastX = x; lastY = y;
    mx = x / window.innerWidth;
    my = y / window.innerHeight;
    lastInputTime = performance.now();
  }
  window.addEventListener('pointermove', onMove, { passive: true });

  // 觸控：手指位置作為揭露區域
  function onTouch(e) {
    if (!e.touches || !e.touches.length) return;
    const t = e.touches[0];
    mx = t.clientX / window.innerWidth;
    my = t.clientY / window.innerHeight;
    pointerAccum += 30;
    lastInputTime = performance.now();
  }
  window.addEventListener('touchmove', onTouch, { passive: true });
  window.addEventListener('touchstart', onTouch, { passive: true });

  // ---- 主迴圈 ----
  let lastT = performance.now();
  // 平滑用
  let smX = 0.5, smY = 0.5, smReveal = 200;

  function frame(now) {
    const dt = Math.min(64, now - lastT) / 1000;
    lastT = now;

    // 速度估計（每秒像素 → 正規化）
    const scrollPxPerSec = scrollAccum / Math.max(dt, 0.001);
    scrollAccum = 0;
    const pointerPxPerSec = pointerAccum / Math.max(dt, 0.001);
    pointerAccum = 0;

    // 正規化：~2600px/s 視為最快
    const sTarget = Math.min(1, scrollPxPerSec / 2600);
    const pTarget = Math.min(1, pointerPxPerSec / 2600);
    // 衰減平滑
    S.scrollVelocity += (sTarget - S.scrollVelocity) * (sTarget > S.scrollVelocity ? 0.6 : 0.12);
    S.pointerVelocity += (pTarget - S.pointerVelocity) * (pTarget > S.pointerVelocity ? 0.6 : 0.12);

    S.activity = Math.max(S.scrollVelocity, S.pointerVelocity * 0.85);

    // idle
    S.idleDuration = (now - lastInputTime) / 1000;
    // idle 深度：0.5s 開始浮現，2.0s 完全深度停留
    let idleTarget = (S.idleDuration - 0.5) / 1.5;
    idleTarget = Math.max(0, Math.min(1, idleTarget));
    // 若仍在移動，壓低 idle
    idleTarget *= (1 - Math.min(1, S.activity * 1.6));
    S.idle += (idleTarget - S.idle) * 0.08;

    // 狀態判定
    let state;
    if (S.activity > 0.18) state = 'fast';
    else if (S.idleDuration < 0.5) state = 'normal';
    else if (S.idleDuration < 1.5) state = 'settling';
    else state = 'deep';
    if (state !== S.state) {
      S.state = state;
      body.dataset.state = state;
    }

    // ---- 寫入 CSS 變數 ----
    const rm = S.reduceMotion;
    const vel = S.activity;
    // 方向性模糊 0..5px（攝影仍可辨識）
    const blur = rm ? 0 : (vel * 5).toFixed(2);
    // 位置偏移 0..18px
    const shift = rm ? 0 : (vel * 18).toFixed(1);

    root.style.setProperty('--vel', vel.toFixed(3));
    root.style.setProperty('--idle', S.idle.toFixed(3));
    root.style.setProperty('--image-blur', blur + 'px');
    root.style.setProperty('--image-shift', shift + 'px');
    root.style.setProperty('--audio-intensity', vel.toFixed(3));

    // ---- ENTRY 手電筒座標與半徑 ----
    smX += (mx - smX) * 0.18;
    smY += (my - smY) * 0.18;
    // 揭露半徑：快速移動縮小、停留擴大
    const revealTarget = rm ? 1400 : (150 + (1 - vel) * 230 + S.idle * 900);
    smReveal += (revealTarget - smReveal) * 0.07;
    root.style.setProperty('--mx', (smX * 100).toFixed(2) + '%');
    root.style.setProperty('--my', (smY * 100).toFixed(2) + '%');
    root.style.setProperty('--reveal', smReveal.toFixed(0) + 'px');
    const eblur = rm ? 0 : (1.2 + vel * 3).toFixed(2);
    root.style.setProperty('--entry-blur', eblur + 'px');

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---- 減少動態 ----
  function applyReduceMotion(on) {
    S.reduceMotion = on;
    body.classList.toggle('reduce-motion', on);
  }
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyReduceMotion(true);
  }
  window.SwampState.setReduceMotion = applyReduceMotion;
})();
