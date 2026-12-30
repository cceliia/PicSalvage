// Draw one still per visible card. Keep only the scaled canvas after decoding.
window.makeThumbnails = function makeThumbnails() {
  const small = navigator.deviceMemory <= 4 || window.matchMedia?.("(pointer: coarse)").matches;
  const limit = small ? 20000000 : 40000000;
  const cards = new Map(), pending = new Set();
  let running = 0, heavy = false;
  const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.get(entry.target);
      if (!card) continue;
      if (entry.isIntersecting) pending.add(card);
      else release(card);
    }
    pump();
  }, {rootMargin:"480px 0px"});

  function release(card) {
    pending.delete(card);
    card.version++;
    card.cancel?.();
    card.canvas.width = card.canvas.height = 1;
  }

  function paint(canvas, image, w, h) {
    if (!w || !h || w*h > limit) throw new Error();
    const scale = Math.min(1, 480 / Math.max(w,h));
    canvas.width = Math.max(1, Math.round(w*scale));
    canvas.height = Math.max(1, Math.round(h*scale));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  async function load(card, version) {
    const {canvas, blob, pixels} = card;
    if (!(pixels > 0 && pixels <= limit)) throw new Error();
    if (window.createImageBitmap) {
      let bitmap;
      try {
        bitmap = await createImageBitmap(blob, {imageOrientation:"from-image"});
      } catch (_) { /* Some browsers only support this format in an img. */ }
      if (bitmap || card.version !== version) {
        try {
          if (card.version === version) paint(canvas, bitmap, bitmap.width, bitmap.height);
        } finally { bitmap?.close(); }
        return;
      }
    }
    const image = new Image(), url = URL.createObjectURL(blob);
    try {
      await new Promise((resolve, reject) => {
        card.cancel = reject;
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
      if (card.version === version) paint(canvas, image, image.naturalWidth, image.naturalHeight);
    } finally {
      card.cancel = image.onload = image.onerror = null;
      image.removeAttribute("src");
      URL.revokeObjectURL(url);
    }
  }

  function pump() {
    for (const card of pending) {
      if (heavy || running >= (small ? 1 : 2)) return;
      if (card.busy) continue;
      if (running && card.pixels > 10000000) return;
      pending.delete(card);
      card.busy = true;
      running++;
      heavy = card.pixels > 10000000;
      const version = card.version;
      load(card, version).catch(() => {
        if (card.version !== version) return;
        observer?.unobserve(card.canvas);
        cards.delete(card.canvas);
        release(card);
        card.onError?.();
      }).finally(() => {
        running--;
        heavy = card.busy = false;
        pump();
      });
    }
  }

  return {
    observe(canvas, blob, width, height, onError) {
      if (cards.has(canvas)) {
        observer?.unobserve(canvas);
        release(cards.get(canvas));
      }
      const card = {canvas, blob, pixels: width*height, onError, version: 0};
      cards.set(canvas, card);
      canvas.width = canvas.height = 1;
      if (observer) observer.observe(canvas);
      else { pending.add(card); pump(); }
    },
    clear() {
      observer?.disconnect();
      for (const card of cards.values()) release(card);
      cards.clear();
    }
  };
};
