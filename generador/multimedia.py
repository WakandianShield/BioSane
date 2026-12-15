"""Prepare existing 3D gallery video support and assemble browser scripts."""
from pathlib import Path
import hashlib

def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Expected one occurrence: {old[:120]}')
    return text.replace(old, new, 1)

def preparar_multimedia(root):
    app = next((root/'assets/js').glob('app.*.js'))
    helper = root/'videos-tarjetas.js'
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
    boot=Path(__file__).resolve().parents[1]/'plantillas/arranque.js'
    blob=once(boot.read_text(encoding='utf8'),'/* BIO_CARD_MEDIA */',helper.read_text(encoding='utf8'))
    blob=once(blob,'/* BIO_NAV */',(root/'navegacion-terapias.js').read_text(encoding='utf8'))
    new_boot='biosane-arranque-'+hashlib.sha256(blob.encode()).hexdigest()[:12]+'.js'
    (root/new_boot).write_text(blob,encoding='utf8')
    for f in root.rglob('*.html'):
        html=f.read_text(encoding='utf8')
        changed=html.replace('BIO_BOOT_SCRIPT',new_boot)
        changed=changed.replace('videos-tarjetas.js"', 'videos-tarjetas.js?v=123"')
        if changed!=html:f.write_text(changed,encoding='utf8')
