(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l15 8-15 8z"/></svg>';
  var playlist = []; // every playable/viewable item, in page order
  var cur = -1;

  fetch('content.json', { credentials: 'same-origin' })
    .then(function (r) { if (r.status === 401) { location.reload(); throw 0; } return r.json(); })
    .then(render)
    .catch(function (e) { if (e) $('sections').innerHTML = '<p>Could not load demos.</p>'; });

  function render(c) {
    document.title = 'Reagvis Labs — ' + (c.title || 'Product Demos');
    if (c.eyebrow) $('eyebrow').textContent = c.eyebrow;
    // Heading: highlight `taglineEm` if given, otherwise the last two words.
    var tag = String(c.tagline || c.title || '').replace(/\.\s*$/, '');
    var em = c.taglineEm && tag.indexOf(c.taglineEm) !== -1 ? c.taglineEm : null;
    $('h1').innerHTML = em
      ? esc(tag).replace(esc(em), '<em>' + esc(em) + '</em>') + '.'
      : esc(tag).replace(/(\S+\s*\S*)$/, '<em>$1.</em>');
    $('sub').textContent = c.subtitle || '';
    var nav = '', out = '';
    (c.sections || []).forEach(function (s) {
      nav += '<a href="#' + esc(s.id) + '">' + esc(s.label) + '</a>';
      out += '<section id="' + esc(s.id) + '"><div class="sec-head"><h2>' + esc(s.label) + '</h2>' + (s.intro ? '<span>' + esc(s.intro) + '</span>' : '') + '</div>';
      if (s.steps) {
        out += '<ol class="steps">';
        s.steps.forEach(function (st, k) {
          out += '<li class="step"><span class="step-n">' + ('0' + (k + 1)).slice(-2) + '</span>' +
            (st.tag ? '<span class="tag">' + esc(st.tag) + '</span>' : '') +
            '<h3>' + esc(st.title) + '</h3><p>' + esc(st.text) + '</p></li>';
        });
        out += '</ol>';
        if (s.note) out += '<p class="steps-note">' + esc(s.note) + '</p>';
      }
      if (s.items) {
        out += '<div class="grid' + (s.featured ? ' featured' : '') + '">';
        s.items.forEach(function (it) {
          if (it.comingSoon || !it.video) {
            out += '<div class="card soon"><div class="thumb"><span class="tag">Coming soon</span>' +
              (it.duration ? '<span class="dur">' + esc(it.duration) + '</span>' : '') +
              '</div><div class="card-body">' + (it.tag ? '<span class="tag soft">' + esc(it.tag) + '</span>' : '') +
              '<h3>' + esc(it.title) + '</h3><p>' + esc(it.text) + '</p></div></div>';
            return;
          }
          var steps = (it.steps || []).slice().sort(function (a, b) { return a.start - b.start; });
          var i = playlist.push({ kind: 'video', src: it.video, poster: it.poster, title: it.title, text: it.text, tag: s.label, steps: steps.length ? steps : null }) - 1;
          out += '<div class="item"><button class="card" type="button" data-i="' + i + '"><div class="thumb">' +
            (it.poster ? '<img src="' + esc(it.poster) + '" alt="" loading="lazy">' : '') +
            '<span class="playicon">' + PLAY + '</span>' + (it.duration ? '<span class="dur">' + esc(it.duration) + '</span>' : '') +
            '</div><div class="card-body"><span class="tag">' + esc(it.tag || s.label) + '</span><h3>' + esc(it.title) + '</h3><p>' + esc(it.text) + '</p></div></button>' +
            stripHtml(playlist[i].steps, i) + '</div>';
        });
        out += '</div>';
      }
      if (s.gallery) {
        out += '<div class="gallery">';
        s.gallery.forEach(function (g) {
          var i = playlist.push({ kind: 'image', src: g.image, title: g.title, text: g.text, tag: s.label }) - 1;
          out += '<button class="card" type="button" data-i="' + i + '"><div class="thumb"><img src="' + esc(g.image) + '" alt="' + esc(g.title) + '" loading="lazy"></div>' +
            '<div class="card-body"><h3>' + esc(g.title) + '</h3><p>' + esc(g.text) + '</p></div></button>';
        });
        out += '</div>';
      }
      out += '</section>';
    });
    $('nav').innerHTML = nav;
    $('sections').innerHTML = out;
    $('sections').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]');
      if (!b) return;
      var i = +b.dataset.i;
      if (b.dataset.k != null) open(i, playlist[i].steps[+b.dataset.k].start);
      else open(i);
    });
    if (!playlist.length) $('playAll').hidden = true;
  }

  // ---- step strips (under each card and in the player) ----
  // Each video can carry steps [{start, tag, title, text}]. The box for the current
  // time is "active" (with a progress bar), earlier ones "done", later ones "next".
  function stripHtml(steps, i) {
    if (!steps) return '';
    var h = '<ol class="vsteps' + (steps.length > 4 ? ' many' : '') + '" data-for="' + i + '" style="--n:' + steps.length + '">';
    steps.forEach(function (st, k) {
      h += '<li><button class="vstep" type="button" data-i="' + i + '" data-k="' + k + '" title="Play from ' + fmt(st.start) + '">' +
        '<span class="vs-top"><span class="vs-n">' + ('0' + (k + 1)).slice(-2) + '</span>' +
        '<span class="vs-at">' + fmt(st.start) + '</span></span>' +
        (st.tag ? '<span class="tag">' + esc(st.tag) + '</span>' : '') +
        '<span class="vs-h">' + esc(st.title) + '</span><span class="vs-p">' + esc(st.text) + '</span>' +
        '<span class="vbar" aria-hidden="true"><i></i></span></button></li>';
    });
    return h + '</ol>';
  }
  function paint(ol, steps, t, dur) {
    if (!ol || !steps) return;
    var a = -1, k;
    for (k = 0; k < steps.length; k++) if (t >= steps[k].start - 0.05) a = k;
    ol.classList.add('live');
    var boxes = ol.querySelectorAll('.vstep');
    for (k = 0; k < boxes.length; k++) {
      var el = boxes[k], bar = el.querySelector('.vbar i');
      el.classList.toggle('done', k < a);
      el.classList.toggle('active', k === a);
      el.classList.toggle('next', k > a);
      if (k === a) {
        var end = k + 1 < steps.length ? steps[k + 1].start : (isFinite(dur) && dur > steps[k].start ? dur : steps[k].start + 1);
        bar.style.width = Math.min(100, Math.max(0, (t - steps[k].start) / (end - steps[k].start) * 100)) + '%';
        el.setAttribute('aria-current', 'step');
      } else {
        bar.style.width = '0';
        el.removeAttribute('aria-current');
      }
    }
  }
  function cardStrip(i) { return $('sections').querySelector('.vsteps[data-for="' + i + '"]'); }

  // ---- presenter / theatre ----
  var th = $('th'), stage = $('thStage');
  var ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l14 8-14 8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
    fwd: '<svg viewBox="0 0 24 24"><path d="M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z"/></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 5V4L8 9zm12.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 5V4L8 9zm12.6 3l2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z"/></svg>',
    fs: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z"/></svg>'
  };
  var SPEEDS = [1, 1.25, 1.5, 2, 0.75];
  var player = null; // { el, v } of the current video
  var idleTimer = null;
  var volume = 1, muted = false, speed = 1; // remembered across videos

  function fmt(t) {
    if (!isFinite(t)) t = 0;
    t = Math.floor(t);
    return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
  }

  // Controls show on mouse move / tap / key press, hide after 2.5s while playing.
  function wake() {
    th.classList.remove('idle');
    if (player) player.el.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(sleep, 2500);
  }
  function sleep() {
    if (!player || player.v.paused || player.dragging) return;
    th.classList.add('idle');
    player.el.classList.add('idle');
  }

  function buildPlayer(it, idx) {
    var el = document.createElement('div');
    el.className = 'player paused';
    el.innerHTML =
      '<video playsinline preload="auto"></video>' +
      '<div class="pl-big" aria-hidden="true">' + ICON.play + '</div>' +
      '<div class="pl-flash l">« 10s</div><div class="pl-flash r">10s »</div>' +
      '<div class="pl-ctrls">' +
        '<div class="pl-seek" role="slider" aria-label="Seek" tabindex="0"><div class="pl-track"><div class="pl-buf"></div><div class="pl-fill"></div><div class="pl-knob"></div></div><div class="pl-tip">0:00</div></div>' +
        '<div class="pl-row">' +
          '<button class="pl-btn" data-a="back" type="button" title="Back 10s (J)">' + ICON.back + '</button>' +
          '<button class="pl-btn" data-a="play" type="button" title="Play / pause (Space)">' + ICON.play + '</button>' +
          '<button class="pl-btn" data-a="fwd" type="button" title="Forward 10s (L)">' + ICON.fwd + '</button>' +
          '<span class="pl-time">0:00 / 0:00</span>' +
          '<span class="pl-sp"></span>' +
          '<button class="pl-btn" data-a="mute" type="button" title="Mute (M)">' + ICON.vol + '</button>' +
          '<input class="pl-vol" type="range" min="0" max="1" step="0.05" aria-label="Volume">' +
          '<button class="pl-btn" data-a="speed" type="button" title="Playback speed">1×</button>' +
          '<button class="pl-btn" data-a="fs" type="button" title="Fullscreen (F)">' + ICON.fs + '</button>' +
        '</div>' +
      '</div>';
    var v = el.querySelector('video');
    var q = function (s) { return el.querySelector(s); };
    var p = { el: el, v: v, dragging: false };
    v.src = it.src;
    if (it.poster) v.poster = it.poster;
    v.volume = volume; v.muted = muted; v.playbackRate = speed;
    v.disablePictureInPicture = true;
    v.oncontextmenu = function () { return false; };

    var playBtn = q('[data-a="play"]'), muteBtn = q('[data-a="mute"]'), speedBtn = q('[data-a="speed"]');
    var fill = q('.pl-fill'), buf = q('.pl-buf'), knob = q('.pl-knob'), time = q('.pl-time'), seek = q('.pl-seek'), tip = q('.pl-tip'), vol = q('.pl-vol');
    vol.value = muted ? 0 : volume;
    speedBtn.textContent = speed + '×';

    function syncPlay() {
      el.classList.toggle('paused', v.paused);
      playBtn.innerHTML = v.paused ? ICON.play : ICON.pause;
      if (v.paused) wake();
    }
    function syncTime() {
      var pct = v.duration ? (v.currentTime / v.duration) * 100 : 0;
      fill.style.width = pct + '%'; knob.style.left = pct + '%';
      time.textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration);
    }
    function syncBuf() {
      if (v.buffered.length && v.duration) buf.style.width = (v.buffered.end(v.buffered.length - 1) / v.duration) * 100 + '%';
    }
    function syncVol() {
      muteBtn.innerHTML = (v.muted || v.volume === 0) ? ICON.mute : ICON.vol;
      vol.value = v.muted ? 0 : v.volume;
    }
    v.addEventListener('play', syncPlay); v.addEventListener('pause', syncPlay);
    v.addEventListener('timeupdate', syncTime); v.addEventListener('loadedmetadata', syncTime);
    v.addEventListener('progress', syncBuf); v.addEventListener('volumechange', syncVol);

    // Step strips: repaint on every frame while playing (smooth bar), and on seek.
    function syncSteps() {
      if (!it.steps) return;
      paint($('thSteps').querySelector('.vsteps'), it.steps, v.currentTime, v.duration);
      paint(cardStrip(idx), it.steps, v.currentTime, v.duration);
    }
    var raf = 0;
    function loop() { syncSteps(); raf = v.paused || !v.isConnected ? 0 : requestAnimationFrame(loop); }
    v.addEventListener('play', function () { if (!raf) raf = requestAnimationFrame(loop); });
    v.addEventListener('timeupdate', syncSteps); v.addEventListener('seeked', syncSteps);
    v.addEventListener('loadedmetadata', syncSteps);
    p.syncSteps = syncSteps;
    v.addEventListener('ended', function () {
      if (cur < playlist.length - 1 && playlist[cur + 1].kind === 'video') open(cur + 1);
    });

    // click on the picture = play/pause, double-click = fullscreen
    v.addEventListener('click', function () { toggle(); });
    v.addEventListener('dblclick', toggleFs);
    q('.pl-big').addEventListener('click', toggle);

    el.querySelector('.pl-row').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.dataset.a;
      if (a === 'play') toggle();
      else if (a === 'back') skip(-10);
      else if (a === 'fwd') skip(10);
      else if (a === 'mute') { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 0.6; muted = v.muted; }
      else if (a === 'speed') { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; v.playbackRate = speed; b.textContent = speed + '×'; }
      else if (a === 'fs') toggleFs();
    });
    vol.addEventListener('input', function () { v.volume = +vol.value; v.muted = v.volume === 0; volume = v.volume || volume; muted = v.muted; });

    // seek bar: click or drag, hover shows the time
    function ratioAt(x) { var r = seek.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left) / r.width)); }
    seek.addEventListener('mousemove', function (e) {
      var r = ratioAt(e.clientX);
      tip.textContent = fmt(r * (v.duration || 0)); tip.style.left = (r * 100) + '%';
    });
    seek.addEventListener('pointerdown', function (e) {
      p.dragging = true; seek.setPointerCapture(e.pointerId);
      if (v.duration) v.currentTime = ratioAt(e.clientX) * v.duration;
    });
    seek.addEventListener('pointermove', function (e) { if (p.dragging && v.duration) v.currentTime = ratioAt(e.clientX) * v.duration; });
    seek.addEventListener('pointerup', function () { p.dragging = false; wake(); });

    el.addEventListener('mousemove', wake);
    el.addEventListener('touchstart', wake, { passive: true });
    el.addEventListener('mouseleave', function () { clearTimeout(idleTimer); idleTimer = setTimeout(sleep, 600); });
    return p;
  }

  function toggle() { if (!player) return; player.v.paused ? player.v.play() : player.v.pause(); wake(); }
  function skip(sec) {
    if (!player) return;
    var v = player.v;
    v.currentTime = Math.min(Math.max(0, v.currentTime + sec), v.duration || 0);
    var f = player.el.querySelector(sec < 0 ? '.pl-flash.l' : '.pl-flash.r');
    f.classList.add('show'); setTimeout(function () { f.classList.remove('show'); }, 450);
    wake();
  }
  function toggleFs() { document.fullscreenElement ? document.exitFullscreen() : th.requestFullscreen && th.requestFullscreen(); }

  function open(i, at) {
    cur = (i + playlist.length) % playlist.length;
    var it = playlist[cur];
    if (player) player.v.pause();
    stage.innerHTML = ''; player = null;
    $('thSteps').innerHTML = it.kind === 'video' ? stripHtml(it.steps, cur) : '';
    th.classList.toggle('has-steps', !!(it.kind === 'video' && it.steps));
    if (it.kind === 'video') {
      player = buildPlayer(it, cur);
      if (at) {
        player.v.currentTime = at;
        player.v.addEventListener('loadedmetadata', function () { if (Math.abs(this.currentTime - at) > 0.5) this.currentTime = at; }, { once: true });
      }
      stage.appendChild(player.el);
      player.syncSteps();
      var pr = player.v.play(); if (pr && pr.catch) pr.catch(function () {}); // autoplay may be blocked; big play button stays visible
    } else {
      var img = document.createElement('img');
      img.src = it.src; img.alt = it.title;
      stage.appendChild(img);
    }
    $('thTitle').textContent = it.title;
    $('thCap').textContent = it.text || '';
    $('thCount').textContent = (cur + 1) + ' / ' + playlist.length;
    if (!th.classList.contains('open')) { th.classList.add('open'); document.body.style.overflow = 'hidden'; }
    wake();
  }
  function close() {
    if (player) player.v.pause();
    stage.innerHTML = ''; player = null;
    th.classList.remove('open', 'idle'); document.body.style.overflow = '';
    if (document.fullscreenElement) document.exitFullscreen();
  }
  $('playAll').onclick = function () { open(0); };
  $('thPrev').onclick = function () { open(cur - 1); };
  $('thNext').onclick = function () { open(cur + 1); };
  $('thClose').onclick = close;
  $('thFs').onclick = toggleFs;
  th.addEventListener('mousemove', wake);
  $('thSteps').addEventListener('click', function (e) {
    var b = e.target.closest('.vstep');
    if (!b || !player) return;
    var st = playlist[cur].steps[+b.dataset.k];
    player.v.currentTime = st.start;
    var pr = player.v.play(); if (pr && pr.catch) pr.catch(function () {});
    wake();
  });

  // Keys: Space/K play-pause · ←/→ or J/L skip 10s · ↑/↓ volume · M mute · F fullscreen
  //       N / PageDown next demo · P / PageUp previous demo · Esc close
  document.addEventListener('keydown', function (e) {
    if (!th.classList.contains('open') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'INPUT') return;
    var k = e.key, v = player && player.v, handled = true;
    if (k === 'Escape') { if (!document.fullscreenElement) close(); }
    else if (k === 'n' || k === 'N' || k === 'PageDown') open(cur + 1);
    else if (k === 'p' || k === 'P' || k === 'PageUp') open(cur - 1);
    else if (k === 'f' || k === 'F') toggleFs();
    else if (!v) { if (k === 'ArrowRight') open(cur + 1); else if (k === 'ArrowLeft') open(cur - 1); else handled = false; }
    else if (k === ' ' || k === 'k' || k === 'K') toggle();
    else if (k === 'ArrowLeft' || k === 'j' || k === 'J') skip(-10);
    else if (k === 'ArrowRight' || k === 'l' || k === 'L') skip(10);
    else if (k === 'ArrowUp') { v.muted = false; v.volume = Math.min(1, v.volume + 0.1); volume = v.volume; muted = false; wake(); }
    else if (k === 'ArrowDown') { v.volume = Math.max(0, v.volume - 0.1); volume = v.volume; wake(); }
    else if (k === 'm' || k === 'M') { v.muted = !v.muted; muted = v.muted; wake(); }
    else handled = false;
    if (handled) e.preventDefault();
  });
})();
