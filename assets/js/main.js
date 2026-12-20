(function () {
  "use strict";

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      const open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  const themeToggle = document.querySelector(".theme-toggle");
  const root = document.documentElement;

  function syncThemeToggle() {
    const light = root.dataset.theme === "light";
    themeToggle.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  }

  if (themeToggle) {
    syncThemeToggle();
    themeToggle.addEventListener("click", function () {
      root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
      try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
      syncThemeToggle();
    });
  }

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (!location.hash) window.scrollTo(0, 0);

  document.addEventListener("click", function (event) {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    setTimeout(function () {
      history.replaceState(null, "", location.pathname + location.search);
    }, 0);
  });

  const links = Array.from(document.querySelectorAll(".site-nav a"));
  const sections = links
    .map(function (link) {
      return document.querySelector(link.getAttribute("href"));
    })
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (link) {
            const active = link.getAttribute("href") === "#" + entry.target.id;
            if (active) {
              link.setAttribute("aria-current", "true");
            } else {
              link.removeAttribute("aria-current");
            }
          });
        });
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    sections.forEach(function (section) {
      observer.observe(section);
    });
  }
})();

(function () {
  "use strict";

  const canvas = document.querySelector(".stars");
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const hero = canvas.parentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const TAU = Math.PI * 2;

  let width = 0;
  let height = 0;
  let stars = [];
  let sky = null;
  let skySize = 0;
  let padX = 0;
  let padY = 0;
  let bandCos = 1;
  let bandSin = 0;
  let bandSigma = 1;
  let flowSpan = 1;
  let meteor = null;
  let nextMeteor = 4000;
  let frame = 0;
  let running = false;
  let inView = true;

  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function build() {
    const rect = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rand = rng(20240607);
    const gauss = function () {
      return rand() + rand() + rand() + rand() - 2;
    };

    const angle = -Math.atan2(height, width) * 0.75;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const half = Math.hypot(width, height) * 0.55;
    const bandW = Math.min(width, height * 1.6) * 0.17;
    const toXY = function (u, v) {
      return [cx + u * cos - v * sin, cy + u * sin + v * cos];
    };
    const envelope = function (u) {
      return 1 - 0.55 * Math.min(Math.abs(u) / half, 1);
    };

    skySize = Math.hypot(width, height);
    padX = (skySize - width) / 2;
    padY = (skySize - height) / 2;
    sky = document.createElement("canvas");
    sky.width = Math.round(skySize * dpr);
    sky.height = Math.round(skySize * dpr);
    const g = sky.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, padX * dpr, padY * dpr);
    g.globalCompositeOperation = "lighter";

    const glowCount = width < 640 ? 160 : 320;
    for (let i = 0; i < glowCount; i++) {
      const u = (rand() * 2 - 1) * half;
      const v = gauss() * bandW * 0.55 * envelope(u);
      const pos = toXY(u, v);
      const r = bandW * (0.35 + rand() * 0.9);
      const warm = Math.abs(u) < half * 0.3 ? 0.5 : 0.15;
      const rgb = rand() < warm ? "255, 214, 170" : "170, 190, 240";
      const a = (0.008 + rand() * 0.014) * envelope(u);
      const grad = g.createRadialGradient(pos[0], pos[1], 0, pos[0], pos[1], r);
      grad.addColorStop(0, "rgba(" + rgb + ", " + a.toFixed(4) + ")");
      grad.addColorStop(1, "rgba(" + rgb + ", 0)");
      g.fillStyle = grad;
      g.fillRect(pos[0] - r, pos[1] - r, r * 2, r * 2);
    }

    const core = toXY(-half * 0.12, 0);
    const coreR = bandW * 1.3;
    const coreGrad = g.createRadialGradient(core[0], core[1], 0, core[0], core[1], coreR);
    coreGrad.addColorStop(0, "rgba(255, 224, 190, 0.07)");
    coreGrad.addColorStop(1, "rgba(255, 224, 190, 0)");
    g.fillStyle = coreGrad;
    g.fillRect(core[0] - coreR, core[1] - coreR, coreR * 2, coreR * 2);

    const dustCount = Math.round(Math.hypot(width, height) * (width < 640 ? 2.5 : 5));
    for (let i = 0; i < dustCount; i++) {
      const u = (rand() * 2 - 1) * half;
      const v = gauss() * bandW * 0.5 * envelope(u);
      const pos = toXY(u, v);
      const a = 0.1 + rand() * 0.3;
      g.fillStyle = "rgba(" + (rand() < 0.3 ? "255, 232, 206" : "205, 218, 248") + ", " + a.toFixed(3) + ")";
      g.fillRect(Math.floor(pos[0]), Math.floor(pos[1]), 1, 1);
    }

    g.globalCompositeOperation = "destination-out";
    const laneCount = width < 640 ? 14 : 28;
    for (let i = 0; i < laneCount; i++) {
      const u = (rand() * 2 - 1) * half * 0.9;
      const v = gauss() * bandW * 0.25;
      const pos = toXY(u, v);
      const len = bandW * (0.6 + rand() * 1.4);
      const thick = bandW * (0.08 + rand() * 0.14);
      g.save();
      g.translate(pos[0], pos[1]);
      g.rotate(angle + (rand() - 0.5) * 0.35);
      g.scale(len, thick);
      const lane = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      lane.addColorStop(0, "rgba(0, 0, 0, " + (0.35 + rand() * 0.35).toFixed(2) + ")");
      lane.addColorStop(1, "rgba(0, 0, 0, 0)");
      g.fillStyle = lane;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }

    bandCos = cos;
    bandSin = sin;
    bandSigma = bandW * 0.72;
    flowSpan = skySize / 2;
    const tints = ["200, 215, 255", "238, 240, 245", "255, 226, 196"];
    const count = Math.round((skySize * skySize) / (width < 640 ? 9000 : 6000));
    stars = [];
    for (let i = 0; i < count; i++) {
      const mag = Math.pow(rand(), 5);
      stars.push({
        u: (rand() * 2 - 1) * half,
        side: rand() < 0.5 ? -1 : 1,
        p0: rand(),
        flow: 0.00001 * (0.6 + rand() * 0.8),
        clustered: i % 2 === 0,
        r: 0.3 + mag * 0.9,
        base: 0.3 + mag * 0.7,
        glow: mag > 0.45,
        phase: rand() * TAU,
        speed: rand() * 0.0008 + 0.0004,
        tint: tints[Math.floor(rand() * tints.length)]
      });
    }
    draw(performance.now());
  }

  function draw(now) {
    ctx.clearRect(0, 0, width, height);
    const animate = !reduceMotion.matches;
    const t = animate ? now : 0;
    if (sky) ctx.drawImage(sky, -padX, -padY, skySize, skySize);

    const cx = width / 2;
    const cy = height / 2;
    for (const s of stars) {
      let p = (s.p0 - s.flow * t) % 1;
      if (p < 0) p += 1;
      const dist = s.clustered ? bandSigma * Math.sqrt(-Math.log(1 - p * 0.98)) : p * flowSpan;
      const v = s.side * dist;
      const x = cx + s.u * bandCos - v * bandSin;
      const y = cy + s.u * bandSin + v * bandCos;
      if (x < -8 || x > width + 8 || y < -8 || y > height + 8) continue;

      const dx = (x / width - 0.5) / 0.3;
      const dy = (y / height - 0.4) / 0.32;
      const k = dx * dx + dy * dy;
      const open = Math.min(Math.max((k - 0.7) / 0.6, 0), 1);
      const edge = Math.min(1, p / 0.06, (1 - p) / 0.06);
      const shimmer = animate && s.r > 0.6 ? 0.8 + 0.2 * Math.sin(now * s.speed + s.phase) : 1;
      const alpha = s.base * shimmer * edge * (0.5 + 0.5 * open);
      if (s.glow && open > 0) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 4);
        g.addColorStop(0, "rgba(" + s.tint + ", " + (alpha * 0.4 * open).toFixed(3) + ")");
        g.addColorStop(1, "rgba(" + s.tint + ", 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, s.r * 4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(" + s.tint + ", " + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, TAU);
      ctx.fill();
    }
    if (animate) drawMeteor(now);
  }

  function drawMeteor(now) {
    if (!meteor) {
      if (now < nextMeteor) return;
      const dir = Math.random() < 0.5 ? 1 : -1;
      meteor = {
        t0: now,
        x: width * (dir > 0 ? 0.1 + Math.random() * 0.4 : 0.5 + Math.random() * 0.4),
        y: height * (0.05 + Math.random() * 0.35),
        vx: dir * 0.9,
        vy: 0.35,
        life: 900
      };
    }
    const k = (now - meteor.t0) / meteor.life;
    if (k >= 1) {
      meteor = null;
      nextMeteor = now + 7000 + Math.random() * 9000;
      return;
    }
    const x = meteor.x + meteor.vx * (now - meteor.t0) * 0.35;
    const y = meteor.y + meteor.vy * (now - meteor.t0) * 0.35;
    const len = 90;
    const tx = x - meteor.vx * len;
    const ty = y - meteor.vy * len;
    const fade = Math.sin(k * Math.PI);
    const grad = ctx.createLinearGradient(tx, ty, x, y);
    grad.addColorStop(0, "rgba(220, 230, 255, 0)");
    grad.addColorStop(1, "rgba(235, 240, 255, " + (0.8 * fade).toFixed(3) + ")");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function loop(now) {
    if (!running) return;
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  function update() {
    const shouldRun = inView && !document.hidden && !reduceMotion.matches;
    if (shouldRun && !running) {
      running = true;
      frame = requestAnimationFrame(loop);
    } else if (!shouldRun && running) {
      running = false;
      cancelAnimationFrame(frame);
    }
    if (!running) draw(performance.now());
  }

  let resizeTimer = 0;
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    }).observe(hero);
  } else {
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    });
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      update();
    }).observe(hero);
  }

  document.addEventListener("visibilitychange", update);
  reduceMotion.addEventListener("change", update);

  build();
  update();
})();

(function () {
  var button = document.getElementById("email-button");
  if (!button) return;
  button.addEventListener("click", function () {
    window.location.href = "mailto:" + button.dataset.u + "@" + button.dataset.d;
  });
})();
