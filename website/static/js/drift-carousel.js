/* DriftCarousel: a horizontal strip that drifts slowly and loops forever.
   Used for the engagement photos and both Explore Cozumel rows.

   While the mouse is over it (or a finger is on it, or it has keyboard focus)
   the drift pauses and the visitor's own sideways scrolling / dragging / arrow
   keys move it instead. The drift resumes shortly after they leave.

   DriftCarousel(scroller, {
     track:     element whose children are laid out in a row (inside scroller),
     items:     array of track children that make up ONE copy of the content,
     direction: 1 → content moves left (default), -1 → content moves right,
     speed:     pixels per second (default 28),
     start:     initial scroll offset in px (default 60)
   })
   The scroller must be overflow-x: auto/scroll (scrollbar can be hidden). */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var RESUME_DELAY = 1500;  // ms of stillness before the drift resumes
  var DRAG_THRESHOLD = 6;   // px before a mouse press becomes a drag (so clicks on links still work)

  function makeClone(node) {
    var clone = node.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.removeAttribute("id");
    var all = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll("*")));
    all.forEach(function (el) {
      if (el.tagName === "IMG") el.alt = "";
      if (el.tagName === "A" || el.tagName === "BUTTON") el.setAttribute("tabindex", "-1");
      if (el !== clone) el.removeAttribute("id");
    });
    return clone;
  }

  window.DriftCarousel = function (scroller, opts) {
    var track = opts.track;
    var items = opts.items;
    var direction = opts.direction === -1 ? -1 : 1;
    var speed = opts.speed || 28;
    if (!track || !items || !items.length) return;

    var copies = 1;
    var setWidth = 0;
    var pos = 0;              // our own float position (scrollLeft can round to ints)
    var hovering = false, touching = false, keyboard = false, dragging = false, onScreen = true;
    var resumeAt = 0, lastTime = null, running = false;

    function addCopy() {
      items.forEach(function (node) { track.appendChild(makeClone(node)); });
      copies += 1;
    }
    // Enough copies that the strip never runs out: one set to wrap within,
    // plus however many sets it takes to fill the visible width.
    function measure() {
      if (copies < 2) addCopy();
      setWidth = track.children[items.length].offsetLeft - track.children[0].offsetLeft;
      if (!setWidth) return;
      var needed = Math.max(2, 1 + Math.ceil(scroller.clientWidth / setWidth));
      while (copies < needed) addCopy();
    }
    function wrap() {
      if (!setWidth) return;
      if (scroller.scrollLeft >= setWidth) scroller.scrollLeft -= setWidth;
      else if (scroller.scrollLeft <= 0) scroller.scrollLeft += setWidth;
    }
    function userActive() {
      return hovering || touching || keyboard || dragging || performance.now() < resumeAt;
    }
    function pauseBriefly() { resumeAt = performance.now() + RESUME_DELAY; }

    function tick(now) {
      if (lastTime === null) lastTime = now;
      var dt = Math.min(now - lastTime, 100) / 1000;
      lastTime = now;
      if (!reduceMotion && onScreen && setWidth && !userActive()) {
        pos += direction * speed * dt;
        if (pos >= setWidth) pos -= setWidth;
        else if (pos <= 0) pos += setWidth;
        scroller.scrollLeft = pos;
      }
      requestAnimationFrame(tick);
    }

    scroller.addEventListener("scroll", function () {
      wrap();
      // Any scroll we didn't cause (trackpad, wheel, touch momentum, arrow keys)
      // hands control to the visitor until they've been still for a moment.
      if (Math.abs(scroller.scrollLeft - pos) > 2) {
        pos = scroller.scrollLeft;
        pauseBriefly();
      }
    }, { passive: true });

    scroller.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hovering = true; });
    scroller.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { hovering = false; pauseBriefly(); } });
    scroller.addEventListener("touchstart", function () { touching = true; }, { passive: true });
    scroller.addEventListener("touchend", function () { touching = false; pauseBriefly(); }, { passive: true });
    scroller.addEventListener("touchcancel", function () { touching = false; pauseBriefly(); }, { passive: true });
    // Pause for keyboard focus (Tab) on the strip or a link inside it, not for mouse-click focus.
    scroller.addEventListener("focusin", function (e) { keyboard = e.target.matches(":focus-visible"); });
    scroller.addEventListener("focusout", function () { keyboard = false; pauseBriefly(); });

    // Click-and-drag with a mouse, for people without a sideways-scrolling trackpad.
    var pressed = false, moved = false, startX = 0, startScroll = 0, pointerId = null;
    scroller.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      pressed = true; moved = false;
      startX = e.clientX; startScroll = scroller.scrollLeft; pointerId = e.pointerId;
    });
    scroller.addEventListener("pointermove", function (e) {
      if (!pressed) return;
      var dx = e.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        dragging = true; moved = true;
        scroller.classList.add("dragging");
        try { scroller.setPointerCapture(pointerId); } catch (_) {}
      }
      var target = startScroll - dx;
      // Keep the drag anchored when the strip wraps around.
      if (target >= setWidth) { target -= setWidth; startScroll -= setWidth; }
      else if (target <= 0) { target += setWidth; startScroll += setWidth; }
      scroller.scrollLeft = target;
    });
    function endPress() {
      pressed = false;
      if (!dragging) return;
      dragging = false;
      scroller.classList.remove("dragging");
      pauseBriefly();
    }
    scroller.addEventListener("pointerup", endPress);
    scroller.addEventListener("pointercancel", endPress);
    // A drag that ends over a link shouldn't also open it.
    scroller.addEventListener("click", function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
    scroller.addEventListener("dragstart", function (e) { e.preventDefault(); });

    // Only animate while the strip is on screen.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
      }).observe(scroller);
    }

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { measure(); wrap(); pos = scroller.scrollLeft; }, 150);
    });

    // Items carry width/height, so the strip is laid out before images load.
    measure();
    pos = scroller.scrollLeft = Math.min(opts.start == null ? 60 : opts.start, setWidth / 2) || 0;
    if (direction === -1 && pos <= 0) pos = scroller.scrollLeft = setWidth / 2;
    if (!running) { running = true; requestAnimationFrame(tick); }
    return { measure: measure };
  };
})();
