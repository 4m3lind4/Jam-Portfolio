// The corkboard on a project's page (src/board.mjs). The cork is drawn at
// Figma's size and zoomed to fit the page; below 760px the pieces stack in
// reading order instead, each zoomed to fit the screen. Clicking a piece opens
// a close-up: the full picture where there is one, else the piece itself,
// straightened and larger, with its description.
(function () {
  var board = document.querySelector(".board");
  if (!board) return;
  var cork = board.querySelector(".cork");
  var pieces = [].slice.call(board.querySelectorAll(".pc"));
  var WIDTH = 1905;

  function fit() {
    var w = board.clientWidth;
    var stacked = w < 760;
    board.classList.toggle("is-stacked", stacked);
    cork.style.zoom = stacked ? "" : String(Math.min(1, w / WIDTH));
    pieces.forEach(function (pc) {
      // Notes reflow to the screen's width instead, so their text stays readable.
      var note = pc.classList.contains("pc--note");
      pc.style.zoom = stacked && !note ? String(Math.min(1, (w - 40) / (+pc.dataset.w + 16))) : "";
    });
  }
  fit();
  addEventListener("resize", fit);

  var box = board.querySelector(".board-box");
  var stage = box.querySelector(".board-box-stage");
  var copy = box.querySelector(".board-box-copy");
  var opener = null;

  // A deck of slides: tap the slide or the arrows (or use the arrow keys).
  function deck(slides) {
    var i = 0;
    var wrap = document.createElement("div");
    wrap.className = "board-deck";
    wrap.innerHTML = '<button class="board-deck-slide" type="button" aria-label="Next slide"><img alt=""></button>' +
      '<div class="board-deck-nav"><button class="prev" type="button" aria-label="Previous slide">‹</button><span class="count" aria-live="polite"></span><button class="next" type="button" aria-label="Next slide">›</button></div>';
    var img = wrap.querySelector("img");
    var count = wrap.querySelector(".count");
    var prev = wrap.querySelector(".prev");
    var next = wrap.querySelector(".next");
    function show(n) {
      i = Math.max(0, Math.min(slides.length - 1, n));
      img.src = slides[i];
      img.alt = "Slide " + (i + 1) + " of " + slides.length;
      count.textContent = i + 1 + " / " + slides.length;
      prev.disabled = i === 0;
      next.disabled = i === slides.length - 1;
      // Load the next slide ahead, so tapping through doesn't wait.
      if (slides[i + 1]) new Image().src = slides[i + 1];
    }
    wrap.querySelector(".board-deck-slide").addEventListener("click", function () { show(i === slides.length - 1 ? 0 : i + 1); });
    prev.addEventListener("click", function () { show(i - 1); });
    next.addEventListener("click", function () { show(i + 1); });
    wrap.keys = function (e) {
      if (e.key === "ArrowRight") show(i + 1);
      else if (e.key === "ArrowLeft") show(i - 1);
    };
    show(0);
    return wrap;
  }
  var deckKeys = null;
  addEventListener("keydown", function (e) { if (deckKeys && box.open) deckKeys(e); });

  function open(pc, btn) {
    stage.innerHTML = "";
    deckKeys = null;
    // Slides and wide pictures take the full width, with the words below.
    box.classList.toggle("is-deck", !!pc.dataset.slides || "wide" in pc.dataset);
    if (pc.dataset.video) {
      // The video starts as the close-up opens (the tap allows it to play).
      var frame = document.createElement("iframe");
      frame.className = "board-video";
      frame.src = pc.dataset.video;
      frame.title = pc.querySelector(".pc-text").content.textContent;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      stage.appendChild(frame);
    } else if (pc.dataset.app) {
      // The live app, on a phone, to play with.
      var phone = document.createElement("div");
      phone.className = "board-app";
      var app = document.createElement("iframe");
      app.src = pc.dataset.app;
      app.title = pc.querySelector(".pc-text").content.querySelector("h3").textContent;
      phone.appendChild(app);
      // The app lays out at a real phone's size; the phone shrinks to fit.
      phone.style.zoom = String(Math.min(1, (innerHeight * 0.62) / 864, (innerWidth * 0.86) / 410));
      stage.appendChild(phone);
    } else if (pc.dataset.slides) {
      var d = deck(JSON.parse(pc.dataset.slides));
      deckKeys = d.keys;
      stage.appendChild(d);
    } else if (pc.dataset.full) {
      var img = document.createElement("img");
      img.src = pc.dataset.full;
      img.alt = pc.querySelector(".pc-text").content.textContent;
      stage.appendChild(img);
    } else {
      var body = pc.querySelector(".pc-body").cloneNode(true);
      var w = +pc.dataset.w;
      var h = pc.offsetHeight;
      body.style.width = w + "px";
      body.style.height = h + "px";
      // Larger, but never bigger than the close-up has room for.
      var room = Math.min(innerWidth * (innerWidth < 760 ? 0.84 : 0.52), innerHeight * 0.62);
      body.style.zoom = String(Math.min(2.2, room / Math.max(w, h)));
      stage.appendChild(body);
    }
    copy.innerHTML = pc.querySelector(".pc-text").innerHTML;
    opener = btn;
    if (box.showModal) box.showModal();
    else box.setAttribute("open", "");
    // Focus the close-up itself, so the close button doesn't open ringed.
    box.focus();
  }

  pieces.forEach(function (pc) {
    var btn = pc.querySelector(".pc-hit");
    if (!btn) return; // A still piece has no close-up.
    btn.addEventListener("click", function () { open(pc, btn); });
    var sticker = pc.querySelector(".board-sticker");
    if (sticker) sticker.addEventListener("click", function () { open(pc, btn); });
  });

  function close() {
    if (box.close) box.close();
    else box.removeAttribute("open");
  }
  box.querySelector(".board-close").addEventListener("click", close);
  // A click on the backdrop lands on the dialog itself, not its contents.
  box.addEventListener("click", function (e) { if (e.target === box) close(); });
  box.addEventListener("close", function () {
    // Clearing the stage stops a playing video. (The close event can arrive
    // after another close-up has already opened; leave that one be.)
    if (box.open) return;
    stage.innerHTML = "";
    deckKeys = null;
    if (opener) opener.focus();
  });
})();
