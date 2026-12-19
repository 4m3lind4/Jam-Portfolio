// Paints a piece of laid-out HTML onto a canvas: boxes (colour, borders,
// rounded corners, clipping), pictures (with object-fit) and words, in the
// page's own fonts. Enough for Jam's pamphlet, so the 3D one on the table is
// the same design as the one you read up close.
//
// paintHTML(el, scale, canvas?) lays out a copy of `el` off screen, waits for
// its fonts and pictures, paints it at `scale` and returns the canvas.

const CLEAR = "rgba(0, 0, 0, 0)";

function fontOf(cs) {
  return `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
}

export async function paintHTML(src, scale = 2, canvas = document.createElement("canvas")) {
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none;contain:layout";
  const el = src.cloneNode(true);
  el.removeAttribute("id");
  el.style.cssText = "position:relative;left:0;top:0;margin:0;transform:none;opacity:1;visibility:visible;transition:none";
  holder.appendChild(el);
  document.body.appendChild(holder);
  try {
    // Every font the copy uses, and every picture, ready before painting.
    const fonts = new Set();
    el.querySelectorAll("*").forEach((n) => {
      if (n.firstChild && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) fonts.add(fontOf(getComputedStyle(n)));
    });
    await Promise.all([...fonts].map((f) => document.fonts.load(f).catch(() => {})));
    await Promise.all([...el.querySelectorAll("img")].map((i) => (i.complete ? Promise.resolve() : i.decode()).catch(() => {})));

    const base = el.getBoundingClientRect();
    canvas.width = Math.round(base.width * scale);
    canvas.height = Math.round(base.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, base.width, base.height);
    const box = (x, y, w, h, r) => {
      ctx.beginPath();
      if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
      else ctx.rect(x, y, w, h);
    };
    const range = document.createRange();

    function words(node) {
      const cs = getComputedStyle(node.parentElement);
      ctx.font = fontOf(cs);
      ctx.fillStyle = cs.color;
      if ("letterSpacing" in ctx) ctx.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
      ctx.textBaseline = "alphabetic";
      const ascent = ctx.measureText("Hg").fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8;
      const underline = /underline/.test(cs.textDecorationLine);
      const text = node.textContent;
      const re = /\S+/g;
      let m;
      while ((m = re.exec(text))) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const x = r.left - base.left;
        const y = r.top - base.top + ascent;
        ctx.fillText(m[0], x, y);
        if (underline) ctx.fillRect(x, y + 1.2, r.width, Math.max(0.6, parseFloat(cs.fontSize) / 16));
      }
    }

    function picture(img, cs, x, y, w, h, r) {
      if (!img.naturalWidth) return;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      let sx = 0, sy = 0, sw = iw, sh = ih, dx = x, dy = y, dw = w, dh = h;
      if (cs.objectFit === "cover") {
        const s = Math.max(w / iw, h / ih);
        sw = w / s; sh = h / s; sx = (iw - sw) / 2; sy = (ih - sh) / 2;
      } else if (cs.objectFit === "contain") {
        const s = Math.min(w / iw, h / ih);
        dw = iw * s; dh = ih * s; dx = x + (w - dw) / 2; dy = y + (h - dh) / 2;
      }
      ctx.save();
      if (r) { box(x, y, w, h, r); ctx.clip(); }
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      ctx.restore();
    }

    function walk(node, alpha) {
      if (node.nodeType === 3) return words(node);
      if (node.nodeType !== 1) return;
      const cs = getComputedStyle(node);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      const a = alpha * parseFloat(cs.opacity);
      if (a <= 0.001) return;
      const rect = node.getBoundingClientRect();
      const x = rect.left - base.left, y = rect.top - base.top, w = rect.width, h = rect.height;
      const r = parseFloat(cs.borderTopLeftRadius) || 0;
      ctx.save();
      ctx.globalAlpha = a;
      if (cs.backgroundColor !== CLEAR) {
        ctx.fillStyle = cs.backgroundColor;
        // A box cut to a polygon (a scalloped seal) is filled in that shape.
        const poly = cs.clipPath.startsWith("polygon(") && [...cs.clipPath.matchAll(/(-?[\d.]+)%\s+(-?[\d.]+)%/g)];
        if (poly && poly.length > 2) {
          ctx.beginPath();
          poly.forEach(([, px, py], i) => ctx[i ? "lineTo" : "moveTo"](x + (w * px) / 100, y + (h * py) / 100));
          ctx.closePath();
        } else box(x, y, w, h, r);
        ctx.fill();
      }
      const bw = ["Top", "Right", "Bottom", "Left"].map((s) => (cs[`border${s}Style`] === "none" ? 0 : parseFloat(cs[`border${s}Width`]) || 0));
      if (bw[0] && bw.every((b) => b === bw[0])) {
        ctx.strokeStyle = cs.borderTopColor;
        ctx.lineWidth = bw[0];
        box(x + bw[0] / 2, y + bw[0] / 2, w - bw[0], h - bw[0], Math.max(0, r - bw[0] / 2));
        ctx.stroke();
      } else {
        const sides = [[x, y, w, bw[0]], [x + w - bw[1], y, bw[1], h], [x, y + h - bw[2], w, bw[2]], [x, y, bw[3], h]];
        ["Top", "Right", "Bottom", "Left"].forEach((s, i) => {
          if (!bw[i]) return;
          ctx.fillStyle = cs[`border${s}Color`];
          ctx.fillRect(...sides[i]);
        });
      }
      if (node.tagName === "IMG") picture(node, cs, x, y, w, h, r);
      if (cs.overflow !== "visible") {
        // Clipped inside the border, as the browser does.
        box(x + bw[3], y + bw[0], w - bw[1] - bw[3], h - bw[0] - bw[2], Math.max(0, r - bw[0]));
        ctx.clip();
      }
      node.childNodes.forEach((c) => walk(c, a));
      ctx.restore();
    }
    walk(el, 1);
    return canvas;
  } finally {
    holder.remove();
  }
}
