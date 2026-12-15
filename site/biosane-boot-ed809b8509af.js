(function (root) {
  "use strict";
  const navInstances=new WeakMap();
  const plainClick=e=>!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey
    &&(!Number.isFinite(e.button)||e.button===0);
  function labelShift(delta,height) {
    const bow=Math.max(-1,Math.min(1,(Number(delta)||0)/3));
    // Center the whole label group on the pill, not the right edge.
    const middle=1-.30*.30;
    return height*bow*(.018+.028*middle)/(1-.10*Math.abs(bow));
  }
  function mountNav(doc, {onTherapies, onContact, onAbout, nativePill=false}) {
    const existing = navInstances.get(doc);
    if(existing) {
      existing.update({onTherapies,onContact,onAbout,nativePill});
      return existing.api;
    }
    let handlers={onTherapies,onContact,onAbout};
    const nav = doc.createElement("nav");
    nav.className = "biosane-site-nav";
    if(nativePill) nav.classList.add("biosane-site-nav--labels-only");
    nav.setAttribute("aria-label", "Navegación");
    const about = doc.createElement("a");
    about.setAttribute("href","/BioSane/work/araceli/");
    about.textContent="Sobre mí";
    about.setAttribute("aria-label","Sobre mí");
    about.addEventListener("click",event=>{
      if(!plainClick(event))return;
      if(handlers.onAbout?.())event.preventDefault();
    });
    const therapies = doc.createElement("button");
    therapies.type = "button";
    therapies.textContent = "Terapias";
    therapies.addEventListener("click", () => handlers.onTherapies());
    const contact = doc.createElement("button");
    contact.type = "button";
    contact.textContent = "Contacto";
    therapies.setAttribute("aria-label","Terapias");
    contact.setAttribute("aria-label","Contacto");
    contact.setAttribute("aria-expanded", "false");
    contact.addEventListener("click", () => handlers.onContact());
    nav.append(about, therapies, contact);
    doc.body.appendChild(nav);
    const cutout=doc.getElementById?.("bio-hero-nav-cutout");
    let lastCutout="";
    let contactLabel="Contacto",lastTick=-1,wasAnimating=false;
    doc.addEventListener?.("keydown", event=>{
      if(event.key==="Escape" && contact.getAttribute?.("aria-expanded")==="true") {
        event.preventDefault();
        handlers.onContact();
      }
    });
    function animateLabels(delta,native,now) {
      // Active Theory updates the numeric glyph substitutions 12 times per
      // second as scroll velocity rises. The accessible labels never change.
      const amount=native ? Math.min(3,Math.max(0,Math.floor((Number(delta)||0)*1.25))) : 0;
      if(!amount) {
        if(wasAnimating){about.textContent="Sobre mí";therapies.textContent="Terapias";contact.textContent=contactLabel;}
        wasAnimating=false;
        return;
      }
      const tick=Math.floor(now/(1000/12));
      if(tick===lastTick&&wasAnimating) return;
      lastTick=tick;
      wasAnimating=true;
      const glitch=(label,phase)=>{
        const chars=Array.from(label);
        for(let i=0;i<amount;i++) {
          const index=(phase+3*i)%chars.length;
          if(chars[index]!==" ") chars[index]=String((phase+7*i)%10);
        }
        return chars.join("");
      };
      about.textContent=glitch("Sobre mí",tick+6);
      therapies.textContent=glitch("Terapias",tick);
      contact.textContent=glitch(contactLabel,tick+3);
    }
    const api={nav, contact,
      syncFrame({x,y,width,height,screenWidth,delta,motion=nativePill,now=performance.now()}) {
        [x,y,width,height,screenWidth]=[x,y,width,height,screenWidth].map(Number);
        if(![x,y,width,height,screenWidth].every(Number.isFinite) || width<=0 || height<=0 || screenWidth<=0) return;
        const centerX=x+width*.5;
        const pillWidth=width*.7;
        nav.style.left=(centerX-pillWidth*.5)+"px";
        nav.style.right="auto";
        const centerY=y+height*.5+(motion?labelShift(delta,height):0);
        nav.style.top=(centerY-23)+"px";
        if(nativePill)root.biosaneReadingNavEdge=centerY+Math.max(23,height*.14/(2*.9));
        nav.style.width=pillWidth+"px";
        // The pill renders inside the canvas; cut the foreground copy behind it
        // as it moves, without putting another visible navbar over the original.
        if(cutout && nativePill) {
          const bow=motion?Math.min(1,Math.abs(Number(delta)||0)/3):0;
          const w=pillWidth/(1+.045*bow), h=height*.14/(1-.10*bow);
          const rect=[centerX-w*.5,centerY-h*.5,w,h,h*.5].map(v=>v.toFixed(2));
          const key=rect.join(",");
          if(key!==lastCutout) {
            ["x","y","width","height","ry"].forEach((name,i)=>cutout.setAttribute(name,rect[i]));
            cutout.setAttribute("rx", (width*.07/(1+.045*bow)).toFixed(2));
            lastCutout=key;
          }
        }
        animateLabels(delta,motion,now);
      },
      setContact(active) {
        contactLabel = active ? "Cerrar" : "Contacto";
        contact.textContent = contactLabel;
        contact.setAttribute("aria-label",contactLabel);
        contact.setAttribute("aria-expanded", String(Boolean(active)));
      }
    };
    navInstances.set(doc,{api,update(opts){
      handlers=opts;
      nativePill=opts.nativePill;
      nav.classList.toggle("biosane-site-nav--labels-only",nativePill);
    }});
    return api;
  }
  function mountFallbackNav(doc, win) {
    const nav=doc.querySelector("header > nav[aria-label='Navegación']");
    // Only the compatibility page has this ordinary, link-based header.
    if(!nav || !doc.querySelector("video[data-card-video]")) return;
    nav.classList.add("biosane-fallback-nav");
    nav.parentElement.classList.add("biosane-fallback-header");
    const media=win.matchMedia("(prefers-reduced-motion: reduce)");
    const about=nav.querySelector('a[href="/BioSane/work/araceli/compatibilidad/"]');
    let closeSeek;
    about?.addEventListener("click",event=>{
      const card=doc.getElementById('terapia-araceli');
      if(!plainClick(event)||!card)return;
      event.preventDefault();
      closeSeek?.();
      let cancelled=false;
      function cancel(){
        cancelled=true;
        win.removeEventListener("touchstart",cancel);
        win.removeEventListener("wheel",cancel);
        win.removeEventListener("keydown",cancel);
      }
      closeSeek=cancel;
      const threshold=Math.max(20,win.innerHeight*.06);
      const started=win.performance.now();
      card.scrollIntoView({behavior:media.matches?"instant":"smooth",block:"center"});
      win.addEventListener("touchstart",cancel,{passive:true});
      win.addEventListener("wheel",cancel,{passive:true});
      win.addEventListener("keydown",cancel);
      function check(time){
        if(cancelled)return;
        const rect=card.getBoundingClientRect();
        if(Math.abs(rect.top+rect.height/2-win.innerHeight/2)<=threshold) {
          win.requestAnimationFrame(()=>{if(!cancelled){cancel();win.location.assign(about.href);}});
        } else if(time-started<2200)win.requestAnimationFrame(check);
        else cancel();
      }
      win.requestAnimationFrame(check);
    });
    let lastY=win.scrollY, energy=0, raf=0;
    function draw() {
      energy *= .81;
      if(media.matches || Math.abs(energy)<.02) energy=0;
      nav.style.setProperty("--nav-y", (energy*13.5).toFixed(2)+"px");
      nav.style.setProperty("--nav-x-scale", (1-.045*Math.abs(energy)).toFixed(3));
      nav.style.setProperty("--nav-y-scale", (1+.10*Math.abs(energy)).toFixed(3));
      raf=energy ? win.requestAnimationFrame(draw) : 0;
    }
    function onScroll() {
      const y=win.scrollY;
      const change=y-lastY;
      lastY=y;
      if(media.matches || !change) return;
      energy=Math.max(-1,Math.min(1,change/28));
      if(!raf) raf=win.requestAnimationFrame(draw);
    }
    win.addEventListener("scroll",onScroll,{passive:true});
  }
  const search = {mountNav, mountDesktopNav: mountNav};
  if (typeof module !== "undefined" && module.exports) module.exports = search;
  else {
    root.biosaneTherapySearch = search;
    if(root.document.readyState==="loading") root.document.addEventListener("DOMContentLoaded",()=>mountFallbackNav(root.document,root),{once:true});
    else mountFallbackNav(root.document,root);
  }
})(globalThis);

;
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

;
(function(root) {
  "use strict";
  const clamp=v=>Math.min(1,Math.max(0,v));
  const ease=v=>{const t=clamp(v);return t*t*(3-2*t);};
  function progress(position,start,end,viewport) {
    if(![position,start,end,viewport].every(Number.isFinite) || viewport<=0 || end<=start) return 0;
    return clamp((position-start)/Math.max(1,end-start-viewport));
  }
  function cardScroll(index,count,start,end,viewport) {
    if(![index,count,start,end,viewport].every(Number.isFinite) ||
       count<1 || index<0 || index>=count || viewport<=0 || end-start<=viewport) return null;
    const target=count===1?0:index/(count-1);
    let p=target;
    if(target>0&&target<1) {
      let lo=0,hi=1;
      for(let i=0;i<24;i++) {
        const mid=(lo+hi)*.5;
        if(ease(mid)<target)lo=mid;else hi=mid;
      }
      p=(lo+hi)*.5;
    }
    return {position:start+(end-start-viewport)*p,fraction:target};
  }
  function seekFrame({origin,destination,now,started,duration,position,viewport}) {
    const phase=duration>0?clamp((now-started)/duration):1;
    const value=origin+(destination-origin)*ease(phase);
    // The native controller rounds its smoothed position to CSS pixels.
    const reached=phase===1&&Math.abs(position-destination)<=Math.max(12,viewport*.016);
    const expired=now-started>duration+1400&&!reached;
    return {value,reached,expired};
  }
  Object.assign(progress,{cardScroll,seekFrame,ease});
  if(typeof module !== "undefined" && module.exports) module.exports=progress;
  else root.biosaneWorkProgress=progress;
})(globalThis);

;
(function(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.biosaneHeroWipe = api;
})(globalThis, () => {
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  function clip(fromHero, toHero, progress, angle, ratio) {
    if (!fromHero && !toHero) return null;
    if (fromHero && toHero) return 'none';
    const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
    if (p === 0) return fromHero ? 'none' : null;
    if (p === 1) return toHero ? 'none' : null;
    // Native FXScrollTransition uses bottom-origin UVs and this projection.
    // Leave a narrow inset for the transition's distorted/feathered edge.
    const inclination = -.2 * (Number.isFinite(angle) ? angle : .7)
      * (Number.isFinite(ratio) && ratio > 0 ? ratio : 1);
    const boundary = inclination + p * (1 - inclination);
    const inset = .028 * (1 + Math.abs(inclination)) + .004;
    const bias = fromHero ? -inset : inset;
    const left = 1 - boundary + bias;
    const right = left + inclination;
    if ((fromHero && Math.max(left, right) <= 0) || (toHero && Math.min(left, right) >= 1)) return null;
    const y = v => (v * 100).toFixed(3) + '%';
    if (fromHero) return `polygon(0 0, 100% 0, 100% ${y(right)}, 0 ${y(left)})`;
    return `polygon(0 ${y(left)}, 100% ${y(right)}, 100% 100%, 0 100%)`;
  }
  let contactOpen = false, previous = null;
  function rise(from, to, progress) {
    const fromHero = from?.fragName === 'About', toHero = to?.fragName === 'About';
    if (fromHero === toHero) return 0;
    const p = clamp(Number(progress) || 0, 0, 1);
    return -.35 * (fromHero ? p : 1-p);
  }
  function paint(args) {
    const [element,from,to,progress,angle,ratio,meta={}] = args;
    if (!element) return;
    const fromHero = from?.fragName === 'About', toHero = to?.fragName === 'About';
    const mask = contactOpen ? null : clip(fromHero,toHero,progress,angle,ratio);
    if (mask !== null) {
      if (element.style.clipPath !== mask) element.style.clipPath = mask;
      const fraction=Number.isFinite(meta.rise)?meta.rise:rise(from,to,progress);
      const offset=fraction*(Number(meta.height)||0);
      element.style.setProperty?.('--bio-hero-rise',offset.toFixed(3)+'px');
    }
    if (element.hidden !== (mask === null)) element.hidden = mask === null;
  }
  function sync(...args) { previous=args; paint(args); }
  function setContact(active) {
    contactOpen=Boolean(active);
    if(previous) paint(previous);
  }
  return {clip, rise, sync, setContact};
});

;
/* The native scroll container is a sibling of the draggable logo overlay. */
(function(root) {
  function moveScroller(scroller, delta) {
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return false;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const next = Math.max(0, Math.min(max, scroller.scrollTop + delta));
    if (next === scroller.scrollTop) return false;
    scroller.scrollTop = next;
    return true;
  }
  root.biosaneForwardLogoWheel = function(hit, getScroller) {
    hit.addEventListener('wheel', function(event) {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      const scroller = getScroller();
      if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1;
      if (!moveScroller(scroller, event.deltaY * scale)) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
    }, {passive: false});
  };
  root.biosaneBindLogoTouch = function(hit, getScroller, rotate) {
    const holdMs = 300;
    const moveSlop = 7;
    let gesture = null;
    const clear = () => { gesture = null; };
    hit.addEventListener('touchstart', event => {
      clear();
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      gesture = {id:touch.identifier, x:touch.clientX, y:touch.clientY, start:event.timeStamp, mode:null};
    }, {passive:true});
    hit.addEventListener('touchmove', event => {
      if (!gesture || event.touches.length !== 1) { clear(); return; }
      const touch = event.touches[0];
      if (touch.identifier !== gesture.id) { clear(); return; }
      const dx = touch.clientX - gesture.x, dy = touch.clientY - gesture.y;
      if (!gesture.mode) {
        if (Math.hypot(dx, dy) < moveSlop) return;
        gesture.mode = event.timeStamp - gesture.start >= holdMs ? 'rotate' : 'scroll';
      }
      if (event.cancelable) event.preventDefault();
      if (gesture.mode === 'rotate') rotate(dx);
      else moveScroller(getScroller(), -dy);
      gesture.x = touch.clientX;
      gesture.y = touch.clientY;
    }, {passive:false});
    hit.addEventListener('touchend', clear, {passive:true});
    hit.addEventListener('touchcancel', clear, {passive:true});
    hit.addEventListener('contextmenu', event => {
      if (gesture) event.preventDefault();
    });
    return {isRotating:() => gesture?.mode === 'rotate', clear};
  };
})(globalThis);

;
(function (root) {
  "use strict";
  const turn = Math.PI * 2;
  const wrap = value => (value % turn + turn) % turn;
  function createLogoSpin({ start = Math.PI / 12, periodMs = 18000 } = {}) {
    let angle = wrap(start);
    let lastTime;
    let wasPlaying = false;
    return {
      step(now, playing) {
        if (playing && wasPlaying && lastTime !== undefined) {
          // Ignore long gaps, such as returning to a background tab.
          const dt = Math.min(50, Math.max(0, now - lastTime));
          angle = wrap(angle + dt * turn / periodMs);
        }
        lastTime = now;
        wasPlaying = playing;
        return angle;
      },
      drag(deltaX) {
        if (Number.isFinite(deltaX)) angle = wrap(angle + deltaX * .012);
        return angle;
      }
    };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = createLogoSpin;
  else root.biosaneCreateLogoSpin = createLogoSpin;
})(globalThis);
