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
    // Menu taps belong to the DOM, not to the WebGL drag/click handlers.
    nav.className = "biosane-site-nav prevent_interaction3d";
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
    const hero=doc.getElementById?.("bio-portada-copy");
    let lastHeroNavEdge;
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
        if(nativePill) {
          const edge=centerY+Math.max(23,height*.14/(2*.9));
          root.biosaneReadingNavEdge=edge;
          const safeEdge=Math.ceil(edge)+4;
          if(hero && lastHeroNavEdge!==safeEdge) {
            hero.style.setProperty("--bio-hero-nav-edge", safeEdge+"px");
            lastHeroNavEdge=safeEdge;
          }
        }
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
  const search = {mountNav, mountDesktopNav: mountNav};
  if (typeof module !== "undefined" && module.exports) module.exports = search;
  else root.biosaneTherapySearch = search;
})(globalThis);
