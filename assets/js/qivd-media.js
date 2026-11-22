(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function svg(d) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
  }

  var ICON = {
    play: svg('M8 5v14l11-7z'),
    pause: svg('M6 19h4V5H6v14zm8-14v14h4V5h-4z'),
    soundOn: svg('M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z'),
    soundOff: svg('M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z'),
    prev: svg('M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z'),
    next: svg('M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z'),
    check: svg('M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z'),
    cross: svg('M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z'),
    voice: svg('M9 13c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4zm7.76-9.64-1.68 1.69c.84 1.18.84 2.71 0 3.89l1.68 1.69c2.02-2.02 2.02-5.07 0-7.27zM20.07 2l-1.63 1.63c2.77 3.02 2.77 7.56 0 10.74L20.07 16c3.9-3.89 3.91-9.95 0-14z'),
    bot: svg('M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v4c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-4c1.66 0 3-1.34 3-3s-1.34-3-3-3zM7.5 11.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S9.83 13 9 13s-1.5-.67-1.5-1.5zM16 17H8v-2h8v2zm-1-4c-.83 0-1.5-.67-1.5-1.5S14.17 10 15 10s1.5.67 1.5 1.5S15.83 13 15 13z'),
    timer: svg('M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61 1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9 9-4.03 9-9c0-2.12-.74-4.07-1.97-5.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z')
  };

  function h(tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  }

  function button(cls, html, label) {
    var b = h('button', cls, html);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ': ' + r.status);
      return r.json();
    });
  }

  function whenNear(node, margin, fn) {
    if (!('IntersectionObserver' in window)) return fn();
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) {
        io.disconnect();
        fn();
      }
    }, { rootMargin: margin });
    io.observe(node);
  }

  function ClipPlayer(opts) {
    var self = this;
    this.opts = opts || {};
    this.item = null;
    this.duration = 0;
    this.visible = false;
    this.userPaused = false;
    this.consent = false;
    this.raf = 0;
    this.flashTimer = 0;

    this.el = h('div', 'qv-player');
    this.stage = h('div', reduceMotion ? 'qv-stage is-paused' : 'qv-stage');
    var v = this.video = document.createElement('video');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.preload = 'none';
    v.loop = !!this.opts.loop;

    this.badge = h('span', 'qv-badge');
    this.flash = h('span', 'qv-flash', ICON.timer + '<span>Answer now</span>');
    this.big = button('qv-bigplay', ICON.play, 'Play');
    this.sound = button('qv-sound');
    this.stage.append(v, this.badge, this.flash, this.big, this.sound);

    this.bar = h('div', 'qv-timeline');
    this.playBtn = button('qv-play', ICON.play, 'Play');
    this.track = h('div', 'qv-track');
    this.track.tabIndex = 0;
    this.track.setAttribute('role', 'slider');
    this.track.setAttribute('aria-label', 'Seek');
    this.track.setAttribute('aria-valuemin', '0');
    this.win = h('div', 'qv-window');
    this.fill = h('div', 'qv-fill');
    this.marker = h('div', 'qv-marker', '<span class="qv-marker-label"></span>');
    this.track.append(this.win, this.fill, this.marker);
    this.time = h('span', 'qv-time');
    this.bar.append(this.playBtn, this.track, this.time);
    this.el.append(this.stage, this.bar);
    this.setMuted(true);

    v.addEventListener('playing', function () {
      self.stage.classList.remove('is-paused', 'is-loading');
      self.setButton(true);
      self.tickLoop();
    });
    v.addEventListener('play', function () {
      self.stage.classList.remove('is-paused');
      self.setButton(true);
    });
    v.addEventListener('pause', function () {
      if (!v.ended) self.stage.classList.add('is-paused');
      self.setButton(false);
      self.render(v.currentTime);
    });
    v.addEventListener('waiting', function () { self.stage.classList.add('is-loading'); });
    v.addEventListener('canplay', function () { self.stage.classList.remove('is-loading'); });
    v.addEventListener('loadedmetadata', function () {
      if (isFinite(v.duration) && v.duration > 0) self.duration = v.duration;
      self.placeMarker();
      self.render(v.currentTime);
    });
    v.addEventListener('timeupdate', function () { if (v.paused) self.render(v.currentTime); });
    v.addEventListener('ended', function () {
      self.render(self.duration);
      if (self.opts.onEnded) self.opts.onEnded();
    });

    v.addEventListener('click', function () { self.toggle(); });
    this.big.addEventListener('click', function () { self.userPlay(); });
    this.playBtn.addEventListener('click', function () { self.toggle(); });
    this.sound.addEventListener('click', function () {
      self.setMuted(!v.muted);
      if (!v.muted && v.paused) self.userPlay();
    });

    var dragging = false;
    function seekFromPointer(e) {
      var r = self.track.getBoundingClientRect();
      var f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      self.seek(f * (self.duration || 0));
    }
    this.track.addEventListener('pointerdown', function (e) {
      dragging = true;
      if (self.track.setPointerCapture) self.track.setPointerCapture(e.pointerId);
      seekFromPointer(e);
    });
    this.track.addEventListener('pointermove', function (e) { if (dragging) seekFromPointer(e); });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      self.track.addEventListener(type, function () { dragging = false; });
    });
    this.track.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: -0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowUp: 0.5 }[e.key];
      if (step) {
        e.preventDefault();
        self.seek(v.currentTime + step);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        self.seek(e.key === 'Home' ? 0 : self.duration);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        self.toggle();
      }
    });
  }

  ClipPlayer.prototype.load = function (item) {
    var v = this.video;
    this.item = item;
    this.duration = item.duration;
    this.setFlash(false);
    v.poster = item.poster;
    v.preload = this.visible ? 'auto' : 'none';
    v.src = item.src;
    v.setAttribute('aria-label', 'QIVD clip (' + item.category + '): “' + item.question + '”');
    this.badge.textContent = item.category;
    this.marker.firstChild.textContent = 'answer · ' + item.answerTime.toFixed(1) + ' s';
    this.placeMarker();
    this.render(0);
    if (this.shouldPlay()) this.play();
  };

  ClipPlayer.prototype.shouldPlay = function () {
    return this.visible && !this.userPaused && !document.hidden && (!reduceMotion || this.consent);
  };

  ClipPlayer.prototype.userPlay = function () {
    this.consent = true;
    this.userPaused = false;
    this.play();
  };

  ClipPlayer.prototype.play = function () {
    var self = this;
    var v = this.video;
    if (v.preload !== 'auto') v.preload = 'auto';
    var p = v.play();
    if (p && p.catch) {
      p.catch(function () {
        if (!v.muted) {
          self.setMuted(true);
          v.play().catch(function () { self.stage.classList.add('is-paused'); });
        } else {
          self.stage.classList.add('is-paused');
        }
      });
    }
  };

  ClipPlayer.prototype.toggle = function () {
    if (this.video.paused) {
      this.userPlay();
    } else {
      this.userPaused = true;
      this.video.pause();
    }
  };

  ClipPlayer.prototype.restart = function () {
    this.seek(0);
    if (this.shouldPlay()) this.play();
  };

  ClipPlayer.prototype.seek = function (t) {
    var d = this.duration || 0;
    t = Math.min(Math.max(0, t), d);
    try {
      this.video.currentTime = t;
    } catch (e) { /* not seekable yet */ }
    this.render(t);
  };

  ClipPlayer.prototype.setVisible = function (on) {
    this.visible = on;
    if (on && this.shouldPlay()) {
      if (this.video.paused && !this.video.ended) this.play();
    } else if (!on && !this.video.paused) {
      this.video.pause();
    }
  };

  ClipPlayer.prototype.setMuted = function (muted) {
    this.video.muted = muted;
    this.sound.classList.toggle('is-muted', muted);
    this.sound.innerHTML = muted ? ICON.soundOff + '<span>Sound off</span>' : ICON.soundOn;
    this.sound.setAttribute('aria-label', muted ? 'Turn sound on to hear the spoken question' : 'Mute');
    this.sound.setAttribute('aria-pressed', String(!muted));
    if (this.opts.onMute) this.opts.onMute(muted);
  };

  ClipPlayer.prototype.setButton = function (playing) {
    this.playBtn.innerHTML = playing ? ICON.pause : ICON.play;
    this.playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };

  ClipPlayer.prototype.setFlash = function (on) {
    var self = this;
    clearTimeout(this.flashTimer);
    this.flash.classList.toggle('is-on', on);
    if (on) this.flashTimer = setTimeout(function () { self.flash.classList.remove('is-on'); }, 1600);
  };

  ClipPlayer.prototype.placeMarker = function () {
    if (!this.item || !this.duration) return;
    var f = Math.min(1, Math.max(0, this.item.answerTime / this.duration));
    this.marker.style.left = (f * 100) + '%';
    this.win.style.left = (f * 100) + '%';
    this.marker.classList.toggle('is-end', f > 0.72);
    this.marker.classList.toggle('is-start', f < 0.2);
    this.track.setAttribute('aria-valuemax', this.duration.toFixed(1));
  };

  ClipPlayer.prototype.render = function (t) {
    var d = this.duration || 0;
    t = Math.min(Math.max(0, t || 0), d);
    this.fill.style.width = d ? (100 * t / d) + '%' : '0';
    this.time.textContent = t.toFixed(1) + ' / ' + d.toFixed(1) + ' s';
    this.track.setAttribute('aria-valuenow', t.toFixed(1));
    this.track.setAttribute('aria-valuetext', t.toFixed(1) + ' seconds');
    if (this.opts.onTick) this.opts.onTick(t, d);
  };

  ClipPlayer.prototype.tickLoop = function () {
    var self = this;
    cancelAnimationFrame(this.raf);
    function step() {
      self.render(self.video.currentTime);
      if (!self.video.paused && !self.video.ended) self.raf = requestAnimationFrame(step);
    }
    this.raf = requestAnimationFrame(step);
  };

  function observeVisibility(player, target, threshold) {
    var inView = false;
    function sync() { player.setVisible(inView && !document.hidden); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var e = entries[entries.length - 1];
        inView = e.isIntersecting && e.intersectionRatio >= threshold - 0.01;
        sync();
      }, { threshold: [0, threshold] }).observe(target);
    } else {
      inView = true;
      sync();
    }
    document.addEventListener('visibilitychange', sync);
  }

  function Gallery(root) {
    var self = this;
    this.root = root;
    this.items = [];
    this.index = -1;
    this.auto = !reduceMotion;
    this.revealed = null;
    this.hold = 0;
    getJSON(root.getAttribute('data-src'))
      .then(function (d) { self.build(d.clips || []); })
      .catch(function (err) {
        root.classList.add('is-failed');
        if (window.console) console.warn(err);
      });
  }

  Gallery.prototype.build = function (items) {
    var self = this;
    if (!items.length) throw new Error('empty gallery');
    this.items = items;

    this.player = new ClipPlayer({
      onTick: function (t, d) { self.tick(t, d); },
      onEnded: function () { self.ended(); },
      onMute: function (muted) { self.root.classList.toggle('is-unmuted', !muted); }
    });

    var chat = h('div', 'qv-chat');
    this.meta = h('div', 'qv-meta', '<span class="qv-chip"></span><span class="qv-count"></span>');
    var user = h('div', 'qv-msg qv-msg-user',
      '<div class="qv-who">' + ICON.voice + '<span>Person asks (spoken)</span></div>' +
      '<div class="qv-bubble qv-question"></div>');
    this.ai = h('div', 'qv-msg qv-msg-ai is-waiting',
      '<div class="qv-who">' + ICON.bot + '<span class="qv-ai-label"></span></div>' +
      '<div class="qv-bubble"><span class="qv-wait"><span class="qv-dots"><i></i><i></i><i></i></span>' +
      'Watching and listening…</span><span class="qv-answer"></span></div>');
    var hint = h('div', 'qv-hint', ICON.soundOn + '<span>The question is spoken in the video. Turn on sound to hear it.</span>');
    chat.append(this.meta, user, this.ai, hint);
    this.question = user.querySelector('.qv-question');

    var main = h('div', 'qv-main');
    main.append(this.player.el, chat);

    var strip = h('div', 'qv-strip');
    var head = h('div', 'qv-strip-head', '<span>' + items.length + ' examples from QIVD<span class="qv-strip-tip"> · <span class="qv-on-hover">click</span><span class="qv-on-touch">tap</span> any clip to explore</span></span>');
    this.autoBtn = button('qv-auto', '<span class="qv-auto-track" aria-hidden="true"></span><span>Auto-advance</span>');
    this.autoBtn.setAttribute('role', 'switch');
    this.autoBtn.setAttribute('aria-checked', String(this.auto));
    this.autoBtn.addEventListener('click', function () { self.setAuto(!self.auto, true); });
    head.append(this.autoBtn);

    var row = h('div', 'qv-strip-row');
    var prev = button('qv-nav', ICON.prev, 'Previous example');
    var next = button('qv-nav', ICON.next, 'Next example');
    prev.addEventListener('click', function () { self.pick(self.index - 1); });
    next.addEventListener('click', function () { self.pick(self.index + 1); });
    this.thumbs = h('div', 'qv-thumbs');
    items.forEach(function (it, i) {
      var b = button('qv-thumb', null, 'Example ' + (i + 1) + ': ' + it.question);
      b.innerHTML = '<span class="qv-thumb-img"><img src="' + esc(it.thumb) + '" alt="" width="256" height="144" loading="lazy" decoding="async">' +
        '<span class="qv-thumb-bar"></span></span><span class="qv-thumb-q">' + esc(it.question) + '</span>';
      b.addEventListener('click', function () { self.pick(i); });
      self.thumbs.append(b);
    });
    row.append(prev, this.thumbs, next);
    strip.append(head, row);

    var body = this.root.querySelector('.qv-body');
    body.innerHTML = '';
    body.append(main, strip);

    this.root.addEventListener('keydown', function (e) {
      if (e.target === self.player.track || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        self.pick(self.index + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });

    this.select(0);
    observeVisibility(this.player, this.player.stage, 0.35);
  };

  Gallery.prototype.select = function (i) {
    var n = this.items.length;
    i = ((i % n) + n) % n;
    clearTimeout(this.hold);
    var old = this.thumbs.children[this.index];
    if (old) {
      old.removeAttribute('aria-current');
      old.querySelector('.qv-thumb-bar').style.width = '0';
    }
    this.index = i;
    var it = this.items[i];
    var cur = this.thumbs.children[i];
    cur.setAttribute('aria-current', 'true');
    this.meta.firstChild.textContent = it.category;
    this.meta.lastChild.textContent = (i + 1) + ' / ' + n;
    this.question.textContent = '“' + it.question + '”';
    this.ai.querySelector('.qv-answer').textContent = it.answer;
    this.revealed = null;
    this.reveal(false);
    this.scrollThumb(cur);
    this.player.load(it);
    var nextItem = this.items[(i + 1) % n];
    if (nextItem && !nextItem.warm) {
      nextItem.warm = true;
      new Image().src = nextItem.poster;
    }
  };

  Gallery.prototype.reveal = function (on) {
    if (this.revealed === on) return;
    this.revealed = on;
    var it = this.items[this.index];
    this.ai.classList.toggle('is-waiting', !on);
    this.ai.classList.toggle('is-answered', on);
    this.ai.querySelector('.qv-ai-label').textContent = on
      ? 'Ground-truth answer · due at ' + it.answerTime.toFixed(1) + ' s'
      : 'Model should answer at ' + it.answerTime.toFixed(1) + ' s';
    this.player.setFlash(on);
  };

  Gallery.prototype.tick = function (t, d) {
    var it = this.items[this.index];
    if (!it || !d) return;
    var at = Math.min(it.answerTime, d - 0.12);
    if (t >= at) this.reveal(true);
    else if (t < at - 0.3) this.reveal(false);
    var cur = this.thumbs.children[this.index];
    if (cur) cur.querySelector('.qv-thumb-bar').style.width = (100 * t / d) + '%';
  };

  Gallery.prototype.pick = function (i) {
    this.player.consent = true;
    this.player.userPaused = false;
    if (i === this.index) {
      clearTimeout(this.hold);
      this.player.restart();
    } else {
      this.select(i);
    }
  };

  Gallery.prototype.ended = function () {
    var self = this;
    var it = this.items[this.index];
    this.reveal(true);
    clearTimeout(this.hold);
    if (this.player.userPaused) return;
    if (this.auto) {
      var ms = Math.min(5200, Math.max(2400, 1100 + 45 * it.answer.length));
      this.hold = setTimeout(function () { self.select(self.index + 1); }, ms);
    } else {
      this.hold = setTimeout(function () { self.player.restart(); }, 1500);
    }
  };

  Gallery.prototype.setAuto = function (on, fromToggle) {
    var p = this.player;
    this.auto = on;
    if (this.autoBtn) this.autoBtn.setAttribute('aria-checked', String(on));
    if (!fromToggle || !p) return;
    if (on) {
      p.consent = true;
      p.userPaused = false;
    }
    if (p.video.ended) this.ended();
    else if (on && p.video.paused && p.shouldPlay()) p.play();
  };

  Gallery.prototype.scrollThumb = function (b) {
    var s = this.thumbs;
    var left = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2;
    if (s.scrollTo) s.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? 'auto' : 'smooth' });
    else s.scrollLeft = left;
  };

  function Failures(root) {
    var self = this;
    this.root = root;
    whenNear(root, '600px 0px', function () {
      getJSON(root.getAttribute('data-src'))
        .then(function (d) { self.build(d.cases || []); })
        .catch(function (err) {
          root.classList.add('is-failed');
          if (window.console) console.warn(err);
        });
    });
  }

  Failures.prototype.build = function (cases) {
    var self = this;
    if (!cases.length) throw new Error('no failure cases');
    this.cases = cases;
    this.player = new ClipPlayer({ loop: true });

    this.tabs = h('div', 'qf-tabs');
    this.tabs.setAttribute('role', 'tablist');
    this.tabs.setAttribute('aria-label', 'Failure cases');
    cases.forEach(function (c, i) {
      var t = button('qf-tab');
      t.id = 'qf-tab-' + i;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-controls', 'qf-panel');
      t.innerHTML = '<span class="qf-tab-img"><img src="' + esc(c.thumb) + '" alt="" width="256" height="144" loading="lazy" decoding="async"></span>' +
        '<span class="qf-tab-cat">' + esc(c.category) + '</span><span class="qf-tab-q">' + esc(c.question) + '</span>';
      t.addEventListener('click', function () { self.show(i); });
      self.tabs.append(t);
    });
    this.tabs.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      var n = self.cases.length;
      self.show((self.index + d + n) % n);
      self.tabs.children[self.index].focus();
    });

    this.panel = h('div', 'qf-panel');
    this.panel.id = 'qf-panel';
    this.panel.setAttribute('role', 'tabpanel');
    var body = h('div', 'qf-body');
    body.append(this.player.el, this.panel);

    this.root.innerHTML = '';
    this.root.append(this.tabs, body);
    this.show(0);
    observeVisibility(this.player, this.player.stage, 0.35);
  };

  Failures.prototype.show = function (i) {
    var c = this.cases[i];
    this.index = i;
    [].forEach.call(this.tabs.children, function (t, j) {
      t.setAttribute('aria-selected', String(j === i));
      t.tabIndex = j === i ? 0 : -1;
    });
    this.panel.setAttribute('aria-labelledby', 'qf-tab-' + i);
    var models = c.answers.filter(function (a) { return a.model !== 'Human'; });
    var right = models.filter(function (a) { return a.correct; }).length;
    var human = c.answers.filter(function (a) { return a.model === 'Human'; })[0];
    var html = '<div class="qv-msg qv-msg-user"><div class="qv-who">' + ICON.voice + '<span>Spoken question</span></div>' +
      '<div class="qv-bubble qf-question">“' + esc(c.question) + '”</div></div>' +
      '<div class="qf-score"><span class="qf-pill ' + (right ? 'is-good' : 'is-bad') + '">' + (right ? ICON.check : ICON.cross) +
      right + ' / ' + models.length + ' models correct</span>' +
      (human ? '<span class="qf-pill ' + (human.correct ? 'is-good' : 'is-bad') + '">' + (human.correct ? ICON.check : ICON.cross) +
        'Human ' + (human.correct ? 'correct' : 'incorrect') + '</span>' : '') + '</div>' +
      '<div class="qf-answers">' + c.answers.map(function (a) {
        return '<div class="qf-answer ' + (a.correct ? 'is-good' : 'is-bad') + '"><div class="qf-answer-head">' +
          '<span class="qf-model">' + esc(a.model) + '</span><span class="qf-verdict">' +
          (a.correct ? ICON.check + 'Correct' : ICON.cross + 'Incorrect') + '</span></div>' +
          '<div class="qf-answer-text">' + esc(a.text) + '</div></div>';
      }).join('') + '</div>';
    this.panel.innerHTML = html;
    this.player.load(c);
  };

  var narrowScreen = window.matchMedia('(max-width: 600px)');
  var smallScreen = window.matchMedia('(max-width: 768px)');

  function lazySource(v) {
    if (narrowScreen.matches && v.getAttribute('data-lazy-src-portrait')) {
      return { src: v.getAttribute('data-lazy-src-portrait'), poster: v.getAttribute('data-poster-portrait') };
    }
    var small = smallScreen.matches && v.getAttribute('data-lazy-src-small');
    return { src: small || v.getAttribute('data-lazy-src'), poster: v.getAttribute('data-poster') };
  }

  function tryPlay(v) {
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }

  function shouldAutoplay(v) {
    return v.qvAuto && v.qvInView && !v.qvUserPaused;
  }

  function systemPause(v) {
    if (v.paused) return;
    v.qvSystemPause = true;
    v.pause();
  }

  function applySource(v) {
    var s = lazySource(v);
    if (v.getAttribute('src') === s.src) return;
    systemPause(v);
    if (s.poster) v.poster = s.poster;
    v.src = s.src;
    if (shouldAutoplay(v)) tryPlay(v);
  }

  var lazyVisibility = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      v.qvInView = e.isIntersecting;
      if (shouldAutoplay(v)) tryPlay(v);
      else if (!e.isIntersecting) systemPause(v);
    });
  }) : null;

  function lazyVideo(v) {
    v.qvAuto = v.autoplay && !reduceMotion;
    v.qvInView = !lazyVisibility;
    v.autoplay = false;
    v.removeAttribute('autoplay');
    v.addEventListener('pause', function () {
      if (!v.qvSystemPause && !v.ended) v.qvUserPaused = true;
      v.qvSystemPause = false;
    });
    v.addEventListener('play', function () { v.qvUserPaused = false; });
    whenNear(v, '300px 0px', function () {
      v.setAttribute('data-lazy-loaded', '');
      applySource(v);
      if (lazyVisibility) lazyVisibility.observe(v);
    });
  }

  function refreshLazySources() {
    [].forEach.call(document.querySelectorAll('video[data-lazy-loaded]'), applySource);
  }

  [narrowScreen, smallScreen].forEach(function (q) {
    if (q.addEventListener) q.addEventListener('change', refreshLazySources);
    else if (q.addListener) q.addListener(refreshLazySources);
  });

  [].forEach.call(document.querySelectorAll('.qv-viewer[data-src]'), function (el) { new Gallery(el); });
  [].forEach.call(document.querySelectorAll('.qf-viewer[data-src]'), function (el) { new Failures(el); });
  [].forEach.call(document.querySelectorAll('video[data-lazy-src]'), lazyVideo);
})();
