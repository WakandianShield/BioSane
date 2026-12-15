/* Muted videos play on nearby 3D cards and visible compatibility cards. */
(function (root) {
  "use strict";
  function makeCardPlayer(video, show, doc = document) {
    const reduced = (doc.defaultView || root).matchMedia("(prefers-reduced-motion: reduce)");
    const data = (doc.defaultView || root).navigator.connection;
    let requested = "", generation = 0;
    video.muted = video.defaultMuted = video.loop = video.playsInline = true;
    video.preload = "none";
    function pick(url, force = false) {
      if (url === requested && !force) return;
      requested = url;
      const token = ++generation;
      show("");
      video.pause();
      if (!url || doc.hidden || reduced.matches || data?.saveData) return;
      if (video.getAttribute("src") !== url) video.src = url;
      video.play().then(() => {
        const ready = () => {
          if (token === generation && video.readyState >= 2 && !video.paused) show(url);
        };
        // The texture engine gets the same decoded frame before the next draw.
        if (typeof video.requestVideoFrameCallback === "function") {
          video.requestVideoFrameCallback(() => root.requestAnimationFrame(ready));
        } else root.requestAnimationFrame(() => root.requestAnimationFrame(ready));
      }).catch(() => { /* Keep the still from this same video if playback is restricted. */ });
    }
    doc.addEventListener("visibilitychange", () => pick(requested, true));
    reduced.addEventListener?.("change", () => pick(requested, true));
    data?.addEventListener?.("change", () => pick(requested, true));
    return { pick };
  }
  function makeCardPool(createSlot, size, update) {
    const slots = [];
    const frames = () => Object.fromEntries(slots.filter(s => s.ready).map(s => [s.ready, s.texture]));
    for (let i=0; i<size; i++) {
      const slot = {url:"", ready:""};
      slots.push(slot);
      Object.assign(slot, createSlot(url => {
        const ready = url === slot.url ? url : "";
        if (ready || slot.ready) {
          slot.ready = ready;
          update(frames());
        }
      }));
    }
    function pick(urls) {
      const active = [...new Set((urls || []).filter(Boolean))].slice(0, size);
      for (const slot of slots) {
        if (slot.url && !active.includes(slot.url)) {
          slot.url = "";
          slot.player.pick("");
        }
      }
      for (const url of active) {
        if (slots.some(slot => slot.url === url)) continue;
        const free = slots.find(slot => !slot.url);
        if (free) {
          free.url = url;
          free.player.pick(url);
        }
      }
    }
    return {pick, slots};
  }
  function mountFallback(doc) {
    const cards = [...doc.querySelectorAll("video[data-card-video]")];
    if (!cards.length) return;
    const win = doc.defaultView;
    const reduced = win.matchMedia("(prefers-reduced-motion: reduce)");
    const visible = new Map();
    const data = win.navigator.connection;
    function update() {
      const active = new Set();
      if(!doc.hidden && !reduced.matches && !data?.saveData){
        const max = win.matchMedia("(max-width: 768px)").matches ? 4 : 6;
        for (const [el] of [...visible].filter(([,ratio])=>ratio>=.18).sort((a,b)=>b[1]-a[1]).slice(0,max)) active.add(el);
      }
      for (const el of cards) {
        if (!active.has(el)) { if (!el.paused) el.pause(); continue; }
        if (!el.getAttribute("src")) el.src = el.dataset.cardVideo;
        if (el.paused) el.play().catch(() => {});
      }
    }
    const observer = new win.IntersectionObserver(entries => {
      for (const e of entries) visible.set(e.target, e.intersectionRatio);
      update();
    }, {threshold:[0,.18,.45,.75,1]});
    cards.forEach(card => observer.observe(card));
    doc.addEventListener("visibilitychange",update);
    reduced.addEventListener?.("change", update);
    data?.addEventListener?.("change",update);
  }
  function openCard({slug, blocked, accessible, visible, go, select}) {
    if (blocked || (!accessible && !visible) || !/^[a-z0-9-]+$/.test(slug || "") ||
        typeof go !== "function" || typeof select !== "function") return false;
    const path = "work/" + slug;
    select(path);
    go(path);
    return true;
  }
  root.biosaneCardVideo = {makeCardPlayer, makeCardPool, mountFallback, openCard};
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mountFallback(document), {once:true});
    else mountFallback(document);
  }
})(globalThis);
