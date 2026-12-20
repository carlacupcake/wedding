/* Main site behaviour: nav, scroll reveal, welcome pop-up, photo carousel. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav: shadow on scroll + mobile menu ---------- */
  var nav = document.getElementById("nav");
  var toggle = nav.querySelector(".nav-toggle");
  window.addEventListener("scroll", function () {
    nav.classList.toggle("scrolled", window.scrollY > 10);
  }, { passive: true });
  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll(".nav-links a").forEach(function (a) {
    a.addEventListener("click", function () {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });

  /* ---------- Fade sections in as they scroll into view ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("visible"); });
  }

  /* ---------- Welcome pop-up: once per browser session ---------- */
  var popup = document.getElementById("popup");
  var lastFocus = null;
  var POPUP_KEY = "cp_popup_seen";

  function openPopup() {
    lastFocus = document.activeElement;
    popup.hidden = false;
    requestAnimationFrame(function () { popup.classList.add("open"); });
    document.body.style.overflow = "hidden";
    popup.querySelector(".btn").focus({ preventScroll: true });
  }
  function closePopup() {
    popup.classList.remove("open");
    document.body.style.overflow = "";
    setTimeout(function () { popup.hidden = true; }, 350);
    try { sessionStorage.setItem(POPUP_KEY, "1"); } catch (_) {}
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  popup.addEventListener("click", function (e) {
    if (e.target === popup) { closePopup(); return; }
    var closer = e.target.closest("[data-popup-close]");
    if (!closer) return;
    closePopup();
    if (closer.hasAttribute("data-focus-rsvp")) {
      // Let the anchor scroll to #rsvp, then put the cursor in the name field.
      setTimeout(function () {
        var input = document.getElementById("rsvp-code");
        if (input) input.focus({ preventScroll: true });
      }, reduceMotion ? 0 : 700);
    }
  });
  document.addEventListener("keydown", function (e) {
    if (popup.hidden) return;
    if (e.key === "Escape") closePopup();
    if (e.key === "Tab") { // keep focus inside the dialog
      var f = popup.querySelectorAll("button, a[href]");
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  var seen = false;
  try { seen = sessionStorage.getItem(POPUP_KEY) === "1"; } catch (_) {}
  // Open once the visitor has passed the entrance hero (Continue, or scrolled past
  // it): entrance.js fires "entrance:passed" / sets data-entrance-passed on <html>.
  // Pages without the hero keep the old short delay.
  if (!seen && !location.hash) {
    var openSoon = function () { setTimeout(function () { if (popup.hidden) openPopup(); }, 350); };
    if (!document.getElementById("entrance")) setTimeout(openPopup, 400);
    else if (document.documentElement.hasAttribute("data-entrance-passed")) openSoon();
    else document.addEventListener("entrance:passed", openSoon, { once: true });
  }

  /* ---------- Engagement photo carousel ----------
     Drifts slowly and loops forever. While the pointer is over it (or a finger
     is on it, or it has keyboard focus) the drift pauses, and the visitor's own
     sideways scrolling / dragging / arrow keys move it instead. The drift
     resumes shortly after they leave. */
  var carousel = document.getElementById("carousel");
  if (!carousel) return;
  var track = carousel.querySelector(".carousel-track");
  var originals = Array.prototype.slice.call(track.children);

  // Duplicate the photos so the strip can wrap around seamlessly.
  originals.forEach(function (img) {
    var clone = img.cloneNode(true);
    clone.alt = "";
    clone.setAttribute("aria-hidden", "true");
    track.appendChild(clone);
  });

  var SPEED = 28;          // pixels per second
  var RESUME_DELAY = 1500; // ms of stillness before the drift resumes
  var pos = 0;             // our own float position (scrollLeft can round to ints)
  var setWidth = 0;        // width of one copy of the photo set
  var hovering = false, touching = false, keyboard = false, dragging = false, onScreen = true;
  var resumeAt = 0, lastTime = null;

  function measure() {
    setWidth = track.children[originals.length].offsetLeft - track.children[0].offsetLeft;
  }
  function wrap() {
    if (!setWidth) return;
    if (carousel.scrollLeft >= setWidth) carousel.scrollLeft -= setWidth;
    else if (carousel.scrollLeft <= 0) carousel.scrollLeft += setWidth;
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
      pos += SPEED * dt;
      if (pos >= setWidth) pos -= setWidth;
      carousel.scrollLeft = pos;
    }
    requestAnimationFrame(tick);
  }

  carousel.addEventListener("scroll", function () {
    wrap();
    // Any scroll we didn't cause (trackpad, wheel, touch momentum, arrow keys)
    // hands control to the visitor until they've been still for a moment.
    if (Math.abs(carousel.scrollLeft - pos) > 2) {
      pos = carousel.scrollLeft;
      pauseBriefly();
    }
  }, { passive: true });

  carousel.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hovering = true; });
  carousel.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { hovering = false; pauseBriefly(); } });
  carousel.addEventListener("touchstart", function () { touching = true; }, { passive: true });
  carousel.addEventListener("touchend", function () { touching = false; pauseBriefly(); }, { passive: true });
  carousel.addEventListener("touchcancel", function () { touching = false; pauseBriefly(); }, { passive: true });
  // Pause for keyboard focus (Tab), but not for the focus a mouse click gives it.
  carousel.addEventListener("focus", function () { keyboard = carousel.matches(":focus-visible"); });
  carousel.addEventListener("blur", function () { keyboard = false; pauseBriefly(); });

  // Click-and-drag with a mouse, for people without a sideways-scrolling trackpad.
  var dragStartX = 0, dragStartScroll = 0;
  carousel.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartScroll = carousel.scrollLeft;
    carousel.classList.add("dragging");
    carousel.setPointerCapture(e.pointerId);
  });
  carousel.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var target = dragStartScroll - (e.clientX - dragStartX);
    // Keep the drag anchored when the strip wraps around.
    if (target >= setWidth) { target -= setWidth; dragStartScroll -= setWidth; }
    else if (target <= 0) { target += setWidth; dragStartScroll += setWidth; }
    carousel.scrollLeft = target;
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    carousel.classList.remove("dragging");
    pauseBriefly();
  }
  carousel.addEventListener("pointerup", endDrag);
  carousel.addEventListener("pointercancel", endDrag);

  // Only animate while the carousel is on screen.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
    }).observe(carousel);
  }

  function start() {
    measure();
    // Begin with a photo bleeding off the left edge, like slide 14.
    pos = carousel.scrollLeft = Math.min(60, setWidth / 2);
    requestAnimationFrame(tick);
  }
  window.addEventListener("resize", function () { measure(); wrap(); pos = carousel.scrollLeft; });
  // <img> tags carry width/height, so the strip is laid out before photos load.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
