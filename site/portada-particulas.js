(() => {
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const fract=x=>x-Math.floor(x);
  function buildStars(n){
    let seed=3465817;
    const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    return Array.from({length:n},(_,i)=>{
      const x=next(), disperse=next()+next()+next()-1.5, inGalaxy=i%3!==0;
      return {x,y:inGalaxy?fract(.72-.38*x+Math.sin(x*8)*.09+disperse*.44):next(),
        z:next(), pulse:next()*Math.PI*2, color:next(), strength:next(), bright:i%31===0};
    });
  }
  function position(s,w,h,t){
    const depth=.25+s.z*.75;
    // Shared, steady drift. Depth changes speed, never the user's input.
    const x=fract(s.x+t*.0031*depth);
    const y=fract(s.y-t*.0020*depth);
    const fade=clamp(Math.min(x,1-x,y,1-y)*18,0,1);
    return {x:x*w,y:y*h,color:s.color,glow:s.bright,
      radius:s.bright?(1.14+s.z*.72):(.29+Math.pow(s.z,2)*.99),
      alpha:fade*(.25+.45*s.strength)*(.71+.29*Math.sin(t*.85+s.pulse))*(s.bright?1:.73)};
  }
  function mount(){
    const canvas=document.createElement('canvas');
    canvas.className='bio-page-particles';
    canvas.setAttribute('aria-hidden','true');
    document.body.append(canvas);
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx){canvas.remove();return}
    const calm=matchMedia('(prefers-reduced-motion: reduce)');
    const contrast=matchMedia('(forced-colors: active)');
    const colors=['#a3ccff','#e3e7ff','#c2adff','#f5cbdc'];
    let w=0,h=0,dpr=0,stars=[],frame=0,t=0,last;
    const visible=()=>!document.hidden&&!contrast.matches;
    function resize(){
      const d=Math.min(devicePixelRatio||1,1.6);
      if(w===innerWidth&&h===innerHeight&&dpr===d)return;
      w=innerWidth;h=innerHeight;dpr=d;
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      ctx.setTransform(d,0,0,d,0,0);
      stars=buildStars(w<620?435:930);
    }
    function draw(){
      resize();ctx.clearRect(0,0,w,h);
      for(const s of stars){
        const p=position(s,w,h,t);
        if(p.alpha<.024)continue;
        ctx.fillStyle=colors[Math.floor(p.color*colors.length)];
        if(p.glow) {
          ctx.globalAlpha=p.alpha*(w<=768?.055:.12);
          ctx.beginPath();ctx.arc(p.x,p.y,p.radius*3.1,0,6.2831853);ctx.fill();
        }
        ctx.globalAlpha=p.alpha;
        ctx.beginPath();ctx.arc(p.x,p.y,p.radius,0,6.2831853);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    function tick(ms){
      frame=0;
      if(!visible()||calm.matches){last=undefined;return;}
      if(last===undefined||ms-last>=32){
        t+=last===undefined?0:Math.min(ms-last,64)/1000;last=ms;
        draw();
      }
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      if(frame)cancelAnimationFrame(frame);
      last=undefined;frame=0;
      if(!visible())return;
      if(calm.matches){t=0;draw();}
      else frame=requestAnimationFrame(tick);
    }
    window.addEventListener('resize',()=>{if(calm.matches&&visible())draw();},{passive:true});
    document.addEventListener('visibilitychange',sync);
    calm.addEventListener('change',sync);contrast.addEventListener('change',sync);
    sync();
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={buildStars,position};
  if(typeof document!=='undefined'){
    const start=()=>{
      if(document.documentElement.classList.contains('bio-scene-pending')) {
        document.addEventListener('biosane:scene-started',mount,{once:true});
      } else mount();
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
    else start();
  }
})();
