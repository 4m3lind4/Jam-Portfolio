// About the Chef: the living room. The phone rings when you arrive; answer it
// and Jam talks you through who she is, one line at a time, up close. Each
// thing on the table opens in its own close-up, where the others are put
// down on the table; "Back to room" stands the phone and pamphlet back up.
// Ending the call sends Jam's car to the window to take you to the restaurant.
//
// A line of the call can play a recording instead of the typed babble: set
// `audio` on that step in site.config.mjs (about.call.steps). The words then
// appear in time with the recording.
(function () {
  var room = document.querySelector(".room");
  if (!room) return;
  var reduced = window.JamTalk ? JamTalk.reduced : matchMedia("(prefers-reduced-motion: reduce)").matches;
  var stage = room.querySelector(".room-stage");
  var phone = room.querySelector(".phone");
  var card = room.querySelector(".card");
  var bubbleTitle = room.querySelector(".ph-bubble-title");
  var bubbleText = room.querySelector(".ph-bubble-text");
  var pickup = room.querySelector(".ui-pickup");
  var file = room.querySelector(".file");
  var script = JSON.parse(room.getAttribute("data-script") || "[]");
  var STEPS = script.length;

  var view = "room";
  var step = 0; // 0: the incoming call; 1..STEPS: Jam speaking
  var answered = false;
  var parked = false;
  var readTranscript = false; // the call's over once you've read it // Jam's car, outside the window once the call is over

  // ---- Fitting the 1512 x 982 stage to the window
  var NARROW = matchMedia("(max-width: 820px), (max-aspect-ratio: 1/1)");
  // Where to look on a narrow screen, in stage pixels.
  var FOCUS = { room: 408, call: 342, transcript: 660, pamphlet: 756, file: 660, pickup: 1180 };
  var pan = null; // a narrow screen's own pan of the room, by dragging
  var layout = { s: 1, x: 0, y: 0 };
  function fit() {
    var w = room.clientWidth;
    var h = room.clientHeight;
    var s, x, y;
    if (room.classList.contains("room-3d")) {
      // The 3D room fills the window by itself; the panels on top are fitted
      // whole, so nothing of them is ever cropped.
      s = Math.min(w / 1512, h / 982);
      x = (w - 1512 * s) / 2;
      y = (h - 982 * s) / 2;
    } else if (NARROW.matches) {
      s = h / 982;
      var fx = view === "room" && pan != null ? pan : FOCUS[view];
      x = Math.min(0, Math.max(w - 1512 * s, w / 2 - fx * s));
      y = 0;
    } else {
      var contain = Math.min(w / 1512, h / 982);
      var cover = Math.max(w / 1512, h / 982);
      // Fill the window, but never crop more than a sliver of the room.
      s = Math.min(cover, contain * 1.08);
      x = (w - 1512 * s) / 2;
      y = (h - 982 * s) / 2;
    }
    layout = { s: s, x: x, y: y };
    room.style.setProperty("--s", s.toFixed(4));
    room.style.setProperty("--x", x.toFixed(1) + "px");
    room.style.setProperty("--y", y.toFixed(1) + "px");
    room.style.setProperty("--pz", Math.min(1, (h - 260) / 676, (w - 32) / 323).toFixed(3));
    room.style.setProperty("--fz", Math.min(1, (w - 32) / 828).toFixed(3));
  }
  addEventListener("resize", fit);
  fit();

  // On a narrow screen the room is wider than the window: drag to look round.
  (function () {
    var start = null;
    room.addEventListener("pointerdown", function (e) {
      if (!NARROW.matches || view !== "room" || e.pointerType === "mouse") return;
      var s = parseFloat(room.style.getPropertyValue("--s"));
      start = { x: e.clientX, focus: pan != null ? pan : FOCUS.room, s: s, moved: false };
    });
    room.addEventListener("pointermove", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      if (Math.abs(dx) > 6) start.moved = true;
      pan = Math.max(0, Math.min(1512, start.focus - dx / start.s));
      stage.style.transition = "none";
      fit();
    });
    var end = function () {
      if (!start) return;
      stage.style.transition = "";
      if (start.moved) room.addEventListener("click", function stop(e) { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true });
      start = null;
    };
    room.addEventListener("pointerup", end);
    room.addEventListener("pointercancel", end);
  })();

  // ---- Sounds, through the page's one sound switch (static/talk.js)
  function ac() {
    var c = window.JamTalk && JamTalk.audio();
    return c && c.state === "running" ? c : null;
  }

  // An old-fashioned ring: two close tones, warbling, "brring-brring".
  // Each ring's output is kept, so stopping cuts it off mid-ring.
  var ringOuts = [];
  function ringOnce() {
    var c = ac();
    if (!c) return;
    [0, 0.6].forEach(function (delay) {
      var t = c.currentTime + delay;
      var out = c.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
      out.gain.setValueAtTime(0.07, t + 0.38);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      // The clapper: a 20 Hz tremolo.
      var trem = c.createGain();
      trem.gain.value = 0.55;
      var lfo = c.createOscillator();
      var depth = c.createGain();
      lfo.frequency.value = 20;
      depth.gain.value = 0.45;
      lfo.connect(depth).connect(trem.gain);
      trem.connect(out).connect(c.destination);
      ringOuts.push(out);
      [440, 480].forEach(function (hz) {
        var o = c.createOscillator();
        o.type = "sine";
        o.frequency.value = hz;
        o.connect(trem);
        o.start(t);
        o.stop(t + 0.44);
      });
      lfo.start(t);
      lfo.stop(t + 0.44);
    });
  }

  var ringTimer = null;
  function startRinging(times) {
    if (answered) return;
    stopRinging();
    room.classList.add("is-ringing");
    var left = times;
    (function ring() {
      if (left-- <= 0 || answered) return stopRinging();
      ringOnce();
      if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([400, 200, 400]);
      ringTimer = setTimeout(ring, 2200);
    })();
  }
  function stopRinging() {
    clearTimeout(ringTimer);
    ringTimer = null;
    ringOuts.forEach(function (o) { try { o.disconnect(); } catch (e) {} });
    ringOuts = [];
    room.classList.remove("is-ringing");
  }

  // A car horn: two detuned square waves through a boxy filter, "beep-beep".
  function honk() {
    room.dispatchEvent(new CustomEvent("room:honk"));
    room.classList.remove("is-car-honk");
    void room.offsetWidth;
    room.classList.add("is-car-honk");
    var c = ac();
    if (!c) return;
    [0, 0.2].forEach(function (delay) {
      var t = c.currentTime + delay;
      var out = c.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.18, t + 0.015);
      out.gain.setValueAtTime(0.18, t + 0.13);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      var f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 1800;
      f.connect(out).connect(c.destination);
      [415, 523].forEach(function (hz) {
        var o = c.createOscillator();
        o.type = "square";
        o.frequency.value = hz;
        o.connect(f);
        o.start(t);
        o.stop(t + 0.18);
      });
    });
  }

  // ---- Jam talking: typed babble, or her recording when there is one
  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function paras(text) {
    return String(text).split(/\n\s*\n/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("");
  }
  var voice = null;
  var talk = null;
  var nextLine = null; // the call moving itself on to the next line
  // The phone's speaker: Jam out loud, or muted (the call carries on, in
  // time with her recording). It starts as the site's sound button is set.
  var speakerBtn = room.querySelector(".ph-button--speaker");
  var speaker = window.JamTalk ? JamTalk.isOn() : true;
  function setSpeaker(on) {
    speaker = on;
    if (speakerBtn) {
      speakerBtn.setAttribute("aria-pressed", String(on));
      speakerBtn.setAttribute("aria-label", on ? "Speaker on: tap to mute Jam" : "Speaker off: tap to play Jam out loud");
    }
    if (voice) voice.muted = !on;
    if (bg) bg.audio.muted = !on;
  }
  setSpeaker(speaker);
  if (speakerBtn) speakerBtn.addEventListener("click", function () { setSpeaker(!speaker); });
  function hush() {
    clearTimeout(parkHonk);
    if (voice) { voice.pause(); voice = null; }
    if (talk && !talk.done) talk.finish();
    clearTimeout(nextLine); // after finish(), which would queue the next line
    phone.classList.remove("is-talking");
  }
  document.addEventListener("jam:sound", function () {
    if (window.JamTalk) setSpeaker(JamTalk.isOn());
  });

  // say(el, text, opts): type `text` into `el`, with sound.
  function say(el, text, opts) {
    opts = opts || {};
    el.innerHTML = "";
    var box = document.createElement("div");
    box.innerHTML = '<div class="talk-text">' + paras(text) + "</div>";
    el.appendChild(box);
    if (!window.JamTalk) return null;
    return JamTalk.prepare(box, { pitch: opts.pitch || 450, speed: opts.speed || 14, silent: opts.silent, onDone: opts.onDone });
  }

  // When a line ends the call moves on by itself; after the last, Jam hangs
  // up and her car is outside.
  function moveOn(i, wait) {
    clearTimeout(nextLine);
    nextLine = setTimeout(function () {
      if (view !== "call" || step !== i) return;
      go(i < STEPS ? "call:" + (i + 1) : "pickup");
    }, wait);
  }
  function speak(i) {
    hush();
    var line = script[i - 1];
    bubbleTitle.textContent = line.heading;
    // With her recording the words keep pace with it; without, she types
    // them out (and you get a moment to read them before the next line).
    var useVoice = line.audio && !reduced;
    if (bg && !(useVoice && bg.line === i - 1)) bgStop();
    var done = function () {
      phone.classList.remove("is-talking");
      moveOn(i, useVoice ? 900 : Math.max(1800, line.bubble.length * (reduced ? 55 : 25)));
    };
    talk = say(bubbleText, line.bubble, { silent: useVoice || !speaker, onDone: done });
    if (!talk) return;
    phone.classList.add("is-talking");
    if (!useVoice) return talk.play();
    // Back from looking around: pick her up where she'd got to.
    var a;
    if (bg && bg.line === i - 1) { a = bg.audio; bgRelease(); } else a = new Audio(line.audio);
    voice = a;
    a.muted = !speaker;
    var t = talk;
    a.onended = function () { t.finish(); };
    a.onerror = function () { if (voice === a) { voice = null; t.play(); } };
    (function follow() {
      if (voice !== a || t.done) return;
      if (a.duration) t.seek(a.currentTime / a.duration);
      requestAnimationFrame(follow);
    })();
    if (a.paused) a.play().catch(function () { if (voice === a) { voice = null; t.play(); } });
    warm(i);
  }
  // Fetch the next line's recording while this one plays, so it starts at once.
  var warmed = {};
  function warm(line) {
    var next = script[line];
    if (!next || !next.audio || warmed[line]) return;
    warmed[line] = new Audio(next.audio);
    warmed[line].preload = "auto";
  }

  // ---- Jam talking while you look around: her recordings one after
  // another, outside the call. Started from the phone's Explore button (she
  // carries on from where she is) or the transcript's play button. Whatever
  // the line she's on points you to (the file, the pamphlet, the car) glows
  // in the room.
  var bg = null; // { audio, line }
  var listen = room.querySelector(".listen");
  var listenLine = listen.querySelector(".listen-line");
  var listenToggle = listen.querySelector(".listen-toggle");
  var MENTION = ["file", "pamphlet", "car"];
  function bgShow() {
    var on = !!bg && !bg.audio.paused;
    MENTION.forEach(function (m) {
      room.classList.toggle("mention-" + m, on && script[bg.line].mentions.indexOf(m) >= 0 && (m !== "car" || parked));
    });
    listen.hidden = !bg || view === "call" || view === "transcript";
    if (bg) {
      listenLine.textContent = (bg.line + 1) + " of " + STEPS + " · " + script[bg.line].title;
      listenToggle.setAttribute("aria-label", bg.audio.paused ? "Play" : "Pause");
      listen.classList.toggle("is-paused", bg.audio.paused);
      listen.querySelector(".listen-next").disabled = bg.line >= STEPS - 1;
    }
    tMark(bg ? bg.line : -1);
    tSet(!!bg && !bg.audio.paused);
  }
  function bgStart(line, audio) {
    while (line < STEPS && !script[line].audio) line++;
    if (line >= STEPS) return bgStop();
    if (bg && bg.audio !== audio) bg.audio.pause();
    var a = audio || new Audio(script[line].audio);
    bg = { audio: a, line: line };
    a.muted = !speaker;
    a.onended = function () { if (bg && bg.audio === a) bgStart(line + 1); };
    a.onerror = function () { if (bg && bg.audio === a) bgStart(line + 1); };
    a.onpause = a.onplay = bgShow;
    // The last line: her car pulls up outside, as at the end of the call.
    if (line === STEPS - 1 && !parked) park({ honk: 2600 });
    if (a.paused) a.play().catch(function () { bgShow(); });
    warm(line + 1);
    bgShow();
  }
  // Hand her back (to the call); she keeps talking there.
  function bgRelease() {
    if (bg) bg.audio.onpause = bg.audio.onplay = bg.audio.onended = bg.audio.onerror = null;
    bg = null;
    bgShow();
  }
  function bgStop() {
    if (bg) bg.audio.pause();
    bgRelease();
  }
  function bgToggle() {
    if (!bg) return;
    if (bg.audio.paused) { hush(); bg.audio.play(); } else bg.audio.pause();
  }
  listenToggle.addEventListener("click", bgToggle);
  // Back a line (or to the start of this one, if she's a few seconds in), and on.
  listen.querySelector(".listen-prev").addEventListener("click", function () {
    if (!bg) return;
    if (bg.audio.currentTime > 3 || bg.line === 0) { bg.audio.currentTime = 0; if (bg.audio.paused) bgToggle(); }
    else bgStart(bg.line - 1);
  });
  listen.querySelector(".listen-next").addEventListener("click", function () {
    if (bg && bg.line < STEPS - 1) bgStart(bg.line + 1);
  });
  // Drag it anywhere in the room (it stays where you leave it).
  (function () {
    var drag = null;
    listen.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.target.closest("button")) return;
      var r = listen.getBoundingClientRect();
      drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height,
        k: r.width / listen.offsetWidth || 1, o: listen.offsetParent.getBoundingClientRect(), b: room.getBoundingClientRect() };
      listen.setPointerCapture(e.pointerId);
      listen.classList.add("is-dragging");
      e.preventDefault();
    });
    listen.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var x = Math.max(drag.b.left + 8, Math.min(e.clientX - drag.dx, Math.min(drag.b.right, innerWidth) - drag.w - 8));
      var y = Math.max(drag.b.top + 8, Math.min(e.clientY - drag.dy, Math.min(drag.b.bottom, innerHeight) - drag.h - 8));
      listen.style.left = (x - drag.o.left) / drag.k + "px";
      listen.style.top = (y - drag.o.top) / drag.k + "px";
      listen.style.bottom = "auto";
      listen.style.transform = "none";
      listen.style.animation = "none";
    });
    function end(e) { if (drag && e.pointerId === drag.id) { drag = null; listen.classList.remove("is-dragging"); } }
    listen.addEventListener("pointerup", end);
    listen.addEventListener("pointercancel", end);
  })();
  listen.querySelector(".listen-stop").addEventListener("click", bgStop);
  listen.querySelector(".listen-call").addEventListener("click", function () { go("call", { focus: true }); });
  function explore(stay) {
    // Already handed over (the same click can arrive twice): just look round.
    if (!voice && bg) { if (!stay) go("room", { focus: true }); return; }
    var a = voice;
    voice = null; // so leaving the call doesn't stop her
    if (a && !a.ended) bgStart(step - 1, a);
    else bgStart(step < STEPS ? step : step - 1);
    if (!stay) go("room", { focus: true });
  }
  room.querySelector(".call-explore").addEventListener("click", function () { explore(); });
  // Clicking anywhere off the phone (and off any button) during the call
  // puts it down too, and she keeps talking.
  // Note where you were when the click began: a click on the résumé or the
  // pamphlet on the table picks it up (the 3D room does that) before this
  // sees it, and that mustn't count as a click off it.
  var clickFrom = view;
  room.addEventListener("click", function () { clickFrom = view; }, true);
  room.addEventListener("click", function (e) {
    // Something else on the table was picked up mid-call: she keeps talking.
    if (clickFrom === "call" && view !== "call") {
      if (step >= 1 && !e.target.closest("button, a")) explore(true);
      return;
    }
    if (clickFrom !== view) return;
    // Off the pamphlet or the file: put it back down.
    if (view === "pamphlet" || view === "file") {
      if (!e.defaultPrevented && !e.target.closest(".pamphlet-open, .file, .nav-pill, button, a, input, .listen, .site-header, .laptop-tip, .jam-phone")) go("room", { focus: true });
      return;
    }
    if (view !== "call" || step < 1 || e.defaultPrevented) return;
    if (e.target.closest(".phone, button, a, input, .listen, .site-header, .laptop-tip")) return;
    // On the résumé, pamphlet or car behind the phone: go straight to it.
    var k = window.JamRoom.pickAt ? window.JamRoom.pickAt(e.clientX, e.clientY) : null;
    var to = { file: "file", pamphlet: "pamphlet", car: "pickup" }[k];
    explore(!!to);
    if (to) go(to, { focus: true });
  });
  bubbleText.parentNode.addEventListener("click", function () { if (talk && !voice) talk.finish(); });

  // ---- The call: the companion card beside the phone, and the phone itself
  var cardLabel = card.querySelector(".card-label");
  var cardTitle = card.querySelector(".card-title");
  var cardText = card.querySelector(".card-text");
  var cardNext = card.querySelector(".card-next");
  var cardSkip = card.querySelector(".card-skip");
  var skipHTML = cardSkip.innerHTML;
  // Put the two card buttons back to Next and Skip, or to the two ways out
  // at the end of the call: Jam's car, or a quick order off the pamphlet.
  function cardButtons(next, nextGo, skip, skipGo) {
    cardNext.hidden = false;
    cardNext.textContent = next;
    cardNext.setAttribute("data-go", nextGo);
    cardSkip.hidden = false;
    if (skip) cardSkip.textContent = skip; else cardSkip.innerHTML = skipHTML;
    cardSkip.setAttribute("data-go", skipGo || "transcript");
  }
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };

  function showStep(i) {
    step = i;
    if (i === 0) {
      hush();
      phone.classList.remove("is-speaking");
      room.classList.remove("is-in-call");
      cardLabel.textContent = room.getAttribute("data-incoming-label") || "Ringing";
      cardTitle.textContent = room.getAttribute("data-incoming-title") || "Incoming call";
      cardText.textContent = room.getAttribute("data-incoming-text") || "";
      // Answer on the phone itself (its green button).
      cardButtons("", "");
      cardNext.hidden = true;
      return;
    }
    if (!answered) {
      answered = true;
      stopRinging();
      room.classList.add("is-answered");
      room.querySelectorAll(".hit-state").forEach(function (s) { s.textContent = "talk to Jam"; });
    }
    var line = script[i - 1];
    phone.classList.add("is-speaking");
    room.classList.add("is-in-call");
    cardLabel.textContent = pad(i) + " of " + pad(STEPS);
    cardTitle.textContent = line.title;
    cardText.textContent = line.card;
    var last = i === STEPS;
    if (last) cardButtons("Hop in the car →", "pickup", "Order off the pamphlet", "pamphlet");
    else cardButtons("Next →", "call:" + (i + 1));
    speak(i);
    // The last line: Jam's car pulls up outside, ready for after the call.
    if (last) park({ honk: 2600 });
  }

  // ---- Playing the call from the transcript (the same player as above),
  // the line she's on lit up.
  var tPlay = room.querySelector(".transcript-play");
  var tText = room.querySelector(".transcript-text");
  var tLast = -1;
  function tMark(i) {
    if (i === tLast) return;
    tLast = i;
    tText.querySelectorAll(".transcript-line").forEach(function (el) {
      var on = +el.getAttribute("data-line") === i;
      el.classList.toggle("is-playing", on);
      if (on && view === "transcript") tText.scrollTo({ top: el.offsetTop - tText.offsetTop - 8, behavior: reduced ? "auto" : "smooth" });
    });
    tText.classList.toggle("is-playing", i >= 0);
  }
  function tSet(playing) {
    if (!tPlay) return;
    tPlay.setAttribute("aria-pressed", String(playing));
    tPlay.querySelector(".tp-label").textContent = playing ? "Pause" : bg ? "Resume the call" : "Play the call";
  }
  if (tPlay) tPlay.addEventListener("click", function () {
    if (bg) return bgToggle();
    hush();
    bgStart(0);
  });

  // ---- Jam's file
  var tabs = file ? [].slice.call(file.querySelectorAll(".file-tab")) : [];
  function openFile(open) {
    if (!file) return;
    // Opening the cover in your hands: a page's worth of rustle.
    if (open && !file.classList.contains("is-open") && view === "file" && window.JamTalk && JamTalk.paper) JamTalk.paper("flip", 0.4);
    // Opening the cover: the left page waits for it again.
    if (open && !file.classList.contains("is-open") && left) left.classList.remove("is-now");
    file.classList.toggle("is-open", open);
  }
  // The file reads like a book: the section you're on is the right-hand
  // page, and the one before it lies on the left. Moving on slides the right
  // page across onto the left; going back slides it back.
  var left = file ? file.querySelector(".file-left") : null;
  var paper = file ? file.querySelector(".file-paper") : null;
  var current = 0;
  var leaf = null;
  function sheetEl(i) { return document.getElementById(tabs[i].getAttribute("aria-controls")); }
  function copyOf(i) {
    if (i < 0) return "";
    var s = sheetEl(i).cloneNode(true);
    ["id", "role", "aria-labelledby", "hidden"].forEach(function (a) { s.removeAttribute(a); });
    return s.outerHTML;
  }
  // now: a page turn, so the left page shows at once (opening the cover, it
  // waits for the cover to get out of the way).
  function setLeft(i, now) {
    if (!left) return;
    left.classList.toggle("is-now", !!now);
    left.innerHTML = copyOf(i);
    left.classList.toggle("has-sheet", i >= 0);
    left.scrollTop = 0;
  }
  // quiet: the page is already there (a turned page just landed on it), so
  // it doesn't slide in again.
  function showRight(i, quiet) {
    tabs.forEach(function (t, k) {
      var s = sheetEl(k);
      s.hidden = k !== i;
      s.classList.toggle("is-quiet", k === i && !!quiet);
    });
    paper.scrollTop = 0;
  }
  function settle() {
    if (!leaf) return;
    leaf.el.remove();
    leaf.done();
    leaf = null;
  }
  function pickSheet(tab) {
    var to = tabs.indexOf(tab);
    var from = current;
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    if (to === from) return;
    settle();
    current = to;
    if (window.JamTalk && JamTalk.paper) JamTalk.paper("flip");
    var open = file.classList.contains("is-open");
    if (!left || reduced || !open) {
      showRight(to);
      setLeft(to - 1);
      return;
    }
    var forward = to > from;
    var el = document.createElement("div");
    el.className = "file-leaf" + (forward ? "" : " is-back");
    el.setAttribute("aria-hidden", "true");
    // The sheet that moves: the right page going left, or the left page
    // coming back to the right.
    // (Back several sections at once, it's the one you're going to.)
    el.innerHTML = '<div class="file-leaf-face">' + copyOf(forward ? from : to) + "</div>";
    file.appendChild(el);
    if (forward) {
      // The new page is already underneath; the left one changes on landing.
      showRight(to);
      leaf = { el: el, done: function () { setLeft(to - 1, true); } };
    } else {
      setLeft(to - 1, true);
      leaf = { el: el, done: function () { showRight(to, true); } };
    }
    el.addEventListener("animationend", settle);
  }
  if (file) {
    file.querySelector(".file-cover").addEventListener("click", function () {
      openFile(true);
      if (tabs[0]) tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0].focus();
    });
    tabs.forEach(function (t, i) {
      t.tabIndex = i ? -1 : 0;
      t.addEventListener("click", function () { openFile(true); pickSheet(t); });
      t.addEventListener("keydown", function (e) {
        var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        var next = tabs[(i + d + tabs.length) % tabs.length];
        pickSheet(next);
        next.focus();
      });
    });
  }

  // ---- The pick-up: the car pulls up outside the window
  var rideBubble = pickup.querySelector(".ride-bubble");
  var rideLine = rideBubble.querySelector(".ride-line");
  var yes = pickup.querySelector('[data-reply="yes"]');
  var no = pickup.querySelector('[data-reply="no"]');
  var refusals = JSON.parse(room.getAttribute("data-refusals") || "[]");
  var first = { yes: yes.querySelector("span").textContent, no: no.querySelector("span").textContent, invite: rideLine.textContent };
  var rideTimers = [];
  var round = 0;
  var leaving = false;
  function later(fn, ms) { rideTimers.push(setTimeout(fn, reduced ? 0 : ms)); }
  var rideTalk = null;
  function jamSays(text, then) {
    if (rideTalk && !rideTalk.done) rideTalk.stop();
    rideBubble.classList.add("is-on");
    var t = (rideTalk = say(rideLine, text, { pitch: 450, speed: 13, onDone: then }));
    if (t) t.play();
    else if (then) then();
  }
  var parkHonk = null;
  // The car parks outside and stays there, whichever view you go to.
  var looked = {};
  function hintCar() {
    room.classList.toggle("hint-car", parked && !looked.car && !!(looked.phone && looked.file && looked.pamphlet));
  }
  function park(how) {
    if (parked) return;
    parked = true;
    hintCar();
    room.classList.add("is-car-parked", "is-car-here");
    room.querySelectorAll(".hit--car").forEach(function (b) { b.disabled = false; });
    if (how && how.honk != null) parkHonk = setTimeout(honk, reduced ? 0 : how.honk);
  }
  function resetRide() {
    rideTimers.forEach(clearTimeout);
    rideTimers = [];
    if (rideTalk && !rideTalk.done) { var t = rideTalk; rideTalk = null; t.finish(); }
    room.classList.remove("is-car-leaving", "is-car-honk");
    if (!parked) room.classList.remove("is-car-here");
    rideBubble.classList.remove("is-on");
    pickup.classList.remove("is-asking", "is-replying");
    round = 0;
    yes.querySelector("span").textContent = first.yes;
    no.querySelector("span").textContent = first.no;
    no.hidden = false;
    no.disabled = false;
  }
  function arrive() {
    resetRide();
    var wait = parked ? 0 : 1450; // already parked: no need to drive up
    later(function () { park(); }, 350);
    later(honk, 350 + wait);
    later(function () {
      jamSays(first.invite, function () { pickup.classList.add("is-asking"); });
    }, 850 + wait);
  }
  pickup.querySelector('[data-reply="open"]').addEventListener("click", function () {
    pickup.classList.remove("is-asking");
    pickup.classList.add("is-replying");
    yes.focus();
  });
  pickup.querySelector(".ride-honk").addEventListener("click", honk);
  rideBubble.addEventListener("click", function () { if (rideTalk) rideTalk.finish(); });

  // Each "no" gets a cheekier answer and a new way to say no, until the only
  // reply left is yes.
  no.addEventListener("click", function () {
    var r = refusals[round++];
    if (!r || leaving) return;
    no.disabled = true;
    for (var k = 0; k < (r.honk || (round === 1 ? 1 : 0)); k++) later(honk, k * 480);
    jamSays(r.answer, function () {
      if (r.next) {
        no.querySelector("span").textContent = r.next;
        no.disabled = false;
        no.focus();
      } else {
        no.hidden = true;
        yes.querySelector("span").textContent = room.getAttribute("data-give-in");
        yes.focus();
      }
    });
  });
  // Skip the back-and-forth: straight to yes, and off to the restaurant.
  pickup.querySelector('[data-reply="skip"]').addEventListener("click", function () {
    rideTimers.forEach(clearTimeout);
    rideTimers = [];
    yes.click();
  });
  yes.addEventListener("click", function (e) {
    e.preventDefault();
    if (leaving) return;
    leaving = true;
    var href = yes.href;
    pickup.classList.remove("is-replying");
    jamSays(room.getAttribute("data-confirm"), function () {
      later(honk, 300);
      later(function () {
        rideBubble.classList.remove("is-on");
        room.classList.add("is-car-leaving");
      }, 700);
      later(function () { room.classList.add("is-leaving"); }, 1300);
      later(function () { location.href = href; }, 2100);
    });
  });

  // ---- Moving between the views
  var HASH = { call: "#call", transcript: "#transcript", pamphlet: "#pamphlet", file: "#resume", pickup: "#pickup" };
  var FOCUS_ON = {
    call: function () { return step > 0 ? speakerBtn || cardTitle : cardTitle; },
    transcript: function () { return room.querySelector("#transcript-title"); },
    pamphlet: function () { return room.querySelector("#pamphlet-title"); },
    // The section you're on (in the 3D room the file opens by itself).
    file: function () {
      if (!file) return null;
      var on = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
      return file.classList.contains("is-open") || room.classList.contains("room-3d") ? on : file.querySelector(".file-cover");
    },
    pickup: function () { return pickup.querySelector(".btn-big--back"); },
    room: function () { return room.querySelector(".hit--phone"); },
  };

  // The header marks where you are: Resume while the file is open, else About.
  var navAbout = document.querySelector('.site-header nav a[href$="about/"]');
  var navResume = document.querySelector('.site-header nav a[href$="about/#resume"]');
  function markNav(v) {
    if (!navAbout || !navResume) return;
    var onFile = v === "file";
    navResume.toggleAttribute("aria-current", onFile);
    if (onFile) navResume.setAttribute("aria-current", "page");
    navAbout.toggleAttribute("aria-current", !onFile);
    if (!onFile) navAbout.setAttribute("aria-current", "page");
  }

  function go(target, how) {
    how = how || {};
    var parts = String(target).split(":");
    var next = parts[0];
    var was = view;
    // Paper rustles as the résumé or pamphlet is picked up or put down.
    var PAPERY = { file: 1, pamphlet: 1 };
    if (next !== was && (PAPERY[next] || PAPERY[was]) && window.JamTalk && JamTalk.paper) JamTalk.paper("pickup");
    if (next === "call") {
      var i = bg ? bg.line + 1 : parts[1] != null ? +parts[1] : answered ? Math.max(step, 1) : 0;
      i = Math.max(0, Math.min(STEPS, i));
      if (was !== "call" || i !== step || parts[1] != null) showStep(i);
    } else if (was === "call") {
      hush();
    }
    if (next !== "pickup" && was === "pickup") resetRide();
    if (next === "file" && how.openFile) openFile(true);
    // Leaving the file shuts it: at once in the 3D room, where it shuts on
    // its way back to the table; after the fade otherwise.
    if (next !== "file" && was === "file") {
      if (room.classList.contains("room-3d")) openFile(false);
      else setTimeout(function () { if (view !== "file") openFile(false); }, 600);
    }
    view = next;
    // Looked at all three things on the table? Then point out the car.
    if (next === "file" || next === "pamphlet") looked[next] = true;
    if (next === "call" && answered || next === "transcript") looked.phone = true;
    if (next === "pickup") looked.car = true;
    hintCar();
    room.setAttribute("data-view", next);
    markNav(next);
    if (next === "transcript") park();
    // It keeps ringing in your hand until you press the green button. Once
    // you've read the transcript you've had the call: it doesn't ring again.
    if (next === "transcript") readTranscript = true;
    var ringing = room.classList.contains("is-ringing");
    if (answered || readTranscript) {
      stopRinging();
    } else if (next === "room") {
      startRinging(how.first ? 10 : 3);
    } else if (next === "call" && step === 0) {
      if (!ringing) startRinging(4);
    } else {
      stopRinging();
    }
    if (next === "room") pan = null;
    if (next === "pickup" && was !== "pickup") arrive();
    bgShow();
    fit();
    room.dispatchEvent(new CustomEvent("room:view", { detail: { view: next, was: was, step: step } }));
    if (!how.keepHash) {
      var h = HASH[next] || "";
      if (location.hash !== h) history.replaceState(null, "", h || location.pathname + location.search);
    }
    if (how.focus) {
      var el = FOCUS_ON[next] && FOCUS_ON[next]();
      if (el) setTimeout(function () { el.focus({ preventScroll: true }); }, reduced ? 0 : 350);
    }
  }

  // A gentle shake of the hint, when something can't be picked up just now.
  var hint = room.querySelector(".room-hint--ringing");
  function nudge() {
    if (!hint) return;
    hint.classList.remove("is-nudged");
    void hint.offsetWidth;
    hint.classList.add("is-nudged");
    room.dispatchEvent(new CustomEvent("room:nudge"));
  }

  room.addEventListener("click", function (e) {
    var el = e.target.closest("[data-go]");
    if (!el || !room.contains(el)) return;
    e.preventDefault();
    // The phone on the table: pick it up first, then answer in your hand.
    if (view === "room" && el.closest(".phone")) return go("call", { focus: e.detail === 0 });
    go(el.getAttribute("data-go"), { focus: e.detail === 0 || el.matches(".card-next, .say-link") });
  });
  addEventListener("keydown", function (e) {
    if (e.key === "Escape" && view !== "room" && !leaving) go("room", { focus: true });
  });

  function fromHash(how) {
    var h = location.hash.slice(1);
    var map = { call: "call", transcript: "transcript", pamphlet: "pamphlet", resume: "file", pickup: "pickup" };
    if (map[h]) return go(map[h], Object.assign({ keepHash: true, openFile: h === "resume" }, how));
    if (h === "about" || h === "") return go("room", how);
  }
  addEventListener("hashchange", function () { fromHash({ focus: true }); });

  // For the 3D room (static/room3d.js).
  window.JamRoom = {
    go: go,
    nudge: nudge,
    fit: fit,
    view: function () { return view; },
    answered: function () { return answered; },
    // The line Jam's on (in the call, or talking while you look around),
    // for the phone's own screen when it's down on the table.
    talking: function () {
      var i = bg ? bg.line : step - 1;
      if (i < 0) return null;
      var playing = bg ? !bg.audio.paused : phone.classList.contains("is-talking");
      return { line: i, heading: script[i].heading, text: script[i].bubble, speaking: playing, speaker: speaker };
    },
    parked: function () { return parked; },
    layout: function () { return layout; },
  };

  // Once a visit, on every device: a note to turn the sound up, since the
  // portfolio talks and clinks. Phones and small windows also get a nudge
  // towards a laptop.
  var tip = document.querySelector(".laptop-tip");
  if (tip) {
    var seen = false;
    try { seen = sessionStorage.getItem("jam-intro-tip") === "1"; } catch (e) {}
    if (!seen) {
      if (NARROW.matches || matchMedia("(pointer: coarse)").matches) {
        tip.querySelector(".tip-part--laptop").hidden = false;
        tip.setAttribute("aria-labelledby", "laptop-tip-title sound-tip-title");
      }
      tip.hidden = false;
      var close = tip.querySelector("button");
      close.focus({ preventScroll: true });
      close.addEventListener("click", function () {
        tip.hidden = true;
        try { sessionStorage.setItem("jam-intro-tip", "1"); } catch (e) {}
      });
    }
  }

  room.querySelectorAll(".hit--car").forEach(function (b) { b.disabled = !parked; });
  fromHash({ first: true });
  requestAnimationFrame(function () { requestAnimationFrame(function () { room.classList.add("is-ready"); }); });
})();
