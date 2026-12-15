(() => {
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function localLens(x,y,left,top,width,height,power,reach) {
    const dx=Math.max(left-x,0,x-left-width), dy=Math.max(top-y,0,y-top-height);
    const near=clamp(1-Math.hypot(dx,dy)/reach,0,1);
    return {x:x-left,y:y-top, strength:power*near};
  }

  function init() {
    const hero=document.querySelector('[data-bio-hero]');
    if(!hero)return;
    const fine=matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const calm=matchMedia('(prefers-reduced-motion: reduce)');
    const contrast=matchMedia('(forced-colors: active)');
    const ns='http://www.w3.org/2000/svg';
    const optics=globalThis.bioHeroOptics={x:.5,y:.5,power:0,wave:0};
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('class','bio-lens-defs');
    const hasMask=CSS.supports('mask-image','radial-gradient(black, transparent)');
    const lenses=[];
    function wrap(label,index,poster) {
      const letters=document.createElement('span');
      letters.className='bio-type-letters';
      const refraction=document.createElement('span');
      refraction.className='bio-type-refraction';
      refraction.setAttribute('aria-hidden','true');
      const child=document.createElement('span');
      const id='bio-hero-refraction-'+index;
      child.style.filter='url(#'+id+')';
      if (poster) {
        label.classList.add('bio-poster-lens');
        const image=poster.cloneNode(false);
        image.alt='';child.append(image);
        letters.append(poster);
      } else {
        letters.textContent=child.textContent=label.textContent;
      }
      refraction.append(child);
      if(poster) label.replaceChildren(letters,refraction);
      else {
        const echo=document.createElement('span');
        echo.className='bio-type-light-echo';
        echo.setAttribute('aria-hidden','true');
        echo.textContent=letters.textContent;
        label.replaceChildren(letters,echo,refraction);
      }
      const filter=document.createElementNS(ns,'filter');
      filter.id=id;
      Object.entries({x:'-20%',y:'-50%',width:'140%',height:'200%','color-interpolation-filters':'sRGB'}).forEach(([k,v])=>filter.setAttribute(k,v));
      const turbulence=document.createElementNS(ns,'feTurbulence');
      Object.entries({type:'fractalNoise',baseFrequency:'.025 .074',numOctaves:'2',seed:'16',result:'glass'}).forEach(([k,v])=>turbulence.setAttribute(k,v));
      const shift=document.createElementNS(ns,'feDisplacementMap');
      Object.entries({in:'SourceGraphic',in2:'glass',xChannelSelector:'R',yChannelSelector:'G',scale:'0'}).forEach(([k,v])=>shift.setAttribute(k,v));
      const offset=document.createElementNS(ns,'feOffset');
      filter.append(turbulence,shift,offset);svg.append(filter);
      lenses.push({label,shift,turbulence,offset});
    }
    if(hasMask){
      [...hero.querySelectorAll('[data-bio-react]')].forEach((label,i)=>wrap(label,i));
      const img=hero.querySelector('.logo img');if(img)wrap(img.parentElement,lenses.length,img);
      hero.append(svg);
    }
    let frame=0,targetX=.5,targetY=.5,targetPower=0,lastTime,lastEvent,previous;
    const enabled=()=>!hero.hidden&&!document.hidden&&fine.matches&&!calm.matches&&!contrast.matches;
    function clear(lens) {
      if('bioLens' in lens.label.dataset)delete lens.label.dataset.bioLens;
    }
    function reset() {
      if(frame)cancelAnimationFrame(frame);
      frame=0;lastTime=lastEvent=previous=undefined;targetPower=optics.power=0;
      for(const lens of lenses)clear(lens);
    }
    function draw(ms) {
      frame=0;
      if(!enabled())return reset();
      if(lastEvent===undefined)lastEvent=ms;
      const dt=lastTime===undefined?16.7:clamp(ms-lastTime,1,42);lastTime=ms;
      const mix=1-Math.pow(.83,dt/16.7);
      optics.x+=(targetX-optics.x)*mix;optics.y+=(targetY-optics.y)*mix;
      if(ms-lastEvent>80)targetPower*=Math.pow(.89,dt/16.7);
      optics.power+=(targetPower-optics.power)*mix;
      optics.wave=(optics.wave+dt/1000)%120;
      const x=optics.x*innerWidth,y=optics.y*innerHeight;
      const reach=clamp(innerWidth*.17,105,245);
      for(const lens of lenses){
        const r=lens.label.getBoundingClientRect();
        const p=localLens(x,y,r.left,r.top,r.width,r.height,optics.power,reach);
        if(p.strength<.023){clear(lens);continue;}
        lens.label.style.setProperty('--lens-x',p.x.toFixed(2)+'px');
        lens.label.style.setProperty('--lens-y',p.y.toFixed(2)+'px');
        lens.label.style.setProperty('--lens-opacity',p.strength.toFixed(3));
        lens.shift.setAttribute('scale',(p.strength*21).toFixed(2));
        lens.turbulence.setAttribute('baseFrequency',`${(.029+.008*Math.sin(optics.wave*3.0)).toFixed(4)} .074`);
        lens.offset.setAttribute('dx',(Math.sin(optics.wave*8.0)*p.strength*1.85).toFixed(2));
        lens.label.dataset.bioLens='';
      }
      if(optics.power>.015||targetPower>.015) frame=requestAnimationFrame(draw);
      else reset();
    }
    window.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||!enabled())return reset();
      const r=hero.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
      targetX=e.clientX/Math.max(innerWidth,1);targetY=e.clientY/Math.max(innerHeight,1);
      if(!previous){optics.x=targetX;optics.y=targetY;optics.power=.35;}
      const speed=previous?Math.hypot(e.clientX-previous.x,e.clientY-previous.y)/Math.max(8,e.timeStamp-previous.t):.25;
      targetPower=.48+.52*clamp(speed*.68,0,1);
      previous={x:e.clientX,y:e.clientY,t:e.timeStamp};
      lastEvent=performance.now();
      if(!frame)frame=requestAnimationFrame(draw);
    },{passive:true});
    document.documentElement.addEventListener('pointerleave',reset);
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',reset);
    [fine,calm,contrast].forEach(m=>m.addEventListener('change',reset));
    new MutationObserver(reset).observe(hero,{attributes:true,attributeFilter:['hidden']});
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={localLens};
  if(typeof document!=='undefined'){
    const start=()=>{
      if(document.documentElement.classList.contains('bio-scene-pending')) {
        document.addEventListener('biosane:scene-started',init,{once:true});
      } else init();
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
    else start();
  }
})();
