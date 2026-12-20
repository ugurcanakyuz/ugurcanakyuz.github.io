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
  let frame = 0;
  let running = false;
  let inView = true;

  function build() {
    const rect = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.round((width * height) / (width < 640 ? 7000 : 4500));
    const tints = ["200, 215, 255", "238, 240, 245", "255, 226, 196"];
    stars = [];
    for (let i = 0; i < count; i++) {
      const mag = Math.pow(Math.random(), 5);
      let x = Math.random() * width;
      let y = Math.random() * height;
      if (i % 3 === 0) {
        const t = Math.random();
        const off = (Math.random() + Math.random() + Math.random() - 1.5) * 0.18;
        x = Math.min(Math.max((t + off * 0.7) * width, 0), width);
        y = Math.min(Math.max((1 - t + off * 0.7) * height, 0), height);
      }
      const dx = (x / width - 0.5) / 0.3;
      const dy = (y / height - 0.4) / 0.32;
      const behindText = dx * dx + dy * dy < 1;
      stars.push({
        x: x,
        y: y,
        r: 0.3 + mag * 0.8,
        base: (0.25 + mag * 0.7) * (behindText ? 0.5 : 1),
        glow: mag > 0.5 && !behindText,
        phase: Math.random() * TAU,
        speed: Math.random() * 0.0008 + 0.0004,
        tint: tints[Math.floor(Math.random() * tints.length)]
      });
    }
    draw(performance.now());
  }

  function draw(now) {
    ctx.clearRect(0, 0, width, height);
    const animate = !reduceMotion.matches;

    for (const s of stars) {
      const shimmer = animate && s.r > 0.6 ? 0.88 + 0.12 * Math.sin(now * s.speed + s.phase) : 1;
      const x = animate ? (s.x + now * 0.003) % width : s.x;
      const alpha = s.base * shimmer;
      if (s.glow) {
        const g = ctx.createRadialGradient(x, s.y, 0, x, s.y, s.r * 3);
        g.addColorStop(0, "rgba(" + s.tint + ", " + (alpha * 0.35).toFixed(3) + ")");
        g.addColorStop(1, "rgba(" + s.tint + ", 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, s.y, s.r * 3, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(" + s.tint + ", " + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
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
