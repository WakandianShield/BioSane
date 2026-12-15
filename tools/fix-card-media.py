"""Fix asset URLs and activate nearby videos in the BioSane gallery."""
from pathlib import Path
import hashlib
import sys

root = Path(sys.argv[1])
app = next((root / 'assets/js').glob('app.*.js'))
helper = root / 'biosane-card-video.js'
boot = next(root.glob('biosane-boot-*.js'))

def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Expected one occurrence: {old[:120]}')
    return text.replace(old, new, 1)

s = helper.read_text(encoding='utf8')
s = s.replace('A single muted decoder plays the 3D card that is currently in front.',
              'Muted videos play on nearby 3D cards and visible compatibility cards.')
s = once(s, '  function mountFallback(doc) {', '''  function makeCardPool(createSlot, size, update) {
    const slots = [];
    const frames = () => Object.fromEntries(slots.filter(s => s.ready).map(s => [s.ready, s.texture]));
    for (let i=0; i<size; i++) {
      const slot = {url:"", ready:""};
      slots.push(slot);
      Object.assign(slot, createSlot(url => {
        const ready = url === slot.url ? url : "";
        if (ready || slot.ready) {
          slot.ready = ready;
          update(frames());
        }
      }));
    }
    function pick(urls) {
      const active = [...new Set((urls || []).filter(Boolean))].slice(0, size);
      for (const slot of slots) {
        if (slot.url && !active.includes(slot.url)) {
          slot.url = "";
          slot.player.pick("");
        }
      }
      for (const url of active) {
        if (slots.some(slot => slot.url === url)) continue;
        const free = slots.find(slot => !slot.url);
        if (free) {
          free.url = url;
          free.player.pick(url);
        }
      }
    }
    return {pick, slots};
  }
  function mountFallback(doc) {''')
a=s.index('      let active = null, mostVisible = 0;')
b=s.index('        if (!el.getAttribute("src"))',a)
s=s[:a]+'''      const active = new Set();
      if(!doc.hidden && !reduced.matches && !data?.saveData){
        const max = win.matchMedia("(max-width: 768px)").matches ? 4 : 6;
        for (const [el] of [...visible].filter(([,ratio])=>ratio>=.18).sort((a,b)=>b[1]-a[1]).slice(0,max)) active.add(el);
      }
      for (const el of cards) {
        if (!active.has(el)) { if (!el.paused) el.pause(); continue; }
'''+s[b:]
s=once(s,'{threshold:[0,.45,.75,1]}','{threshold:[0,.18,.45,.75,1]}')
s=once(s,'{makeCardPlayer, mountFallback, openCard}','{makeCardPlayer, makeCardPool, mountFallback, openCard}')

a=app.read_text(encoding='utf8')
# Thread.absolutePath joins the document base to any non-URL path.
# A project-relative root path such as /BioSane/... must be resolved
# first so the texture worker does not prepend /BioSane/ again.
a=once(a,'let stillTexture=Utils3D.getTexture(_this.data.thumbnailURL),',
       'let stillTexture=Utils3D.getTexture(new URL(_this.data.thumbnailURL,document.baseURI).href),')
a=once(a,'_this.add(mesh),mesh.shader=mesh_shader,mesh.visible=!0,mesh.shader.upload();',
       '_this.add(mesh),mesh.shader=mesh_shader,mesh.shader.set("tMap",stillTexture),mesh.shader.set("uTherapyPhoto",_this.data.projectLogo?.therapyPhoto?1:0),mesh.shader.set("uVideoBlend",0),mesh.visible=!0,mesh.shader.upload();')
left=a.index('const cardMedia = document.createElement("video");')
right=a.index('let flowerRotation=0;',left)
a=a[:left]+'''const playback = globalThis.biosaneCardVideo.makeCardPool(show => {
    const media=document.createElement("video");
    const texture=_this.createFragment(VideoTexture,media,{muted:true,loop:true,preload:false});
    return {texture,player:globalThis.biosaneCardVideo.makeCardPlayer(media,show)};
},4, frames => _this.set("cardFrames",frames));
_this.set("video",playback.slots[0].texture);
_this.set("cardFrames",{});
_this.bind("WorkItems/cardVideoURLs",urls=>playback.pick(_this.get("Work/project",true)?[]:urls));
_this.bind("Work/project",project=>{if(project)playback.pick([]);});
'''+a[right:]
old='_this.set("videoURL",controller?.position>=root.start&&controller.position<=root.end?_views[_views.length-1]?.data?.videoURL||"":"")'
new='''(()=>{
    const inGallery=controller?.position>=root.start&&controller.position<=root.end&&!_this.get("Work/project",true)&&!_this.get("ViewController/contact",true);
    const cap=(Stage.width<=768||Stage.height>Stage.width)?3:4;
    const urls=inGallery?_views.slice(-cap).reverse().map(card=>card.data?.videoURL).filter(Boolean):[];
    const key=urls.join("|");
    if(key!==_this.bioDeckKey){_this.bioDeckKey=key;_this.set("cardVideoURLs",urls);}
})()'''
a=once(a,old,new)
old='''_this.onInit=async _=>{let video=await _this.get("Work/video");video&&(mesh.shader.uniforms.tVideo.value=video),ui.shader.set("tMap",_this.paneRT.bitmap.capture),ui.shader.set("uColor",new Color("#"+_this.data.color)),mesh.shader.uniforms.uColor.value=new Color("#"+_this.data.color),mesh.shader.set("tMap",stillTexture),mesh.shader.set("uTherapyPhoto",_this.data.projectLogo?.therapyPhoto?1:0),_this.bind("Work/updatedVideo",(src=>{src===_this.data.videoURL?(mesh.shader.uniforms.tVideo.value=video,mesh.shader.set("uVideoBlend",1)):mesh.shader.set("uVideoBlend",0)}))}'''
new='''_this.onInit=async _=>{
    ui.shader.set("tMap",_this.paneRT.bitmap.capture);
    ui.shader.set("uColor",new Color("#"+_this.data.color));
    mesh.shader.uniforms.uColor.value=new Color("#"+_this.data.color);
    const show=frames=>{
        const video=frames?.[_this.data.videoURL];
        if(video)mesh.shader.uniforms.tVideo.value=video;
        mesh.shader.set("uVideoBlend",video?1:0);
    };
    show(_this.get("Work/cardFrames",true));
    _this.bind("Work/cardFrames",show);
}'''
a=once(a,old,new)
app.write_text(a,encoding='utf8')
orig=helper.read_text(encoding='utf8')
helper.write_text(s,encoding='utf8')
blob=once(boot.read_text(encoding='utf8'),orig,s)
new_boot='biosane-boot-'+hashlib.sha256(blob.encode()).hexdigest()[:12]+'.js'
(root/new_boot).write_text(blob,encoding='utf8')
boot.unlink()
for f in root.rglob('*.html'):
    html=f.read_text(encoding='utf8')
    changed=html.replace(boot.name,new_boot)
    changed=changed.replace('.js?v=121"', '.js?v=123"') if '_CACHE_' in changed else changed
    changed=changed.replace('biosane-card-video.js"', 'biosane-card-video.js?v=123"')
    if changed!=html:f.write_text(changed,encoding='utf8')
