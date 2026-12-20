/* Entrance hero + transition (slides 21 → 22).
   Scroll position through the tall .entrance wrapper is mapped to --p (0 → 1);
   entrance.css turns that into the pink wash / fade. Also handles "Continue"
   and tells site.js (event "entrance:passed") once the visitor is past the hero,
   which is when the welcome pop-up may open. */
(function () {
  "use strict";

  var hero = document.getElementById("entrance");
  if (!hero) return;
  var stage = hero.querySelector(".entrance-stage");
  var cont = hero.querySelector("[data-entrance-continue]");
  var nav = document.getElementById("nav");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var run = 0;      // scroll distance over which p goes 0 → 1 (wrapper height - stage height)
  var end = 0;      // scrollY at which the hero has fully scrolled away (nav reaches the top)
  var heroTop = 0;
  var lastP = -1;
  var ticking = false;
  var passed = false;

  // Where "Continue" goes: the Welcome section, or the first section after the nav.
  function target() {
    return document.getElementById("welcome") ||
      document.querySelector("#nav ~ main section, main section");
  }

  function measure() {
    heroTop = hero.offsetTop;
    run = Math.max(1, hero.offsetHeight - stage.offsetHeight);
    end = heroTop + hero.offsetHeight;
  }

  function update() {
    ticking = false;
    var y = window.pageYOffset;

    if (!reduceMotion) {
      var p = Math.min(1, Math.max(0, (y - heroTop) / run));
      p = Math.round(p * 1000) / 1000;    // skip sub-pixel noise
      if (p !== lastP) {
        lastP = p;
        var e = p * p * (3 - 2 * p);       // smoothstep easing for the wash
        hero.style.setProperty("--p", p);
        hero.style.setProperty("--e", p === 1 ? 1 : Math.round(e * 1000) / 1000);
      }
    }

    // "Passed" = the hero has scrolled away and the nav sits at the top.
    if (!passed && y >= end - 2) {
      passed = true;
      document.documentElement.setAttribute("data-entrance-passed", "");
      document.dispatchEvent(new CustomEvent("entrance:passed"));
    }
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  measure();
  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { measure(); onScroll(); });
  window.addEventListener("load", function () { measure(); onScroll(); });

  /* ---------- Continue: scroll to the end of the transition / Welcome ---------- */
  cont.addEventListener("click", function (ev) {
    var t = target();
    ev.preventDefault();          // keep the URL hash-free (a hash would suppress the pop-up on reload)
    measure();
    var navH = nav ? nav.offsetHeight : 0;
    var top = end;
    if (t) top = Math.max(end, t.getBoundingClientRect().top + window.pageYOffset - navH);
    window.scrollTo({ top: top, behavior: reduceMotion ? "auto" : "smooth" });
    if (t) {
      // Move keyboard / screen-reader focus to where we scrolled.
      if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
      t.classList.add("entrance-focus-target");
      t.focus({ preventScroll: true });
    }
  });
})();
