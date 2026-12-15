(function(root){
  "use strict";
  let viewer,frame,sheet,focusTarget,exitButton;
  let slug="",contact=false,ready=false,standalone=false,onClose,openedAt=0,lastBox="";
  let job=0,resetOnFit=false;
  function visible(){return !!slug&&!contact&&ready;}
  function updateVisibility(){if(viewer)viewer.hidden=!visible();}
  function node(tag,className,text){
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text)el.textContent=text;
    if(tag==="button")el.type="button";
    return el;
  }
  function mount(){
    if(viewer)return true;
    viewer=document.getElementById("bio-work-reader");
    if(!viewer)return false;
    frame=node("div","bio-reader-frame");
    sheet=node("div","bio-reader-sheet");
    sheet.id="bio-reader-content";
    frame.append(sheet);
    viewer.replaceChildren(frame);
    // The 3D page also listens for scrolling. Gestures started inside this
    // scrollable panel belong to the text, not the background scene.
    for(const event of ["touchstart","touchmove","touchend","touchcancel","wheel"]){
      frame.addEventListener(event,e=>{if(visible())e.stopPropagation();},{passive:true});
    }
    frame.addEventListener("scroll",()=>{if(scrollReading()&&!atReadingEnd())endGestures=0;},{passive:true});
    document.addEventListener?.("keydown",e=>{
      if(e.key==="Escape"&&visible()&&!standalone&&singleReading())onClose?.();
    });
    if(typeof ResizeObserver==="function")new ResizeObserver(refresh).observe(frame);
    document.fonts?.ready.then(refresh);
    return true;
  }
  function measuredPages(scrollWidth,pageWidth){
    return pageWidth>0?Math.max(1, Math.ceil((scrollWidth-1)/pageWidth)):1;
  }
  const compactReader=()=>root.matchMedia?.("(max-width: 699px), (max-height: 499px)").matches;
  const singleReading=()=>!!slug;
  function fitSingleReading(){
    const atStart=resetOnFit;
    const priorScroll=atStart?0:frame.scrollTop;
    viewer.classList.add("is-single");
    viewer.classList.remove("has-reading-overflow","is-dense-reading");
    frame.tabIndex=-1;
    sheet.style.transform="";
    sheet.style.fontSize="";
    const viewport=root.visualViewport;
    const area=frame.getBoundingClientRect();
    const viewportTop=viewport?.offsetTop??0;
    const viewportHeight=viewport?.height??root.innerHeight;
    if(!Number.isFinite(viewportHeight))return;
    const center=viewportTop+viewportHeight/2;
    const top=Math.max(area.top,viewportTop);
    const bottom=Math.min(area.top+frame.clientHeight,viewportTop+viewportHeight);
    const available=Math.floor(bottom-top);
    // Prefer the largest type that fits symmetrically around the screen center.
    // The navbar and the page title constrain the fit, not the center.
    const centered=Math.floor(2*Math.min(center-top,bottom-center));
    if(available<=0)return;
    resetOnFit=false;
    function measure(){return sheet.getBoundingClientRect().height;}
    if(slug!=="araceli"&&measure()>centered)viewer.classList.add("is-dense-reading");
    // Keep the exact nav type size, even when magnified. Scroll as a last
    // resort rather than shrinking the letters or hiding content.
    if(measure()>available){
      viewer.classList.add("has-reading-overflow");
      frame.tabIndex=0;
      frame.setAttribute("aria-label","Contenido de la ficha");
      frame.scrollTop=priorScroll||0;
      return;
    }
    if(atStart)frame.scrollTop=0;
    const height=measure();
    const offset=Math.max(top-area.top,Math.min(bottom-area.top-height,center-area.top-height/2));
    if(slug!=="araceli"&&Number.isFinite(offset))sheet.style.transform="translateY("+offset+"px)";
  }
  function refresh(){
    if(!visible()||job)return;
    job=requestAnimationFrame(()=>{
      job=0;
      if(!visible())return;
      fitSingleReading();
    });
  }
  function show(next,close){
    if(!mount()||(next||"")===slug)return;
    if(job){cancelAnimationFrame(job);job=0;}
    resetExitGesture();
    if(!next && viewer.contains(document.activeElement)&&focusTarget?.isConnected)
      focusTarget.focus({preventScroll:true});
    exitButton?.remove();exitButton=null;
    viewer.classList.remove("is-single","has-reading-overflow","is-unified-reading","is-dense-reading","is-about-reading");
    sheet.style.fontSize="";
    sheet.style.transform="";
    frame.scrollTop=0;
    frame.removeAttribute?.("tabindex");
    frame.removeAttribute?.("aria-label");
    slug="";ready=standalone;lastBox="";
    const content=next&&document.getElementById("bio-detail-"+next);
    resetOnFit=!!content;
    if(content){
      slug=next;
      viewer.classList.add("is-unified-reading");
      if(slug==="araceli")viewer.classList.add("is-about-reading");
      if(!standalone&&slug!=="araceli"){
        exitButton=node("button","bio-reader-exit","Volver a Terapias");
        exitButton.addEventListener("click",()=>onClose?.());
        viewer.insertBefore(exitButton,frame);
      }
      openedAt=performance.now();
      onClose=close;
      focusTarget=document.activeElement;
      viewer.setAttribute("aria-label",content.dataset.title);
      sheet.replaceChildren(content.content.cloneNode(true));
    }else{sheet.replaceChildren();onClose=null;}
    updateVisibility();
    frame.scrollTop=0;
    refresh();
  }
  function bounds(p,w,h,titleY,navEdge,fullReading=false,edgeToEdge=false){
    if(!(w>0&&h>0)||p.length!==8||!Array.from(p).every(Number.isFinite))return null;
    // The former video plane now signals visibility, not the text area's size.
    const minY=Math.min(p[1],p[3],p[5],p[7]),maxY=Math.max(p[1],p[3],p[5],p[7]);
    if(maxY-minY<20||maxY<0||minY>h)return null;
    const compact=w<700||h<500;
    const gutter=compact?Math.max(10,Math.min(22,w*.04)):36;
    const width=(compact||edgeToEdge)&&fullReading?w:Math.round(Math.min(fullReading?1184:800,w-2*gutter));
    const left=fullReading?(w-width)/2:Math.round((w-width)/2);
    const header=compact?Math.max(48,Math.min(100,h*.15)):Math.max(90,Math.min(145,h*.16));
    const titleClearance=Number.isFinite(titleY)
      ? Math.min(h*.3,titleY+(compact?28:52)):0;
    // The projected scene title can still have a position when it has faded
    // out. Do not reserve blank space for it in a full-viewport detail.
    // The visible navbar is the only upper guard for those pages.
    const top=Math.ceil(fullReading
      ? (Number.isFinite(navEdge)?navEdge+10:Math.min(header,80))
      : Math.max(header,titleClearance));
    const bottom=fullReading?Math.max(8,Math.min(18,h*.019)):compact?Math.max(12,Math.min(32,h*.035)):Math.max(24,Math.min(64,h*.065));
    const height=Math.floor(h-top-bottom);
    return width>=20&&height>=20?[left,top,width,height]:null;
  }
  function place(p,w,h,titleY){
    if(!viewer||!slug||contact)return;
    const box=bounds(p,w,h,titleY,singleReading()?root.biosaneReadingNavEdge:undefined,singleReading(),slug==="araceli");
    ready=!!box;
    updateVisibility();
    if(!box||lastBox===box.toString())return;
    lastBox=box.toString();
    const [left,top,width,height]=box.map(n=>n+"px");
    Object.assign(viewer.style,{left,top,width,height});
    refresh();
  }
  let endGestures=0,exiting=false,touch=null,wheelBurst=null;
  function resetExitGesture(){endGestures=0;exiting=false;touch=null;wheelBurst=null;}
  function setContact(open){contact=!!open;resetExitGesture();updateVisibility();if(!contact)refresh();}
  function dismiss(){
    if(!exiting&&visible()&&performance.now()-openedAt>520&&typeof onClose==="function"){
      exiting=true;onClose();
    }
  }
  function insideReadingOverflow(target){
    return singleReading()&&viewer.classList.contains("has-reading-overflow")&&frame.contains(target);
  }
  const scrollReading=()=>visible()&&singleReading()&&viewer.classList.contains("has-reading-overflow");
  function atReadingEnd(){
    return !viewer.classList.contains("has-reading-overflow")
      || frame.scrollHeight-frame.clientHeight-frame.scrollTop<=2;
  }
  function countBeyondEnd(){
    if(!atReadingEnd()){endGestures=0;return;}
    if(++endGestures>=2)dismiss();
  }
  function wheel(e){
    if(e.ctrlKey||e.metaKey||Math.abs(e.deltaY)<=Math.abs(e.deltaX||0))return;
    if(scrollReading()){
      const now=performance.now(),down=e.deltaY>0;
      const fresh=!wheelBurst||now-wheelBurst.last>=200||wheelBurst.down!==down;
      // Momentum and the burst that reached the end are not fresh scrolls.
      if(fresh)wheelBurst={down,last:now,eligible:down&&atReadingEnd(),amount:0,counted:false};
      wheelBurst.last=now;
      if(!down||!atReadingEnd()){endGestures=0;wheelBurst.eligible=false;return;}
      wheelBurst.amount+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?frame.clientHeight:1);
      if(wheelBurst.eligible&&!wheelBurst.counted&&wheelBurst.amount>=8){
        wheelBurst.counted=true;countBeyondEnd();
      }
      return;
    }
    if(!insideReadingOverflow(e.target)&&Math.abs(e.deltaY)>=4)dismiss();
  }
  function touchStart(e){
    const responsive=scrollReading();
    if(e.touches.length!==1||(!responsive&&insideReadingOverflow(e.target))){touch=null;return;}
    touch={x:e.touches[0].clientX,y:e.touches[0].clientY,responsive,fromEnd:responsive&&atReadingEnd(),direction:0};
  }
  function touchMove(e){
    if(!touch||e.touches.length!==1){touch=null;return;}
    const dx=e.touches[0].clientX-touch.x,dy=e.touches[0].clientY-touch.y;
    if(touch.responsive){
      touch.direction=Math.abs(dy)>=24&&Math.abs(dy)>Math.abs(dx)?Math.sign(-dy):0;
      if(touch.direction<0||!atReadingEnd()){endGestures=0;touch.fromEnd=false;}
    }else if(Math.abs(dy)>=24&&Math.abs(dy)>Math.abs(dx)){touch=null;dismiss();}
  }
  function touchEnd(){
    const gesture=touch;touch=null;
    if(scrollReading()&&gesture?.fromEnd&&gesture.direction===1)countBeyondEnd();
  }
  root.addEventListener?.("wheel",wheel,{passive:true,capture:true});
  const viewportChanged=()=>{if(singleReading()||compactReader())refresh();};
  root.visualViewport?.addEventListener("resize",viewportChanged);
  root.visualViewport?.addEventListener("scroll",viewportChanged);
  root.addEventListener?.("touchstart",touchStart,{passive:true,capture:true});
  root.addEventListener?.("touchmove",touchMove,{passive:true,capture:true});
  root.addEventListener?.("touchend",touchEnd,{passive:true,capture:true});
  root.addEventListener?.("touchcancel",()=>{touch=null;},{passive:true,capture:true});
  function boot(){
    const id=document.body.dataset.readerSlug;
    if(!id)return;
    standalone=true;
    show(id,()=>location.assign("/BioSane/unsupported.html#terapias"));
    root.addEventListener("pageshow",e=>{if(e.persisted){resetOnFit=true;frame.scrollTop=0;refresh();}});
    root.addEventListener("keydown",e=>{if(e.key==="Escape")dismiss();});
  }
  if(typeof document!=="undefined"){
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});
    else boot();
  }
  root.biosaneWorkReading={show,place,setContact,bounds,measuredPages,wheel,touchStart,touchMove,handlesScrollExit:singleReading,active:()=>!!slug&&!contact};
})(globalThis);
