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
