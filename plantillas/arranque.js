/* BIO_NAV */
;
/* BIO_CARD_MEDIA */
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
