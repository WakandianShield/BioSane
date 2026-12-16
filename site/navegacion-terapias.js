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
  // Clip the viewport-space overlay rather than the moving text itself.
  // A CSS polygon keeps the exclusion in the same coordinate system as the pill
  // without depending on how the browser resolves an SVG mask fragment.
  function pillClip(centerX, baseY, width, height, bow) {
    const stretch=1+.045*Math.abs(bow), squeeze=1-.10*Math.abs(bow);
    const halfWidth=width*.35/stretch+5, radiusX=width*.07/stretch;
    const halfHeight=height*.07/squeeze+5;
    const upper=[], lower=[];
    for(let i=0;i<=32;i++) {
      const x=halfWidth*(i/16-1);
      const span=Math.min(1,Math.abs(x)*2/width);
      const cap=Math.max(0,(Math.abs(x)-halfWidth+radiusX)/radiusX);
      const edge=halfHeight*Math.sqrt(Math.max(0,1-cap*cap));
      const y=baseY+height*bow*(.018+.028*(1-span*span))/squeeze;
      upper.push((centerX+x).toFixed(2)+"px "+(y-edge).toFixed(2)+"px");
      lower.push((centerX+x).toFixed(2)+"px "+(y+edge).toFixed(2)+"px");
    }
    const hole=upper.concat(lower.reverse(),upper[0]).join(",");
    return "polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,"+hole+",0 0)";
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
    const cutout=doc.getElementById?.("bio-hero-nav-occlusion");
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
          const bow=motion?Math.max(-1,Math.min(1,(Number(delta)||0)/3)):0;
          const geometry=[centerX,y,width,height,bow].join(",");
          if(geometry!==lastCutout) {
            const clip=pillClip(centerX,y+height*.5,width,height,bow);
            cutout.style.webkitClipPath=clip;
            cutout.style.clipPath=clip;
            lastCutout=geometry;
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
