// Moving between the pages, and the running number on Problem. With scripts
// blocked each page is still a real file, and the number stands as a sentence.
(function () {
  "use strict";
  var root = document.documentElement;
  var titles = JSON.parse(root.dataset.titles);
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // A picture that fails to load leaves the page as it is, without a
  // broken-image mark.
  document.addEventListener("error", function (e) {
    if (e.target && e.target.tagName === "IMG") e.target.style.visibility = "hidden";
  }, true);
  document.querySelectorAll("img").forEach(function (img) {
    if (img.complete && !img.naturalWidth && img.currentSrc) img.style.visibility = "hidden";
  });

  // ── Moving between the pages ────────────────────────────────────────────

  function viewFromPath(path) {
    var m = /(problem|approach|contact)(\.html)?$/.exec(path);
    return m ? m[1] : "home";
  }

  function show(view, clicked) {
    if (view === root.dataset.view) return;
    root.dataset.view = view;
    document.title = titles[view];
    document.querySelectorAll(".nav a").forEach(function (a) {
      if (a.dataset.go === view) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    if (clicked) {
      document.querySelector('.view[data-for="' + view + '"]').focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    document.dispatchEvent(new CustomEvent("aquira:view", { detail: { view: view } }));
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-go]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.dataset.go !== root.dataset.view) {
      try {
        history.pushState(null, "", a.getAttribute("href"));
      } catch (err) {
        return; // opened straight from a file: an ordinary page load
      }
    }
    e.preventDefault();
    show(a.dataset.go, true);
  });
  window.addEventListener("popstate", function () { show(viewFromPath(window.location.pathname)); });

  // ── The number ──────────────────────────────────────────────────────────
  // Liters lost since Problem was opened, at a fixed rate. It is an estimate,
  // so it shows whole liters and nothing finer.

  var box = document.querySelector("[data-count]");
  var rate = Number(box.dataset.rate);
  var digits = box.querySelector(".count-digits");
  var button = box.querySelector(".count-pause");
  var format = new Intl.NumberFormat("en-US");
  var started = 0, paused = false, raf = 0, cells = [];

  function draw() {
    var text = format.format(Math.floor(((performance.now() - started) / 1000) * rate));
    if (text.length !== cells.length) {
      // One cell of fixed width per character, so the number does not jitter.
      digits.textContent = "";
      cells = text.split("").map(function () { return digits.appendChild(document.createElement("i")); });
      // How wide the number is, in ems, so that style.css can size it to fit.
      var commas = text.split(",").length - 1;
      box.style.setProperty("--count-em", ((text.length - commas) * 0.59 + commas * 0.28).toFixed(3));
    }
    for (var i = 0; i < text.length; i++) {
      if (cells[i].textContent === text[i]) continue;
      cells[i].textContent = text[i];
      cells[i].className = text[i] === "," ? "sep" : "";
    }
  }

  function tick() {
    draw();
    raf = requestAnimationFrame(tick);
  }

  function live(on) {
    box.classList.toggle("is-live", on);
    box.querySelectorAll("[data-count-live]").forEach(function (el) { el.hidden = !on; });
    box.querySelectorAll("[data-count-still]").forEach(function (el) { el.hidden = on; });
  }

  function pause(on) {
    paused = on;
    button.textContent = on ? "Resume" : "Pause";
    cancelAnimationFrame(raf);
    if (!on) tick();
  }

  function start() {
    cancelAnimationFrame(raf);
    if (root.dataset.view !== "problem") return;
    live(!reduceMotion.matches);
    if (reduceMotion.matches) return;
    started = performance.now();
    pause(false);
  }

  // A click on the number pauses it. The button does the same from the
  // keyboard, and shows itself only when focused.
  digits.addEventListener("click", function () { pause(!paused); });
  button.addEventListener("click", function () { pause(!paused); });
  document.addEventListener("aquira:view", start);
  reduceMotion.addEventListener("change", start);
  start();
})();
