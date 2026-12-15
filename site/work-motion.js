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
