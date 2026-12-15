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
