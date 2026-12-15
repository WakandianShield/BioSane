/* A single muted decoder plays the 3D card that is currently in front. */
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
  function mountFallback(doc) {
    const cards = [...doc.querySelectorAll("video[data-card-video]")];
    if (!cards.length) return;
    const win = doc.defaultView;
    const reduced = win.matchMedia("(prefers-reduced-motion: reduce)");
    const visible = new Map();
    const data = win.navigator.connection;
    function update() {
      let active = null, mostVisible = 0;
      if(!doc.hidden && !reduced.matches && !data?.saveData){
        for(const [el, ratio] of visible){
          if(ratio >= .45 && ratio > mostVisible){active=el;mostVisible=ratio;}
        }
      }
      for (const el of cards) {
        if (el !== active) { if (!el.paused) el.pause(); continue; }
        if (!el.getAttribute("src")) el.src = el.dataset.cardVideo;
        if (el.paused) el.play().catch(() => {});
      }
    }
    const observer = new win.IntersectionObserver(entries => {
      for (const e of entries) visible.set(e.target, e.intersectionRatio);
      update();
    }, {threshold:[0,.45,.75,1]});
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
  root.biosaneCardVideo = {makeCardPlayer, mountFallback, openCard};
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mountFallback(document), {once:true});
    else mountFallback(document);
  }
})(globalThis);
