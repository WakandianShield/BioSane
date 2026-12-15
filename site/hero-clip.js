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
