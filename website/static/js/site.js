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
     Drifts slowly and loops; hovering/touching/dragging hands control to the
     visitor (see drift-carousel.js, shared with the Explore rows). */
  var carousel = document.getElementById("carousel");
  if (carousel && window.DriftCarousel) {
    var track = carousel.querySelector(".carousel-track");
    window.DriftCarousel(carousel, {
      track: track,
      items: Array.prototype.slice.call(track.children),
      direction: 1,
      speed: 28,
      start: 60   // begin with a photo bleeding off the left edge, like the slides
    });
  }
})();
