/* ============================================================
   成為沼澤 — 場景編排 / Scene orchestration
   聲音詢問 · 章節導覽 · 進度 · 揭露 · scroll-scrub · 控制
   ============================================================ */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- 開場聲音詢問 ---------- */
  const gate = $('#sound-gate');
  const onboard = $('#onboard');
  let onboardDismissed = false;
  function dismissOnboard() {
    if (onboardDismissed) return;
    onboardDismissed = true;
    if (onboard) onboard.classList.add('hide');
  }
  function closeGate(withSound) {
    gate.classList.add('gone');
    if (withSound) {
      window.SwampAudio.setEnabled(true);
      setSoundBtn(true);
    }
    setTimeout(() => { gate.style.display = 'none'; }, 1500);
    // 進場引導：教學「移動 / 停留」，第一次捲動或 9 秒後淡出
    setTimeout(() => { if (onboard && !onboardDismissed) onboard.classList.add('show'); }, 900);
    setTimeout(dismissOnboard, 9000);
    window.addEventListener('scroll', () => {
      if (window.scrollY > window.innerHeight * 0.35) dismissOnboard();
    }, { passive: true });
  }
  $('#gate-sound').addEventListener('click', () => closeGate(true));
  $('#gate-mute').addEventListener('click', () => closeGate(false));

  /* ---------- 控制：聲音 / 減少動態 ---------- */
  const soundBtn = $('#ctl-sound');
  const motionBtn = $('#ctl-motion');
  function setSoundBtn(on) { soundBtn.classList.toggle('on', on); soundBtn.querySelector('.lbl').textContent = on ? '聲音 開' : '聲音 關'; }
  soundBtn.addEventListener('click', () => {
    const on = !window.SwampAudio.isEnabled();
    window.SwampAudio.setEnabled(on);
    setSoundBtn(on);
  });
  motionBtn.addEventListener('click', () => {
    const on = !document.body.classList.contains('reduce-motion');
    window.SwampState.setReduceMotion(on);
    motionBtn.classList.toggle('on', on);
    motionBtn.querySelector('.lbl').textContent = on ? '減少動態 開' : '減少動態';
  });
  if (document.body.classList.contains('reduce-motion')) {
    motionBtn.classList.add('on'); motionBtn.querySelector('.lbl').textContent = '減少動態 開';
  }

  /* ---------- 章節資料 ---------- */
  const chapters = [
    { id: 'entry', num: '00', name: 'ENTRY｜記憶入口' },
    { id: 'c1', num: '01', name: '風和雨比呼吸快' },
    { id: 'c2', num: '02', name: '臺北恰恰好' },
    { id: 'c3', num: '03', name: '空空的世界' },
    { id: 'c4', num: '04', name: '還好你們都在' },
    { id: 'c5', num: '05', name: '成為沼澤' },
  ];

  /* ---------- 建立導覽 ---------- */
  const nav = $('#nav');
  chapters.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'nav-item';
    b.dataset.target = c.id;
    b.setAttribute('aria-label', c.num + ' ' + c.name);
    b.innerHTML = `<span class="nav-name">${c.name}</span><span class="nav-num">${c.num}</span><span class="nav-tick"></span>`;
    b.addEventListener('click', () => {
      const el = document.getElementById(c.id);
      window.scrollTo({ top: el.offsetTop + 4, behavior: 'smooth' });
    });
    nav.appendChild(b);
  });
  const navItems = $$('.nav-item', nav);

  /* ---------- 章節進入：導覽高亮 + 切換聲音 + 互動提示 ---------- */
  const hintToast = $('#hint-toast');
  const CHAPTER_HINTS = [
    '',                              // 00 由進場引導負責
    '快速捲動，影像來不及看清；停下，它便恢復清楚',  // 01
    '游標靠近或停留，城市恢復原色',           // 02
    '停下，消失的人與細節會短暫回來',          // 03
    '停下，左右的人會慢慢靠近',              // 04
    '繼續向下，影像一層層疊合成沼澤',          // 05
  ];
  const hintShown = new Set();
  let hintTimer = null;
  function showChapterHint(idx) {
    if (!hintToast || hintShown.has(idx) || !CHAPTER_HINTS[idx]) return;
    hintShown.add(idx);
    hintToast.innerHTML = '<span class="dot"></span><p>' + CHAPTER_HINTS[idx] + '</p>';
    hintToast.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintToast.classList.remove('show'), 4600);
  }

  const secEls = chapters.map(c => document.getElementById(c.id));
  let activeIdx = -1;
  const navObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const idx = secEls.indexOf(e.target);
        if (idx !== activeIdx) {
          activeIdx = idx;
          navItems.forEach((n, k) => n.classList.toggle('active', k === idx));
          if (window.SwampAudio) window.SwampAudio.setChapter(idx, window.SwampState.activity > 0.2);
          if (idx > 0) showChapterHint(idx);
        }
      }
    });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
  secEls.forEach(el => navObs.observe(el));

  /* ---------- 詩句 / 圖片 揭露 ---------- */
  const revObs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('is-in'); });
  }, { rootMargin: '-12% 0px -12% 0px', threshold: 0.1 });
  // .line 與 .frame.reveal 都觀察；.line 之後仍受 idle 控制（見下）
  $$('.frame.reveal').forEach(el => revObs.observe(el));

  /* 詩句行：進入視野後「達到一般/停留狀態」才浮現，快速滑過則維持低透明。
     注意：排除 [data-at] 內由 scroll-scrub 控制的詩句，避免一次全部浮現重疊。 */
  const lineEls = $$('.line').filter(el => !el.closest('[data-at]'));
  const lineInView = new Set();
  const lineObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) lineInView.add(e.target);
      else { lineInView.delete(e.target); }
    });
  }, { rootMargin: '-18% 0px -22% 0px', threshold: 0.1 });
  lineEls.forEach(el => lineObs.observe(el));

  /* ---------- 進度光點 ---------- */
  const drop = $('#progress .drop');
  const toTop = $('#to-top');
  $('#to-top-btn').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* ---------- 水平移動段落（廟宇組圖） ---------- */
  const htracks = $$('[data-htrack]').map(t => ({ el: t, wrap: t.parentElement }));
  function updateHTracks() {
    htracks.forEach(h => {
      const r = h.wrap.getBoundingClientRect();
      const vh = window.innerHeight;
      // 當段落通過視野時，水平平移軌道
      const span = vh + r.height;
      let p = (vh - r.top) / span;
      p = Math.max(0, Math.min(1, p));
      const max = Math.max(0, h.el.scrollWidth - h.wrap.clientWidth);
      h.el.style.transform = 'translate3d(' + (-p * max).toFixed(1) + 'px,0,0)';
    });
  }

  /* ---------- scroll-scrub：sticky 舞台 ---------- */
  const scrubs = $$('.chapter[data-scrub]').map(sec => ({
    sec,
    mode: sec.dataset.mode || 'sequence',
    layers: $$('.layer, .swamp-layer', sec).filter(l => l.dataset.idx !== undefined),
    texts: $$('[data-at]', sec),
  }));

  function updateScrub() {
    scrubs.forEach(s => {
      const r = s.sec.getBoundingClientRect();
      const total = s.sec.offsetHeight - window.innerHeight;
      let p = total > 0 ? (-r.top) / total : 0;
      p = Math.max(0, Math.min(1, p));
      s.sec.style.setProperty('--chapter-progress', p.toFixed(3));

      if (s.layers.length) {
        const n = s.layers.length;
        if (s.mode === 'stack') {
          // 累加：依進度逐層加入
          const upto = Math.floor(p * n + 0.0001);
          s.layers.forEach(l => {
            const idx = +l.dataset.idx;
            l.classList.toggle('show', idx <= upto);
          });
        } else {
          // 序列：顯示當前一張（含前一張殘留交叉淡出）
          const cur = Math.min(n - 1, Math.floor(p * n));
          s.layers.forEach(l => {
            const idx = +l.dataset.idx;
            l.classList.toggle('show', idx === cur);
          });
        }
      }

      // 文字：到達區段 + 非快速 才浮現
      s.texts.forEach(t => {
        const at = +t.dataset.at;
        const until = t.dataset.until !== undefined ? +t.dataset.until : 1.01;
        const inRange = p >= at && p <= until;
        if (inRange && window.SwampState.activity < 0.22) t.classList.add('is-in');
        if (!inRange && (p < at - 0.04 || p > until + 0.04)) t.classList.remove('is-in');
      });
    });
  }

  /* ---------- 主更新迴圈 ---------- */
  const docEl = document.documentElement;
  function tick() {
    // 進度
    const sc = window.scrollY;
    const max = docEl.scrollHeight - window.innerHeight;
    const f = max > 0 ? sc / max : 0;
    if (drop) drop.style.top = (f * 100).toFixed(2) + '%';
    toTop.classList.toggle('show', f > 0.93);

    // 詩句行：在視野內且狀態非 fast 時浮現
    const calm = window.SwampState.activity < 0.22;
    if (calm) {
      lineInView.forEach(el => el.classList.add('is-in'));
    }

    updateScrub();
    updateHTracks();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  /* ---------- 鍵盤：Esc 移除焦點 ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.activeElement) document.activeElement.blur();
  });

  /* ---------- 尾聲：漸黑 → 打字機獻詞 → 上卷名單 ---------- */
  const ending = $('#ending');
  const dedText = $('#ded-text');
  const dedEl = $('.dedication');
  const caret = $('.caret');
  const roll = $('#roll');
  const DED = '獻給那段美好的友誼 — 宸宇';
  let endingPlayed = false;
  let endingTimers = [];
  const clearEnding = () => { endingTimers.forEach(clearTimeout); endingTimers = []; };
  const after = (ms, fn) => endingTimers.push(setTimeout(fn, ms));

  function playEnding() {
    if (endingPlayed) return;
    endingPlayed = true;
    ending.classList.add('show');                  // 漸黑

    if (document.body.classList.contains('reduce-motion')) {
      dedText.textContent = DED; caret.classList.add('done');
      after(3200, () => { dedEl.classList.add('fade'); after(1300, () => roll.classList.add('static')); });
      return;
    }

    // 打字機
    after(2000, () => {
      let i = 0;
      (function type() {
        if (i <= DED.length) {
          dedText.textContent = DED.slice(0, i);
          i++;
          after(135, type);
        } else {
          caret.classList.add('done');
          after(1900, () => {                       // 獻詞淡出
            dedEl.classList.add('fade');
            after(1300, () => roll.classList.add('run'));   // 名單上卷
          });
        }
      })();
    });
  }
  function resetEnding() {
    endingPlayed = false; clearEnding();
    ending.classList.remove('show');
    dedEl.classList.remove('fade');
    roll.classList.remove('run', 'static');
    dedText.textContent = ''; caret.classList.remove('done');
  }
  const epi = document.getElementById('epilogue');
  new IntersectionObserver((es) => {
    es.forEach(e => {
      if (e.isIntersecting) playEnding();
      else if (e.boundingClientRect.top > 0) resetEnding();   // 往上離開 → 可重播
    });
  }, { rootMargin: '-38% 0px -12% 0px', threshold: 0 }).observe(epi);

  /* 移除 preload 鎖 */
  window.addEventListener('load', () => document.body.classList.remove('preload'));
  setTimeout(() => document.body.classList.remove('preload'), 1200);
})();
