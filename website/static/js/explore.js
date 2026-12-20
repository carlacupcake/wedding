/* Explore Cozumel rows (slides 28–30).
   Each row is a DriftCarousel (drift-carousel.js), the same behaviour as the
   engagement photos: it drifts on its own (row 1 to the left, row 2 to the
   right) and loops; hovering, touching or dragging hands control to the
   visitor, and the drift resumes shortly after they leave. With
   prefers-reduced-motion the rows don't drift but can still be scrolled. */
(function () {
  "use strict";

  var section = document.getElementById("explore");
  if (!section) return;
  var rowsWrap = section.querySelector(".explore-rows");

  /* Shrink a card's text a little if it would overflow (only kicks in when a
     fallback font is wider than Quattrocento Sans; normally every card fits at 1). */
  function fitCards() {
    section.querySelectorAll(".explore-card").forEach(function (card) {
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

  /* Load every photo (including the clones) as the section nears, so no blank
     images drift into view. */
  if ("IntersectionObserver" in window && rowsWrap) {
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      rowsWrap.querySelectorAll("img").forEach(function (img) { img.loading = "eager"; });
      io.disconnect();
    }, { rootMargin: "300px 0px" });
    io.observe(rowsWrap);
  }

  fitCards();
  section.querySelectorAll(".explore-row").forEach(function (row) {
    var track = row.querySelector(".explore-track");
    if (!window.DriftCarousel || !track) return;
    row.classList.add("is-drifting");
    window.DriftCarousel(row, {
      track: track,
      items: Array.prototype.slice.call(track.children),   // the one .explore-set
      direction: row.dataset.direction === "right" ? -1 : 1,
      speed: 28,
      start: 40
    });
  });

  // Card text fit depends on the web font; re-check once it has loaded and on resize.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitCards);
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(fitCards, 200); });
})();
