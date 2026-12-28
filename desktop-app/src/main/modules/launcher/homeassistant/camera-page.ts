/**
 * Page de la fenêtre de la caméra Home Assistant (touche caméra du Stream Deck).
 * Lecture : WebRTC, puis HLS (hls.js injecté par streamdeck-bridge.ts), puis images.
 */

/** Délai pour que la vidéo d'une caméra démarre (HA ouvre le flux de la caméra). */
const HLS_START_TIMEOUT_MS = 20_000;

const PIN_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
const CLOSE_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

/*
 * Page de la caméra. La fenêtre n'a pas de barre et reste devant les autres,
 * comme une épingle : on la déplace en la tirant, la molette change sa taille
 * (les bords aussi). Un double-clic montre le mode affiché, l'épingle (garder
 * devant ou non) et la croix ; Échap les cache, puis ferme la fenêtre.
 */
export const cameraPage = (name: string, origin: string, hint: boolean): string =>
  `<!doctype html><html lang="fr"><meta charset="utf-8">` +
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src blob: mediastream:; connect-src ${origin}; style-src 'unsafe-inline'; script-src 'unsafe-inline'">` +
  `<title>${name.replace(/[<&"]/g, '')}</title>` +
  `<style>html,body{margin:0;height:100%;background:#000;display:grid;place-items:center;font:15px system-ui,sans-serif;color:#bbb;overflow:hidden;user-select:none;cursor:grab}` +
  `body.tire{cursor:grabbing}` +
  `img,video{max-width:100%;max-height:100%;grid-area:1/1;pointer-events:none}[hidden]{display:none!important}p{grid-area:1/1;margin:12px;text-align:center}` +
  `#o{position:fixed;inset:8px 8px auto 8px;display:flex;align-items:flex-start;gap:6px;pointer-events:none}` +
  `#i{flex:0 1 auto;min-width:0;font-size:12px;line-height:1.35;color:#eee;background:rgba(0,0,0,.7);border-radius:8px;padding:5px 8px;` +
  `display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}` +
  `#o .vide{flex:1}` +
  `button{pointer-events:auto;flex:none;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.7);color:#fff;` +
  `display:grid;place-items:center;padding:0;cursor:pointer}` +
  `button:hover{background:rgba(40,40,40,.9)}button:focus-visible{outline:2px solid #fff;outline-offset:2px}` +
  `#b-pin.on{background:#fff;color:#111}#b-pin.on svg{fill:currentColor}` +
  `#b-x:hover{background:#c62828;border-color:#c62828}` +
  `#a{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);font-size:12px;color:#eee;background:rgba(0,0,0,.7);border-radius:8px;padding:5px 10px;white-space:nowrap;pointer-events:none}` +
  `</style>` +
  `<video id="f" muted autoplay playsinline hidden></video><img id="v" alt="" hidden><p id="m">Chargement de la caméra…</p>` +
  `<div id="o" hidden><div id="i"></div><span class="vide"></span>` +
  `<button type="button" id="b-pin" aria-pressed="true" title="Ne plus garder devant les autres fenêtres">${PIN_SVG}</button>` +
  `<button type="button" id="b-x" title="Fermer la caméra">${CLOSE_SVG}</button></div>` +
  `<div id="a"${hint ? '' : ' hidden'}>Double-clic : fermer ou ne plus garder devant</div>` +
  `<script>(function(){` +
  `var f=document.getElementById('f'),v=document.getElementById('v'),p=document.getElementById('m'),hls=null,pc=null,cands=[],etat='';` +
  // Fenêtre sans barre : options au double-clic, déplacement, taille
  `var cf=window.cameraFenetre,o=document.getElementById('o'),info=document.getElementById('i'),bp=document.getElementById('b-pin'),bx=document.getElementById('b-x'),aide=document.getElementById('a'),cache=0,tire=null,fw=0,fh=0;` +
  `window.mode=function(t){document.title=t;info.textContent=t;info.title=t;};` +
  `window.mode(document.title);` +
  `function majPin(d){bp.classList.toggle('on',!!d);bp.setAttribute('aria-pressed',d?'true':'false');bp.title=d?'Ne plus garder devant les autres fenêtres':'Garder devant les autres fenêtres';}` +
  `function options(oui){clearTimeout(cache);o.hidden=!oui;aide.hidden=true;if(oui&&cf)cf.estDevant().then(majPin);}` +
  `setTimeout(function(){aide.hidden=true;},5000);` +
  `document.addEventListener('dblclick',function(e){if(e.target.closest('button'))return;options(o.hidden);});` +
  `document.addEventListener('mouseleave',function(){if(!o.hidden){clearTimeout(cache);cache=setTimeout(function(){options(false);},2500);}});` +
  `document.addEventListener('mouseenter',function(){clearTimeout(cache);});` +
  `bx.onclick=function(){if(cf)cf.fermer();};` +
  `bp.onclick=function(){if(cf)cf.devant().then(majPin);};` +
  `document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(!o.hidden)options(false);else if(cf)cf.fermer();});` +
  `document.addEventListener('pointerdown',function(e){if(e.button!==0||e.target.closest('button'))return;tire={x:e.screenX,y:e.screenY,id:e.pointerId};document.body.setPointerCapture(e.pointerId);document.body.classList.add('tire');});` +
  `document.addEventListener('pointermove',function(e){if(!tire||e.pointerId!==tire.id)return;var dx=e.screenX-tire.x,dy=e.screenY-tire.y;if(!dx&&!dy)return;tire.x=e.screenX;tire.y=e.screenY;if(cf)cf.deplacer(dx,dy);});` +
  `function lache(){tire=null;document.body.classList.remove('tire');}` +
  `document.addEventListener('pointerup',lache);document.addEventListener('pointercancel',lache);` +
  `document.addEventListener('wheel',function(e){e.preventDefault();if(cf&&e.deltaY)cf.zoom(e.deltaY<0?1:-1,e.clientX/innerWidth,e.clientY/innerHeight);},{passive:false});` +
  `function format(w,h){if(w&&h&&(w!==fw||h!==fh)){fw=w;fh=h;if(cf)cf.format(w,h);}}` +
  `f.addEventListener('resize',function(){format(f.videoWidth,f.videoHeight);});` +
  `f.addEventListener('loadedmetadata',function(){format(f.videoWidth,f.videoHeight);});` +
  `v.addEventListener('load',function(){format(v.naturalWidth,v.naturalHeight);});` +
  `function joue(){f.hidden=false;v.hidden=true;p.hidden=true;}` +
  `window.montrer=function(img,msg){f.hidden=true;if(img){v.src=img;v.hidden=false;}if(msg&&!img){p.textContent=msg;}p.hidden=!!img||(!msg&&!v.hidden);};` +
  `window.arreterFlux=function(){if(hls){hls.destroy();hls=null;}if(pc){pc.close();pc=null;}f.srcObject=null;f.removeAttribute('src');f.hidden=true;};` +
  // WebRTC
  `window.webrtcOffre=function(cfg){etat='';cands=[];pc=new RTCPeerConnection(cfg||{});` +
  `pc.addTransceiver('video',{direction:'recvonly'});pc.addTransceiver('audio',{direction:'recvonly'});` +
  `pc.onicecandidate=function(e){if(e.candidate)cands.push({candidate:e.candidate.candidate,sdpMid:e.candidate.sdpMid,sdpMLineIndex:e.candidate.sdpMLineIndex});};` +
  `pc.ontrack=function(e){if(e.track.kind!=='video')return;f.srcObject=e.streams&&e.streams[0]?e.streams[0]:new MediaStream([e.track]);f.play().catch(function(){});};` +
  `pc.onconnectionstatechange=function(){if(pc&&(pc.connectionState==='failed'||pc.connectionState==='closed'))etat='panne';};` +
  `f.onplaying=function(){if(pc){etat='joue';joue();}};` +
  `return pc.createOffer().then(function(o){return pc.setLocalDescription(o);}).then(function(){return pc.localDescription.sdp;}).catch(function(){etat='panne';return '';});};` +
  `window.webrtcReponse=function(sdp){if(pc)pc.setRemoteDescription({type:'answer',sdp:sdp}).catch(function(){etat='panne';});};` +
  `window.webrtcCandidat=function(c){if(pc&&c)pc.addIceCandidate(typeof c==='string'?{candidate:c,sdpMLineIndex:0}:c).catch(function(){});};` +
  `window.webrtcEtat=function(){var c=cands;cands=[];return {c:c,etat:etat};};` +
  // HLS
  `window.lancerFlux=function(url){window.fluxEnPanne=false;window.raisonPanne='';return new Promise(function(done){` +
  `if(!window.Hls||!Hls.isSupported()){done('non');return;}` +
  `var fini=false;function fin(r){if(!fini){fini=true;clearTimeout(t);done(r);}}` +
  `var t=setTimeout(function(){window.fluxEnPanne=true;fin('lent');},${HLS_START_TIMEOUT_MS});` +
  `hls=new Hls({enableWorker:false,lowLatencyMode:true,liveSyncDurationCount:2,manifestLoadingMaxRetry:6,manifestLoadingRetryDelay:1000});` +
  `hls.on(Hls.Events.ERROR,function(_e,d){if(!d.fatal)return;` +
  `if(d.type===Hls.ErrorTypes.MEDIA_ERROR&&!hls.__repare){hls.__repare=true;hls.recoverMediaError();return;}` +
  `window.raisonPanne=/codec|incompatible/i.test(d.details)?'format vidéo non lu ('+d.details+')':(d.response&&d.response.code?'refusée ('+d.response.code+')':d.details);window.fluxEnPanne=true;fin('erreur');});` +
  `f.onplaying=function(){joue();fin('ok');};` +
  `hls.loadSource(url);hls.attachMedia(f);` +
  `hls.on(Hls.Events.MANIFEST_PARSED,function(){f.play().catch(function(){});});` +
  `});};})();</script>`;
