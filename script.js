(() => {
  "use strict";

  const slides = Array.from(document.querySelectorAll(".slide"));
  const total = slides.length;
  const deck = document.getElementById("deck");
  const prevBtn = document.getElementById("prev");
  const nextBtn = document.getElementById("next");
  const currentEl = document.getElementById("current");
  const totalEl = document.getElementById("total");
  const progressEl = document.getElementById("progress");
  const chapterEl = document.getElementById("chapterLabel");
  const dotsEl = document.getElementById("dots");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const firebaseConfig = {
    apiKey: "AIzaSyDNxKSgMk2bIvd_D0y0MGcb-N8cl_IKTj8",
    authDomain: "presentation-kursk.firebaseapp.com",
    databaseURL: "https://presentation-kursk-default-rtdb.firebaseio.com",
    projectId: "presentation-kursk",
    storageBucket: "presentation-kursk.firebasestorage.app",
    messagingSenderId: "30678941224",
    appId: "1:30678941224:web:45076b5f53595efa35bf1d"
  };

  const FX_CLASSES = ["fx-dive", "fx-glitch", "fx-fade"];
  const FX_DURATIONS = { dive: 2600, glitch: 1400, fade: 3600 };
  const THEME_CLASSES = ["theme-history", "theme-memorial", "theme-explosion"];
  const TYPE_STEP = 0.017;
  const CHAR_DURATION = 0.4;

  const pad = (value) => String(value).padStart(2, "0");

  let current = 0;
  let fxTimer = 0;
  let touchStartX = null;
  let touchStartY = null;
  let firebaseDb = null;
  let memoryDotsStarted = false;

  const hashMatch = window.location.hash.match(/^#slide-(\d+)$/);
  if (hashMatch) {
    current = Math.min(total, Math.max(1, Number(hashMatch[1]))) - 1;
  }

  totalEl.textContent = pad(total);

  slides.forEach((slide, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dot";
    dot.setAttribute("aria-label", `Перейти к главе ${index + 1}`);
    dot.addEventListener("click", () => goTo(index));
    dotsEl.appendChild(dot);
  });

  const dots = Array.from(dotsEl.children);

  function prepareTypewriter(element, startDelay) {
    if (!element) return 0;

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let index = 0;

    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    textNodes.forEach((node) => {
      const original = node.nodeValue;
      if (!original) return;

      const fragment = document.createDocumentFragment();
      let word = null;

      const flushWord = () => {
        if (word) {
          fragment.appendChild(word);
          word = null;
        }
      };

      Array.from(original).forEach((character) => {
        if (/\s/.test(character)) {
          flushWord();
          fragment.appendChild(document.createTextNode(character === "\u00A0" ? "\u00A0" : " "));
          index += 1;
          return;
        }

        if (!word) {
          word = document.createElement("span");
          word.className = "typed-word";
        }

        const char = document.createElement("span");
        char.className = "char";
        char.textContent = character;
        char.style.setProperty("--cd", `${(startDelay + index * TYPE_STEP).toFixed(3)}s`);
        word.appendChild(char);
        index += 1;
      });

      flushWord();
      node.parentNode.replaceChild(fragment, node);
    });

    return index;
  }

  function prepareSlides() {
    slides.forEach((slide) => {
      const title = slide.querySelector(".slide__title");
      const quote = slide.querySelector(".slide__lead--quote");
      const lead = slide.querySelector(".slide__lead");
      const rest = slide.querySelector(".slide__text");
      const meta = slide.querySelector(".slide__meta");

      let delay = 0.18;

      if (title) {
        title.classList.add("reveal");
        title.style.setProperty("--d", `${delay.toFixed(2)}s`);
        delay += 0.42;
      }

      if (quote) {
        const ticks = prepareTypewriter(quote, delay + 0.12);
        delay = delay + 0.12 + ticks * TYPE_STEP + CHAR_DURATION + 0.24;
      } else if (lead) {
        lead.classList.add("reveal");
        lead.style.setProperty("--d", `${delay.toFixed(2)}s`);
        delay += 0.42;
      }

      if (rest) {
        rest.classList.add("reveal");
        rest.style.setProperty("--d", `${delay.toFixed(2)}s`);
        delay += 0.3;
      }

      if (meta) {
        meta.classList.add("reveal");
        meta.style.setProperty("--d", `${delay.toFixed(2)}s`);
      }
    });
  }

  function animateCounters(slide) {
    slide.querySelectorAll("[data-count]").forEach((el) => {
      const target = parseFloat(el.getAttribute("data-count"));
      if (!Number.isFinite(target)) return;

      const suffix = el.getAttribute("data-suffix") || "";
      const decimals = Number(el.getAttribute("data-decimals") || 0);

      if (reducedMotion.matches) {
        el.textContent = target.toFixed(decimals) + suffix;
        return;
      }

      const duration = Number(el.getAttribute("data-count-duration") || 1600);
      const startTime = performance.now();

      const step = (now) => {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (progress < 1) requestAnimationFrame(step);
      };

      el.textContent = (0).toFixed(decimals) + suffix;
      requestAnimationFrame(step);
    });
  }

  function playTransition(slide) {
    window.clearTimeout(fxTimer);
    FX_CLASSES.forEach((className) => document.body.classList.remove(className));
    void document.body.offsetWidth;

    const type = slide.dataset.transition;
    if (!type || type === "soft") return;

    const className = `fx-${type}`;
    document.body.classList.add(className);

    fxTimer = window.setTimeout(() => {
      document.body.classList.remove(className);
    }, FX_DURATIONS[type] || 2000);
  }

  function goTo(nextIndex, options = {}) {
    const target = Math.max(0, Math.min(total - 1, nextIndex));
    if (target === current && !options.force) return;

    current = target;
    render();
    playTransition(slides[current]);

    if (options.updateHash !== false) {
      try {
        window.history.replaceState(null, "", `#slide-${current + 1}`);
      } catch (error) {
        window.location.hash = `slide-${current + 1}`;
      }
    }
  }

  function render() {
    slides.forEach((slide, index) => {
      const isActive = index === current;
      slide.classList.toggle("is-active", isActive);
      slide.setAttribute("aria-hidden", isActive ? "false" : "true");
    });

    const themeClass = `theme-${slides[current].dataset.theme || "history"}`;
    if (!document.body.classList.contains(themeClass)) {
      THEME_CLASSES.forEach((className) => document.body.classList.remove(className));
      document.body.classList.add(themeClass);
    }

    dots.forEach((dot, index) => {
      const isActive = index === current;
      dot.classList.toggle("is-active", isActive);
      if (isActive) {
        dot.setAttribute("aria-current", "true");
      } else {
        dot.removeAttribute("aria-current");
      }
    });

    currentEl.textContent = pad(current + 1);
    progressEl.style.transform = `scaleX(${(current + 1) / total})`;
    chapterEl.textContent = slides[current].dataset.chapter || "";
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === total - 1;
    slides[current].scrollTop = 0;
    animateCounters(slides[current]);
    publishState();

    if (current === total - 1) {
      triggerMemoryDots(slides[current].dataset.transition === "fade" ? 2800 : 150);
    }
  }

  function publishState() {
    if (!firebaseDb) return;
    firebaseDb.ref("state/currentSlide").set(current + 1).catch(() => {});
  }

  function initRemoteControl() {
    if (!window.firebase || !firebase.database) return;

    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }

      firebaseDb = firebase.database();
      const commandsRef = firebaseDb.ref("commands");

      commandsRef.once("value", (snapshot) => {
        const existing = new Set(Object.keys(snapshot.val() || {}));

        commandsRef.on("child_added", (child) => {
          if (existing.has(child.key)) return;

          const command = child.val();

          if (command === "next") {
            goTo(current + 1);
          } else if (command === "prev") {
            goTo(current - 1);
          } else if (command === "start") {
            goTo(0, { force: true });
          }

          child.ref.remove().catch(() => {});
        });
      }, () => {});

      firebaseDb.ref(".info/connected").on("value", (snapshot) => {
        if (snapshot.val() === true) publishState();
      }, () => {});
    } catch (error) {
      firebaseDb = null;
    }
  }

  prevBtn.addEventListener("click", () => goTo(current - 1));
  nextBtn.addEventListener("click", () => goTo(current + 1));

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
        event.preventDefault();
        goTo(current + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
        event.preventDefault();
        goTo(current - 1);
        break;
      case "Home":
        event.preventDefault();
        goTo(0);
        break;
      case "End":
        event.preventDefault();
        goTo(total - 1);
        break;
      default:
        break;
    }
  });

  deck.addEventListener("touchstart", (event) => {
    const touch = event.changedTouches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  }, { passive: true });

  deck.addEventListener("touchend", (event) => {
    if (touchStartX === null || touchStartY === null) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStartX;
    const deltaY = touch.clientY - touchStartY;

    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
      goTo(current + (deltaX < 0 ? 1 : -1));
    }

    touchStartX = null;
    touchStartY = null;
  }, { passive: true });

  window.addEventListener("hashchange", () => {
    const match = window.location.hash.match(/^#slide-(\d+)$/);
    if (!match) return;
    const index = Math.min(total, Math.max(1, Number(match[1]))) - 1;
    goTo(index, { updateHash: false });
  });

  function initParallax() {
    if (reducedMotion.matches) return;

    let pending = false;

    deck.addEventListener("pointermove", (event) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      if (pending) return;

      pending = true;
      window.requestAnimationFrame(() => {
        const nx = event.clientX / window.innerWidth - 0.5;
        const ny = event.clientY / window.innerHeight - 0.5;
        document.documentElement.style.setProperty("--par-x", `${(-nx * 14).toFixed(2)}px`);
        document.documentElement.style.setProperty("--par-y", `${(-ny * 10).toFixed(2)}px`);
        pending = false;
      });
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      document.documentElement.style.setProperty("--par-x", "0px");
      document.documentElement.style.setProperty("--par-y", "0px");
    });
  }

  function buildMemoryDots() {
    const layer = document.getElementById("memory-dots");
    if (!layer) return;

    const fragment = document.createDocumentFragment();

    for (let index = 0; index < 118; index += 1) {
      const dot = document.createElement("span");
      const ratio = index / 117;
      const hue = 46 - ratio * 30;
      const light = 76 - ratio * 24;
      dot.style.setProperty("--i", index);
      dot.style.setProperty("--dot-color", `hsla(${hue.toFixed(0)}, 62%, ${light.toFixed(0)}%, .72)`);
      fragment.appendChild(dot);
    }

    layer.appendChild(fragment);
  }

  function triggerMemoryDots(delay = 150) {
    if (memoryDotsStarted) return;

    const layer = document.getElementById("memory-dots");
    if (!layer) return;

    memoryDotsStarted = true;

    window.setTimeout(() => {
      layer.classList.add("is-fading");
      window.setTimeout(() => layer.classList.add("is-hidden"), 8000);
    }, delay);
  }

  function buildDustOverlay() {
    if (reducedMotion.matches) return;

    const layer = document.getElementById("dust-overlay");
    if (!layer) return;

    const compact = window.innerWidth < 720;
    const count = compact ? 24 : 40;
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < count; index += 1) {
      const speck = document.createElement("span");
      const soft = Math.random() > 0.35;
      const size = (soft ? 3 + Math.random() * 4 : 1.5 + Math.random() * 1.6).toFixed(1);
      const duration = (30 + Math.random() * 42).toFixed(1);
      const delay = (-Math.random() * 60).toFixed(1);
      const driftX = (Math.random() * 140 - 70).toFixed(0);
      const driftY = (Math.random() * 160 - 60).toFixed(0);
      const opacity = (soft ? 0.38 + Math.random() * 0.24 : 0.55 + Math.random() * 0.3).toFixed(2);
      const blur = soft ? `${(0.8 + Math.random() * 1.4).toFixed(1)}px` : Math.random() > 0.6 ? "0.5px" : "0px";

      speck.className = soft ? "dust-speck dust-speck--soft" : "dust-speck";
      speck.style.setProperty("--x", `${Math.random() * 100}%`);
      speck.style.setProperty("--y", `${Math.random() * 100}%`);
      speck.style.setProperty("--s", `${size}px`);
      speck.style.setProperty("--dur", `${duration}s`);
      speck.style.setProperty("--delay", `${delay}s`);
      speck.style.setProperty("--dx", `${driftX}px`);
      speck.style.setProperty("--dy", `${driftY}px`);
      speck.style.setProperty("--o", opacity);
      speck.style.setProperty("--blur", blur);
      fragment.appendChild(speck);
    }

    const scratches = compact ? 3 : 5;

    for (let index = 0; index < scratches; index += 1) {
      const scratch = document.createElement("span");
      scratch.className = "dust-scratch";
      scratch.style.setProperty("--x", `${6 + Math.random() * 88}%`);
      scratch.style.setProperty("--y", `${Math.random() * 70}%`);
      scratch.style.setProperty("--h", `${12 + Math.random() * 40}vh`);
      scratch.style.setProperty("--so", (0.08 + Math.random() * 0.12).toFixed(2));
      scratch.style.setProperty("--dur", `${6 + Math.random() * 10}s`);
      scratch.style.setProperty("--delay", `${-Math.random() * 12}s`);
      fragment.appendChild(scratch);
    }

    layer.appendChild(fragment);
  }

  function buildParticles() {
    if (reducedMotion.matches) return;

    const layer = document.getElementById("particles");
    if (!layer) return;

    const count = window.innerWidth < 720 ? 20 : 30;
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < count; index += 1) {
      const particle = document.createElement("span");
      const size = (1.2 + Math.random() * 3).toFixed(1);
      const duration = (18 + Math.random() * 30).toFixed(1);
      const delay = (-Math.random() * 40).toFixed(1);
      const driftX = (Math.random() * 120 - 60).toFixed(0);
      const driftY = (Math.random() * 150 - 75).toFixed(0);
      const opacity = "0.2";
      const blur = Math.random() > 0.7 ? "1.8px" : "0px";

      particle.className = "particle";
      particle.style.setProperty("--x", `${Math.random() * 100}%`);
      particle.style.setProperty("--y", `${Math.random() * 100}%`);
      particle.style.setProperty("--s", `${size}px`);
      particle.style.setProperty("--dur", `${duration}s`);
      particle.style.setProperty("--delay", `${delay}s`);
      particle.style.setProperty("--dx", `${driftX}px`);
      particle.style.setProperty("--dy", `${driftY}px`);
      particle.style.setProperty("--o", opacity);
      particle.style.setProperty("--blur", blur);
      fragment.appendChild(particle);
    }

    layer.appendChild(fragment);
  }

  prepareSlides();
  buildMemoryDots();
  buildParticles();
  buildDustOverlay();
  initParallax();
  initRemoteControl();
  render();
})();
