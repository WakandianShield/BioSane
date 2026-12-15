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
