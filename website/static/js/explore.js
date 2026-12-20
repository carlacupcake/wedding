/* Explore Cozumel carousel rows (slides 28–30).
   Row 1 drifts left, row 2 drifts right, forever, at the same speed in px/s.
   The motion itself is a CSS translateX animation (explore.css); this script
   only clones each row's set of items so the loop never shows a gap, measures
   the loop distance, sets the duration, and pauses while off screen. */
(function () {
  "use strict";

  var SPEED = 35; // px per second, same for both rows whatever their length

  /* Total number of sets (original + clones) a track needs so that, while it
     slides by one set width, the visible window never runs past its end:
     n * setWidth >= setWidth + rowWidth. */
  function copiesNeeded(setWidth, rowWidth) {
    if (!(setWidth > 0) || !(rowWidth > 0)) return 1;
    return Math.max(2, 1 + Math.ceil(rowWidth / setWidth));
  }

  function durationFor(setWidth, speed) {
    return setWidth / (speed || SPEED);
  }

  var math = { SPEED: SPEED, copiesNeeded: copiesNeeded, durationFor: durationFor };
  if (typeof module === "object" && module.exports) module.exports = math;
  if (typeof document === "undefined") return;

  var section = document.getElementById("explore");
  if (!section) return;
  var wrap = section.querySelector(".explore-rows");
  var reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var imagesWanted = false;

  var rows = Array.prototype.map.call(section.querySelectorAll(".explore-row"), function (row) {
    return {
      row: row,
      track: row.querySelector(".explore-track"),
      set: row.querySelector(".explore-set"),
      width: 0
    };
  });

  function reduced() { return !!(reduceQuery && reduceQuery.matches); }

  function removeClones(r) {
    Array.prototype.slice.call(r.track.querySelectorAll(".explore-set.is-clone")).forEach(function (c) {
      c.parentNode.removeChild(c);
    });
  }

  function makeClone(set) {
    var c = set.cloneNode(true);
    c.classList.add("is-clone");
    c.setAttribute("aria-hidden", "true");
    c.querySelectorAll("a, button, input, select, textarea, [tabindex]").forEach(function (el) {
      el.setAttribute("tabindex", "-1");
    });
    c.querySelectorAll("img").forEach(function (img) {
      img.alt = "";
      if (imagesWanted) img.loading = "eager";
    });
    return c;
  }

  /* Shrink a card's text a little if it would overflow (only kicks in when a
     fallback font is wider than Tenor Sans; normally every card fits at 1). */
  function fitCards(r) {
    r.set.querySelectorAll(".explore-card").forEach(function (card) {
      var p = card.querySelector("p");
      if (!p) return;
      card.style.removeProperty("--explore-fit");
      var cs = getComputedStyle(card);
      var room = card.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var fit = 1;
      while (p.offsetHeight > room + 1 && fit > 0.76) {
        fit -= 0.04;
        card.style.setProperty("--explore-fit", fit.toFixed(2));
      }
    });
  }

  function teardown(r) {
    removeClones(r);
    r.row.classList.remove("is-animated");
    r.row.style.removeProperty("--explore-shift");
    r.row.style.removeProperty("--explore-duration");
    r.width = 0;
  }

  function setup(r) {
    fitCards(r);
    if (reduced()) { teardown(r); return; }
    var setWidth = r.set.getBoundingClientRect().width;
    var rowWidth = r.row.clientWidth;
    if (!setWidth || !rowWidth) return;
    removeClones(r);
    for (var i = copiesNeeded(setWidth, rowWidth) - 1; i > 0; i--) r.track.appendChild(makeClone(r.set));
    if (Math.abs(setWidth - r.width) > 0.5) {
      r.row.style.setProperty("--explore-shift", setWidth + "px");
      r.row.style.setProperty("--explore-duration", durationFor(setWidth, SPEED).toFixed(2) + "s");
      r.width = setWidth;
    }
    r.row.classList.add("is-animated");
  }

  function setupAll() { rows.forEach(setup); }

  /* Keyboard focus on a link (Xcaret) pauses its row (CSS :focus-visible);
     if the link is currently outside the visible strip, jump the animation so
     the focused card sits in view. */
  function bringIntoView(r, el) {
    if (!r.width || !r.track.getAnimations) return;
    var focusVisible = true;
    try { focusVisible = el.matches(":focus-visible"); } catch (e) { /* old browser */ }
    if (!focusVisible) return;
    var anim = r.track.getAnimations()[0];
    var item = el.closest(".explore-item");
    if (!anim || !item) return;
    var rowBox = r.row.getBoundingClientRect();
    var box = item.getBoundingClientRect();
    if (box.left >= rowBox.left && box.right <= rowBox.right) return;
    var offset = box.left - r.track.getBoundingClientRect().left; // position within the track
    var target = Math.min(0, Math.max(0, (rowBox.width - box.width) / 2) - offset); // in (-width, 0]
    var progress = r.row.dataset.direction === "right" ? 1 + target / r.width : -target / r.width;
    var duration = anim.effect.getComputedTiming().duration;
    if (typeof duration === "number") anim.currentTime = progress * duration;
  }

  rows.forEach(function (r) {
    r.row.addEventListener("focusin", function (e) { bringIntoView(r, e.target); });
  });

  /* Pause while off screen; load the photos (clones too) as the section nears. */
  if ("IntersectionObserver" in window && wrap) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        wrap.classList.toggle("is-offscreen", !entry.isIntersecting);
        if (entry.isIntersecting && !imagesWanted) {
          imagesWanted = true;
          wrap.querySelectorAll("img").forEach(function (img) { img.loading = "eager"; });
        }
      });
    }, { rootMargin: "200px 0px" }).observe(wrap);
  }

  /* Re-measure on width changes (ignore mobile URL-bar height changes). */
  var lastWidth = window.innerWidth;
  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      setupAll();
    }, 200);
  });

  if (reduceQuery) {
    var onChange = function () { setupAll(); };
    if (reduceQuery.addEventListener) reduceQuery.addEventListener("change", onChange);
    else if (reduceQuery.addListener) reduceQuery.addListener(onChange);
  }

  setupAll();
  // Card text fit depends on the web font; re-check once it has loaded.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setupAll);
})();
