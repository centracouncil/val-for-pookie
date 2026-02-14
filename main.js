/**
 * ============================================================
 *  main.js — Valentine Website: Full Application Logic
 * ============================================================
 *  Modules:
 *   1. DeviceCapability  — detect low-end devices, reduced motion
 *   2. ParticleSystem    — canvas hearts, click bursts, final confetti
 *   3. AudioManager      — Web Audio API, autoplay fallback, controls
 *   4. AnimationDirector — GSAP entrance + screen transitions
 *   5. FlowController   — multi-step Valentine flow state machine
 *   6. App              — init and wire everything together
 * ============================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  // ─── Utility: promise with timeout (prevents hanging on iOS) ───
  function withTimeout(promise, ms, label = 'operation') {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
      ),
    ]);
  }

  /* =========================================================
     1. DEVICE CAPABILITY DETECTION
     ========================================================= */
  const Device = (() => {
    const mem = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    const isLowEnd = mem < 2 || cores < 4;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Quality tiers
    const quality = prefersReducedMotion
      ? 'low'
      : isLowEnd
        ? 'medium'
        : 'high';

    const config = {
      low:    { maxParticles: 0,  burstCount: 0,  confettiCount: 0,   bokehLayers: 0 },
      medium: { maxParticles: 20, burstCount: 5,  confettiCount: 40,  bokehLayers: 2 },
      high:   { maxParticles: 45, burstCount: 12, confettiCount: 100, bokehLayers: 3 },
    };

    console.log(`[Device] mem=${mem}GB cores=${cores} quality=${quality} mobile=${isMobile}`);
    return { quality, isMobile, dpr, prefersReducedMotion, ...config[quality] };
  })();

  /* =========================================================
     2. PARTICLE SYSTEM (canvas-based)
     ========================================================= */
  const Particles = (() => {
    const canvas = document.getElementById('particles-canvas');
    if (!canvas) return { start() {}, stop() {}, spawnBurst() {}, startConfetti() {} };
    const ctx = canvas.getContext('2d');
    let W, H, animId = null;

    const floatingHearts = [];
    const burstParticles = [];
    const confettiParts  = [];
    let confettiActive = false;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width  = W * Device.dpr;
      canvas.height = H * Device.dpr;
      canvas.style.width  = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(Device.dpr, 0, 0, Device.dpr, 0, 0);
    }

    function drawHeart(x, y, size, color, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.translate(x, y);
      ctx.beginPath();
      const s = size;
      ctx.moveTo(0, s * 0.3);
      ctx.bezierCurveTo(-s * 0.5, -s * 0.3, -s, s * 0.1, 0, s);
      ctx.bezierCurveTo(s, s * 0.1, s * 0.5, -s * 0.3, 0, s * 0.3);
      ctx.fill();
      ctx.restore();
    }

    function drawBokeh(x, y, r, color, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function initFloating() {
      floatingHearts.length = 0;
      if (Device.bokehLayers === 0 || Device.maxParticles === 0) return;
      const colors = [
        'rgba(251,113,133,0.6)',
        'rgba(244,63,94,0.4)',
        'rgba(253,232,232,0.3)',
        'rgba(212,165,116,0.25)',
      ];
      for (let i = 0; i < Device.maxParticles; i++) {
        const layer = i % Device.bokehLayers;
        const speedMul = 0.3 + layer * 0.35;
        floatingHearts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          size: 4 + Math.random() * 8 + layer * 4,
          speedY: -(0.15 + Math.random() * 0.3) * speedMul,
          speedX: (Math.random() - 0.5) * 0.3 * speedMul,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.005 + Math.random() * 0.01,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 0.15 + Math.random() * 0.35 - layer * 0.05,
          layer,
          isHeart: Math.random() > 0.5,
        });
      }
    }

    function updateFloating() {
      for (const p of floatingHearts) {
        p.wobble += p.wobbleSpeed;
        p.x += p.speedX + Math.sin(p.wobble) * 0.3;
        p.y += p.speedY;
        if (p.y < -p.size * 2) { p.y = H + p.size; p.x = Math.random() * W; }
        if (p.x < -p.size) p.x = W + p.size;
        if (p.x > W + p.size) p.x = -p.size;
        if (p.isHeart) {
          drawHeart(p.x, p.y, p.size, p.color, p.alpha);
        } else {
          drawBokeh(p.x, p.y, p.size * 0.6, p.color, p.alpha);
        }
      }
    }

    function spawnBurst(cx, cy) {
      if (Device.burstCount === 0) return;
      for (let i = 0; i < Device.burstCount; i++) {
        const angle = (Math.PI * 2 / Device.burstCount) * i + Math.random() * 0.3;
        const speed = 1.5 + Math.random() * 3;
        burstParticles.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1,
          size: 5 + Math.random() * 6,
          life: 1.0,
          decay: 0.015 + Math.random() * 0.01,
          color: ['#fb7185','#f43f5e','#fda4af','#fde8e8'][Math.floor(Math.random()*4)],
        });
      }
    }

    function updateBursts() {
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const p = burstParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.life -= p.decay;
        if (p.life <= 0) { burstParticles.splice(i, 1); continue; }
        drawHeart(p.x, p.y, p.size * p.life, p.color, p.life);
      }
    }

    function startConfetti() {
      confettiActive = true;
      confettiParts.length = 0;
      const colors = ['#fb7185','#f43f5e','#fda4af','#fde8e8','#d4a574','#fff'];
      for (let i = 0; i < Device.confettiCount; i++) {
        confettiParts.push({
          x: W / 2 + (Math.random() - 0.5) * W * 0.3,
          y: H / 2 + (Math.random() - 0.5) * H * 0.2,
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.5) * 8 - 3,
          size: 4 + Math.random() * 8,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.15,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 1.0,
          decay: 0.004 + Math.random() * 0.003,
          isHeart: Math.random() > 0.4,
        });
      }
    }

    function updateConfetti() {
      if (!confettiActive) return;
      let alive = 0;
      for (let i = confettiParts.length - 1; i >= 0; i--) {
        const p = confettiParts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.vx *= 0.995;
        p.rotation += p.rotSpeed;
        p.life -= p.decay;
        if (p.life <= 0) continue;
        alive++;
        if (p.isHeart) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          const hs = p.size * p.life;
          ctx.moveTo(0, hs * 0.3);
          ctx.bezierCurveTo(-hs * 0.5, -hs * 0.3, -hs, hs * 0.1, 0, hs);
          ctx.bezierCurveTo(hs, hs * 0.1, hs * 0.5, -hs * 0.3, 0, hs * 0.3);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
        }
      }
      if (alive === 0) confettiActive = false;
    }

    function loop() {
      ctx.clearRect(0, 0, W, H);
      updateFloating();
      updateBursts();
      updateConfetti();
      animId = requestAnimationFrame(loop);
    }

    function start() {
      if (Device.prefersReducedMotion) return;
      resize();
      initFloating();
      loop();
    }

    function stop() {
      if (animId) cancelAnimationFrame(animId);
    }

    // Throttled resize
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { resize(); initFloating(); }, 200);
    }, { passive: true });

    // Click/tap heart burst (debounced)
    let lastBurstTime = 0;
    document.body.addEventListener('click', (e) => {
      if (Device.prefersReducedMotion) return;
      const now = Date.now();
      if (now - lastBurstTime < 100) return;
      lastBurstTime = now;
      spawnBurst(e.clientX, e.clientY);
    }, { passive: true });

    return { start, stop, spawnBurst, startConfetti };
  })();

  /* =========================================================
     3. AUDIO MANAGER (Web Audio API + <audio> fallback)
     ========================================================= */
  const Audio = (() => {
    const audioEl       = document.getElementById('audio-el');
    const tapOverlay    = document.getElementById('tap-overlay');
    const playBtnOvr    = document.getElementById('play-btn-overlay');
    const btnPlayPause  = document.getElementById('btn-play-pause');
    const iconPause     = document.getElementById('icon-pause');
    const iconPlay      = document.getElementById('icon-play');
    const volumeSlider  = document.getElementById('volume-slider');
    const audioStatus   = document.getElementById('audio-status');
    const audioControls = document.getElementById('audio-controls');
    const audioPulse    = document.getElementById('audio-pulse');

    let audioCtx, sourceNode, gainNode, analyserNode;
    let isPlaying = false;
    let audioReady = false;

    // Promise that resolves when audio first starts (used by entrance flow)
    let _startedResolve = null;
    const _startedPromise = new Promise(resolve => { _startedResolve = resolve; });

    function _notifyStarted() {
      if (_startedResolve) { _startedResolve(); _startedResolve = null; }
    }

    // ─── Initialize Web Audio API ───
    function initWebAudio() {
      if (audioCtx) return;
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        sourceNode   = audioCtx.createMediaElementSource(audioEl);
        gainNode     = audioCtx.createGain();
        analyserNode = audioCtx.createAnalyser();
        analyserNode.fftSize = 64;
        sourceNode.connect(gainNode);
        gainNode.connect(analyserNode);
        analyserNode.connect(audioCtx.destination);
        gainNode.gain.value = parseFloat(volumeSlider.value);
        audioReady = true;
      } catch (err) {
        console.warn('[Audio] Web Audio init failed, using fallback:', err);
        audioReady = true; // still allow <audio> element playback
      }
    }

    // ─── Attempt autoplay (with TIMEOUTS to prevent hanging on iOS) ───
    async function attemptAutoplay() {
      try {
        initWebAudio();

        // On iOS Safari, resume() can return a promise that NEVER settles
        // without a user gesture. A timeout prevents hanging forever.
        if (audioCtx && audioCtx.state === 'suspended') {
          await withTimeout(audioCtx.resume(), 1500, 'AudioContext.resume');
        }

        // play() can also hang or reject
        await withTimeout(audioEl.play(), 1500, 'audio.play');

        onPlaySuccess();
        return true;
      } catch (err) {
        console.log('[Audio] Autoplay blocked:', err.message || err);
        showTapOverlay();
        return false;
      }
    }

    // ─── Show "Tap to Play" overlay ───
    function showTapOverlay() {
      tapOverlay.classList.add('active');
      if (window.gsap) {
        gsap.fromTo(tapOverlay,
          { opacity: 0, scale: 0.9 },
          { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.4)' }
        );
        const card = tapOverlay.querySelector('.glass-card');
        if (card) {
          gsap.fromTo(card,
            { y: 40, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.7, delay: 0.15, ease: 'power3.out' }
          );
        }
      }
    }

    // ─── Ensure overlay is visible (safety net) ───
    function ensureOverlayVisible() {
      if (!tapOverlay.classList.contains('active')) {
        showTapOverlay();
      }
    }

    // ─── Hide overlay and start audio ───
    function hideTapOverlayAndPlay() {
      try {
        initWebAudio();
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        audioEl.play()
          .then(onPlaySuccess)
          .catch((err) => {
            console.warn('[Audio] Play failed after tap:', err);
            _notifyStarted(); // advance flow even if audio fails
          });
      } catch (err) {
        console.warn('[Audio] Init error on tap:', err);
        _notifyStarted();
      }

      // Animate overlay out
      if (window.gsap) {
        gsap.to(tapOverlay, {
          opacity: 0, scale: 0.95, duration: 0.5, ease: 'power2.in',
          onComplete: () => {
            tapOverlay.classList.remove('active');
            tapOverlay.style.pointerEvents = 'none';
          },
        });
      } else {
        tapOverlay.classList.remove('active');
        tapOverlay.style.pointerEvents = 'none';
      }
    }

    // ─── Play success handler ───
    function onPlaySuccess() {
      isPlaying = true;
      updateIcons();
      showAudioControls();
      audioStatus.textContent = 'Music playing';
      tapOverlay.classList.remove('active');
      tapOverlay.style.pointerEvents = 'none';
      _notifyStarted();
    }

    // ─── Show persistent audio controls ───
    function showAudioControls() {
      if (window.gsap) {
        gsap.to(audioControls, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' });
      } else {
        audioControls.style.opacity = '1';
        audioControls.style.transform = 'translateY(0)';
      }
    }

    // ─── Toggle play/pause ───
    function toggle() {
      if (!audioReady) { hideTapOverlayAndPlay(); return; }
      if (isPlaying) {
        audioEl.pause();
        isPlaying = false;
        audioStatus.textContent = 'Music paused';
      } else {
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        audioEl.play().catch(() => {});
        isPlaying = true;
        audioStatus.textContent = 'Music playing';
      }
      updateIcons();
    }

    function updateIcons() {
      if (iconPause) iconPause.classList.toggle('hidden', !isPlaying);
      if (iconPlay) iconPlay.classList.toggle('hidden', isPlaying);
      if (btnPlayPause) btnPlayPause.setAttribute('aria-label', isPlaying ? 'Pause music' : 'Play music');
    }

    // ─── Volume control ───
    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => {
        const v = parseFloat(volumeSlider.value);
        if (gainNode) gainNode.gain.value = v;
      }, { passive: true });
    }

    // ─── Click listeners ───
    if (playBtnOvr) {
      playBtnOvr.addEventListener('click', () => hideTapOverlayAndPlay());
      playBtnOvr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hideTapOverlayAndPlay(); }
      });
    }
    // Entire overlay is clickable
    if (tapOverlay) {
      tapOverlay.addEventListener('click', (e) => {
        if (e.target === tapOverlay || (playBtnOvr && !playBtnOvr.contains(e.target))) {
          hideTapOverlayAndPlay();
        }
      });
    }
    if (btnPlayPause) {
      btnPlayPause.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
      btnPlayPause.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });
    }

    // ─── Audio-reactive pulse (low cost) ───
    function getEnergy() {
      if (!analyserNode || !isPlaying) return 0;
      try {
        const data = new Uint8Array(analyserNode.frequencyBinCount);
        analyserNode.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        return sum / (data.length * 255);
      } catch { return 0; }
    }

    function pulseLoop() {
      if (audioPulse) {
        const energy = getEnergy();
        const scale = 1 + energy * 1.5;
        const glow  = energy * 40;
        audioPulse.style.transform = `scale(${scale})`;
        audioPulse.style.boxShadow = `0 0 ${glow}px rgba(251,113,133,${0.4 + energy * 0.4})`;
      }
      requestAnimationFrame(pulseLoop);
    }
    pulseLoop();

    return {
      attemptAutoplay,
      hideTapOverlayAndPlay,
      ensureOverlayVisible,
      isPlaying: () => isPlaying,
      waitForStart: () => _startedPromise,
    };
  })();

  /* =========================================================
     4. ANIMATION DIRECTOR (GSAP timelines)
     ========================================================= */
  const Animator = (() => {
    const screens = {
      preloader:  document.getElementById('preloader'),
      tapOverlay: document.getElementById('tap-overlay'),
      intro:      document.getElementById('screen-intro'),
      compliment: document.getElementById('screen-compliment'),
      q1:         document.getElementById('screen-q1'),
      q2:         document.getElementById('screen-q2'),
      q3:         document.getElementById('screen-q3'),
      date:       document.getElementById('screen-date'),
      dateResp:   document.getElementById('screen-date-resp'),
      proposal:   document.getElementById('screen-proposal'),
      final:      document.getElementById('screen-final'),
    };

    // ─── Transition between screens ───
    function transitionTo(targetId, opts = {}) {
      return new Promise((resolve) => {
        const target = screens[targetId];
        if (!target) { resolve(); return; }

        const currentActive = Object.values(screens).find(
          s => s && s.classList.contains('active') &&
               s !== screens.preloader &&
               s !== screens.tapOverlay &&
               s !== target
        );

        if (!window.gsap) {
          // Fallback: no GSAP — just swap classes
          if (currentActive) currentActive.classList.remove('active');
          target.classList.add('active');
          target.style.opacity = '1';
          target.style.visibility = 'visible';
          resolve();
          return;
        }

        const tl = gsap.timeline({ onComplete: resolve });

        if (currentActive) {
          tl.to(currentActive, {
            opacity: 0, scale: 0.95, duration: 0.4, ease: 'power2.in',
            onComplete: () => currentActive.classList.remove('active'),
          });
        }

        target.classList.add('active');
        tl.fromTo(target,
          { opacity: 0, scale: 0.95, y: 20 },
          { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'power3.out' },
          currentActive ? '-=0.15' : 0
        );

        const children = target.querySelectorAll('h1, h2, p, button, .glass-card');
        if (children.length && !opts.noStagger) {
          tl.fromTo(children,
            { opacity: 0, y: 15 },
            { opacity: 1, y: 0, duration: 0.4, stagger: 0.08, ease: 'power2.out' },
            '-=0.3'
          );
        }
      });
    }

    // ─── Entrance timeline (preloader → intro) ───
    async function entranceSequence() {
      // Simulated load time
      await new Promise(r => setTimeout(r, 1500));

      // Hide preloader
      if (window.gsap && screens.preloader) {
        await new Promise(resolve => {
          gsap.to(screens.preloader, {
            opacity: 0, duration: 0.5, ease: 'power2.in',
            onComplete: () => {
              screens.preloader.classList.remove('active');
              screens.preloader.style.display = 'none';
              resolve();
            },
          });
        });
      } else if (screens.preloader) {
        screens.preloader.classList.remove('active');
        screens.preloader.style.display = 'none';
      }

      // Start particles
      try { Particles.start(); } catch (e) { console.warn('[Particles] Start failed:', e); }

      // Attempt autoplay (protected with timeout)
      let autoplayOk = false;
      try {
        autoplayOk = await withTimeout(Audio.attemptAutoplay(), 3000, 'attemptAutoplay');
      } catch (e) {
        console.log('[Entrance] Autoplay timed out:', e.message);
        autoplayOk = false;
        // Make sure overlay is visible since attemptAutoplay didn't get to show it
        Audio.ensureOverlayVisible();
      }

      if (autoplayOk) {
        // Autoplay worked — go straight to intro
        await transitionTo('intro');
      } else {
        // Wait for user to tap the overlay (with a safety timeout)
        try {
          await withTimeout(Audio.waitForStart(), 60000, 'waitForStart');
        } catch (e) {
          console.log('[Entrance] WaitForStart timed out, proceeding anyway');
        }
        await new Promise(r => setTimeout(r, 400));
        await transitionTo('intro');
      }
    }

    return { transitionTo, entranceSequence, screens };
  })();

  /* =========================================================
     5. FLOW CONTROLLER (multi-step Valentine state machine)
     ========================================================= */
  const Flow = (() => {
    const btnStart     = document.getElementById('btn-start');
    const btnNext1     = document.getElementById('btn-next-1');
    const btnLoveMe    = document.getElementById('btn-love-me');
    const btnLoveYou   = document.getElementById('btn-love-you');
    const q1Response   = document.getElementById('q1-response');
    const btnBestYes   = document.getElementById('btn-best-yes');
    const btnBestNo    = document.getElementById('btn-best-no');
    const btnWahalaYes = document.getElementById('btn-wahala-yes');
    const btnWahalaNo  = document.getElementById('btn-wahala-no');
    const dateOptions  = document.querySelectorAll('.date-option');
    const dateEcho     = document.getElementById('date-echo');
    const btnNextDate  = document.getElementById('btn-next-date');
    const btnYesVal    = document.getElementById('btn-yes-val');
    const btnNoVal     = document.getElementById('btn-no-val');

    function on(el, event, handler) {
      if (el) el.addEventListener(event, handler);
    }

    // Intro → Compliment
    on(btnStart, 'click', (e) => {
      e.stopPropagation();
      Animator.transitionTo('compliment');
    });

    // Compliment → Q1 (Who loves who?)
    on(btnNext1, 'click', (e) => {
      e.stopPropagation();
      Animator.transitionTo('q1');
    });

    // Q1: Who loves who?
    on(btnLoveMe, 'click', (e) => {
      e.stopPropagation();
      Animator.transitionTo('q2');
    });

    on(btnLoveYou, 'click', (e) => {
      e.stopPropagation();
      if (q1Response) q1Response.classList.remove('hidden');
      // Shake animation
      if (window.gsap) {
        gsap.fromTo(btnLoveYou,
          { x: -8 }, { x: 8, duration: 0.08, repeat: 5, yoyo: true, ease: 'power1.inOut',
          onComplete: () => gsap.set(btnLoveYou, { x: 0 }) }
        );
      }
    });

    // Q2: Best BF?
    on(btnBestYes, 'click', (e) => {
      e.stopPropagation();
      Animator.transitionTo('q3');
    });

    on(btnBestNo, 'mouseenter', (e) => {
      if (!window.gsap) return;
      const btn = e.target;
      const rx = (Math.random() - 0.5) * 200;
      const ry = (Math.random() - 0.5) * 200;
      gsap.to(btn, { x: rx, y: ry, duration: 0.3, ease: 'power2.out' });
    });

    // Q3: Wahala?
    on(btnWahalaYes, 'click', (e) => {
      e.stopPropagation();
      Animator.transitionTo('date');
    });

    on(btnWahalaNo, 'mouseenter', (e) => {
      if (!window.gsap) return;
      const btn = e.target;
      const rx = (Math.random() - 0.5) * 200;
      const ry = (Math.random() - 0.5) * 200;
      gsap.to(btn, { x: rx, y: ry, duration: 0.3, ease: 'power2.out' });
    });

    // Date choice → response
    dateOptions.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const choice = btn.getAttribute('data-choice');
        if (dateEcho) dateEcho.textContent = `You chose: ${choice}`;
        Animator.transitionTo('dateResp');
      });
    });

    // Date response → Proposal
    on(btnNextDate, 'click', (e) => {
      e.stopPropagation();
      Animator.transitionTo('proposal');
    });

    // "Yes!" → confetti + final
    on(btnYesVal, 'click', (e) => {
      e.stopPropagation();
      Particles.startConfetti();
      Animator.transitionTo('final');
    });

    // "No" → button runs away
    on(btnNoVal, 'click', (e) => {
      e.stopPropagation();
      if (!window.gsap || !btnNoVal) return;
      const parent = btnNoVal.parentElement;
      const maxX = parent.offsetWidth - btnNoVal.offsetWidth;
      const rx = Math.random() * maxX - maxX / 2;
      const ry = -(20 + Math.random() * 80);
      gsap.to(btnNoVal, { x: rx, y: ry, duration: 0.3, ease: 'power2.out' });
      gsap.to(btnNoVal, { scale: Math.max(0.4, (parseFloat(btnNoVal.dataset.s || 1)) * 0.8), duration: 0.3 });
      btnNoVal.dataset.s = (parseFloat(btnNoVal.dataset.s || 1)) * 0.8;
    });

    // Parallax / tilt on glass cards (desktop only)
    if (!Device.prefersReducedMotion && !Device.isMobile) {
      document.addEventListener('mousemove', (e) => {
        const cards = document.querySelectorAll('.screen.active .glass-card');
        const cx = (e.clientX / window.innerWidth - 0.5) * 2;
        const cy = (e.clientY / window.innerHeight - 0.5) * 2;
        cards.forEach(card => {
          card.style.transform = `perspective(800px) rotateX(${cy * -3}deg) rotateY(${cx * 3}deg) translateZ(0)`;
        });
      }, { passive: true });
    }
  })();

  /* =========================================================
     6. APP INIT
     ========================================================= */
  (() => {
    async function init() {
      console.log('[App] Initializing…');

      // ★ MASTER SAFETY NET: if nothing is visible after 5s, force-show the tap overlay
      const safetyTimer = setTimeout(() => {
        console.warn('[App] Safety timeout — forcing tap overlay');
        const preloader = document.getElementById('preloader');
        if (preloader) { preloader.classList.remove('active'); preloader.style.display = 'none'; }
        Audio.ensureOverlayVisible();
      }, 5000);

      try {
        // Wait for GSAP (max 3s, then proceed without it)
        if (!window.gsap) {
          try {
            await withTimeout(
              new Promise(resolve => {
                const check = setInterval(() => {
                  if (window.gsap) { clearInterval(check); resolve(); }
                }, 50);
              }),
              3000,
              'GSAP load'
            );
          } catch (e) {
            console.warn('[App] GSAP not available, continuing without animations');
          }
        }

        await Animator.entranceSequence();
      } catch (err) {
        console.error('[App] Init error:', err);
        // Last resort: force-show the tap overlay
        Audio.ensureOverlayVisible();
      } finally {
        clearTimeout(safetyTimer);
      }

      console.log('[App] Ready ✨');
    }

    init();
  })();
});
