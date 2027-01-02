
"use strict";
/* AbsloVid — browser-based video tools. Files never leave the device.
   Engine: FFmpeg.wasm (single-threaded core by default; multi-threaded
   core only when crossOriginIsolated). Canvas for thumbnails/screenshots. */
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function fmtBytes(n){if(!isFinite(n)||n<0)return "—";if(n<1024)return n+" B";var u=["KB","MB","GB"],i=-1;do{n/=1024;i++;}while(n>=1024&&i<2);return n.toFixed(n>=100?0:n>=10?1:2)+" "+u[i];}
function fmtTime(s){if(!isFinite(s)||s<0)return "—";s=Math.round(s);var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0");}
function fmtTC(s){if(!isFinite(s)||s<0)s=0;var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=Math.floor(s%60),f=Math.floor((s-Math.floor(s))*30);var p=function(n){return String(n).padStart(2,"0");};return p(h)+":"+p(m)+":"+p(x)+":"+p(f);}
function baseName(n){return String(n||"video").replace(/\.[^.]+$/,"").replace(/[^\w\- ]+/g,"").trim()||"video";}
function extOf(n){var m=String(n||"").match(/\.([a-z0-9]+)$/i);return m?m[1].toLowerCase():"mp4";}
function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
function num(v,d){var n=parseFloat(v);return isFinite(n)?n:d;}
var IS_MOBILE=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||Math.min(screen.width,screen.height)<520;
var MAX_FILE=(IS_MOBILE?500:1000)*1024*1024; /* free browser max: 1 GB desktop tested, 500 MB mobile (RAM) */
var MAX_LABEL=IS_MOBILE?"500 MB":"1 GB";
/* Cross-origin isolation via service worker (GitHub Pages sends no
   COOP/COEP headers). Unlocks the multi-threaded FFmpeg core = much
   faster encoding. Reloads at most once per session, only when the
   worker is active but not yet controlling this page; browsers without
   credentialless COEP simply stay single-threaded. Never loops. */
(function(){
 try{
  if(!("serviceWorker" in navigator))return;
  if(window.crossOriginIsolated)return;
  if(location.protocol!=="https:"&&location.hostname!=="localhost"&&location.hostname!=="127.0.0.1")return;
  navigator.serviceWorker.register("/coi-sw.js",{scope:"/"}).then(function(reg){
   function maybeReload(){
    /* Reload once so the navigation itself goes through the worker and
       picks up COOP/COEP. clients.claim() alone does not isolate the
       already-loaded page. Session flag prevents any loop on browsers
       that ignore credentialless COEP. */
    if(window.crossOriginIsolated)return;
    try{
     if(sessionStorage.getItem("abslovid-coi-reloaded"))return;
     sessionStorage.setItem("abslovid-coi-reloaded","1");
    }catch(e){return;}
    location.reload();
   }
   if(reg.active)maybeReload();
   else{
    var w=reg.installing||reg.waiting;
    if(w)w.addEventListener("statechange",function(){if(w.state==="activated")maybeReload();});
    reg.addEventListener("updatefound",function(){
     var nw=reg.installing;
     if(nw)nw.addEventListener("statechange",function(){if(nw.state==="activated")maybeReload();});
    });
   }
  }).catch(function(){});
 }catch(e){}
})();

var ICONS={
 compress:'<path d="M8 3v5a2 2 0 0 1-2 2H3"/><path d="M3 8l5 5"/><path d="M16 3v5a2 2 0 0 0 2 2h3"/><path d="m21 8-5 5"/><path d="M8 21v-5a2 2 0 0 0-2-2H3"/><path d="m3 16 5-5"/><path d="M16 21v-5a2 2 0 0 1 2-2h3"/><path d="m21 16-5-5"/>',
 trim:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88"/><path d="M14.47 14.48 20 20"/><path d="M8.12 8.12 12 12"/>',
 crop:'<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
 rotate:'<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
 merge:'<path d="M8 6v4a4 4 0 0 0 4 4h4"/><path d="m12 10 4 4-4 4"/><path d="M4 4h4"/><path d="M4 20h4"/>',
 speed:'<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
 reverse:'<path d="M3 12a9 9 0 1 0 2.64-6.36"/><path d="M3 3v6h6"/>',
 convert:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
 gif:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M7 15V9h3M7 12h2.5M13.5 15V9M16.5 15V9h3M16.5 12h2.5"/>',
 audio:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
 volume:'<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.6 5.4a9 9 0 0 1 0 13.2"/>',
 mute:'<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>',
 resize:'<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="M9 21H3v-6"/><path d="m3 21 7-7"/>',
 sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 wand:'<path d="m15 4 5 5L8 21H3v-5L15 4Z"/><path d="m14 5 5 5"/><path d="M19 2v2M22 5h-2M5 2v2"/>',
 caption:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M7 12h4M13 12h4M7 15.5h7"/>',
 text:'<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
 stamp:'<path d="M5 22h14"/><path d="M12 15v-3"/><path d="M9 12h6l1 5H8l1-5Z"/><circle cx="12" cy="6" r="3"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>',
 camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z"/><circle cx="12" cy="13" r="4"/>',
 shield:'<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/><path d="m9 11.5 2 2 4-4"/>',
 zap:'<path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z"/>',
 lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 check:'<path d="M20 6 9 17l-5-5"/>',
 download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
 upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
 film:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m10 9 5 3-5 3V9Z"/>',
 wave:'<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>',
 eyeoff:'<path d="M9.9 4.24A9.5 9.5 0 0 1 12 4c7 0 10 8 10 8a13.2 13.2 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>',
 doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
 layers:'<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
 sun2:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 x:'<path d="M18 6 6 18M6 6l12 12"/>',
 up:'<path d="m18 15-6-6-6 6"/>',
 down:'<path d="m6 9 6 6 6-6"/>'
};
function icon(name,size){size=size||22;return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[name]||ICONS.film)+'</svg>';}

function mimeFor(name){var e=extOf(name);return {mp4:"video/mp4",mov:"video/quicktime",webm:"video/webm",mkv:"video/x-matroska",avi:"video/x-msvideo",gif:"image/gif",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",m4a:"audio/mp4",aac:"audio/aac",flac:"audio/flac",srt:"application/x-subrip",vtt:"text/vtt",txt:"text/plain",zip:"application/zip"}[e]||"application/octet-stream";}
function x264(crf,preset){return ["-c:v","libx264","-preset",preset||"veryfast","-profile:v","high","-crf",String(crf==null?20:crf),"-pix_fmt","yuv420p"];}
function aac(br){return ["-c:a","aac","-b:a",(br||160)+"k"];}
function faststart(ext){return (ext==="mp4"||ext==="mov"||ext==="m4a")?["-movflags","+faststart"]:[];}
function spec(args,out,explain){return {args:args,out:out,mime:mimeFor(out),explain:explain};}
function even(n){n=Math.round(n);return n%2?n+1:n;}
function drawTextEscape(t){return String(t).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/:/g,"\\:").replace(/%/g,"\\%").replace(/\n/g," ");}
var VIDEO_ACCEPT="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.mpg,.mpeg,.wmv,.flv,.3gp,.ts";
var AUDIO_ACCEPT="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus";
var IMAGE_ACCEPT="image/*,.jpg,.jpeg,.png,.webp,.bmp,.gif";
function sel(k,label,opts,val,hint){return {k:k,label:label,type:"select",opts:opts,val:val,hint:hint};}
function seg(k,label,opts,val,hint){return {k:k,label:label,type:"seg",opts:opts,val:val,hint:hint};}
function rng(k,label,min,max,val,unit,hint){return {k:k,label:label,type:"range",min:min,max:max,val:val,unit:unit||"",hint:hint};}
function numC(k,label,val,hint){return {k:k,label:label,type:"number",val:val,hint:hint};}
function txtC(k,label,val,hint){return {k:k,label:label,type:"text",val:val,hint:hint};}
function chkC(k,label,val,hint){return {k:k,label:label,type:"check",val:!!val,hint:hint};}
function colC(k,label,val){return {k:k,label:label,type:"color",val:val};}

var CATEGORIES=[
 {id:"edit",name:"Edit",icon:"trim",blurb:"Compress, trim, crop, merge and reshape clips — the everyday edits, no timeline editor needed."},
 {id:"convert",name:"Convert",icon:"convert",blurb:"Change formats for any platform or device, and pull GIFs out of video."},
 {id:"audio",name:"Audio",icon:"audio",blurb:"Extract, replace, boost, fade and re-sync the sound track of any video."},
 {id:"subtitles",name:"Subtitles & Text",icon:"caption",blurb:"Burn in captions, convert subtitle files, add titles and watermarks."},
 {id:"thumbs",name:"Thumbnails & GIF",icon:"image",blurb:"Grab frames, build thumbnails and turn image sets into GIFs."}
];
function catById(id){for(var i=0;i<CATEGORIES.length;i++)if(CATEGORIES[i].id===id)return CATEGORIES[i];return CATEGORIES[0];}

var TOOLS=[
/* ===== EDIT ===== */
{id:"video-compressor",name:"Video Compressor",cat:"edit",icon:"compress",pop:true,hot:true,kind:"ffmpeg",label:"Compress video",
 desc:"Shrink a video for WhatsApp, Discord, email or an upload limit. Use a preset, a target size, or set quality yourself — and see the saving before you download.",
 keywords:"compress shrink reduce file size smaller whatsapp discord email",
 controls:[
  seg("preset","Compress for",[["custom","My own size"],["whatsapp","WhatsApp"],["discord10","Discord · 10 MB"],["discord25","Discord · 25 MB"],["email","Email · 25 MB"],["instagram","Instagram"],["tiktok","TikTok"],["youtube","YouTube"]],"custom","Pick where the video is going — or choose My own size and set it below."),
  numC("targetMB","Target size (MB)",10,"Type any size — 5, 7.5, 12. The result aims to land at or under it."),
  rng("reducePct","…or reduce size by",0,95,50,"%","Drag instead of typing: 30 MB at 83% becomes about 5 MB."),
  sel("res","Resolution",[["orig","Original"],["1080","1080p"],["720","720p"],["480","480p"],["360","360p"]],"orig","Lower resolution = smaller file. Videos are never upscaled."),
  {k:"advanced",type:"advanced",label:"Advanced settings",controls:[
    seg("targetChip","Quick target sizes",[["none","No target"],["5","5 MB"],["10","10 MB"],["16","16 MB"],["25","25 MB"],["custom","Typed size"]],"none","One-tap sizes. Resolution is suggested automatically from the resulting bitrate."),
    seg("level","Compression level",[["low","Low"],["medium","Medium"],["high","High"],["custom","Custom"]],"medium","Low keeps the most quality. High makes the smallest file."),
    rng("quality","Quality",10,100,78,"%","Quality mode only (Advanced → Mode). Higher quality = larger file; final size will vary."),
    sel("format","Output format",[["mp4","MP4 · H.264 (recommended)"],["webm","WebM · VP8"]],"mp4"),
    seg("mode","Mode",[["target","Target size"],["auto","Quality — size varies"],["custom","Custom bitrate"]],"target","Target size is the default: type a size or drag the slider and the result lands at or under it. Quality mode ignores the target — final size will vary."),
    sel("fps","Frame rate",[["orig","Original"],["60","60 fps"],["30","30 fps"],["24","24 fps"],["15","15 fps"]],"orig","Lowering fps shrinks the file, especially for screen recordings."),
    numC("bitrate","Video bitrate (kbps)",1500,"Only used in Custom bitrate mode. 800–2500 kbps suits most 720p video."),
    numC("audioBr","Audio bitrate (kbps)",128),
    seg("speed","Speed / quality",[["fast","Fast"],["balanced","Balanced"],["best","Best quality"]],"balanced","Balanced is the quality default — clean picture at a good speed. Fast is quicker but visibly softer at small sizes. Best quality uses two-pass encoding for target sizes: the cleanest result at the same size, but about twice as long."),
    chkC("copyAudio","Copy audio untouched (lossless, faster)",true,"Quality/Custom modes only. AAC/MP3 audio is copied exactly; other codecs (e.g. Vorbis from WebM) are re-encoded to AAC so the MP4 plays everywhere, and the result note says so.")
  ]}
 ],
 build:function(c){
  var v=c.vals,ext=v.format,vf=[];
  /* Portrait-aware cap (Batch 1): the cap is the SHORT side, so 720p on a
     1080x1920 phone clip gives 720x1280 (not 405x720), and min() with the
     source size means it never upscales. */
  if(v.res!=="orig")vf.push("scale=w='if(gt(iw,ih),-2,trunc(min(iw,"+v.res+")/2)*2)':h='if(gt(iw,ih),trunc(min(ih,"+v.res+")/2)*2,-2)'"+(v.speed==="fast"?":flags=bilinear":":flags=lanczos"));
  if(v.fps&&v.fps!=="orig")vf.push("fps="+v.fps);
  var abr=clamp(Math.round(num(v.audioBr,128)),48,256);
  var presetMap={fast:"ultrafast",balanced:"veryfast",best:"medium"};
  /* Quality fix 2 Jan 2027: Balanced target mode used ultrafast, which
     disables B-frames/CABAC/psy and produced Constrained Baseline output
     that looked blocky at tight targets (user report: 3 MB -> 1 MB).
     Balanced is now veryfast (High profile, B-frames, CABAC, psy-rd/aq)
     in every mode; Fast stays ultrafast and is labelled as the
     quality-sacrificing option; Best keeps medium + two-pass. */
  var presetName=presetMap[v.speed]||"veryfast";
  var dur=c.meta.duration||0,modeNote="";
  var inputBytes=(c.file&&c.file.size)||0;
  var meta=c.meta||{};
  /* Copy-audio guard (Batch 1): only AAC/MP3 play reliably inside MP4.
     Vorbis/Opus/FLAC etc. copied into MP4 produced a silent-in-players
     file with no error, so those are re-encoded to AAC and the result
     note says so. Unknown codec (probe unavailable) also re-encodes. */
  var copyAudio=false,audioNote="";
  if(ext==="mp4"&&v.copyAudio&&v.mode!=="target"){
   if(meta.acodec==="aac"||meta.acodec==="mp3")copyAudio=true;
   else if(meta.hasAudio===false)audioNote=" Source has no audio track, so the result is video-only.";
   else audioNote=" Original audio"+(meta.acodec?" ("+meta.acodec+")":"")+" does not play reliably inside MP4, so it was re-encoded to AAC instead of copied.";
  }
  var noAudio=meta.hasAudio===false;
  function audioArgs(){
   if(noAudio)return ["-an"];
   return ext==="webm"?["-c:a","libvorbis","-q:a","4"]:(copyAudio?["-c:a","copy"]:aac(abr));
  }
  function makeBuilt(scale){
   var args=["-i",c.inp];
   if(vf.length)args=args.concat(["-vf",vf.join(",")]);
   args=args.concat(ext==="webm"?["-c:v","libvpx","-deadline","good","-cpu-used","2"]:["-c:v","libx264","-preset",presetName,"-profile:v","high","-pix_fmt","yuv420p"]);
   var pass1Args=null,targetCheck=null,note=modeNote;
   if(v.mode==="target"){
    if(!(dur>0))throw new Error("Could not read this video's duration, so a target size cannot be calculated. Try Quality mode (Advanced → Mode), or convert the file to MP4 first and compress that.");
    /* Two-pass only under Best quality. Safety margin is larger for
       single-pass and for short clips, where ABR overshoot is worst;
       the result is also verified after encoding and re-encoded at a
       lower bitrate if it still lands over target (runGeneric). */
    var twoPass=ext==="mp4"&&v.speed==="best";
    var margin=twoPass?0.97:(dur<3?0.88:dur<8?0.92:0.94);
    var reqBytes=num(v.targetMB,10)*1024*1024;
    /* A target at/above the input size can only grow the file. Cap the
       effective target just under the input and say so honestly. */
    var effBytes=reqBytes,capped=false;
    if(inputBytes>0&&reqBytes>=inputBytes){effBytes=Math.floor(inputBytes*0.97);capped=true;}
    var totalKbps=(effBytes*8/dur/1000)*margin;
    if(totalKbps<700&&abr>64)abr=64; /* tight budget: audio 64k, bits to video */
    var vKbps=Math.max(40,Math.round((totalKbps-abr)*scale));
    args=args.concat(["-b:v",vKbps+"k","-maxrate",vKbps+"k","-bufsize",(vKbps*2)+"k"]);
    note="target "+num(v.targetMB,10)+" MB"+(capped?" (capped just under the "+fmtBytes(inputBytes)+" original — a bigger target would only grow the file)":"")+" → video bitrate "+vKbps+" kbps ("+(twoPass?"two-pass":"single-pass")+", "+Math.round((1-margin)*100)+"% safety margin, size verified after encoding)";
    if(twoPass){
     pass1Args=["-i",c.inp];
     if(vf.length)pass1Args=pass1Args.concat(["-vf",vf.join(",")]);
     /* Batch 1 fix: pass 1 must use the SAME preset as pass 2. veryfast
        (weightp=1) vs medium (weightp=2) made x264 refuse every Best
        two-pass job: "different weightp setting than first pass". */
     pass1Args=pass1Args.concat(["-c:v","libx264","-preset",presetName,"-profile:v","high","-pix_fmt","yuv420p",
      "-b:v",vKbps+"k","-maxrate",vKbps+"k","-bufsize",(vKbps*2)+"k","-pass","1","-an","-f","null","-"]);
     args=args.concat(["-pass","2"]);
    }
    targetCheck={bytes:effBytes,requestedBytes:reqBytes,capped:capped,
     rebuild:function(f){return makeBuilt(scale*f);}};
   }else if(v.mode==="custom"){
    var b=Math.max(80,Math.round(num(v.bitrate,1500)));
    args=args.concat(["-b:v",b+"k","-maxrate",b+"k","-bufsize",(b*2)+"k"]);
    note="video bitrate "+b+" kbps";
   }else if(ext==="webm"){
    var crfW=Math.round(52-(num(v.quality,68)-10)/90*32);
    args=args.concat(["-b:v","0","-crf",String(crfW)]);
    note="VP8 CRF "+crfW;
   }else{
    var crf=Math.round(38-(num(v.quality,68)-10)/90*20);
    args=args.concat(["-crf",String(crf)]);
    note="H.264 CRF "+crf;
   }
   args=args.concat(audioArgs());
   args=args.concat(faststart(ext));
   var out=c.base+"-compressed."+ext;
   var built=spec(args.concat([out]),out,"Re-encoded: "+(ext==="webm"?"WebM container, VP8 video, "+(noAudio?"no audio (source had none)":"Vorbis audio"):"MP4 container, H.264 High profile video, "+(noAudio?"no audio (source had none)":copyAudio?"original audio copied untouched (lossless)":"AAC audio "+abr+" kbps"))+" · "+note+(v.res!=="orig"?" · max "+v.res+"p (short side, never upscaled)":"")+" · preset "+(v.speed||"balanced")+"."+audioNote);
   built.pass1Args=pass1Args;
   built.targetCheck=targetCheck;
   return built;
  }
  return makeBuilt(1);
 }},

{id:"trim-cut-split",name:"Trim / Cut / Split",cat:"edit",icon:"trim",pop:true,hot:true,kind:"custom",handler:"trimCutSplit",label:"Process video",timeline:true,
 desc:"One tool, three jobs: keep the best part, cut a section out of the middle, or split a long video into parts. Drag on the timeline or type exact times.",
 keywords:"trim cut split shorten clip remove section parts",
 controls:[
  seg("mode","Mode",[["trim","Trim — keep a section"],["cut","Cut out the middle"],["split","Split into parts"]],"trim"),
  seg("trimMethod","Trim method",[["accurate","Frame-accurate (re-encode)"],["lossless","Lossless copy — quality unchanged, fast"]],"accurate","Lossless copies the streams without re-encoding: the start snaps back to the nearest keyframe (on phone footage that can be a few seconds earlier than you set), while the end stays at your end time. If copy is not possible for this codec, it re-encodes instead and tells you. Frame-accurate lands exactly where you set it."),
  numC("start","Start / remove-from (seconds)",0,"Keyboard: press [ to set from the playhead, ] for the end."),
  numC("end","End / remove-until (seconds)",10,"Set to the video length automatically when your file loads. In Trim mode, 0 also means “to the end of the video”."),
  txtC("points","Split points (seconds, comma-separated)","","Split mode only. Example: 30, 75, 120 — or leave empty and use the part length below."),
  numC("partLen","…or length of each part (seconds)",30)
 ]},

{id:"merge-videos",name:"Merge Videos",cat:"edit",icon:"merge",pop:true,kind:"custom",handler:"merger",multiple:true,label:"Merge videos",
 desc:"Join two or more videos into one file. Reorder with the arrow buttons; mixed sizes are scaled and padded so nothing gets stretched.",
 keywords:"merge join combine concatenate multiple videos",
 controls:[
  sel("fit","If clip sizes differ",[["first","Match the first clip"],["720","Fit all into 1280×720"],["1080","Fit all into 1920×1080"],["vertical","Fit all into 1080×1920 (vertical)"]],"first","Smaller clips get black bars instead of being stretched."),
  seg("method","Method",[["smart","Smart merge (handles mixed clips)"],["lossless","Lossless copy (matching clips only)"]],"smart","Lossless copy joins clips without re-encoding — quality unchanged, seconds — but every clip must share codec, size and frame rate. It falls back to smart merge automatically if not.")
 ]},

{id:"crop-video",name:"Crop Video",cat:"edit",icon:"crop",pop:true,kind:"ffmpeg",label:"Crop video",cropper:true,
 desc:"Crop to 9:16 for Reels and TikTok, 1:1 for feeds, 16:9 for YouTube — or drag the box on the preview to frame it yourself.",
 keywords:"crop aspect ratio 9:16 reels tiktok square vertical frame",
 controls:[
  sel("ratio","Crop shape",[["9:16","9:16 — Reels / TikTok / Shorts"],["16:9","16:9 — YouTube / landscape"],["1:1","1:1 — Square"],["4:5","4:5 — Portrait feed"],["4:3","4:3 — Classic"],["box","Custom box (drag on preview)"]],"9:16"),
  sel("pos","Crop position (preset shapes)",[["center","Center"],["top","Top"],["bottom","Bottom"],["left","Left"],["right","Right"]],"center"),
  numC("boxX","Box left (%)",25,"Custom box only — or drag the orange box on the preview."),
  numC("boxY","Box top (%)",10),
  numC("boxW","Box width (%)",50),
  numC("boxH","Box height (%)",80)
 ],
 build:function(c){
  var v=c.vals,wExpr,hExpr,x,y;
  if(v.ratio==="box"){
    if(!c.meta.width)throw new Error("Could not read the video size yet. Wait for the preview to load, then try again.");
    var W=c.meta.width,H=c.meta.height;
    var cw=even(clamp(num(v.boxW,50),5,100)/100*W),ch=even(clamp(num(v.boxH,80),5,100)/100*H);
    var cx=clamp(Math.round(num(v.boxX,25)/100*W),0,Math.max(0,W-cw));
    var cy=clamp(Math.round(num(v.boxY,10)/100*H),0,Math.max(0,H-ch));
    wExpr=String(cw);hExpr=String(ch);x=String(cx);y=String(cy);
  }else{
    var p=v.ratio.split(":"),rw=+p[0],rh=+p[1];
    wExpr="min(iw\\,ih*"+rw+"/"+rh+")";hExpr="min(ih\\,iw*"+rh+"/"+rw+")";
    x="(iw-ow)/2";y="(ih-oh)/2";
    if(v.pos==="left")x="0";if(v.pos==="right")x="iw-ow";
    if(v.pos==="top")y="0";if(v.pos==="bottom")y="ih-oh";
  }
  var out=c.base+"-cropped.mp4";
  return spec(["-i",c.inp,"-vf","crop="+wExpr+":"+hExpr+":"+x+":"+y+",scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos"].concat(x264(20),aac(),faststart("mp4"),[out]),out,
    "Re-encoded: MP4, H.264 CRF 20, AAC audio. Cropping discards the pixels outside the box.");
 }},

{id:"resize-video",name:"Resize / Resolution / Aspect Ratio",seoTitle:"Resize Video",cat:"edit",icon:"resize",pop:true,kind:"ffmpeg",label:"Resize video",
 desc:"Exact pixel dimensions, a standard resolution (1080p, 720p…), or a new aspect ratio with crop or padding — pick the mode that matches your spec.",
 keywords:"resize resolution aspect ratio dimensions 1080p 720p scale",
 controls:[
  seg("mode","Mode",[["dimensions","Exact dimensions"],["resolution","Standard resolution"],["aspect","Aspect ratio"]],"resolution"),
  numC("width","Width (px)",1280,"Dimensions mode."),
  numC("height","Height (px)",720,"Ignored when “keep aspect ratio” is on."),
  chkC("keep","Keep aspect ratio (dimensions mode)",true),
  sel("res","Resolution",[["2160","4K — 2160p"],["1440","1440p"],["1080","1080p"],["720","720p"],["480","480p"],["360","360p"]],"720","Resolution mode. Height in pixels; width follows the video's shape."),
  sel("ratio","Target shape (aspect mode)",[["16:9","16:9 — landscape"],["9:16","9:16 — vertical"],["1:1","1:1 — square"],["4:5","4:5 — portrait"],["4:3","4:3"]],"9:16"),
  sel("fit","How to fit (aspect mode)",[["crop","Crop the edges"],["pad","Pad with bars"],["stretch","Stretch (distorts)"]],"crop"),
  sel("padColor","Bar colour",[["black","Black"],["white","White"]],"black")
 ],
 build:function(c){
  var v=c.vals,vf,out;
  if(v.mode==="dimensions"){
    var w=even(clamp(num(v.width,1280),16,7680));
    vf=v.keep?"scale="+w+":-2:flags=lanczos":"scale="+w+":"+even(clamp(num(v.height,720),16,4320))+":flags=lanczos,setsar=1";
    out=c.base+"-"+w+"w.mp4";
  }else if(v.mode==="aspect"){
    var p=v.ratio.split(":"),rw=+p[0],rh=+p[1];
    var W=even(1080*rw/rh),H=1080;
    if(rw>rh){W=1920;H=even(1920*rh/rw);}
    if(v.fit==="crop")vf="crop=min(iw\\,ih*"+rw+"/"+rh+"):min(ih\\,iw*"+rh+"/"+rw+"),scale="+W+":"+H+":flags=lanczos,setsar=1";
    else if(v.fit==="pad")vf="scale="+W+":"+H+":force_original_aspect_ratio=decrease:flags=lanczos,pad="+W+":"+H+":(ow-iw)/2:(oh-ih)/2:color="+v.padColor+",setsar=1";
    else vf="scale="+W+":"+H+":flags=lanczos,setsar=1";
    out=c.base+"-"+rw+"x"+rh+".mp4";
  }else{
    vf="scale=-2:"+v.res+":flags=lanczos";
    out=c.base+"-"+v.res+"p.mp4";
  }
  return spec(["-i",c.inp,"-vf",vf].concat(x264(20),aac(),faststart("mp4"),[out]),out,
    "Re-encoded: MP4, H.264 CRF 20, AAC audio. Upscaling cannot add real detail — it only fits a required size.");
 }},

{id:"rotate-flip",name:"Rotate & Flip",cat:"edit",icon:"rotate",kind:"ffmpeg",label:"Rotate video",
 desc:"Fix sideways phone footage. Rotate 90° or 180°, or flip the picture horizontally or vertically.",
 keywords:"rotate flip sideways orientation 90 degrees mirror",
 controls:[seg("dir","Rotation",[["cw","90° clockwise"],["ccw","90° counter-clockwise"],["180","180°"],["hflip","Flip horizontal"],["vflip","Flip vertical"]],"cw"),
  seg("method","Method",[["bake","Bake into picture (works everywhere)"],["meta","Metadata only — lossless, seconds"]],"bake","Metadata rotation only sets a flag: most players respect it, some editors ignore it. Flips always need baking.")],
 build:function(c){
  if(c.vals.method==="meta"&&(c.vals.dir==="cw"||c.vals.dir==="ccw"||c.vals.dir==="180")){
   var rot={cw:90,ccw:270,"180":180}[c.vals.dir];
   var outM=c.base+"-rotated.mp4";
   return spec(["-i",c.inp,"-c","copy","-metadata:s:v","rotate="+rot].concat(faststart("mp4"),[outM]),outM,
    "Lossless metadata rotation ("+rot+"°) — streams copied untouched. Most players respect the flag; if yours does not, use Bake into picture.");
  }
  var f={cw:"transpose=1",ccw:"transpose=2","180":"transpose=1,transpose=1",hflip:"hflip",vflip:"vflip"}[c.vals.dir];
  var out=c.base+"-rotated.mp4";
  return spec(["-i",c.inp,"-vf",f].concat(x264(20),aac(),faststart("mp4"),[out]),out,"Re-encoded: MP4, H.264 CRF 20, AAC audio.");
 }},

{id:"speed-changer",name:"Speed Changer",cat:"edit",icon:"speed",kind:"ffmpeg",label:"Change speed",
 desc:"Speed a video up for a timelapse or slow it down for detail, from 0.25× to 4×, with or without pitch correction.",
 keywords:"speed fast slow motion timelapse 2x playback pitch",
 controls:[
  rng("factor","Speed",25,400,150,"%","100% is normal speed. 200% is twice as fast; 50% is half speed."),
  seg("audio","Audio",[["pitch","Keep pitch (natural voices)"],["shift","Shift pitch with speed"],["none","No audio"]],"pitch")
 ],
 build:function(c){
  var f=clamp(num(c.vals.factor,150)/100,0.25,4),out=c.base+"-speed-"+Math.round(f*100)+".mp4";
  if(c.vals.audio==="none")
    return spec(["-i",c.inp,"-vf","setpts=PTS/"+f,"-an"].concat(x264(20),faststart("mp4"),[out]),out,"Re-encoded video only, no audio track.");
  if(c.vals.audio==="shift"){
    var fcS="[0:v]setpts=PTS/"+f+"[v];[0:a]asetrate=44100*"+f+",aresample=44100[a]";
    return spec(["-i",c.inp,"-filter_complex",fcS,"-map","[v]","-map","[a]"].concat(x264(20),aac(),faststart("mp4"),[out]),out,
      "Re-encoded: MP4, H.264 CRF 20. Audio pitch shifts with the speed (chipmunk/slowed effect).");
  }
  var atempo=[],rem=f;
  while(rem>2){atempo.push("atempo=2");rem/=2;}
  while(rem<0.5){atempo.push("atempo=0.5");rem/=0.5;}
  atempo.push("atempo="+rem.toFixed(4));
  var fc="[0:v]setpts=PTS/"+f+"[v];[0:a]"+atempo.join(",")+"[a]";
  return spec(["-i",c.inp,"-filter_complex",fc,"-map","[v]","-map","[a]"].concat(x264(20),aac(),faststart("mp4"),[out]),out,
    "Re-encoded: MP4, H.264 CRF 20, AAC audio with pitch preserved.");
 }},

{id:"reverse-video",name:"Reverse Video",cat:"edit",icon:"reverse",kind:"ffmpeg",label:"Reverse video",
 desc:"Play a clip backwards — video and audio reversed together. Short clips only: every frame is held in memory while reversing.",
 keywords:"reverse backwards rewind boomerang",
 controls:[chkC("keepAudio","Reverse the audio too",true)],
 build:function(c){
  if(c.meta.duration&&c.meta.duration>90)
    throw new Error("This video is "+fmtTime(c.meta.duration)+" long. Reversing holds every frame in memory and will likely crash the tab over ~90 seconds. Trim it to a short clip first (Trim / Cut / Split), then reverse that.");
  var out=c.base+"-reversed.mp4";
  if(c.vals.keepAudio)
    return spec(["-i",c.inp,"-vf","reverse","-af","areverse"].concat(x264(20),aac(),faststart("mp4"),[out]),out,"Re-encoded: MP4, H.264 CRF 20, reversed AAC audio.");
  return spec(["-i",c.inp,"-vf","reverse","-an"].concat(x264(20),faststart("mp4"),[out]),out,"Re-encoded video only, no audio track.");
 }},

{id:"adjust-colors",name:"Adjust Colors & Filters",seoTitle:"Adjust Colors",cat:"edit",icon:"sun",kind:"ffmpeg",label:"Apply adjustments",liveColor:true,
 desc:"Brightness, contrast and saturation with a live preview, plus one-click looks: black & white, sepia, vintage, vivid, warm, cool, invert, blur, sharpen.",
 keywords:"brightness contrast saturation filter color vintage sepia grayscale",
 controls:[
  rng("bright","Brightness",-60,60,0,"","0 leaves the video unchanged. Dark clips usually need +10 to +30."),
  rng("contrast","Contrast",40,200,100,"%","100% is unchanged."),
  rng("sat","Saturation",0,300,100,"%","100% is unchanged. 0% is black and white."),
  sel("filter","Filter look",[["none","None — sliders only"],["grayscale","Black & white"],["sepia","Sepia"],["vintage","Vintage"],["vivid","Vivid"],["warm","Warm"],["cool","Cool"],["invert","Invert colours"],["blur","Blur"],["sharpen","Sharpen"]],"vivid")
 ],
 build:function(c){
  var v=c.vals,parts=[];
  var b=(num(v.bright,0)/100).toFixed(2),ct=(num(v.contrast,100)/100).toFixed(2),s=(num(v.sat,100)/100).toFixed(2);
  if(b!=="0.00"||ct!=="1.00"||s!=="1.00")parts.push("eq=brightness="+b+":contrast="+ct+":saturation="+s);
  var f={grayscale:"hue=s=0",sepia:"colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
    vintage:"curves=vintage,eq=saturation=0.75:contrast=1.08",vivid:"eq=saturation=1.6:contrast=1.12",
    warm:"colorbalance=rs=0.18:gs=0.04:bs=-0.18",cool:"colorbalance=rs=-0.14:bs=0.2",
    invert:"negate",blur:"boxblur=8:2",sharpen:"unsharp=5:5:1.4:5:5:0"}[v.filter];
  if(f)parts.push(f);
  if(!parts.length)throw new Error("Move a slider or pick a filter first — right now the output would be identical to the input.");
  var out=c.base+"-adjusted.mp4";
  return spec(["-i",c.inp,"-vf",parts.join(",")].concat(x264(20),aac(),faststart("mp4"),[out]),out,
    "Re-encoded: MP4, H.264 CRF 20, AAC audio. The live preview is an approximation; the export uses FFmpeg colour filters.");
 }},

{id:"blur-region",name:"Blur Region (manual)",cat:"edit",icon:"eyeoff",kind:"ffmpeg",label:"Blur region",method:"Manual region blur, computed in your browser with FFmpeg crop + boxblur + overlay. You choose the rectangle; nothing is auto-detected.",
 desc:"Blur a fixed rectangle of the frame — a license plate, a screen, a face that stays in one place. Set the region with the sliders and preview position.",
 keywords:"blur region censor pixelate plate face manual hide",
 controls:[
  numC("x","Region left (%)",35),numC("y","Region top (%)",35),
  numC("w","Region width (%)",30),numC("h","Region height (%)",30),
  rng("strength","Blur strength",2,40,16,"","Higher is blurrier. 14–24 hides text and faces well.")
 ],
 build:function(c){
  var v=c.vals;
  if(!c.meta.width)throw new Error("Could not read the video size yet. Wait for the preview to load, then try again.");
  var W=c.meta.width,H=c.meta.height;
  var bw=even(clamp(num(v.w,30),2,100)/100*W),bh=even(clamp(num(v.h,30),2,100)/100*H);
  var bx=clamp(Math.round(num(v.x,35)/100*W),0,Math.max(0,W-bw));
  var by=clamp(Math.round(num(v.y,35)/100*H),0,Math.max(0,H-bh));
  var strength=Math.round(num(v.strength,16));
  var fc="[0:v]split[base][tmp];[tmp]crop="+bw+":"+bh+":"+bx+":"+by+",boxblur="+strength+":2[blurred];[base][blurred]overlay="+bx+":"+by+"[v]";
  var out=c.base+"-blurred.mp4";
  return spec(["-i",c.inp,"-filter_complex",fc,"-map","[v]","-map","0:a?"].concat(x264(20),aac(),faststart("mp4"),[out]),out,
    "Re-encoded: MP4, H.264 CRF 20, AAC audio. The blur rectangle is fixed — if the subject moves out of it, it becomes visible again.");
 }},

{id:"silence-remover",name:"Silence Remover",cat:"edit",icon:"trim",kind:"custom",handler:"silenceRemover",label:"Remove silences",
 method:"Runs in your browser: FFmpeg detects silent stretches (silencedetect), then those sections are cut from picture and sound together so lip-sync stays intact.",
 desc:"Automatically cut silent pauses out of a talking video. Dead air is detected and removed from picture and sound together.",
 keywords:"silence remove pauses dead air jump cut talking",
 controls:[
  rng("threshold","Silence threshold",-60,-20,-40," dB","Audio quieter than this counts as silence. −40 dB suits most speech; use −30 dB in a noisy room."),
  numC("minDur","Shortest pause to remove (seconds)",0.6,"Shorter pauses are kept, so speech still breathes."),
  numC("pad","Keep this much pause at each cut (seconds)",0.15)
 ]},

{id:"scene-detector",name:"Scene Detector",cat:"edit",icon:"layers",kind:"custom",handler:"sceneDetector",label:"Detect scenes",
 method:"Runs in your browser using FFmpeg scene-change detection (frame-difference analysis). No upload, no AI model.",
 desc:"Find every scene change in a video and extract a frame from each scene, with timestamps — handy for storyboards and chapter markers.",
 keywords:"scene detect cuts shots storyboard chapters",
 controls:[rng("sensitivity","Sensitivity",10,90,40,"%","Higher finds more cuts, including subtle ones. 30–50% suits most edited video.")]},

/* ===== CONVERT ===== */
{id:"video-converter",name:"Video Converter",cat:"convert",icon:"convert",pop:true,hot:true,kind:"ffmpeg",label:"Convert video",formatGrid:true,
 desc:"Convert between MP4, MOV, WebM, AVI, MKV and GIF. Pick the format you need; the file is re-encoded in your browser with the settings shown.",
 keywords:"convert format mp4 mov webm mkv avi gif change",
 controls:[
  {k:"format",label:"Convert to",type:"formatgrid",val:"mp4",opts:[["mp4","MP4","H.264 · plays everywhere"],["mov","MOV","H.264 · QuickTime / editors"],["webm","WebM","VP8 · websites"],["avi","AVI","MPEG-4 · legacy players"],["mkv","MKV","H.264 · flexible"],["gif","GIF","Animated image · first 15s max"]]},
  sel("quality","Quality",[["high","High"],["balanced","Balanced"],["small","Smaller file"]],"balanced","Re-encode quality. High = CRF 17, Balanced = CRF 19, Smaller file = CRF 23 (H.264 formats)."),
  seg("method","Method",[["reencode","Re-encode (recommended)"],["copy","Instant remux (keeps original codecs)"]],"reencode","Re-encode converts the video itself — MP4/MOV/MKV become H.264 + AAC, which plays everywhere (an HEVC iPhone MOV becomes a normal H.264 MP4). Instant remux only changes the container in seconds and keeps the original codecs exactly, so an HEVC file stays HEVC and may still not play on some devices. Text subtitles are carried into MP4/MOV/MKV either way; the result note states what happened to them.")
 ],
 build:function(c){
  var ext=c.vals.format,meta=c.meta||{};
  if(c.vals.method==="copy"&&(ext==="mp4"||ext==="mov"||ext==="mkv")){
   var out=c.base+"."+ext;
   var args=["-i",c.inp,"-map","0:v:0","-map","0:a?","-map","0:s?","-c","copy"];
   /* Text subtitles cannot be stream-copied into MP4/MOV (subrip has no
      MP4 tag); convert just the subtitle stream to mov_text and keep
      video/audio untouched. MKV copies subtitles as they are. */
   if(meta.hasSubtitles&&(ext==="mp4"||ext==="mov"))args=args.concat(["-c:s","mov_text"]);
   args=args.concat(faststart(ext),[out]);
   var subNote=meta.hasSubtitles
     ?" Subtitle track carried over"+(ext==="mkv"?" unchanged.":" as mov_text (selectable captions).")
     :"";
   var built={args:args,out:out,mime:mimeFor(out),
    explain:"Instant remux — only the container changed to "+ext.toUpperCase()+"; video"+(meta.vcodec?" ("+meta.vcodec+")":"")+" and audio"+(meta.acodec?" ("+meta.acodec+")":"")+" codecs are the originals, quality unchanged."+subNote+" If a player still refuses it, use Re-encode instead."};
   built.retry=function(){
    var r=convertSpec(c,ext,c.vals.quality,{dropSubs:true});
    r.explain+=" (Instant remux was not possible for this file, so it was re-encoded instead.)";
    return r;
   };
   return built;
  }
  return convertSpec(c,ext,c.vals.quality);
 }},

{id:"video-to-gif",name:"Video to GIF",cat:"convert",icon:"gif",pop:true,kind:"ffmpeg",label:"Create GIF",
 desc:"Turn the best few seconds of a video into a looping GIF with a proper colour palette, so it stays smooth and as small as GIF allows.",
 keywords:"gif convert animated loop meme",
 controls:[
  numC("start","Start time (seconds)",0),
  numC("duration","GIF length (seconds)",4,"GIFs grow fast — 3–6 seconds is the sweet spot."),
  sel("width","Width",[["320","320 px"],["480","480 px (recommended)"],["640","640 px"],["orig","Original width"]],"480"),
  sel("fps","Frame rate",[["10","10 fps (smallest)"],["12","12 fps"],["15","15 fps (smoother)"],["20","20 fps"]],"12")
 ],
 build:function(c){
  var v=c.vals,scale=v.width==="orig"?"scale=trunc(iw/2)*2:-2":"scale="+v.width+":-1";
  var fc="fps="+v.fps+","+scale+":flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=sierra2_4a";
  var out=c.base+".gif";
  return spec(["-ss",String(Math.max(0,num(v.start,0))),"-t",String(Math.max(0.5,num(v.duration,4))),"-i",c.inp,"-filter_complex",fc,out],out,
    "GIF with a custom 256-colour palette built from your clip. No audio — GIF has no sound track.");
 }},

{id:"gif-to-video",name:"GIF to Video",cat:"convert",icon:"gif",kind:"ffmpeg",label:"Convert to video",accept:"image/gif,.gif",acceptLabel:"animated GIF",
 desc:"Convert an animated GIF into an MP4 or WebM video — a fraction of the size, and it plays nicely on every platform.",
 keywords:"gif mp4 webm convert video",
 controls:[seg("format","Output format",[["mp4","MP4"],["webm","WebM"]],"mp4")],
 build:function(c){
  var ext=c.vals.format,out=c.base+"."+ext;
  var vf="scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30";
  if(ext==="webm")return spec(["-i",c.inp,"-vf",vf,"-c:v","libvpx","-b:v","0","-crf","16","-deadline","good","-cpu-used","2","-an",out],out,"WebM, VP8 video, no audio track.");
  return spec(["-i",c.inp,"-vf",vf].concat(x264(20),["-an"],faststart("mp4"),[out]),out,"MP4, H.264 CRF 20, no audio track.");
 }},

/* ===== AUDIO ===== */
{id:"video-to-audio",name:"Video to MP3 / WAV / Extract Audio",seoTitle:"Video to MP3 / WAV",cat:"audio",icon:"audio",pop:true,hot:true,kind:"ffmpeg",label:"Extract audio",
 desc:"Pull the sound track out of any video as MP3, WAV, AAC, M4A, OGG or FLAC — a lecture, a song, a voice note, ready to play anywhere.",
 keywords:"mp3 wav aac extract audio music song convert sound",
 controls:[
  seg("format","Audio format",[["mp3","MP3"],["wav","WAV"],["aac","AAC"],["m4a","M4A"],["ogg","OGG"],["flac","FLAC"],["copy","Original codec (lossless)"]],"mp3"),
  sel("quality","Quality",[["high","High"],["balanced","Balanced"],["small","Smaller file"]],"balanced","Ignored for WAV and FLAC, which are lossless."),
  numC("start","Start time (seconds)",0,"Leave start and end at 0 to extract the whole track."),
  numC("end","End time (seconds)",0)
 ],
 build:function(c){
  if(c.vals.format==="copy"){
   var out=c.base+"-audio.m4a";
   var built={args:["-i",c.inp,"-vn","-c:a","copy"].concat(faststart("m4a"),[out]),out:out,mime:"audio/mp4",
    explain:"Original audio stream copied untouched — lossless, finishes in seconds."};
   built.retry=function(){return audioSpec(c,"mp3","high");};
   return built;
  }
  return audioSpec(c,c.vals.format,c.vals.quality);
 }},

{id:"mute-video",name:"Mute / Remove Audio",cat:"audio",icon:"mute",kind:"ffmpeg",label:"Mute video",
 desc:"Silence a video two ways: keep a silent audio track (platforms that require audio still accept it) or remove the track completely.",
 keywords:"mute remove audio silence strip sound",
 controls:[seg("mode","Mode",[["mute","Mute — keep silent track"],["remove","Remove track entirely"]],"mute")],
 build:function(c){
  if(c.vals.mode==="remove"){
    var outR=c.base+"-no-audio.mp4";
    return {args:["-i",c.inp,"-c:v","copy","-an"].concat(faststart("mp4"),[outR]),out:outR,mime:"video/mp4",
      explain:"Video stream copied without re-encoding; audio track removed. Fast and lossless.",
      retry:function(){return spec(["-i",c.inp,"-an"].concat(x264(20),faststart("mp4"),[outR]),outR,"Re-encoded: MP4, H.264 CRF 20, no audio track.");}};
  }
  var out=c.base+"-muted.mp4";
  return spec(["-i",c.inp,"-f","lavfi","-i","anullsrc=channel_layout=stereo:sample_rate=44100","-map","0:v","-map","1:a","-c:v","copy"].concat(aac(64),["-shortest"],faststart("mp4"),[out]),out,
    "Video stream copied without re-encoding; audio replaced with silence (AAC).");
 }},

{id:"add-audio",name:"Add Audio to Video",cat:"audio",icon:"audio",kind:"custom",handler:"addAudio",label:"Add audio",
 second:{label:"Audio file to add",accept:AUDIO_ACCEPT},
 desc:"Add background music or a voiceover to a video. Mix it under the original sound or use it on its own, at the volume you set.",
 keywords:"add music background song voiceover soundtrack",
 controls:[
  seg("mode","Mixing",[["mix","Mix with original audio"],["only","New audio only"]],"mix","If your video has no sound track, Mix falls back to the new audio only."),
  rng("vol","Added audio volume",0,200,70,"%"),
  chkC("shortest","End video when the audio ends",false)
 ]},

{id:"replace-audio",name:"Replace Audio",cat:"audio",icon:"convert",kind:"ffmpeg",label:"Replace audio",
 second:{label:"Replacement audio file",accept:AUDIO_ACCEPT},
 desc:"Swap a video's sound track for a new recording — re-dub a clip, fix bad audio, or lay a finished mix over picture.",
 keywords:"replace swap dub audio track",
 controls:[
  chkC("shortest","Trim to the shorter of video / audio",true),
  rng("vol","New audio volume",0,200,100,"%")
 ],
 build:function(c){
  var out=c.base+"-new-audio.mp4";
  var args=["-i",c.inp,"-i",c.secondName,"-map","0:v","-map","1:a","-c:v","copy","-af","volume="+(num(c.vals.vol,100)/100).toFixed(2)].concat(aac());
  if(c.vals.shortest)args.push("-shortest");
  return spec(args.concat(faststart("mp4"),[out]),out,"Video stream copied without re-encoding; audio replaced (AAC 160 kbps).");
 }},

{id:"volume-changer",name:"Volume Changer & Booster",seoTitle:"Volume Changer",cat:"audio",icon:"volume",kind:"ffmpeg",label:"Change volume",
 desc:"Make a quiet video louder or turn a loud one down. Boosts up to +20 dB use a limiter so peaks do not clip and distort.",
 keywords:"volume louder quieter amplify boost gain db",
 controls:[
  rng("vol","Volume",0,300,150,"%","100% is the original. Above ~200% the limiter matters."),
  chkC("limiter","Prevent distortion (limiter)",true),
  sel("output","Output",[["video","Video with new volume"],["audio","Audio only (MP3)"]],"video")
 ],
 build:function(c){
  var v=(num(c.vals.vol,150)/100).toFixed(2);
  var af="volume="+v+(c.vals.limiter?",alimiter=limit=0.95":"");
  if(c.vals.output==="audio"){
    var outA=c.base+"-volume.mp3";
    return spec(["-i",c.inp,"-vn","-af",af,"-c:a","libmp3lame","-b:a","192k",outA],outA,"MP3 audio only, 192 kbps.");
  }
  var out=c.base+"-volume.mp4";
  return spec(["-i",c.inp,"-c:v","copy","-af",af].concat(aac(),faststart("mp4"),[out]),out,
    "Video stream copied without re-encoding; audio volume set to "+c.vals.vol+"% (AAC).");
 }},

{id:"audio-fade",name:"Audio Fade In / Out",cat:"audio",icon:"wave",kind:"ffmpeg",label:"Apply fades",
 desc:"Fade the sound in at the start and out at the end of a video — and fade the picture too, if you like.",
 keywords:"fade in out audio smooth ending",
 controls:[
  numC("fadeIn","Audio fade-in (seconds)",1),
  numC("fadeOut","Audio fade-out (seconds)",2),
  chkC("videoFade","Also fade the picture",false)
 ],
 build:function(c){
  var fi=Math.max(0,num(c.vals.fadeIn,0)),fo=Math.max(0,num(c.vals.fadeOut,0)),dur=c.meta.duration||0;
  if(fo>0&&!dur)throw new Error("Could not read the video duration, which the fade-out needs. Wait for the preview to load and try again.");
  var af=[];
  if(fi>0)af.push("afade=t=in:st=0:d="+fi);
  if(fo>0)af.push("afade=t=out:st="+Math.max(0,dur-fo).toFixed(2)+":d="+fo);
  if(!af.length&&!c.vals.videoFade)throw new Error("Set a fade-in or fade-out longer than 0 seconds.");
  var out=c.base+"-fade.mp4",args=["-i",c.inp];
  if(c.vals.videoFade){
    var vf=[];
    if(fi>0)vf.push("fade=t=in:st=0:d="+fi);
    if(fo>0)vf.push("fade=t=out:st="+Math.max(0,dur-fo).toFixed(2)+":d="+fo);
    args=args.concat(["-vf",vf.join(",")]).concat(x264(20));
  }else args=args.concat(["-c:v","copy"]);
  if(af.length)args=args.concat(["-af",af.join(",")]);
  return spec(args.concat(aac(),faststart("mp4"),[out]),out,
    c.vals.videoFade?"Re-encoded: MP4, H.264 CRF 20, AAC audio with fades.":"Video stream copied; audio fades applied (AAC).");
 }},

{id:"audio-sync",name:"Audio Sync (offset)",cat:"audio",icon:"clock",kind:"ffmpeg",label:"Sync audio",
 desc:"Fix lip-sync drift: shift the audio earlier or later by an exact number of milliseconds until speech matches the picture.",
 keywords:"sync delay offset lip sync drift milliseconds",
 controls:[numC("delay","Shift audio by (milliseconds)",300,"Positive = audio plays later. Negative = earlier. Typical fixes are 100–500 ms.")],
 build:function(c){
  var ms=Math.round(num(c.vals.delay,0)),out=c.base+"-synced.mp4";
  if(ms===0)throw new Error("Enter a shift other than 0 ms — for example 300 if the sound arrives before the lips move.");
  if(ms>0)return spec(["-i",c.inp,"-c:v","copy","-af","adelay="+ms+"|"+ms].concat(aac(),faststart("mp4"),[out]),out,
    "Video stream copied; audio delayed by "+ms+" ms (AAC).");
  return spec(["-i",c.inp,"-c:v","copy","-af","atrim=start="+(-ms/1000)+",asetpts=PTS-STARTPTS"].concat(aac(),["-shortest"],faststart("mp4"),[out]),out,
    "Video stream copied; audio moved "+Math.abs(ms)+" ms earlier (AAC). The first "+Math.abs(ms)+" ms of audio is trimmed.");
 }},

{id:"noise-reducer",name:"Noise Reducer",cat:"audio",icon:"wave",kind:"ffmpeg",label:"Reduce noise",
 method:"Runs in your browser with FFmpeg's FFT-based spectral denoiser (afftdn) — the same family of noise reduction used in audio editors.",
 desc:"Reduce hiss, hum and background noise in a video's audio with spectral noise reduction.",
 keywords:"noise reduce denoise hiss hum background clean audio",
 controls:[
  rng("amount","Noise reduction",1,30,12," dB","8–16 dB suits most recordings; too much can make voices sound watery."),
  chkC("hum","Also cut low rumble (80 Hz high-pass)",true),
  sel("output","Output",[["video","Video with cleaned audio"],["audio","Audio only (MP3)"]],"video")
 ],
 build:function(c){
  var af=(c.vals.hum?"highpass=f=80,":"")+"afftdn=nr="+num(c.vals.amount,12)+":nf=-25";
  if(c.vals.output==="audio"){
    var outA=c.base+"-cleaned.mp3";
    return spec(["-i",c.inp,"-vn","-af",af,"-c:a","libmp3lame","-b:a","192k",outA],outA,"MP3 audio only, 192 kbps, spectrally denoised.");
  }
  var out=c.base+"-cleaned.mp4";
  return spec(["-i",c.inp,"-c:v","copy","-af",af].concat(aac(),faststart("mp4"),[out]),out,
    "Video stream copied without re-encoding; audio denoised (AAC).");
 }},

/* ===== SUBTITLES & TEXT ===== */
{id:"add-subtitles",name:"Add Subtitles (burn-in)",cat:"subtitles",icon:"caption",kind:"custom",handler:"burnSubs",label:"Burn subtitles",
 second:{label:"Subtitle file (.srt or .vtt)",accept:".srt,.vtt,text/vtt,application/x-subrip"},
 desc:"Burn an SRT or VTT subtitle file into the picture so captions show on every platform, even with sound off.",
 keywords:"subtitles captions burn srt vtt hardcode",
 controls:[
  sel("size","Caption size",[["small","Small"],["medium","Medium"],["large","Large"]],"medium"),
  sel("pos","Position",[["bottom","Bottom"],["top","Top"]],"bottom"),
  chkC("box","Dark background behind text",true)
 ]},

{id:"add-text",name:"Add Text to Video",cat:"subtitles",icon:"text",kind:"custom",handler:"addText",label:"Add text",
 desc:"Put a title, name or caption on your video — position, size and colour, for the whole clip or a timed window.",
 keywords:"text title caption overlay words label",
 controls:[
  txtC("text","Text to add","Your title here"),
  sel("pos","Position",[["bottom","Bottom center"],["top","Top center"],["center","Center"],["bottom-left","Bottom left"],["bottom-right","Bottom right"]],"bottom"),
  sel("size","Text size",[["small","Small"],["medium","Medium"],["large","Large"],["xl","Extra large"]],"large"),
  colC("color","Text colour","#ffffff"),
  chkC("box","Dark background behind text",false),
  numC("start","Show from (seconds)",0,"Leave both at 0 to show the text for the whole video."),
  numC("end","Show until (seconds)",0)
 ]},

{id:"add-watermark",name:"Add Watermark",cat:"subtitles",icon:"stamp",kind:"custom",handler:"watermark",label:"Add watermark",
 second:{label:"Watermark image (for image mode)",accept:IMAGE_ACCEPT,optional:true},
 desc:"Overlay your logo image or a text watermark in any corner, at the size and transparency you choose.",
 keywords:"watermark logo overlay brand protect text",
 controls:[
  seg("mode","Watermark type",[["image","Image / logo"],["text","Text"]],"image","Image mode uses the second file below. Text mode needs no second file."),
  txtC("text","Watermark text","© YourBrand"),
  sel("pos","Position",[["bottom-right","Bottom right"],["bottom-left","Bottom left"],["top-right","Top right"],["top-left","Top left"],["center","Center"]],"bottom-right"),
  rng("scale","Size",5,60,18,"% of video width (image)"),
  rng("opacity","Opacity",10,100,85,"%"),
  numC("margin","Margin from edge (px)",20)
 ]},

{id:"srt-to-vtt",name:"SRT to VTT Converter",cat:"subtitles",icon:"convert",kind:"custom",handler:"srtVtt",accept:".srt,.vtt,text/vtt,application/x-subrip",acceptLabel:"SRT or VTT subtitle file",
 desc:"Convert subtitle files between SRT and WebVTT for HTML5 players, YouTube and editing software. Paste text or drop a file.",
 keywords:"srt vtt webvtt convert subtitles",
 controls:[seg("dir","Convert",[["srt2vtt","SRT → VTT"],["vtt2srt","VTT → SRT"]],"srt2vtt")]},

{id:"subtitle-extractor",name:"Subtitle Extractor",cat:"subtitles",icon:"download",kind:"ffmpeg",label:"Extract subtitles",
 desc:"Extract an embedded subtitle track from an MKV or MP4 file as an editable SRT or VTT. Works when the video contains a subtitle stream.",
 keywords:"extract subtitles srt mkv embedded track",
 controls:[
  numC("track","Subtitle track number",1,"1 is the first subtitle track. Try 2 or 3 for other languages."),
  sel("format","Save as",[["srt","SRT"],["vtt","VTT"]],"srt")
 ],
 build:function(c){
  var idx=Math.max(1,Math.round(num(c.vals.track,1)))-1,ext=c.vals.format,out=c.base+"-subtitles."+ext;
  return {args:["-i",c.inp,"-map","0:s:"+idx,"-c:s",ext==="vtt"?"webvtt":"srt",out],out:out,mime:mimeFor(out),
    explain:"Subtitle stream "+(idx+1)+" extracted as "+ext.toUpperCase()+". Video and audio are not touched.",
    failMessage:"No subtitle track #"+(idx+1)+" was found in this file. Many MP4s have captions burned into the picture instead of a separate track — those cannot be extracted as text. Try another track number, or an MKV that lists subtitle tracks."};
 }},

{id:"subtitle-editor",name:"Subtitle Editor",cat:"subtitles",icon:"doc",kind:"custom",handler:"subEditor",accept:".srt,.vtt,text/vtt,application/x-subrip",acceptLabel:"SRT or VTT subtitle file",
 desc:"Edit subtitle timing and text line by line, shift everything earlier or later, then download a clean SRT or VTT.",
 keywords:"edit subtitles srt timing shift fix",
 controls:[]},

/* ===== THUMBNAILS & GIF ===== */
{id:"extract-frames",name:"Extract Frames",cat:"thumbs",icon:"layers",kind:"custom",handler:"extractFrames",label:"Extract frames",
 desc:"Extract still frames from a video at a set interval and download them all as a ZIP of JPG or PNG images.",
 keywords:"extract frames stills images sequence",
 controls:[
  numC("every","One frame every (seconds)",2,"A 60-second video at 2 seconds gives 30 frames. Capped at 100 frames per run."),
  sel("format","Image format",[["jpg","JPG"],["png","PNG"]],"jpg"),
  sel("width","Frame width",[["orig","Original"],["1280","1280 px"],["640","640 px"]],"orig")
 ]},

{id:"video-to-jpg",name:"Video to JPG",cat:"thumbs",icon:"image",kind:"ffmpeg",label:"Save JPG frame",
 desc:"Save one frame of a video as a JPG image — a poster frame, a cover, or a still for a post.",
 keywords:"jpg image frame still snapshot",
 controls:[numC("time","Frame time (seconds)",1),rng("quality","JPG quality",40,100,90,"%")],
 build:function(c){
  var q=clamp(Math.round(31-(num(c.vals.quality,90)-40)/60*29),2,31),out=c.base+"-frame.jpg";
  return spec(["-ss",String(Math.max(0,num(c.vals.time,0))),"-i",c.inp,"-frames:v","1","-update","1","-q:v",String(q),out],out,"Single JPG frame at full source resolution.");
 }},

{id:"video-to-png",name:"Video to PNG",cat:"thumbs",icon:"image",kind:"ffmpeg",label:"Save PNG frame",
 desc:"Save one frame of a video as a lossless PNG — best when you will edit or print the still.",
 keywords:"png image frame still lossless",
 controls:[numC("time","Frame time (seconds)",1)],
 build:function(c){
  var out=c.base+"-frame.png";
  return spec(["-ss",String(Math.max(0,num(c.vals.time,0))),"-i",c.inp,"-frames:v","1","-update","1",out],out,"Single lossless PNG frame at full source resolution.");
 }},

{id:"thumbnail-maker",name:"Screenshot / Thumbnail Maker",seoTitle:"Thumbnail Maker",cat:"thumbs",icon:"camera",kind:"custom",handler:"thumbMaker",label:"Make thumbnail",
 desc:"Pick the best frame, add a bold title, and download a 1280×720 thumbnail for YouTube — or capture plain screenshots frame by frame.",
 keywords:"thumbnail youtube cover title frame screenshot capture",
 controls:[
  numC("time","Frame time (seconds)",1,"Scrub the preview to a strong frame, then use “Use current frame”."),
  txtC("title","Thumbnail title","Watch this!"),
  sel("style","Title style",[["bar","Bold text on dark bar"],["outline","Bold outlined text"],["none","No text — frame only"]],"bar"),
  colC("color","Title colour","#ffffff"),
  sel("format","Download as",[["jpg","JPG"],["png","PNG"]],"jpg")
 ]},

{id:"gif-maker",name:"GIF Maker from Images",cat:"thumbs",icon:"gif",kind:"custom",handler:"gifFromImages",multiple:true,label:"Create GIF",
 accept:IMAGE_ACCEPT,acceptLabel:"images (JPG, PNG, WebP)",
 desc:"Turn a set of images into an animated GIF slideshow with even timing and a proper colour palette.",
 keywords:"gif maker images slideshow animate photos",
 controls:[
  numC("per","Seconds per image",0.5,"0.5s per image is a lively slideshow; 0.1s feels like animation."),
  sel("width","GIF width",[["320","320 px"],["480","480 px"],["640","640 px"],["orig","Original"]],"480"),
  chkC("loop","Loop forever",true)
 ]},

{id:"youtube-thumbnail",name:"YouTube Thumbnail Extractor",seoTitle:"YouTube Thumbnail",cat:"thumbs",icon:"image",kind:"custom",handler:"ytThumb",noFile:true,
 desc:"Paste a YouTube video link to view and download its public thumbnail images in every available size, including full HD when it exists. Thumbnails only — this site does not download videos.",
 keywords:"youtube thumbnail download hd cover image",
 controls:[txtC("url","YouTube video URL or ID","","A watch, youtu.be, Shorts or embed link — or the 11-character video ID.")]}
];

/* SEO landing pages: same working tool, unique content + preset */
var LANDINGS=[
 {slug:"mp4-to-mov",tool:"video-converter",name:"MP4 to MOV Converter",preset:{format:"mov",method:"reencode"},
  intro:"Convert MP4 video to MOV for Final Cut Pro, Premiere Pro and other editors that prefer QuickTime files. The conversion runs in your browser — the file is never uploaded.",
  note:"MOV here is re-encoded to H.264 video and AAC audio by default, the combination editors open without complaint. If your editor asked for ProRes specifically, this tool does not produce ProRes — the file will still open, but it is not an intermediate codec."},
 {slug:"mov-to-mp4",tool:"video-converter",name:"MOV to MP4 Converter",preset:{format:"mp4",method:"reencode"},
  intro:"Convert iPhone and camera MOV files to MP4 so they play everywhere, upload without errors and take up less space. Processed locally in your browser.",
  note:"iPhone MOV files are often HEVC (H.265). This tool decodes them and re-encodes to H.264 MP4, which every browser, TV and upload form accepts. Expect the MP4 to be a similar size at Balanced quality."},
 {slug:"video-to-webm",tool:"video-converter",name:"Video to WebM Converter",preset:{format:"webm",method:"reencode"},
  intro:"Convert video to WebM for fast-loading websites and HTML5 players. VP8 video with Vorbis audio, encoded entirely in your browser.",
  note:"WebM usually lands smaller than MP4 at the same visual quality, which is why it suits web embeds. Safari support arrived later than Chrome/Firefox — keep an MP4 fallback for older Apple devices."},
 {slug:"mkv-to-mp4",tool:"video-converter",name:"MKV to MP4 Converter",preset:{format:"mp4",method:"reencode"},
  intro:"Convert MKV files to MP4 for phones, TVs, editors and upload forms that refuse Matroska. Runs in your browser; nothing is uploaded.",
  note:"The first video and audio tracks are re-encoded to H.264 + AAC. Embedded text subtitles are carried over as selectable mov_text captions; picture-based subtitles (PGS) cannot go into MP4 and are dropped — the result note says which happened. Extra audio languages are not carried over."},
 {slug:"avi-to-mp4",tool:"video-converter",name:"AVI to MP4 Converter",preset:{format:"mp4",method:"reencode"},
  intro:"Convert old AVI recordings to modern MP4 that plays on phones, browsers and current TVs. The whole conversion happens on your device.",
  note:"AVI is a container from another era; the video inside is re-encoded to H.264. Very old codecs (some DivX/Xvid variants) occasionally fail to decode — if that happens, the error message will say so plainly."},
 {slug:"video-to-mp3",tool:"video-to-audio",name:"Video to MP3 Converter",preset:{format:"mp3"},
  intro:"Extract the audio from any video as an MP3 — lectures, songs, voice notes and podcast clips, ready to play anywhere. No upload, no sign-up.",
  note:"192 kbps (Balanced) is transparent for most speech and music. Use High (320 kbps) for music you will keep, and the start/end fields to grab just one section."},
 {slug:"video-to-wav",tool:"video-to-audio",name:"Video to WAV Converter",preset:{format:"wav"},
  intro:"Extract uncompressed WAV audio from a video for editing, transcription and studio work. Processed locally in your browser.",
  note:"WAV here is 48 kHz 16-bit PCM — the video-production standard. Files are large (about 11 MB per minute of stereo) because nothing is compressed."},
 {slug:"extract-audio",tool:"video-to-audio",name:"Extract Audio from Video",preset:{format:"mp3"},
  intro:"Pull the full sound track out of a video in the format you need: MP3, WAV, AAC, M4A, OGG or FLAC. Everything runs on your device.",
  note:"Extraction re-encodes audio into the format you pick; it cannot recover quality the original recording never had. FLAC and WAV are lossless copies of the decoded track."}
];
var COMING_SOON=[
 {name:"Auto Captions",desc:"Speech-to-text captions generated from the audio track, English first. Needs a small Whisper model running in-browser — being evaluated for speed on phones before it ships.",alts:["add-subtitles","subtitle-editor"]},
 {name:"AI Video Upscaler",desc:"Upscale to 1080p/4K with AI-generated detail. Needs a GPU super-resolution model on a server.",alts:["resize-video"]},
 {name:"AI Video Enhancer",desc:"Restore old or compressed footage: denoise, deblock, recover detail. Needs a GPU restoration model.",alts:["adjust-colors","noise-reducer"]},
 {name:"AI Background Remover",desc:"Remove the background without a green screen, with transparency. Needs a video matting model.",alts:["crop-video"]},
 {name:"AI Background Changer",desc:"Replace the background with a new scene, tracked to the subject. Needs a video matting model.",alts:["crop-video","resize-video"]},
 {name:"AI Video Translator",desc:"Dub and subtitle a video in another language. Needs speech recognition, translation and text-to-speech services.",alts:["add-subtitles","subtitle-editor"]},
 {name:"AI Video Summarizer",desc:"Summary, key points and chapters from a long video. Needs transcription plus a language model.",alts:["scene-detector","video-to-audio"]},
 {name:"Automatic Face Blur",desc:"Detect and track faces and blur them for privacy. Needs a face-tracking model. The manual Blur Region tool works today for fixed areas.",alts:["blur-region"]},
 {name:"Automatic Object Blur",desc:"Track and blur plates, screens or logos automatically. Needs an object-tracking model.",alts:["blur-region"]},
 {name:"AI Subtitle Translator",desc:"Translate an SRT/VTT file while keeping timestamps. Needs a translation API.",alts:["subtitle-editor","srt-to-vtt"]},
 {name:"AI Video Transcription",desc:"Speech to a written transcript. Needs a speech-recognition model.",alts:["video-to-audio"]}
];

function convertSpec(c,ext,quality,opts){
 opts=opts||{};
 var crf={high:17,balanced:19,small:23}[quality]||19;
 var meta=c.meta||{},out=c.base+"."+ext;
 var hasSubs=!!meta.hasSubtitles&&!opts.dropSubs;
 var subDropped=!!meta.hasSubtitles&&opts.dropSubs;
 function withRetry(built){
  /* If carrying subtitles is what breaks the encode (e.g. picture-based
     PGS subs cannot become mov_text), retry once without them and say
     so plainly instead of failing the whole conversion. */
  if(hasSubs)built.retry=function(){
   var r=convertSpec(c,ext,quality,{dropSubs:true});
   r.explain+=" Subtitles could not be carried into "+ext.toUpperCase()+" (picture-based or unsupported subtitle format), so they were dropped.";
   return r;
  };
  return built;
 }
 if(ext==="mp4"||ext==="mov"||ext==="mkv"){
  var args=["-i",c.inp,"-map","0:v:0","-map","0:a?"];
  if(hasSubs)args=args.concat(["-map","0:s?"]);
  args=args.concat(x264(crf),aac());
  if(hasSubs)args=args.concat(["-c:s",ext==="mkv"?"copy":"mov_text"]);
  args=args.concat(faststart(ext),[out]);
  return withRetry(spec(args,out,
   "Re-encoded: "+ext.toUpperCase()+" container, H.264 video (CRF "+crf+", veryfast), AAC audio 160 kbps."+
   (hasSubs?" Subtitle track carried over"+(ext==="mkv"?" unchanged.":" as mov_text (selectable captions).")
     :subDropped?" Subtitles were dropped (see note).":"")+
   (meta.hasAudio===false?" Source had no audio track, so the result is video-only.":"")));
 }
 if(ext==="avi"){
  /* MPEG-4 Part 2 + MP3 is what legacy AVI players actually expect;
     H.264-in-AVI (the old behaviour) is refused by many of them. */
  var q={high:3,balanced:5,small:8}[quality]||5;
  return spec(["-i",c.inp,"-map","0:v:0","-map","0:a?","-c:v","mpeg4","-q:v",String(q),"-pix_fmt","yuv420p","-c:a","libmp3lame","-b:a","160k",out],out,
   "Re-encoded: AVI container, MPEG-4 video (quality "+q+"), MP3 audio 160 kbps — the combination legacy AVI players accept."+
   (meta.hasSubtitles?" Subtitles were dropped: AVI has no usable subtitle track here.":""));
 }
 if(ext==="webm"){
  var base={high:1600,balanced:1100,small:600}[quality]||1100;
  /* Resolution-aware bitrate from pixel count (portrait included), so
     1080p/4K are not starved and small clips are not bloated. */
  var px=(meta.width&&meta.height)?meta.width*meta.height:1280*720;
  var br=Math.round(base*Math.pow(clamp(px/921600,0.2,6),0.8));
  var wargs=["-i",c.inp,"-map","0:v:0","-map","0:a?","-c:v","libvpx","-b:v",br+"k","-deadline","good","-cpu-used","2"];
  wargs=wargs.concat(meta.hasAudio===false?["-an"]:["-c:a","libvorbis","-q:a","5"]);
  wargs.push(out);
  return spec(wargs,out,
   "Re-encoded: WebM container, VP8 video at "+br+" kbps (scaled to "+(meta.width?meta.width+"×"+meta.height:"the source resolution")+"), "+(meta.hasAudio===false?"no audio (source had none)":"Vorbis audio")+"."+
   (meta.hasSubtitles?" Subtitles were dropped: WebM subtitle support is poor in players.":""));
 }
 if(ext==="gif"){
  var dur=meta.duration||0,cap=15;
  var fc="fps=12,scale=min(640\\,iw):-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=sierra2_4a";
  var gargs=["-i",c.inp];
  if(dur>cap)gargs=gargs.concat(["-t",String(cap)]);
  gargs=gargs.concat(["-filter_complex",fc,out]);
  return spec(gargs,out,"GIF with a custom colour palette, 12 fps, max 640px wide. "+
   (dur>cap?"Your video is "+fmtTime(dur)+" long, so only the first "+cap+" seconds were converted — GIFs of long clips become enormous. Use Video to GIF to pick a specific section."
     :"The whole video is converted — for a short section, use Video to GIF instead. GIFs grow fast: anything over ~8 seconds is usually better as MP4/WebM."));
 }
 return spec(["-i",c.inp].concat(x264(crf),aac(),[out]),out,"Re-encoded: H.264 video, AAC audio.");
}
function audioSpec(c,ext,quality){
 var out=c.base+"."+ext;
 var start=Math.max(0,num(c.vals.start,0)),end=num(c.vals.end,0);
 var args=[];
 if(start>0)args=args.concat(["-ss",String(start)]);
 args=args.concat(["-i",c.inp]);
 if(end>start)args=args.concat(["-t",String(end-start)]);
 args=args.concat(["-vn"]);
 var br={high:320,balanced:192,small:128}[quality]||192;
 if(ext==="mp3")return spec(args.concat(["-c:a","libmp3lame","-b:a",br+"k",out]),out,"MP3 audio, "+br+" kbps. Video track discarded.");
 if(ext==="wav")return spec(args.concat(["-c:a","pcm_s16le","-ar","48000",out]),out,"WAV audio, 48 kHz 16-bit PCM (uncompressed). Video track discarded.");
 if(ext==="aac")return spec(args.concat(["-c:a","aac","-b:a",Math.min(br,256)+"k",out]),out,"AAC audio (ADTS), "+Math.min(br,256)+" kbps. Video track discarded.");
 if(ext==="m4a")return spec(args.concat(["-c:a","aac","-b:a",Math.min(br,256)+"k"],faststart("m4a"),[out]),out,"M4A audio (AAC in MP4 container), "+Math.min(br,256)+" kbps.");
 if(ext==="ogg")return spec(args.concat(["-c:a","libvorbis","-q:a",quality==="high"?"7":quality==="small"?"3":"5",out]),out,"OGG Vorbis audio. Video track discarded.");
 if(ext==="flac")return spec(args.concat(["-c:a","flac",out]),out,"FLAC lossless audio. Video track discarded.");
 return spec(args.concat([out]),out,"Audio extracted.");
}
function toolById(id){for(var i=0;i<TOOLS.length;i++)if(TOOLS[i].id===id)return TOOLS[i];return null;}
function landingBySlug(s){for(var i=0;i<LANDINGS.length;i++)if(LANDINGS[i].slug===s)return LANDINGS[i];return null;}
function toolsInCat(cat){return TOOLS.filter(function(t){return t.cat===cat;});}
function relatedTools(tool,n){
 var same=toolsInCat(tool.cat).filter(function(t){return t.id!==tool.id;});
 var pop=TOOLS.filter(function(t){return t.pop&&t.id!==tool.id&&t.cat!==tool.cat;});
 return same.concat(pop).slice(0,n||4);
}
function toolSteps(t){
 if(t.id==="youtube-thumbnail")return["Paste the YouTube video link or ID into the box above.","The public thumbnail sizes load instantly — full HD (1280×720) appears when the video has one.","Click Download under the size you need."];
 if(t.id==="subtitle-editor")return["Drop an SRT or VTT file, or paste subtitle text and click Load cues.","Edit any timing or line of text. Use the shift control to move every cue earlier or later.","Download the finished file as SRT or VTT."];
 if(t.id==="srt-to-vtt")return["Drop your subtitle file, or paste its contents into the text box.","Choose the conversion direction — the result previews instantly.","Download the converted file."];
 var verb=t.multiple?"Add your files":(t.second?"Add your video and the second file":"Add your file");
 return[verb+" using the upload area above — drag and drop, click to browse, or paste from the clipboard. It stays on your device; nothing is uploaded.",
  "Adjust the settings. The preview helps you check timing and framing before you commit.",
  "Start the job and watch the progress bar with its time estimate. You can cancel at any point.",
  "Preview the result, check the before/after sizes, then download. Reset starts over with another file."];
}
function toolFaqs(t,landing){
 var faqs=[
  {q:"Is the "+(landing?landing.name:t.name)+" free?",a:"Yes. No sign-up, no watermark and no usage limit. The tool runs in your browser, so there is no server cost to pass on."},
  {q:"Are my files uploaded to a server?",a:"No. Your file is processed locally in your browser with FFmpeg.wasm (the WebAssembly build of FFmpeg). It never leaves your device, and closing the tab clears everything from memory."},
  {q:"What file size works best?",a:"Up to "+MAX_LABEL+" on this device. In-browser processing uses your device's memory, so very large or 4K files take longer and may fail on phones. Trimming or compressing first helps."}
 ];
 if(t.cat==="convert")faqs.push({q:"Will converting lose quality?",a:"Re-encoding always discards a little information, but at Balanced and High settings the difference is hard to see. Choose High when the result will be edited further. The exact codec and quality used are stated with every result."});
 if(t.id==="video-compressor")faqs.push({q:"How small can I make a video?",a:"It depends on the content. Dropping to 720p with Medium compression often cuts a phone video by 60–85%. Use a preset or Target file size mode when you must fit a specific limit like Discord's 10 MB or an email cap."});
 if(t.id==="subtitle-extractor")faqs.push({q:"Why does it say no subtitle track was found?",a:"The video either has no embedded subtitle stream, or its captions are burned into the picture. Burned-in captions are part of the image and cannot be extracted as text."});
 if(t.id==="youtube-thumbnail")faqs.push({q:"Can I download the video itself?",a:"No. This tool only shows the public thumbnail images YouTube serves for a video. AbsloVid does not download videos from YouTube or anywhere else."});
 return faqs;
}
function toolFeatures(t){
 var base=["Runs 100% in your browser — files are never uploaded","No sign-up, no watermark, no install","Cancel button and time estimate on every job","Works on desktop, tablet and mobile browsers"];
 if(t.cat==="edit")base.push("Frame-accurate re-encoding, so cuts land where you set them");
 if(t.cat==="convert")base.push("Opens MP4, MOV, WebM, MKV, AVI and more");
 if(t.cat==="audio")base.push("Picture is stream-copied where possible — no quality loss, faster finish");
 if(t.cat==="subtitles")base.push("Handles both SRT and WebVTT subtitle files");
 if(t.cat==="thumbs")base.push("Full-resolution frames straight from the source video");
 return base;
}
function goodToKnow(t,landing){
 if(landing&&landing.note)return landing.note;
 if(t.id==="video-compressor")return "Compression re-encodes the video, so the result is a new file — your original is untouched. For messaging apps, 720p with Medium compression is usually the sweet spot; for a hard limit, use a preset or Target file size and enter a size just under the cap.";
 if(t.id==="trim-cut-split")return "Frame-accurate trim and cut re-encode, so cuts land exactly where you set them. Lossless trim copies the streams (fast, quality unchanged) but the start snaps back to the nearest keyframe; if copy is not possible for the codec it re-encodes and tells you. Split parts are encoded one by one with exact boundaries and download as one ZIP.";
 if(t.id==="merge-videos")return "Clips are re-encoded to a common size and frame rate, so phone footage and screen recordings can be joined in one pass. Use the arrow buttons to reorder before merging.";
 if(t.id==="reverse-video")return "Reversing holds every frame in memory, so it is limited to clips under about 90 seconds. Trim first if your video is long.";
 if(t.id==="video-to-gif")return "GIF is an old format with a 256-colour limit. This tool builds a custom palette from your clip, which keeps colours faithful. For anything over ~8 seconds, MP4 or WebM will look better and weigh less.";
 if(t.cat==="convert")return "The output is re-encoded in your browser and the codec, container and quality are stated with the result. Balanced is visually near-identical for most content; choose High if you plan to edit further.";
 if(t.cat==="audio")return "Where possible the picture track is copied without re-encoding, so video quality is bit-for-bit identical and processing is fast. The result note always says what happened to the audio.";
 if(t.cat==="subtitles")return "Burned-in captions become part of the picture and show everywhere, including muted autoplay. If you need selectable captions instead, keep the SRT/VTT file alongside the video.";
 if(t.cat==="thumbs")return "Frames are taken from the decoded video at full resolution, so a 4K source gives you 4K stills.";
 return "Processing happens in this tab, so keep it open until the download is ready. Your original file is never modified.";
}

/* ===== FFmpeg.wasm engine ===== */
var FF={instance:null,loading:null,progressCb:null,logLines:[],cancelled:false,gen:0,lastLog:[]};
var ALL_BLOB_URLS=[];
function trackBlobUrl(u){ALL_BLOB_URLS.push(u);return u;}
function revokeBlobUrls(list){
 (list||[]).forEach(function(u){
  try{URL.revokeObjectURL(u);}catch(e){}
  var i=ALL_BLOB_URLS.indexOf(u);if(i>-1)ALL_BLOB_URLS.splice(i,1);
 });
 if(list)list.length=0;
}
function revokeAllBlobUrls(){revokeBlobUrls(ALL_BLOB_URLS.slice());ALL_BLOB_URLS.length=0;}
var JOB_RUNNING=false;
if(typeof window!=="undefined")window.addEventListener("beforeunload",function(e){
 if(JOB_RUNNING){e.preventDefault();e.returnValue="A video job is still processing in this tab. Leaving now will lose it.";}
});
function techLogHtml(log){
 if(!log||!log.length)return "";
 var tail=log.slice(-60).join("\n");
 if(tail.length>8000)tail=tail.slice(-8000);
 return '<details class="tech-log"><summary>Show technical log</summary><pre>'+esc(tail)+'</pre></details>';
}
function cancelledError(){
 var e=new Error("Job cancelled. Nothing was uploaded, so there is nothing to clean up — your original file is untouched.");
 e.cancelled=true;return e;
}
function killEngine(){
 /* Drop a dead/crashed worker so the NEXT job loads a fresh core
    instead of failing forever until a page reload (audit E2). */
 if(FF.instance){try{FF.instance.terminate();}catch(e){}}
 FF.instance=null;FF.loading=null;FF.progressCb=null;fontReady=null;
}
function plainFailMessage(log,fallback){
 var text=(log||[]).join("\n");
 if(/Invalid data found|moov atom not found|End of file|Header missing/i.test(text))
  return "This file looks damaged or is not really the format its name claims, so the engine could not read it. Try the original file, or convert it to MP4 (H.264) with another tool first.";
 if(/Could not find tag for codec|codec not currently supported in container/i.test(text))
  return "That codec cannot go into the chosen container. Try Re-encode / frame-accurate mode instead of a lossless copy, or pick MP4 as the output.";
 if(/matches no streams|Stream specifier.*no streams|does not contain any stream/i.test(text))
  return "A track this tool needs (usually audio) is missing from this file. If the video has no sound, choose the no-audio option where offered, or add an audio track first.";
 if(/out of memory|Cannot enlarge memory|memory access out of bounds|Aborted/i.test(text))
  return "The browser ran out of memory for this job. Trim the video into smaller parts, lower the resolution, or close other tabs and try again.";
 if(/Unknown encoder|Encoder .* not found/i.test(text))
  return "The browser engine does not include the encoder this setting needs. Try MP4 (H.264) output instead.";
 return fallback||"Processing failed. The file may use a codec the browser engine cannot decode, or the settings do not fit this file. Try MP4 (H.264) input, or different settings.";
}
function targetRetryFactor(size,target){
 /* Proportional bitrate cut for an over-target result, with a little
    extra margin so the retry lands under, not exactly on, the target. */
 if(!(size>0)||!(target>0)||size<=target)return 1;
 return clamp((target/size)*0.97,0.3,0.98);
}
function parseProbeLog(log){
 /* Parse `ffmpeg -i file` log output into stream facts. Pure function,
    unit-tested in Node against real ffmpeg logs. */
 var text=(log||[]).join("\n"),meta={hasAudio:false,hasSubtitles:false,subtitleCodecs:[]};
 var dm=text.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
 if(dm)meta.duration=(+dm[1])*3600+(+dm[2])*60+parseFloat(dm[3]);
 var lines=text.split("\n");
 for(var i=0;i<lines.length;i++){
  var line=lines[i];
  var vm=line.match(/Stream #\d+:\d+(?:\[[^\]]*\]|\([^)]*\))*: Video: ([a-z0-9_]+)/i);
  if(vm&&!/attached pic/i.test(line)&&!meta.vcodec){
   meta.vcodec=vm[1].toLowerCase();
   var dim=line.match(/, (\d{2,5})x(\d{2,5})(?:[ ,\[])/);
   if(dim){meta.width=+dim[1];meta.height=+dim[2];}
   var fps=line.match(/([\d.]+) fps/);
   if(fps)meta.fps=parseFloat(fps[1]);
  }
  var am=line.match(/Stream #\d+:\d+(?:\[[^\]]*\]|\([^)]*\))*: Audio: ([a-z0-9_]+)/i);
  if(am&&!meta.acodec){meta.acodec=am[1].toLowerCase();meta.hasAudio=true;}
  var sm=line.match(/Stream #\d+:\d+(?:\[[^\]]*\]|\([^)]*\))*: Subtitle: ([a-z0-9_]+)/i);
  if(sm){meta.hasSubtitles=true;meta.subtitleCodecs.push(sm[1].toLowerCase());}
  var rm=line.match(/rotation of (-?[\d.]+) degrees/i)||line.match(/rotate\s*:\s*(-?\d+)/i);
  if(rm&&meta.rotation==null)meta.rotation=Math.round(parseFloat(rm[1]));
 }
 return meta;
}
function ffmpegAvailable(){return typeof FFmpegWASM!=="undefined"&&typeof FFmpegUtil!=="undefined";}
var scriptCache={};
function loadScript(src){
 if(scriptCache[src])return scriptCache[src];
 scriptCache[src]=new Promise(function(res,rej){
  var s=document.createElement("script");s.src=src;s.async=true;
  s.onload=function(){res();};s.onerror=function(){delete scriptCache[src];rej(new Error("Could not load "+src));};
  document.head.appendChild(s);
 });
 return scriptCache[src];
}
async function ensureEngineScripts(){
 if(ffmpegAvailable())return;
 await loadScript("https://unpkg.com/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js");
 await loadScript("https://unpkg.com/@ffmpeg/util@0.12.1/dist/umd/index.js");
 if(!ffmpegAvailable())throw new Error("The video engine could not load from the CDN. Check your connection and reload the page.");
}
function loadFFmpeg(onStatus){
 if(FF.instance)return Promise.resolve(FF.instance);
 if(FF.loading)return FF.loading;
 var gen=FF.gen;
 var promise=(async function(){
  if(onStatus)onStatus("Loading engine (first time only, ~31 MB)…");
  await ensureEngineScripts();
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  var toBlobURL=FFmpegUtil.toBlobURL;
  var base="https://unpkg.com/@ffmpeg";
  var ff=new FFmpegWASM.FFmpeg();
  ff.on("progress",function(e){if(FF.progressCb)FF.progressCb(e);});
  ff.on("log",function(e){FF.logLines.push(e.message);if(FF.logLines.length>4000)FF.logLines.splice(0,1000);});
  /* classWorkerURL spawns a module worker, which dynamic-imports the core:
     the core must be the ESM build. Multi-threaded core only when the page
     is cross-origin isolated (COOP/COEP headers); otherwise single-thread. */
  var mt=typeof crossOriginIsolated!=="undefined"&&crossOriginIsolated;
  var corePkg=mt?"core-mt@0.12.6":"core@0.12.6";
  var cfg={
    classWorkerURL:await toBlobURL(base+"/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js","text/javascript"),
    coreURL:await toBlobURL(base+"/"+corePkg+"/dist/esm/ffmpeg-core.js","text/javascript"),
    wasmURL:await toBlobURL(base+"/"+corePkg+"/dist/esm/ffmpeg-core.wasm","application/wasm")
  };
  if(mt)cfg.workerURL=await toBlobURL(base+"/"+corePkg+"/dist/esm/ffmpeg-core.worker.js","text/javascript");
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  await ff.load(cfg);
  /* Cancel clicked while the engine was loading (audit E3): the cancel
     must win. Terminate the just-loaded core and report cancelled
     instead of running the job the user already cancelled. */
  if(gen!==FF.gen||FF.cancelled){try{ff.terminate();}catch(e){}throw cancelledError();}
  FF.instance=ff;
  var note=(typeof document!=="undefined")?$("#engineNote"):null;
  if(note)note.textContent=mt?"multi-threaded core":"single-threaded core";
  return ff;
 })();
 FF.loading=promise;
 promise.catch(function(){if(FF.loading===promise)FF.loading=null;});
 return promise;
}
function cancelFFmpeg(){
 FF.cancelled=true;
 FF.gen++; /* invalidates any in-flight load/write of the current job */
 killEngine();
}
var FONT_URL="https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans-Bold.ttf";
var fontReady=null;
function ensureFont(ff){
 if(!fontReady){
  fontReady=fetch(FONT_URL).then(function(r){if(!r.ok)throw new Error("font fetch failed");return r.arrayBuffer();})
   .then(function(buf){return ff.writeFile("font.ttf",new Uint8Array(buf));});
  fontReady.catch(function(){fontReady=null;});
 }
 return fontReady;
}
function inputName(file,i){return "input"+(i||0)+"."+extOf(file.name);}
function internalOutName(name){
 /* Internal MEMFS name, always out_-prefixed so an output can never
    collide with (and truncate) its own input, e.g. converting a file
    literally named input0.mp4 to MP4. The user-facing download name
    stays exactly as the tool built it. */
 return "out_"+String(name).replace(/[^\w.\- ]+/g,"_");
}
async function runFFmpeg(job){
 var gen=FF.gen;
 var ff=await loadFFmpeg(job.onStatus);
 if(gen!==FF.gen||FF.cancelled)throw cancelledError();
 if(job.needsFont){
  if(job.onStatus)job.onStatus("Loading caption font…");
  try{await ensureFont(ff);}catch(e){
   if(gen!==FF.gen||FF.cancelled)throw cancelledError();
   throw new Error("Could not load the caption font. Check your connection and try again.");
  }
 }
 /* Map declared outputs to safe internal names; rewrite only the LAST
    occurrence in args (the output position), never an input name. */
 var outMap=(job.outputs||[]).map(function(name){
  return {user:name,internal:internalOutName(name)};
 });
 var args=job.args.slice();
 outMap.forEach(function(m){
  for(var i=args.length-1;i>=0;i--){if(args[i]===m.user){args[i]=m.internal;break;}}
 });
 if(args[0]!=="-y")args=["-y"].concat(args); /* never hit an overwrite prompt (audit E1) */
 var written=job.inputs.map(function(inp){return inp.name;})
  .concat(outMap.map(function(m){return m.internal;}))
  .concat(job.cleanupNames||[]);
 try{
  for(var i=0;i<job.inputs.length;i++){
   var inp=job.inputs[i];
   var data=inp.data?inp.data:new Uint8Array(await inp.file.arrayBuffer());
   if(gen!==FF.gen||FF.cancelled)throw cancelledError();
   await ff.writeFile(inp.name,data);
  }
  /* Clear stale outputs/pattern parts/pass logs from any earlier failed
     job before encoding, so results can never include leftovers. */
  var preClean=outMap.map(function(m){return m.internal;}).concat(job.preClean||[]);
  for(var p=0;p<preClean.length;p++){try{await ff.deleteFile(preClean[p]);}catch(e){}}
  if(job.pattern){
   try{
    var stale=await ff.listDir(".");
    for(var q=0;q<stale.length;q++)
     if(!stale[q].isDir&&job.pattern.test(stale[q].name)){try{await ff.deleteFile(stale[q].name);}catch(e){}}
   }catch(e){}
  }
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  FF.logLines=[];FF.progressCb=job.onProgress||null;
  if(job.onStatus)job.onStatus("Processing in your browser…");
  var code;
  try{
   code=await ff.exec(args);
  }catch(execErr){
   FF.progressCb=null;
   if(gen!==FF.gen||FF.cancelled)throw cancelledError();
   /* Worker died mid-job (OOM/crash): drop it so the next job reloads a
      fresh engine without a page refresh (audit E2). */
   var crashLog=FF.logLines.slice();FF.lastLog=crashLog;
   killEngine();
   var ce=new Error("The video engine stopped unexpectedly — usually the browser ran out of memory on a large or long file. Press Process again and it will reload fresh; if it keeps happening, trim the video into smaller parts or lower the resolution.");
   ce.log=crashLog;ce.engineCrash=true;throw ce;
  }
  FF.progressCb=null;
  var log=FF.logLines.slice();FF.lastLog=log;
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  if(code!==0){
   var err=new Error(plainFailMessage(log,job.failMessage));
   err.code=code;err.log=log;throw err;
  }
  var results=[],droppedEmpty=0;
  if(job.pattern){
   var entries=await ff.listDir(".");
   var names=entries.filter(function(e){return !e.isDir&&job.pattern.test(e.name);}).map(function(e){return e.name;}).sort();
   for(var j=0;j<names.length;j++){
    written.push(names[j]);
    var d=await ff.readFile(names[j]);
    if(!d||d.length===0){droppedEmpty++;continue;} /* never ship an empty part */
    results.push({name:names[j],blob:new Blob([d],{type:mimeFor(names[j])})});
   }
   if(!results.length){
    var pe=new Error(job.failMessage||"Processing finished but produced no usable output files. Try different settings.");
    pe.log=log;pe.emptyOutput=true;throw pe;
   }
  }else{
   for(var k=0;k<outMap.length;k++){
    var d2;
    try{d2=await ff.readFile(outMap[k].internal);}
    catch(readErr){
     var re=new Error("Processing finished but produced no output file. The settings may not fit this video — try different settings.");
     re.log=log;re.emptyOutput=true;throw re;
    }
    if(!d2||d2.length===0){
     var ee=new Error("Processing finished but the output file was empty, so it was not offered as a download. Try different settings.");
     ee.log=log;ee.emptyOutput=true;throw ee;
    }
    results.push({name:outMap[k].user,blob:new Blob([d2],{type:mimeFor(outMap[k].user)})});
   }
  }
  return {files:results,log:log,explain:job.explain,droppedEmpty:droppedEmpty};
 }catch(e){
  if(e&&e.cancelled)throw e;
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  throw e;
 }finally{
  FF.progressCb=null;
  /* Delete declared inputs AND outputs regardless of success, so a
     failed job never leaves a partial file behind for the next job. */
  if(FF.instance===ff){
   var seen={};
   for(var m=0;m<written.length;m++){
    if(seen[written[m]])continue;seen[written[m]]=1;
    try{await ff.deleteFile(written[m]);}catch(e){}
   }
   if(job.pattern){
    try{
     var left=await ff.listDir(".");
     for(var n=0;n<left.length;n++)
      if(!left[n].isDir&&job.pattern.test(left[n].name)){try{await ff.deleteFile(left[n].name);}catch(e){}}
    }catch(e){}
   }
  }
 }
}
async function runFFmpegLog(job){
 var gen=FF.gen;
 var ff=await loadFFmpeg(job.onStatus);
 if(gen!==FF.gen||FF.cancelled)throw cancelledError();
 var written=job.inputs.map(function(inp){return inp.name;});
 var args=job.args.slice();
 if(args[0]!=="-y")args=["-y"].concat(args);
 try{
  for(var i=0;i<job.inputs.length;i++){
   var inp=job.inputs[i];
   var data=inp.data?inp.data:new Uint8Array(await inp.file.arrayBuffer());
   if(gen!==FF.gen||FF.cancelled)throw cancelledError();
   await ff.writeFile(inp.name,data);
  }
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  FF.logLines=[];FF.progressCb=job.onProgress||null;
  var code;
  try{code=await ff.exec(args);}
  catch(execErr){
   FF.progressCb=null;
   if(gen!==FF.gen||FF.cancelled)throw cancelledError();
   var crashLog=FF.logLines.slice();FF.lastLog=crashLog;
   killEngine();
   var ce=new Error("The video engine stopped unexpectedly — usually the browser ran out of memory. Press Process again and it will reload fresh.");
   ce.log=crashLog;ce.engineCrash=true;throw ce;
  }
  FF.progressCb=null;
  var log=FF.logLines.slice();FF.lastLog=log;
  return {code:code,log:log};
 }catch(e){
  if(e&&e.cancelled)throw e;
  if(gen!==FF.gen||FF.cancelled)throw cancelledError();
  throw e;
 }finally{
  FF.progressCb=null;
  if(FF.instance===ff)for(var m=0;m<written.length;m++){try{await ff.deleteFile(written[m]);}catch(e){}}
 }
}
async function probeFile(file,ui){
 /* Stream facts from the engine itself (duration/dims/fps/codecs/
    audio/subtitles/rotation), so tools still work when the browser
    player cannot preview the format. Failure is non-fatal: callers
    fall back to preview metadata and the main job reports any real
    problem plainly. */
 try{
  var inp=inputName(file,0);
  var res=await runFFmpegLog({inputs:[{name:inp,file:file}],
   onProgress:ui?ui.onProgress:null,onStatus:ui?ui.onStatus:null,
   args:["-i",inp]});
  var meta=parseProbeLog(res.log);
  meta.probed=true;
  return meta;
 }catch(e){
  if(e&&e.cancelled)throw e;
  return null;
 }
}
async function zipBlobs(files,zipName){
 if(typeof JSZip==="undefined"){
  try{await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");}catch(e){}
 }
 if(typeof JSZip==="undefined")throw new Error("The ZIP library could not load. Check your connection and try again.");
 var zip=new JSZip();
 files.forEach(function(f){zip.file(f.name,f.blob);});
 var blob=await zip.generateAsync({type:"blob"});
 return {name:zipName,blob:blob};
}

/* ===== subtitle utilities ===== */
function parseSubTime(s){s=String(s).trim().replace(",",".");var p=s.split(":").map(parseFloat);if(p.length===3)return p[0]*3600+p[1]*60+p[2];if(p.length===2)return p[0]*60+p[1];return parseFloat(s)||0;}
function fmtSubTime(sec,vtt){sec=Math.max(0,sec);var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=Math.floor(sec%60),ms=Math.round((sec-Math.floor(sec))*1000);if(ms===1000){s++;ms=0;}var pad=function(n,l){return String(n).padStart(l||2,"0");};return pad(h)+":"+pad(m)+":"+pad(s)+(vtt?".":",")+pad(ms,3);}
function parseSubs(text){
 var clean=String(text).replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
 var blocks=clean.split(/\n\n+/),cues=[];
 blocks.forEach(function(b){
  var lines=b.split("\n").filter(function(l){return l.trim()!=="";});
  if(!lines.length)return;
  if(/^WEBVTT/i.test(lines[0]))lines.shift();
  if(lines.length&&/^\d+$/.test(lines[0].trim()))lines.shift();
  if(!lines.length)return;
  var m=lines[0].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/);
  if(!m)return;
  var txt=lines.slice(1).join("\n").replace(/<[^>]+>/g,"").trim();
  if(txt)cues.push({start:parseSubTime(m[1]),end:parseSubTime(m[2]),text:txt});
 });
 return cues.sort(function(a,b){return a.start-b.start;});
}
function cuesToSRT(cues){return cues.map(function(c,i){return (i+1)+"\n"+fmtSubTime(c.start,false)+" --> "+fmtSubTime(c.end,false)+"\n"+c.text;}).join("\n\n")+"\n";}
function cuesToVTT(cues){return "WEBVTT\n\n"+cues.map(function(c){return fmtSubTime(c.start,true)+" --> "+fmtSubTime(c.end,true)+"\n"+c.text;}).join("\n\n")+"\n";}

/* ===== custom handlers ===== */
/* Capture frames with the browser's own video decoder + Canvas.
   (This FFmpeg core crashes encoding MJPEG sequences; canvas capture is
   also faster and gives exact JPG/PNG control.) */
async function captureFramesAt(times, fmt, targetWidth, ui, namePrefix){
 var vid=$("#previewVideo");
 if(!vid)throw new Error("Add a video first so frames can be captured from the preview.");
 var wasPaused=vid.paused;
 vid.pause();
 var vw=vid.videoWidth||1280, vh=vid.videoHeight||720;
 var W=targetWidth&&targetWidth!=="orig"?Math.min(+targetWidth,vw):vw;
 var H=Math.round(vh*W/vw);
 var canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
 var g=canvas.getContext("2d");
 var frames=[];
 for(var i=0;i<times.length;i++){
  if(ui){ui.onStatus("Capturing frame "+(i+1)+" of "+times.length+"…");ui.onProgress({progress:(i+1)/times.length});}
  await new Promise(function(resolve){
   var done=false;
   function ok(){if(!done){done=true;vid.removeEventListener("seeked",ok);resolve();}}
   vid.addEventListener("seeked",ok);
   try{vid.currentTime=Math.max(0,times[i]);}catch(e){ok();}
   setTimeout(ok,3000);
  });
  g.drawImage(vid,0,0,W,H);
  var blob=await new Promise(function(r){canvas.toBlob(r,fmt==="jpg"?"image/jpeg":"image/png",0.95);});
  if(!blob)throw new Error("Could not capture the frame at "+fmtTime(times[i])+". The browser may not decode this format for preview — try converting to MP4 first.");
  frames.push({name:namePrefix+"-"+String(i+1).padStart(4,"0")+"."+fmt,blob:blob,
   cap:"Frame "+(i+1)+" · "+fmtTime(times[i])});
 }
 if(!wasPaused){try{vid.play();}catch(e){}}
 return frames;
}

function isNoAudioError(e){
 var log=((e&&e.log)||[]).join("\n");
 return /matches no streams|Stream specifier.*no streams|Output file.*does not contain any stream|Invalid argument.*audio/i.test(log)||/\[0:a\]|matches no streams/i.test(log);
}
var HANDLERS={
trimCutSplit:async function(ctx,ui){
 var v=ctx.vals,inp=inputName(ctx.files[0],0),dur=ctx.meta.duration||0;
 var inputs=[{name:inp,file:ctx.files[0]}];
 var noAudio=ctx.meta.hasAudio===false;
 function audioTail(){return noAudio?["-an"]:aac();}
 if(v.mode==="trim"){
  var start=Math.max(0,num(v.start,0)),end=num(v.end,0);
  if(dur&&start>=dur)throw new Error("The start time ("+fmtTime(start)+") is past the end of the video ("+fmtTime(dur)+"). Pick an earlier start.");
  if(end<=0)end=dur||0; /* 0 = to the end */
  if(dur&&end>dur)end=dur; /* clamp end to the real duration */
  if(end>0&&end<=start)throw new Error("The end time must be after the start time.");
  var out=ctx.base+"-trimmed.mp4";
  function accurate(note){
   var args=["-ss",String(start),"-i",inp];
   if(end>0)args=args.concat(["-t",String(end-start)]);
   return runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,
    explain:"Re-encoded: MP4, H.264 CRF 20, "+(noAudio?"no audio (source had none)":"AAC audio")+". Frame-accurate trim from "+fmtTime(start)+(end>0?" to "+fmtTime(end):" to the end")+"."+(note?" "+note:""),
    args:args.concat(x264(20),audioTail(),faststart("mp4"),[out])});
  }
  if(v.trimMethod==="lossless"){
   var largs=["-ss",String(start),"-i",inp];
   if(end>0)largs=largs.concat(["-t",String(end-start)]);
   try{
    var lres=await runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,
     explain:"Lossless stream copy — quality unchanged, no re-encoding. The start snaps back to the nearest keyframe, so the clip may begin a little earlier than "+fmtTime(start)+"; the end stays at "+(end>0?fmtTime(end):"the end of the video")+".",
     args:largs.concat(["-c","copy","-avoid_negative_ts","make_zero"],faststart("mp4"),[out])});
    return lres;
   }catch(e){
    if(e.cancelled)throw e;
    /* e.g. VP8/VP9 from WebM cannot be copied into MP4. Fall back to a
       frame-accurate re-encode and say so, instead of failing. */
    ui.onStatus("Lossless copy is not possible for this codec — re-encoding frame-accurately instead…");
    var fres=await accurate("Lossless copy was not possible for this file's codec, so it was re-encoded frame-accurately instead — quality is visually the same at CRF 20.");
    fres.note="Lossless copy was not possible for this codec, so the trim was re-encoded frame-accurately instead.";
    return fres;
   }
  }
  return accurate("");
 }
 if(v.mode==="cut"){
  var from=Math.max(0,num(v.start,0)),to=num(v.end,0);
  if(to<=0&&dur)to=dur;
  if(dur&&to>dur)to=dur;
  if(to<=from)throw new Error("“Remove until” (end) must be later than “Remove from” (start).");
  if(dur&&from>=dur)throw new Error("That section starts after the video ends ("+fmtTime(dur)+").");
  if(from===0&&dur&&to>=dur)throw new Error("That would remove the whole video. Set “Remove until” before "+fmtTime(dur)+".");
  var outC=ctx.base+"-cut.mp4";
  function cutVideoOnly(note){
   var fcv=from===0?"[0:v]trim="+to+",setpts=PTS-STARTPTS[v]"
    :"[0:v]trim=0:"+from+",setpts=PTS-STARTPTS[v0];[0:v]trim="+to+",setpts=PTS-STARTPTS[v1];[v0][v1]concat=n=2:v=1:a=0[v]";
   return runFFmpeg({inputs:inputs,outputs:[outC],onProgress:ui.onProgress,onStatus:ui.onStatus,
    explain:"Re-encoded: MP4, H.264 CRF 20, no audio (source had no sound track). Removed "+fmtTime(from)+"–"+fmtTime(to)+" and joined the rest with reset timestamps."+(note?" "+note:""),
    args:["-i",inp,"-filter_complex",fcv,"-map","[v]","-an"].concat(x264(20),faststart("mp4"),[outC])});
  }
  if(noAudio){
   var nv=await cutVideoOnly("");
   nv.note="Cut without audio because the source video has no sound track.";
   return nv;
  }
  var fc;
  if(from===0)fc="[0:v]trim="+to+",setpts=PTS-STARTPTS[v];[0:a]atrim="+to+",asetpts=PTS-STARTPTS[a]";
  else fc="[0:v]trim=0:"+from+",setpts=PTS-STARTPTS[v0];[0:a]atrim=0:"+from+",asetpts=PTS-STARTPTS[a0];"+
   "[0:v]trim="+to+",setpts=PTS-STARTPTS[v1];[0:a]atrim="+to+",asetpts=PTS-STARTPTS[a1];"+
   "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]";
  try{
   return await runFFmpeg({inputs:inputs,outputs:[outC],onProgress:ui.onProgress,onStatus:ui.onStatus,
    explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. Removed "+fmtTime(from)+"–"+fmtTime(to)+" and joined the rest with reset timestamps.",
    args:["-i",inp,"-filter_complex",fc,"-map","[v]","-map","[a]"].concat(x264(20),aac(),faststart("mp4"),[outC])});
  }catch(e){
   if(e.cancelled||!isNoAudioError(e))throw e;
   ui.onStatus("This video has no audio track — cutting video only…");
   var resC=await cutVideoOnly("");
   resC.note="Cut without audio because the source video has no sound track.";
   return resC;
  }
 }
 /* split: explicit per-part encodes for BOTH split styles. The old
    segment-muxer path skipped the first split point, making part 1
    double length (2s parts came out 4s + 2s). */
 if(!dur)throw new Error("Could not read the video duration, so split points cannot be calculated. Try converting the file to MP4 first, then split that.");
 var bounds=null,splitNote="";
 var rawPoints=String(v.points||"").split(/[,\s]+/).map(parseFloat).filter(function(n){return isFinite(n);});
 if(rawPoints.length){
  var seen={},points=[];
  rawPoints.forEach(function(pt){
   var r=Math.round(pt*1000)/1000;
   if(r>0&&r<dur&&!seen[r]){seen[r]=1;points.push(r);}
  });
  points.sort(function(a,b){return a-b;});
  if(!points.length)throw new Error("None of those split points fall inside the video ("+fmtTime(dur)+" long). Use times between 0 and "+Math.floor(dur)+" seconds, for example 30, 75, 120.");
  bounds=[0].concat(points).concat([dur]);
  splitNote="at your split points ("+points.map(function(pt){return fmtTime(pt);}).join(", ")+")";
 }else{
  var segLen=Math.max(0.5,num(v.partLen,30));
  if(segLen>=dur)throw new Error("This video is "+fmtTime(dur)+" long, so a part length of "+segLen+"s would make a single part. Choose a shorter part length.");
  bounds=[];
  for(var t0=0;t0<dur-0.05;t0+=segLen)bounds.push(Math.round(t0*1000)/1000);
  bounds.push(dur);
  /* merge a tiny tail (<0.5s) into the previous part */
  if(bounds.length>2&&bounds[bounds.length-1]-bounds[bounds.length-2]<0.5)
   bounds.splice(bounds.length-2,1);
  splitNote="into parts of about "+segLen+"s each";
 }
 var partCount=bounds.length-1,files=[],skipped=0;
 for(var j=0;j<partCount;j++){
  var pStart=bounds[j],pLen=bounds[j+1]-bounds[j];
  if(pLen<=0.01){skipped++;continue;}
  ui.onStatus("Creating part "+(j+1)+" of "+partCount+"…");
  var outP="part_"+String(files.length+1).padStart(3,"0")+".mp4";
  var partIdx=j;
  try{
   var r=await runFFmpeg({inputs:inputs,outputs:[outP],
    onProgress:function(e){ui.onProgress({progress:(partIdx+(e&&e.progress||0))/partCount});},
    onStatus:ui.onStatus,
    args:["-ss",String(pStart),"-i",inp,"-t",String(pLen)].concat(x264(20),audioTail(),faststart("mp4"),[outP])});
   if(r.files[0]&&r.files[0].blob.size>0)files.push(r.files[0]);
   else skipped++;
  }catch(e){
   if(e.cancelled)throw e;
   if(e.emptyOutput){skipped++;continue;}
   throw e;
  }
 }
 if(!files.length)throw new Error("No parts could be created from those split settings. Try different split points or a longer part length.");
 var zip=await zipBlobs(files,ctx.base+"-parts.zip");
 return {files:[zip],
  note:files.length+" part"+(files.length===1?"":"s")+" created "+splitNote+" and packed into one ZIP."+
   (skipped?" "+skipped+" empty part"+(skipped===1?" was":"s were")+" skipped.":""),
  explain:"Each part re-encoded: MP4, H.264 CRF 20, "+(noAudio?"no audio (source had none)":"AAC audio")+", frame-accurate boundaries."};
},
merger:async function(ctx,ui){
 if(ctx.files.length<2)throw new Error("Add at least two videos to merge.");
 if(ctx.files.length>12)throw new Error("Merging more than 12 clips in a browser tab usually runs out of memory. Merge in batches, then merge the results.");
 var inputs=ctx.files.map(function(f,i){return {name:inputName(f,i),file:f};});
 if(ctx.vals.method==="lossless"){
  var listText=inputs.map(function(inp){return "file '"+inp.name+"'";}).join("\n")+"\n";
  var linputs=inputs.concat([{name:"concat.txt",data:new TextEncoder().encode(listText)}]);
  var lout=ctx.base+"-merged.mp4";
  try{
   return await runFFmpeg({inputs:linputs,outputs:[lout],onProgress:ui.onProgress,onStatus:ui.onStatus,
    explain:"Lossless merge — streams copied untouched, quality unchanged.",
    args:["-f","concat","-safe","0","-i","concat.txt","-c","copy"].concat(faststart("mp4"),[lout])});
  }catch(e){
   if(e.cancelled)throw e;
   ui.onStatus("Clips do not match for lossless copy — smart merging instead…");
  }
 }
 var fit=ctx.vals.fit,W,H;
 if(fit==="720"){W=1280;H=720;}else if(fit==="1080"){W=1920;H=1080;}
 else if(fit==="vertical"){W=1080;H=1920;}
 else{W=even(ctx.meta.width||1280);H=even(ctx.meta.height||720);}
 var n=inputs.length,chains=[],maps=[];
 for(var i=0;i<n;i++){
  chains.push("["+i+":v]scale="+W+":"+H+":force_original_aspect_ratio=decrease:flags=lanczos,pad="+W+":"+H+":(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v"+i+"]");
  maps.push("[v"+i+"]["+i+":a]");
 }
 var out=ctx.base+"-merged.mp4",args=[];
 inputs.forEach(function(inp){args.push("-i",inp.name);});
 var fcAudio=chains.concat([maps.join("")+"concat=n="+n+":v=1:a=1[v][a]"]).join(";");
 try{
  return await runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,
   explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. All clips fitted into "+W+"×"+H+" at 30 fps with padding where needed.",
   args:args.concat(["-filter_complex",fcAudio,"-map","[v]","-map","[a]"],x264(20),aac(),faststart("mp4"),[out])});
 }catch(e){
  if(e.cancelled)throw e;
  if(!isNoAudioError(e))throw new Error("Merging failed — this looks like a codec or format problem, not a missing audio track. Try converting the clips to MP4 (H.264) first, then merge. ("+(e.message||"engine error")+")");
  ui.onStatus("One clip has no audio track — merging video only…");
  var vmaps=[];for(var j=0;j<n;j++)vmaps.push("[v"+j+"]");
  var fcVideo=chains.concat([vmaps.join("")+"concat=n="+n+":v=1:a=0[v]"]).join(";");
  var res=await runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,
   explain:"Re-encoded: MP4, H.264 CRF 20, no audio (at least one clip had no sound track).",
   args:args.concat(["-filter_complex",fcVideo,"-map","[v]","-an"],x264(20),faststart("mp4"),[out])});
  res.note="Merged without audio because at least one clip has no sound track.";
  return res;
 }
},

addAudio:async function(ctx,ui){
 var inp=inputName(ctx.files[0],0),aud="audio1."+extOf(ctx.second.name),out=ctx.base+"-with-audio.mp4";
 var inputs=[{name:inp,file:ctx.files[0]},{name:aud,file:ctx.second}];
 var vol=(num(ctx.vals.vol,70)/100).toFixed(2);
 var explain="Video stream copied without re-encoding; audio "+(ctx.vals.mode==="mix"?"mixed with the original":"replaced by the added track")+" (AAC 160 kbps).";
 if(ctx.vals.mode==="only"){
  var a1=["-i",inp,"-i",aud,"-map","0:v","-map","1:a","-c:v","copy","-af","volume="+vol].concat(aac());
  if(ctx.vals.shortest)a1.push("-shortest");
  return runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,explain:explain,
   args:a1.concat(faststart("mp4"),[out])});
 }
 var fc="[0:a]volume=1[a0];[1:a]volume="+vol+"[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=0[a]";
 try{
  return await runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,explain:explain,
   args:["-i",inp,"-i",aud,"-filter_complex",fc,"-map","0:v","-map","[a]","-c:v","copy"].concat(aac(),faststart("mp4"),[out])});
 }catch(e){
  if(e.cancelled)throw e;
  ui.onStatus("Your video has no original audio — using the added track on its own…");
  var res=await runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,explain:explain,
   args:["-i",inp,"-i",aud,"-map","0:v","-map","1:a","-c:v","copy","-af","volume="+vol].concat(aac(),faststart("mp4"),[out])});
  res.note="Your video had no original sound track, so the added audio is the only track.";
  return res;
 }
},

burnSubs:async function(ctx,ui){
 var text=await ctx.second.text();
 var cues=parseSubs(text);
 if(!cues.length)throw new Error("No subtitle cues were found in that file. Check it is a valid .srt or .vtt file.");
 if(cues.length>400)throw new Error("That subtitle file has "+cues.length+" cues. Burning more than 400 cues in the browser is unreliable — split the video or subtitle file into parts first.");
 var sizeMap={small:"h/26",medium:"h/20",large:"h/15"};
 var y=ctx.vals.pos==="top"?"30":"h-text_h-30";
 var filters=cues.map(function(c){
  var t=drawTextEscape(c.text.replace(/\n/g," "));
  return "drawtext=fontfile=font.ttf:text='"+t+"':fontsize="+sizeMap[ctx.vals.size]+
   ":fontcolor=white:borderw=2:bordercolor=black"+
   (ctx.vals.box?":box=1:boxcolor=black@0.55:boxborderw=10":"")+
   ":x=(w-text_w)/2:y="+y+":enable='between(t,"+c.start.toFixed(2)+","+c.end.toFixed(2)+")'";
 });
 var inp=inputName(ctx.files[0],0),out=ctx.base+"-subtitled.mp4";
 var res=await runFFmpeg({inputs:[{name:inp,file:ctx.files[0]}],outputs:[out],needsFont:true,
  onProgress:ui.onProgress,onStatus:ui.onStatus,
  explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. Captions are burned into the picture and cannot be switched off.",
  args:["-i",inp,"-vf",filters.join(",")].concat(x264(20),aac(),faststart("mp4"),[out])});
 res.note=cues.length+" caption"+(cues.length===1?"":"s")+" burned into the video.";
 return res;
},

addText:async function(ctx,ui){
 var v=ctx.vals,text=String(v.text||"").trim();
 if(!text)throw new Error("Type the text you want to add first.");
 var sizeMap={small:"h/24",medium:"h/16",large:"h/11",xl:"h/8"};
 var posMap={"bottom":"x=(w-text_w)/2:y=h-text_h-36","top":"x=(w-text_w)/2:y=36",
  "center":"x=(w-text_w)/2:y=(h-text_h)/2","bottom-left":"x=36:y=h-text_h-36","bottom-right":"x=w-text_w-36:y=h-text_h-36"};
 var color=String(v.color||"#ffffff").replace("#","0x");
 var f="drawtext=fontfile=font.ttf:text='"+drawTextEscape(text)+"':fontsize="+sizeMap[v.size]+
  ":fontcolor="+color+":borderw=2:bordercolor=black"+
  (v.box?":box=1:boxcolor=black@0.55:boxborderw=12":"")+":"+posMap[v.pos];
 var start=num(v.start,0),end=num(v.end,0);
 if(end>start)f+=":enable='between(t,"+start+","+end+")'";
 else if(start>0)f+=":enable='gte(t,"+start+")'";
 var inp=inputName(ctx.files[0],0),out=ctx.base+"-with-text.mp4";
 return runFFmpeg({inputs:[{name:inp,file:ctx.files[0]}],outputs:[out],needsFont:true,
  onProgress:ui.onProgress,onStatus:ui.onStatus,
  explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. Text is part of the picture.",
  args:["-i",inp,"-vf",f].concat(x264(20),aac(),faststart("mp4"),[out])});
},

watermark:async function(ctx,ui){
 var v=ctx.vals,inp=inputName(ctx.files[0],0),out=ctx.base+"-watermarked.mp4";
 var m=Math.max(0,Math.round(num(v.margin,20)));
 if(v.mode==="text"){
  var text=String(v.text||"").trim();
  if(!text)throw new Error("Type the watermark text first.");
  var posMap={"bottom-right":"x=w-text_w-"+m+":y=h-text_h-"+m,"bottom-left":"x="+m+":y=h-text_h-"+m,
   "top-right":"x=w-text_w-"+m+":y="+m,"top-left":"x="+m+":y="+m,"center":"x=(w-text_w)/2:y=(h-text_h)/2"};
  var alpha=(num(v.opacity,85)/100).toFixed(2);
  var f="drawtext=fontfile=font.ttf:text='"+drawTextEscape(text)+"':fontsize=h/22:fontcolor=white@"+alpha+
   ":borderw=1:bordercolor=black@"+alpha+":"+posMap[v.pos];
  return runFFmpeg({inputs:[{name:inp,file:ctx.files[0]}],outputs:[out],needsFont:true,
   onProgress:ui.onProgress,onStatus:ui.onStatus,
   explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. Text watermark at "+v.opacity+"% opacity.",
   args:["-i",inp,"-vf",f].concat(x264(20),aac(),faststart("mp4"),[out])});
 }
 if(!ctx.second)throw new Error("Add a watermark image below, or switch the watermark type to Text.");
 var secondName="second."+extOf(ctx.second.name);
 var pos={"bottom-right":"W-w-"+m+":H-h-"+m,"bottom-left":m+":H-h-"+m,"top-right":"W-w-"+m+":"+m,"top-left":m+":"+m,"center":"(W-w)/2:(H-h)/2"}[v.pos];
 var fc="[1:v]scale=iw*"+(num(v.scale,18)/100).toFixed(2)+":-1:flags=lanczos,format=rgba,colorchannelmixer=aa="+(num(v.opacity,85)/100).toFixed(2)+"[wm];[0:v][wm]overlay="+pos;
 return runFFmpeg({inputs:[{name:inp,file:ctx.files[0]},{name:secondName,file:ctx.second}],outputs:[out],
  onProgress:ui.onProgress,onStatus:ui.onStatus,
  explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. Logo overlaid at "+v.scale+"% of video width, "+v.opacity+"% opacity.",
  args:["-i",inp,"-i",secondName,"-filter_complex",fc].concat(x264(20),aac(),faststart("mp4"),[out])});
},

gifFromImages:async function(ctx,ui){
 if(ctx.files.length<2)throw new Error("Add at least two images to make a GIF.");
 var per=clamp(num(ctx.vals.per,0.5),0.05,10);
 var inputs=ctx.files.map(function(f,i){return {name:"img"+i+"."+extOf(f.name),file:f};});
 var list=inputs.map(function(inp){return "file '"+inp.name+"'\nduration "+per;}).join("\n")+
  "\nfile '"+inputs[inputs.length-1].name+"'\n";
 inputs.push({name:"list.txt",data:new TextEncoder().encode(list)});
 var scale=ctx.vals.width==="orig"?"scale=trunc(iw/2)*2:-2":"scale="+ctx.vals.width+":-1";
 var fps=Math.max(2,Math.round(1/per));
 var fc="fps="+fps+","+scale+":flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=sierra2_4a";
 var out=ctx.base+".gif";
 var args=["-f","concat","-safe","0","-i","list.txt","-filter_complex",fc];
 if(!ctx.vals.loop)args=args.concat(["-loop","-1"]);
 args.push(out);
 return runFFmpeg({inputs:inputs,outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,
  explain:"Animated GIF, "+per+"s per image, custom colour palette"+(ctx.vals.loop?", loops forever":", plays once")+".",
  args:args});
},

silenceRemover:async function(ctx,ui){
 var inp=inputName(ctx.files[0],0),dur=ctx.meta.duration||0;
 var threshold=num(ctx.vals.threshold,-40),minDur=Math.max(0.1,num(ctx.vals.minDur,0.6)),pad=Math.max(0,num(ctx.vals.pad,0.15));
 ui.onStatus("Listening for silent pauses…");
 var probe=await runFFmpegLog({inputs:[{name:inp,file:ctx.files[0]}],onProgress:ui.onProgress,onStatus:ui.onStatus,
  args:["-i",inp,"-af","silencedetect=noise="+threshold+"dB:d="+minDur,"-f","null","-"]});
 var silences=[],cur=null;
 probe.log.forEach(function(line){
  var ms=line.match(/silence_start:\s*([\d.]+)/),me=line.match(/silence_end:\s*([\d.]+)/);
  if(ms)cur=parseFloat(ms[1]);
  if(me&&cur!==null){silences.push([cur,parseFloat(me[1])]);cur=null;}
 });
 if(cur!==null&&dur)silences.push([cur,dur]);
 if(!silences.length)
  return {files:[],empty:true,note:"No pauses longer than "+minDur+"s were found below "+threshold+" dB, so there was nothing to remove. Try a higher threshold (for example −30 dB) if the room was noisy."};
 var keeps=[],cursor=0;
 silences.forEach(function(s){
  var cutStart=s[0]+pad,cutEnd=s[1]-pad;
  if(cutEnd<=cutStart)return;
  if(cutStart>cursor)keeps.push([cursor,cutStart]);
  cursor=Math.max(cursor,cutEnd);
 });
 if(dur&&cursor<dur)keeps.push([cursor,dur]);
 keeps=keeps.filter(function(k){return k[1]-k[0]>0.05;});
 if(!keeps.length)throw new Error("Almost the whole video is below the silence threshold. Lower the threshold (for example −50 dB) and try again.");
 var chains=[],maps=[];
 keeps.forEach(function(k,i){
  chains.push("[0:v]trim="+k[0].toFixed(3)+":"+k[1].toFixed(3)+",setpts=PTS-STARTPTS[v"+i+"]");
  chains.push("[0:a]atrim="+k[0].toFixed(3)+":"+k[1].toFixed(3)+",asetpts=PTS-STARTPTS[a"+i+"]");
  maps.push("[v"+i+"][a"+i+"]");
 });
 var fc=chains.concat([maps.join("")+"concat=n="+keeps.length+":v=1:a=1[v][a]"]).join(";");
 var out=ctx.base+"-no-silence.mp4";
 ui.onStatus("Cutting "+silences.length+" silent pause"+(silences.length===1?"":"s")+"…");
 var res=await runFFmpeg({inputs:[{name:inp,file:ctx.files[0]}],outputs:[out],onProgress:ui.onProgress,onStatus:ui.onStatus,
  explain:"Re-encoded: MP4, H.264 CRF 20, AAC audio. Silent sections cut from picture and sound together.",
  args:["-i",inp,"-filter_complex",fc,"-map","[v]","-map","[a]"].concat(x264(20),aac(),faststart("mp4"),[out])});
 var removed=silences.reduce(function(a,s){return a+(s[1]-s[0]);},0);
 res.note="Removed about "+removed.toFixed(1)+"s of silence across "+silences.length+" pause"+(silences.length===1?"":"s")+".";
 return res;
},

extractFrames:async function(ctx,ui){
 var dur=ctx.meta.duration||0;
 if(!dur)throw new Error("Could not read the video duration. Wait for the preview to load, then try again.");
 var every=Math.max(0.1,num(ctx.vals.every,2));
 var times=[];
 for(var t=0;t<dur&&times.length<100;t+=every)times.push(Math.min(t,Math.max(0,dur-0.05)));
 var fmt=ctx.vals.format;
 var frames=await captureFramesAt(times,fmt,ctx.vals.width,ui,"frame");
 var zip=await zipBlobs(frames,ctx.base+"-frames.zip");
 return {files:[zip],frames:frames,
  note:frames.length+" frames extracted, one every "+every+"s, packed into one ZIP.",
  explain:"Frames captured with the browser video decoder and saved as "+fmt.toUpperCase()+(ctx.vals.width==="orig"?" at full source resolution":" at "+ctx.vals.width+"px wide")+"."};
},

sceneDetector:async function(ctx,ui){
 var inp=inputName(ctx.files[0],0);
 var threshold=(num(ctx.vals.sensitivity,40)/100).toFixed(2);
 ui.onStatus("Scanning for scene changes…");
 var probe=await runFFmpegLog({inputs:[{name:inp,file:ctx.files[0]}],onProgress:ui.onProgress,onStatus:ui.onStatus,
  args:["-i",inp,"-vf","select='gt(scene,"+threshold+")',metadata=print","-an","-vsync","vfr","-f","null","-"]});
 var times=[];
 probe.log.forEach(function(line){var m=line.match(/pts_time:([\d.]+)/);if(m)times.push(parseFloat(m[1]));});
 if(!times.length)
  throw new Error("No scene changes were found at this sensitivity. Try a higher sensitivity, or check the video actually contains cuts.");
 if(times.length>60)times=times.slice(0,60);
 var frames=await captureFramesAt(times,"jpg","orig",ui,"scene");
 frames.forEach(function(f,i){f.cap="Scene "+(i+1)+" · "+fmtTime(times[i]);});
 var listText="Scene changes in "+ctx.files[0].name+"\nSensitivity threshold: "+threshold+"\n\n"+
  frames.map(function(f,i){return "Scene "+(i+1)+" — "+fmtTime(times[i])+" ("+times[i].toFixed(2)+"s) — "+f.name;}).join("\n")+"\n";
 var zip=await zipBlobs(frames.concat([{name:"scene-list.txt",blob:new Blob([listText],{type:"text/plain"})}]),ctx.base+"-scenes.zip");
 return {files:[zip],frames:frames,
  note:frames.length+" scene change"+(frames.length===1?"":"s")+" found. The ZIP contains one frame per scene plus a timestamp list.",
  explain:"Timestamps from FFmpeg scene detection; frames exported as JPG."};
}
};

/* ===== rendering ===== */
var app=$("#app");
var pendingFile=null;
var pendingPreset=null;
var recentTools=[];
var cookieChoice=null;try{cookieChoice=localStorage.getItem("abslovid-cookie-choice");}catch(e){}
if(!cookieChoice){var cm=document.cookie.match(/(?:^|; )abslovid-cookie-choice=([^;]*)/);if(cm)cookieChoice=decodeURIComponent(cm[1]);}
function setMeta(title,desc,jsonld,robots){
 document.title=title;
 $("#metaDesc").setAttribute("content",desc);
 $("#ogTitle").setAttribute("content",title);
 $("#ogDesc").setAttribute("content",desc);
 $("#metaRobots").setAttribute("content",robots||"index, follow");
 var clean=location.pathname==="/index.html"?"/":location.pathname;
 if(clean.length>1&&clean.slice(-1)!=="/")clean+="/";
 $("#canonical").setAttribute("href","https://vid.abslorank.top"+clean);
 var ogu=$("#ogUrl");if(ogu)ogu.setAttribute("content","https://vid.abslorank.top"+clean);
 $("#jsonld").textContent=JSON.stringify(jsonld||{});
}
function toolCard(t){
 return '<a class="tool-card tint-'+t.cat+(t.hot?" hot":"")+'" href="/tool/'+t.id+'/">'+
  '<span class="ic">'+icon(t.icon,20)+'</span><h3>'+esc(t.name)+'</h3><p>'+esc(t.desc)+'</p>'+
  '<span class="go">Open tool <span aria-hidden="true">→</span></span></a>';
}
function toolRow(t){
 return '<a class="tool-row tint-'+t.cat+'" href="/tool/'+t.id+'/"><span class="ic">'+icon(t.icon,17)+'</span>'+
  '<span class="meta"><span class="name">'+esc(t.name)+'</span><span class="line">'+esc(t.desc)+'</span></span>'+
  '<span class="arrow" aria-hidden="true">→</span></a>';
}
function faqHtml(faqs){
 return '<div class="faq">'+faqs.map(function(f){
  return '<details><summary>'+esc(f.q)+'</summary><div class="a">'+esc(f.a)+'</div></details>';
 }).join("")+'</div>';
}
var HOME_FAQS=[
 {q:"Are these video tools really free?",a:"Yes. Every working tool is free with no sign-up, no watermark and no daily limit. Processing happens in your browser, so there are no server costs to recover."},
 {q:"Do you upload my videos?",a:"No. Files are processed locally on your device using FFmpeg.wasm, the WebAssembly build of FFmpeg. Nothing is sent to a server, and closing the tab clears everything from memory."},
 {q:"What formats are supported?",a:"MP4, MOV, WebM, MKV, AVI, M4V and most other common containers can be opened. Output formats depend on the tool and include MP4, MOV, WebM, GIF, MP3 and WAV. Each result states the exact codec and container used."},
 {q:"How large a video can I process?",a:"Up to 1 GB per file on desktop and 500 MB on mobile. In-browser processing uses your device's memory, so large or 4K files take longer and can fail on devices with little free RAM — trimming or dropping resolution first helps."},
 {q:"Why are some AI tools on a Coming soon page?",a:"Tools like AI background removal and auto captions need a GPU model or an external API that is not connected yet. They are listed honestly on one page with working alternatives, instead of pretending to process your file."},
 {q:"Does it work on my phone?",a:"Yes, in mobile browsers too. Shorter clips process fastest on phones; for long or 4K video a desktop browser finishes sooner. One job at a time runs on mobile to protect memory."}
];

function renderHome(){
 setMeta("AbsloVid — All Your Video Tools in One Place | Free, In-Browser, No Uploads",
  "Compress, trim, convert, merge, crop and extract audio from videos for free. Every tool runs entirely in your browser — no uploads, no sign-up, no watermark.",
  {"@context":"https://schema.org","@type":"WebSite","name":"AbsloVid",
   "description":"Free browser-based video tools. Files never leave your device."});
 var popular=TOOLS.filter(function(t){return t.pop&&t.id!=="video-compressor";}).slice(0,6);
 var comp=toolById("video-compressor");
 var html='<section class="hero"><div class="wrap"><div class="hero-meta" aria-hidden="true"><span><b>●</b> 00:00:00:00 — Browser studio</span><span>No upload · No sign-up</span></div></div><div class="wrap hero-grid"><div>' +
  '<p class="kicker"><span class="kdot" aria-hidden="true"></span>Free online video tools</p>' +
  '<h1>All Your Video Tools <span class="u">in One Place</span></h1>' +
  '<p class="sub">Compress, convert and edit videos right in your browser. Your files never leave your device — there is no upload step at all.</p>' +
  '<div class="hero-drop primary" id="featuredDrop">' +
  '<span class="drop-ic">'+icon("upload",24)+'</span>' +
  '<div class="drop-copy"><div class="drop-title">Drop a video to compress</div>' +
  '<div class="drop-or">or paste a file here — it opens in the compressor</div>' +
  '<div class="drop-meta">MP4 · MOV · WebM · AVI · MKV — up to 1 GB on desktop · 500 MB on phones</div></div>' +
  '<button class="btn primary big" type="button" id="chooseVideoBtn">Choose video</button></div>' +
  '<div class="preset-row" role="group" aria-label="Compress presets"><span class="preset-label">Compress for</span>' +
   [["whatsapp","WhatsApp"],["discord10","Discord (10 MB)"],["email","Email (25 MB)"],["instagram","Instagram"]].map(function(pr){
    return '<button class="chip preset-chip" data-preset="'+pr[0]+'">'+pr[1]+'</button>';}).join("") +
  '</div>' +
  '<div class="hero-search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
  '<input type="search" id="heroSearch" placeholder="Search tools — try compress or mp3 ( / )" aria-label="Search video tools" autocomplete="off">' +
  '<div class="search-drop" id="heroDrop" hidden></div></div>' +
  '<div class="hero-points">' +
   '<span>'+icon("check",15)+' Free to Use</span>' +
   '<span>'+icon("check",15)+' No Signup Required</span>' +
   '<span>'+icon("lock",15)+' Private Browser Processing</span>' +
  '</div></div>';
 html+='<div><div class="ui-render" aria-hidden="true">' +
  '<span class="example-pill">Example</span>' +
  '<div class="bar"><span class="dot r"></span><span class="dot"></span><span class="dot"></span><span style="margin-left:6px">abslovid — video compressor</span><span style="margin-left:auto" class="mono">00:01:24:12</span></div>' +
  '<div class="body"><div class="fileline"><span>holiday-recap.mp4</span><span class="mono">1920×1080 · 1:24</span></div>' +
  '<div class="thumb"><span class="scrub" aria-hidden="true"><i></i><b></b></span><span class="play"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M7 4.8v14.4c0 .9 1 1.5 1.8 1L20 13a1.2 1.2 0 0 0 0-2L8.8 3.8C8 3.3 7 3.9 7 4.8Z" fill="#fff"/></svg></span></div>' +
  '<div class="strip"><span class="head"></span></div>' +
  '<div class="sizes"><span class="from">148 MB</span><span aria-hidden="true">→</span><span class="to">21 MB</span><span class="pct">−86%</span></div>' +
  '<div class="prog"><i></i></div>' +
  '<div class="proglabel"><span>Compressing… H.264 · 720p</span><span>86% · ~12s left</span></div>' +
  '</div></div></div></div><div class="ruler"></div></section>';
 html+='<nav class="catbar" aria-label="Tool categories"><div class="wrap catbar-in">' +
  '<button data-scrollto="sec-popular">All Tools</button>' +
  CATEGORIES.map(function(c){return '<button data-scrollto="sec-'+c.id+'">'+esc(c.name)+'</button>';}).join("") +
  '<button data-scrollto="sec-coming">Coming soon</button></div></nav>';

 html+='<div class="wrap">';
 if(recentTools.length){
  html+='<section class="block"><div class="sec-head"><div><h2>Recently used</h2></div></div><div class="alt-links" style="margin-top:0">'+
   recentTools.map(function(id){var t=toolById(id);return t?'<a href="/tool/'+id+'/">'+esc(t.name)+'</a>':"";}).join("")+'</div></section>';
 }
 html+='<section class="block cat-sec" id="sec-popular"><div class="sec-head"><div><h2>Popular tools</h2>' +
  '<p>The jobs people come here for most. Every one runs locally in your browser.</p></div>' +
  '<a class="more" href="/tools/">Browse all tools →</a></div>' +
  '<div class="featured-card"><div class="fc-main"><span class="ic">'+icon(comp.icon,24)+'</span>' +
  '<div><p class="tc">FLAGSHIP · EDIT</p><h3>'+esc(comp.name)+'</h3><p>'+esc(comp.desc)+'</p>' +
  '<div class="preset-row light" role="group" aria-label="Compressor presets">' +
   [["whatsapp","WhatsApp"],["discord10","Discord (10 MB)"],["email","Email (25 MB)"],["instagram","Instagram"]].map(function(pr){
    return '<button class="chip preset-chip" data-preset="'+pr[0]+'">'+pr[1]+'</button>';}).join("") +
  '</div></div></div>' +
  '<div class="fc-preview" aria-hidden="true"><span class="example-pill">Example</span>' +
  '<div class="sizes"><span class="from">148 MB</span><span>→</span><span class="to">21 MB</span><span class="pct">−86%</span></div>' +
  '<div class="prog"><i></i></div><div class="proglabel"><span>Compressing… H.264 · 720p</span><span>86%</span></div></div>' +
  '<a class="btn primary" href="/tool/video-compressor/">Open compressor</a></div>' +
  '<div class="grid medium-grid">'+popular.map(toolCard).join("")+'</div></section>';

 CATEGORIES.forEach(function(cat){
  var tools=toolsInCat(cat.id);
  html+='<div class="ruler" style="margin-top:34px"></div><section class="block cat-sec" id="sec-'+cat.id+'" style="padding-top:26px">'+
   '<div class="sec-head"><div><p class="tc">'+esc(cat.name.toUpperCase())+' · '+tools.length+' TOOLS</p><h2 style="margin-top:6px">'+esc(cat.name)+'</h2><p>'+esc(cat.blurb)+'</p></div>'+
   '<a class="more" href="/category/'+cat.id+'/">View all →</a></div>';
  if(cat.id==="convert"){
   html+='<div class="conv-row"><span class="conv-label">Popular conversions:</span>'+
    [["mov-to-mp4","MOV to MP4"],["mkv-to-mp4","MKV to MP4"],["avi-to-mp4","AVI to MP4"],["mp4-to-mov","MP4 to MOV"],["video-to-webm","Video to WebM"]].map(function(c){
     return '<a class="conv-chip" href="/tool/'+c[0]+'/">'+c[1]+'</a>';}).join("")+
    '<a class="conv-chip" href="/tool/video-converter/">WebM to MP4</a></div>';
  }
  html+='<div class="tool-rows">'+tools.map(toolRow).join("")+'</div></section>';
 });

 html+='<div class="ruler" style="margin-top:34px"></div><section class="block cat-sec" id="sec-coming" style="padding-top:26px">'+
  '<div class="sec-head"><div><h2>Coming soon</h2><p>AI tools that need a GPU model or an external API. Listed honestly, with working alternatives — no fake processing buttons.</p></div>'+
  '<a class="more" href="/coming-soon/">See the list →</a></div>'+
  '<div class="alt-links" style="margin-top:0">'+COMING_SOON.slice(0,6).map(function(c){
   return '<a href="/coming-soon/">'+esc(c.name)+' <span class="badge soon">soon</span></a>';}).join("")+'</div></section>';

 html+='<section class="block"><div class="sec-head"><div><h2>How it works</h2></div></div><div class="steps">'+
  [["00:00:01","Choose a Video Tool","Drag and drop, browse, or paste. The file opens locally in the tab — nothing is uploaded."],
   ["00:00:02","Upload Your Video and Adjust Settings","Presets for WhatsApp, Discord, email and social sizes, or set quality, size and format yourself."],
   ["00:00:03","Process and Download","Your browser does the work with a progress bar, time estimate and Cancel button. Then download the result."]]
   .map(function(s){return '<div class="step"><p class="tc">'+s[0]+'</p><h3>'+s[1]+'</h3><p>'+s[2]+'</p></div>';}).join("")+
  '</div></section>';

 html+='<section class="block"><div class="sec-head"><div><h2>Why use AbsloVid</h2></div></div><div class="why-grid">'+
  [["lock","Private by architecture","There is no upload step to trust or distrust. Your video is decoded, processed and re-encoded inside your own browser tab."],
   ["zap","No accounts, no queues","No sign-up wall, no processing queue, no watermark on the result. Open a tool, drop a file, get your result."],
   ["film","Real FFmpeg under the hood","The same engine professionals use, compiled to WebAssembly: H.264, VP8, MP3, palette GIFs, frame-accurate cuts."],
   ["shield","Honest about AI","Tools that need a GPU model or API sit on the Coming soon page with alternatives — never a pretend progress bar."],
   ["check","No Watermark","Downloads are clean files with nothing stamped on them — free tools, no branding added to your video."],
   ["film","Works Across Devices","Desktop, tablet and phone browsers all run the same tools, with limits sized for each device."]]
   .map(function(w){return '<div class="why-card"><span class="ic">'+icon(w[0],19)+'</span><h3>'+w[1]+'</h3><p>'+w[2]+'</p></div>';}).join("")+
  '</div></section>';

 html+='<section class="block"><div class="sec-head"><div><h2>Latest guides</h2><p>Plain answers to the questions behind the tools.</p></div>'+
  '<a class="more" href="/guides/">All guides →</a></div><div class="grid c3">'+
  GUIDES.slice(0,3).map(guideCard).join("")+'</div></section>';

 html+='<section class="block"><div class="sec-head"><div><h2>Frequently asked questions</h2></div></div>'+faqHtml(HOME_FAQS)+'</section>';
 html+='</div>';
 app.innerHTML=html;

 attachSearch($("#heroSearch"),$("#heroDrop"));
 $$("[data-goto]").forEach(function(b){b.addEventListener("click",function(){location.hash=b.getAttribute("data-goto");});});
 $$("[data-preset]").forEach(function(b){b.addEventListener("click",function(){pendingPreset=b.getAttribute("data-preset");navigate("/tool/video-compressor/");});});
 var catBtns=$$("[data-scrollto]");
 catBtns.forEach(function(b,i){
  b.addEventListener("click",function(){
   var el=document.getElementById(b.getAttribute("data-scrollto"));
   if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
  });
  b.addEventListener("keydown",function(e){
   if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
    e.preventDefault();
    var n=catBtns[(i+(e.key==="ArrowRight"?1:-1)+catBtns.length)%catBtns.length];n.focus();
   }
  });
 });
 if(window.IntersectionObserver){
  var spy=new IntersectionObserver(function(entries){
   entries.forEach(function(en){
    if(en.isIntersecting)catBtns.forEach(function(b){b.classList.toggle("on",b.getAttribute("data-scrollto")===en.target.id);});
   });
  },{rootMargin:"-30% 0px -60% 0px"});
  $$(".cat-sec").forEach(function(sec){spy.observe(sec);});
 }
 var drop=$("#featuredDrop");
 var heroUp=$("#heroUploadBtn");
 if(heroUp)heroUp.addEventListener("click",function(){pickFile(VIDEO_ACCEPT,false,takeFile);});
 function takeFile(file){if(!file)return;pendingFile=file;navigate("/tool/video-compressor/");}
 drop.addEventListener("click",function(){pickFile(VIDEO_ACCEPT,false,takeFile);});
 var chooseBtn=$("#chooseVideoBtn");
 if(chooseBtn)chooseBtn.addEventListener("click",function(e){e.stopPropagation();pickFile(VIDEO_ACCEPT,false,takeFile);});
 drop.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();pickFile(VIDEO_ACCEPT,false,takeFile);}});
 ["dragover","dragenter"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.add("drag");});});
 ["dragleave","drop"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.remove("drag");});});
 drop.addEventListener("drop",function(e){takeFile(e.dataTransfer.files[0]);});
 document.onpaste=function(e){
  if(location.pathname!=="/"&&location.pathname!=="/index.html")return;
  var f=e.clipboardData&&e.clipboardData.files&&e.clipboardData.files[0];
  if(f)takeFile(f);
 };
}
function guideCard(g){
 return '<a class="guide-card" href="/guide/'+g.slug+'/"><p class="tc">GUIDE · '+g.mins+' MIN READ</p><h3>'+esc(g.title)+'</h3><p>'+esc(g.summary)+'</p><span class="go">Read guide →</span></a>';
}
function pickFile(accept,multiple,cb){
 var input=$("#globalFile");
 input.accept=accept||"";input.multiple=!!multiple;input.value="";
 input.onchange=function(){cb(multiple?Array.prototype.slice.call(input.files):input.files[0]);};
 input.click();
}
function renderCategory(catId){
 var cat=catById(catId),tools=toolsInCat(cat.id);
 setMeta(cat.name+" Video Tools — Free & In-Browser | AbsloVid",cat.blurb+" Free, no sign-up, processed locally in your browser.",
  {"@context":"https://schema.org","@type":"CollectionPage","name":cat.name+" tools","description":cat.blurb});
 app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><a href="/tools/">All tools</a><span class="sep">/</span><span>'+esc(cat.name)+'</span></nav>'+
  '<div class="tool-head"><h1>'+esc(cat.name)+' tools</h1><p class="intro">'+esc(cat.blurb)+'</p></div>'+
  '<div class="grid" style="padding-bottom:20px">'+tools.map(toolCard).join("")+'</div></div>';
}
function renderAllTools(query){
 setMeta("All Video Tools | AbsloVid","Browse every AbsloVid tool: edit, convert, audio, subtitles, thumbnails and GIF. Free and processed in your browser.",
  {"@context":"https://schema.org","@type":"CollectionPage","name":"All video tools"});
 app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><span>All tools</span></nav>'+
  '<div class="tool-head"><h1>All video tools</h1><p class="intro">'+TOOLS.length+' working tools plus '+LANDINGS.length+' format landing pages. Everything here runs entirely in your browser. AI tools that need a backend live on the <a href="/coming-soon/">Coming soon</a> page.</p></div>'+
  '<div class="hero-search" style="margin-top:0;max-width:560px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
  '<input type="search" id="allSearch" placeholder="Filter tools…" aria-label="Filter tools" value="'+esc(query||"")+'" style="background:var(--field);color:var(--ink);border-color:var(--border-strong)"></div>'+
  '<div class="cat-filter" id="catFilter"><button data-cat="all" class="on">All</button>'+
  CATEGORIES.map(function(c){return '<button data-cat="'+c.id+'">'+esc(c.name)+'</button>';}).join("")+'</div>'+
  '<div id="allGrid"></div></div>';
 var activeCat="all";
 function draw(){
  var q=($("#allSearch").value||"").toLowerCase().trim();
  var list=TOOLS.filter(function(t){
   if(activeCat!=="all"&&t.cat!==activeCat)return false;
   if(!q)return true;
   return (t.name+" "+t.desc+" "+(t.keywords||"")).toLowerCase().indexOf(q)>-1;
  });
  $("#allGrid").innerHTML=list.length
   ?'<div class="grid" style="padding-bottom:20px">'+list.map(toolCard).join("")+'</div>'
   :'<div class="empty"><h3>No tools match “'+esc(q)+'”</h3><p style="margin-top:8px">Try a shorter word — “compress”, “mp3” or “subtitle”.</p></div>';
 }
 $("#allSearch").addEventListener("input",draw);
 $$("#catFilter button").forEach(function(b){
  b.addEventListener("click",function(){
   $$("#catFilter button").forEach(function(x){x.classList.remove("on");});
   b.classList.add("on");activeCat=b.getAttribute("data-cat");draw();
  });
 });
 draw();
}
function renderComingSoon(){
 setMeta("Coming Soon — AI Video Tools | AbsloVid",
  "AI tools that need a GPU model or API integration: auto captions, upscaling, background removal and more. Listed honestly with working alternatives.",
  {},"noindex, follow");
 app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><span>Coming soon</span></nav>'+
  '<div class="tool-head"><h1>Coming soon</h1><p class="intro">These tools need a GPU model or an external API that is not connected yet. Rather than fake a processing button, they live here — each with the closest tool that works today. No email signup, no countdown timers.</p></div>'+
  '<div class="soon-grid" style="padding-bottom:24px">'+COMING_SOON.map(function(c){
   return '<div class="soon-card"><h3>'+esc(c.name)+' <span class="badge soon">soon</span></h3><p>'+esc(c.desc)+'</p>'+
    '<div class="alt-links">'+c.alts.map(function(id){var a=toolById(id);return a?'<a href="/tool/'+id+'/">'+esc(a.name)+' →</a>':"";}).join("")+'</div></div>';
  }).join("")+'</div></div>';
}

var GUIDES=[
{slug:"compress-video-for-whatsapp",mins:4,title:"How to compress a video for WhatsApp",
 summary:"WhatsApp re-compresses everything you send. Shrink the file yourself first and you keep control of the quality.",
 body:'<p>WhatsApp accepts videos up to about 2 GB, but that is not the real limit — the real limit is what it does to your video on the way. Anything you send as a regular video message gets re-encoded hard, and a big 4K file often comes out the other side softer than a well-made 720p file would have.</p>'+
 '<h2>The short version</h2><ol><li>Open the <a href="/tool/video-compressor/">Video Compressor</a> and drop your video in.</li><li>Pick the <strong>WhatsApp</strong> preset. It caps resolution at 720p and targets a sensible bitrate.</li><li>Download and send. If it still looks soft, the original was probably dark or shaky — compression struggles with both.</li></ol>'+
 '<h2>Why 720p beats 4K here</h2><p>Most people watch WhatsApp video on a phone screen, often not full-screen. At that size, a clean 720p encode and a mangled 4K encode look the same — except the 720p file sends in seconds and does not eat the receiver\'s data. Resolution is the most expensive thing in a video file; giving some of it up is the fastest honest way to shrink.</p>'+
 '<h2>If quality really matters</h2><p>Send the file as a <strong>document</strong> instead of a video message. WhatsApp does not re-encode documents, so the receiver gets your exact file. Compress to a reasonable size first anyway — a 400 MB document is still a 400 MB download for them.</p>'+
 '<h2>Settings that work</h2><ul><li><strong>Talking heads and family clips:</strong> 720p, Medium compression.</li><li><strong>Screen recordings:</strong> 720p and drop the frame rate to 24 or 15 fps in the Advanced panel — text stays readable and the file shrinks a lot.</li><li><strong>Anything with confetti, water or trees in wind:</strong> keep quality higher. Fine random detail is what compression destroys first.</li></ul>'},
{slug:"compress-video-for-discord-and-email",mins:4,title:"Compress video for Discord and email size limits",
 summary:"Discord's 10 MB and email's 25 MB caps are hard walls. Target-size compression gets you under them on the first try.",
 body:'<p>Two limits cause most “file too large” errors: Discord\'s 10 MB upload cap on free accounts (25 MB in some cases) and the roughly 25 MB attachment limit most email providers enforce. Guessing quality sliders against a hard cap wastes time — you want the encoder to aim at a size.</p>'+
 '<h2>Use target-size mode</h2><ol><li>Open the <a href="/tool/video-compressor/">Video Compressor</a>.</li><li>Pick the <strong>Discord · 10 MB</strong>, <strong>Discord · 25 MB</strong> or <strong>Email · 25 MB</strong> preset. It switches to target-size mode and calculates the bitrate from your video\'s length.</li><li>Download. The result lands at or just under the cap.</li></ol>'+
 '<h2>When the maths gets ugly</h2><p>Target size divides a fixed budget by duration. Ten megabytes over 30 seconds is comfortable; over five minutes it is about 270 kbps total, which will look rough at any resolution. Your options, in order of how much they help:</p><ul><li><strong>Trim it.</strong> Half the length is double the bitrate. The <a href="/tool/trim-cut-split/">Trim / Cut / Split</a> tool exists for exactly this.</li><li><strong>Drop resolution</strong> to 480p or 360p so the remaining bits are not spread over pixels nobody can see.</li><li><strong>Drop frame rate</strong> to 24 or 15 fps for screen recordings and slideshows.</li><li><strong>Split it</strong> into parts under the cap and send several messages.</li></ul>'+
 '<h2>Email specifically</h2><p>Attachments also grow by about a third in transit due to encoding overhead, so aim for 18–20 MB against a 25 MB limit. For anything longer than a couple of minutes, a download link beats an attachment every time.</p>'},
{slug:"mp4-vs-mov-vs-webm",mins:5,title:"MP4 vs MOV vs WebM: which format to use?",
 summary:"They are containers, not quality settings. Here is what each one is for, and when converting helps.",
 body:'<p>MP4, MOV and WebM are <strong>containers</strong> — boxes that hold video and audio streams. The quality lives in the codec inside the box (usually H.264 in MP4/MOV, VP8/VP9 in WebM) and the bitrate it was given. Converting between containers always re-encodes here, so convert because something requires it, not because a format sounds better.</p>'+
 '<table><tr><th>Format</th><th>Typical codec</th><th>Use it for</th><th>Watch out</th></tr>'+
 '<tr><td><strong>MP4</strong></td><td>H.264 + AAC</td><td>Everything: phones, TVs, uploads, sharing</td><td>Nothing much. The safe default.</td></tr>'+
 '<tr><td><strong>MOV</strong></td><td>H.264/HEVC/ProRes + AAC</td><td>Apple devices, Final Cut, Premiere timelines</td><td>Some Windows players and web forms reject it.</td></tr>'+
 '<tr><td><strong>WebM</strong></td><td>VP8/VP9 + Vorbis/Opus</td><td>Websites and HTML5 players; smaller files</td><td>Older Safari and some editors handle it poorly.</td></tr>'+
 '<tr><td><strong>MKV</strong></td><td>Anything, many tracks</td><td>Archiving with multiple audio/subtitle tracks</td><td>Phones, TVs and upload forms often refuse it.</td></tr>'+
 '<tr><td><strong>AVI</strong></td><td>Legacy codecs</td><td>Old recordings and players</td><td>Large files, poor modern support. Convert it.</td></tr></table>'+
 '<h2>Practical rules</h2><ul><li>Sending or uploading anywhere: <strong>MP4</strong>.</li><li>Editing on a Mac timeline: MOV is fine, MP4 also works.</li><li>Embedding on a website you control: WebM with an MP4 fallback.</li><li>Archiving with subtitles and two languages: MKV.</li></ul>'+
 '<p>The <a href="/tool/video-converter/">Video Converter</a> handles all of these, and the landing pages for <a href="/tool/mov-to-mp4/">MOV to MP4</a>, <a href="/tool/mkv-to-mp4/">MKV to MP4</a> and <a href="/tool/video-to-webm/">Video to WebM</a> explain the trade-offs for each direction. Every result states the codec and container used, so you know exactly what you got.</p>'},
{slug:"how-to-trim-a-video",mins:3,title:"How to trim a video (and cut out the middle)",
 summary:"Keep the good part, remove the mistake, or split a long recording — with frame-accurate cuts.",
 body:'<p>Trimming sounds trivial until the cut lands half a second late because the editor snapped to a keyframe. AbsloVid re-encodes, so cuts are frame-accurate: where you set the time is where the video starts.</p>'+
 '<h2>Trim the ends</h2><ol><li>Open <a href="/tool/trim-cut-split/">Trim / Cut / Split</a> and add your video.</li><li>Play the preview. Press <kbd>[</kbd> at the moment the clip should start and <kbd>]</kbd> where it should end — or drag on the timeline, or type exact seconds.</li><li>Process and download.</li></ol>'+
 '<h2>Cut out the middle</h2><p>Switch to <strong>Cut out the middle</strong> mode, set the start and end of the section to remove — a fluffed line, an ad break, a long pause — and the parts before and after are joined. For removing many small pauses automatically, the <a href="/tool/silence-remover/">Silence Remover</a> detects them for you.</p>'+
 '<h2>Split a long video</h2><p><strong>Split into parts</strong> mode takes either explicit split points (30, 75, 120 seconds…) or a fixed part length, and delivers a ZIP. Useful for upload caps and status-length clips.</p>'+
 '<h2>One honest caveat</h2><p>Re-encoding costs a little quality and some time. That is the price of frame accuracy in a browser. At the settings used here (H.264 CRF 20) the loss is hard to see, and your original file is never touched.</p>'},
{slug:"video-bitrate-explained",mins:5,title:"Video bitrate explained, with numbers you can use",
 summary:"Bitrate is the budget your video spends per second. Here is how it maps to file size and quality.",
 body:'<p>Bitrate is how much data a video uses per second, measured in kilobits per second (kbps). It is the single best predictor of both file size and quality:</p>'+
 '<p><strong>File size ≈ (video bitrate + audio bitrate) × duration ÷ 8.</strong> A 2500 kbps video with 128 kbps audio runs about 20 MB per minute.</p>'+
 '<h2>Sensible starting points (H.264)</h2><table><tr><th>Resolution</th><th>Bitrate</th><th>Per minute</th></tr>'+
 '<tr><td>360p</td><td>600 kbps</td><td>~5 MB</td></tr><tr><td>480p</td><td>1000 kbps</td><td>~8 MB</td></tr>'+
 '<tr><td>720p</td><td>2500 kbps</td><td>~20 MB</td></tr><tr><td>1080p</td><td>5000 kbps</td><td>~38 MB</td></tr>'+
 '<tr><td>4K</td><td>15000 kbps</td><td>~113 MB</td></tr></table>'+
 '<p>These assume ordinary content at 30 fps. Fast motion, confetti, water and film grain need more; a static talking head needs less. Audio at 128 kbps AAC is transparent for most purposes; 64 kbps is fine for speech.</p>'+
 '<h2>Bitrate vs quality (CRF) mode</h2><p>Fixed bitrate gives a predictable size and unpredictable quality. CRF (constant rate factor) does the opposite: predictable quality, size varies with content. Use CRF — the quality slider in the <a href="/tool/video-compressor/">Video Compressor</a> — when you care how it looks. Use target size or custom bitrate when a hard cap decides for you.</p>'+
 '<h2>The two levers people forget</h2><ul><li><strong>Frame rate.</strong> 60 fps needs roughly 1.5× the bitrate of 30 fps for the same quality. Screen recordings rarely need more than 24.</li><li><strong>Resolution.</strong> Halving width and height quarters the pixels. A clean 720p beats a starved 1080p every time.</li></ul>'},
{slug:"make-a-gif-from-a-video",mins:4,title:"How to make a GIF from a video that is not 40 MB",
 summary:"GIF is an old format with a 256-colour limit. Palette, width, frame rate and length decide whether yours is usable.",
 body:'<p>A GIF stores every frame as a full image with at most 256 colours. That is why a 10-second clip can outweigh the video it came from. Four settings decide the outcome, in order of impact:</p>'+
 '<ol><li><strong>Length.</strong> 3–6 seconds is the sweet spot. Every extra second is another set of frames.</li>'+
 '<li><strong>Width.</strong> 480 px looks right in chats and posts. 640 px is for when detail matters. Original width is almost never worth it.</li>'+
 '<li><strong>Frame rate.</strong> 12 fps reads as smooth for most clips; 10 fps is smaller; 15–20 fps only for fast action.</li>'+
 '<li><strong>Palette.</strong> A palette built from your actual clip (which the <a href="/tool/video-to-gif/">Video to GIF</a> tool does) keeps colours faithful instead of forcing them into a generic web palette.</li></ol>'+
 '<h2>When not to use GIF</h2><p>If the clip is longer than about eight seconds, has sound, or needs to look genuinely good, send MP4 or WebM instead — platforms loop them like GIFs at a tenth of the size. The <a href="/tool/gif-to-video/">GIF to Video</a> tool converts in that direction, and <a href="/tool/gif-maker/">GIF Maker</a> builds GIFs from image sets.</p>'+
 '<h2>A quick recipe</h2><p>Reaction clip for a group chat: start at the moment, 4 seconds, 480 px, 12 fps. That typically lands between 1 and 4 MB — small enough to send anywhere.</p>'},
{slug:"best-video-sizes-for-social",mins:5,title:"Best video sizes for Instagram, TikTok and YouTube",
 summary:"Aspect ratios and resolutions that fill the screen instead of getting cropped or padded by the platform.",
 body:'<p>Platforms crop or pad anything that does not match the slot. Matching the slot yourself — with the <a href="/tool/crop-video/">Crop</a> or <a href="/tool/resize-video/">Resize</a> tools — means you choose what gets cut, not an algorithm.</p>'+
 '<table><tr><th>Placement</th><th>Aspect</th><th>Resolution</th></tr>'+
 '<tr><td>TikTok / Reels / Shorts</td><td>9:16</td><td>1080×1920</td></tr>'+
 '<tr><td>Instagram feed (portrait)</td><td>4:5</td><td>1080×1350</td></tr>'+
 '<tr><td>Instagram / Facebook square</td><td>1:1</td><td>1080×1080</td></tr>'+
 '<tr><td>YouTube standard</td><td>16:9</td><td>1920×1080</td></tr>'+
 '<tr><td>X / Twitter video</td><td>16:9 or 1:1</td><td>1280×720 / 1080×1080</td></tr></table>'+
 '<h2>Crop or pad?</h2><p>Cropping fills the frame and loses the edges — right when the subject is centred. Padding keeps everything and adds bars — right for screen recordings and slides where the edges carry information. The aspect mode of the Resize tool does both.</p>'+
 '<h2>Safe zones</h2><p>Vertical platforms overlay captions, buttons and progress bars on the bottom fifth and right edge. Keep faces and text out of those areas when you crop; the drag box in the Crop tool makes this easy to check visually.</p>'+
 '<h2>Upload quality</h2><p>Export at the full slot resolution even if the platform compresses afterwards — starting from the exact size gives their encoder the cleanest input. The compressor presets for Instagram, TikTok and YouTube are set up for this.</p>'},
{slug:"compress-without-losing-quality",mins:4,title:"Compress a video without visible quality loss",
 summary:"“Lossless compression” of an already-compressed video is mostly a myth. Here is what actually preserves quality.",
 body:'<p>Your camera already compressed the video once, hard. Re-encoding it cannot be lossless in any useful sense — true lossless H.264 exists and produces files larger than the original. The honest goal is <strong>no visible loss</strong>, and that is very achievable.</p>'+
 '<h2>What works</h2><ul>'+
 '<li><strong>Quality (CRF) mode at a high setting.</strong> In the <a href="/tool/video-compressor/">Video Compressor</a>, Low compression (quality ~85) is visually transparent for most content and still shrinks phone footage noticeably, because phone encoders are tuned for speed, not efficiency.</li>'+
 '<li><strong>Keep the resolution</strong> if the file will be watched full-screen or edited later. Downscaling is a real, visible loss — spend it only when size matters more.</li>'+
 '<li><strong>Do not re-encode twice.</strong> Every pass costs a little. Decide your edits first, compress last, once.</li>'+
 '<li><strong>Copy the stream when you can.</strong> Tools like Mute, Volume and Replace Audio copy the picture bit-for-bit; their result notes say so explicitly.</li></ul>'+
 '<h2>What does not work</h2><ul><li>Converting MP4 to MOV (or back) “for quality” — same codec, same picture, one extra lossy pass.</li><li>Upscaling 720p to 1080p — more pixels, no more detail, bigger file.</li><li>Any tool promising 90% smaller with zero loss. Something is being thrown away; the only question is whether you can see it.</li></ul>'+
 '<h2>A practical test</h2><p>Compress at Low, then compare before/after with the slider in the result view, zoomed on faces and text. If you cannot tell them apart at 100%, nobody watching normally will either.</p>'},
{slug:"h264-vs-h265",mins:5,title:"H.264 vs H.265 (HEVC): which codec should you use?",
 summary:"H.265 makes smaller files at the same quality, but H.264 still plays everywhere. Here is how to choose, and when converting helps.",
 body:'<p>H.264 (AVC) and H.265 (HEVC) are video codecs — the compression formats inside containers like MP4 and MOV. H.265 is the newer standard and typically produces a file roughly 30–50% smaller than H.264 at similar visible quality, especially at 1080p and 4K. That saving is real, but it is not free.</p>'+
 '<h2>The trade-off in one table</h2><table><tr><th></th><th>H.264</th><th>H.265 / HEVC</th></tr>'+
 '<tr><td><strong>File size</strong></td><td>Larger</td><td>About 30–50% smaller at similar quality</td></tr>'+
 '<tr><td><strong>Playback</strong></td><td>Every phone, TV, browser and editor</td><td>Most modern phones/TVs; patchy in browsers and older editors</td></tr>'+
 '<tr><td><strong>Encoding speed</strong></td><td>Fast</td><td>Noticeably slower, especially in a browser</td></tr>'+
 '<tr><td><strong>Typical source</strong></td><td>Screen recordings, downloads, uploads</td><td>iPhone and many Android camera recordings</td></tr></table>'+
 '<h2>Use H.264 when</h2><ul><li>You are sending, uploading or embedding the video anywhere — it is the compatibility default.</li><li>The receiver uses Windows, an older TV, or a web form that rejects HEVC.</li><li>You need the fastest possible encode.</li></ul>'+
 '<h2>Keep H.265 when</h2><ul><li>The file is staying in your own archive and storage space matters.</li><li>Your whole chain — phone, TV, editor — already plays it without conversion.</li><li>It is 4K footage, where the size saving is largest.</li></ul>'+
 '<h2>Converting between them</h2><p>Converting H.265 to H.264 (for example an iPhone MOV that will not play on Windows) re-encodes the video: the file usually grows, and a small amount of quality is lost in the pass. Use the <a href="/tool/mov-to-mp4/">MOV to MP4 converter</a> or the <a href="/tool/video-converter/">Video Converter</a> at High quality when the result will be edited further. Going the other way, H.264 to H.265, only makes sense for archiving — and re-encoding an already-compressed file to a more efficient codec does not recover quality, it just re-spends the same information more compactly.</p>'+
 '<h2>What AbsloVid produces</h2><p>AbsloVid tools encode H.264 High profile with AAC audio in MP4 by default, because the result has to play everywhere the first time. Every result note states the exact codec, container and quality used, so you are never guessing what you downloaded. For the container side of the story, see <a href="/guide/mp4-vs-mov-vs-webm/">MP4 vs MOV vs WebM</a>.</p>'},
{slug:"how-to-extract-audio-from-video",mins:4,title:"How to extract audio from a video",
 summary:"Pull the sound track out of any video in the format you actually need — and pick the right one first time.",
 body:'<p>Extracting audio is simple; choosing the format is where people waste a second conversion. The right choice depends entirely on what happens to the file next.</p>'+
 '<h2>Which format do you need?</h2><table><tr><th>Format</th><th>Use it for</th><th>Size</th></tr>'+
 '<tr><td><strong>MP3</strong></td><td>Sharing, players, phones, podcasts</td><td>Small — about 1 MB per minute at 128 kbps</td></tr>'+
 '<tr><td><strong>M4A / AAC</strong></td><td>Apple devices, slightly better quality than MP3 at the same size</td><td>Small</td></tr>'+
 '<tr><td><strong>WAV</strong></td><td>Editing, transcription tools, anything that will be processed again</td><td>Large — about 10 MB per minute</td></tr>'+
 '<tr><td><strong>FLAC</strong></td><td>Archiving the decoded track losslessly</td><td>Medium-large</td></tr>'+
 '<tr><td><strong>OGG</strong></td><td>Web and open-source workflows</td><td>Small</td></tr></table>'+
 '<h2>Steps</h2><ol><li>Open <a href="/tool/video-to-audio/">Video to MP3 / WAV / Extract Audio</a> and add your video. It is processed on your device — nothing is uploaded.</li><li>Pick the format. For MP3, 192 kbps suits most music and speech; 320 kbps is the ceiling and only worth it if the source was high quality.</li><li>If you only need part of the track, set start and end times instead of extracting everything and trimming later.</li><li>Download. The video track is discarded; your original file is untouched.</li></ol>'+
 '<h2>Honest limits</h2><ul><li>Extraction cannot recover quality the recording never had. A phone video with 96 kbps audio converted to 320 kbps MP3 is still 96 kbps worth of sound in a bigger file.</li><li>WAV and FLAC are lossless copies of the <em>decoded</em> track — faithful to what was in the video, not better than it.</li><li>If the video has no audio track, there is nothing to extract; the tool will tell you instead of producing silence.</li></ul>'+
 '<h2>Related jobs</h2><p>Need the opposite — silence? <a href="/tool/mute-video/">Mute / Remove Audio</a> copies the picture untouched. Replacing a sound track entirely is <a href="/tool/replace-audio/">Replace Audio</a>, and if voices are too quiet, <a href="/tool/volume-changer/">Volume Changer</a> boosts without re-encoding the picture where possible.</p>'}

];
function renderGuides(){
 setMeta("Video Guides & Tutorials | AbsloVid","Plain, practical guides: compressing for WhatsApp and Discord, formats explained, bitrate numbers, GIF recipes and social video sizes.",
  {"@context":"https://schema.org","@type":"CollectionPage","name":"AbsloVid guides"});
 app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><span>Guides</span></nav>'+
  '<div class="tool-head"><h1>Guides</h1><p class="intro">The questions behind the tools, answered with numbers instead of adjectives.</p></div>'+
  '<div class="grid c3" style="padding-bottom:24px">'+GUIDES.map(guideCard).join("")+'</div></div>';
}
function renderGuide(slug){
 var g=null;GUIDES.forEach(function(x){if(x.slug===slug)g=x;});
 if(!g){render404();return;}
 setMeta(g.title+" | AbsloVid",g.summary,
  {"@context":"https://schema.org","@type":"Article","headline":g.title,"description":g.summary});
 var others=GUIDES.filter(function(x){return x.slug!==slug;}).slice(0,3);
 app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><a href="/guides/">Guides</a><span class="sep">/</span><span>'+esc(g.title)+'</span></nav>'+
  '<article class="info"><p class="tc">GUIDE · '+g.mins+' MIN READ</p><h1 style="margin-top:8px">'+esc(g.title)+'</h1><p class="lead">'+esc(g.summary)+'</p>'+g.body+'</article>'+
  '<section class="block"><div class="sec-head"><div><h2>More guides</h2></div></div><div class="grid c3">'+others.map(guideCard).join("")+'</div></section></div>';
}

var INFO_PAGES={
about:{title:"About AbsloVid",lead:"A small, focused toolkit for the video jobs people actually have: make it smaller, cut the good part, change the format, fix the sound.",
 body:'<h2>What we build</h2><p>'+TOOLS.length+' working tools across editing, conversion, audio, subtitles and thumbnails, plus format landing pages. Everything runs in your browser using FFmpeg.wasm, the WebAssembly build of the FFmpeg engine. There are no accounts and no uploads.</p>'+
 '<h2>How we think about it</h2><ul><li><strong>Private by architecture.</strong> If a file never leaves your device, there is nothing to leak, sell or delete later.</li>'+
 '<li><strong>Honest labels.</strong> Tools that need a GPU model or API live on the <a href="/coming-soon/">Coming soon</a> page. Tools that run classic signal processing say exactly which method they use.</li>'+
 '<li><strong>No dark patterns.</strong> No sign-up wall, no watermark, no fake countdowns, and every result states the codec, container and quality used.</li></ul>'+
 '<h2>Partners</h2><p>AbsloVid is part of a small family of free browser tools. For images and PDFs there is <a href="https://pix.abslorank.top/" target="_blank" rel="noopener">AbsloPix - Image &amp; PDF Tools</a>, and the studio behind both is <a href="https://abslorank.top/" target="_blank" rel="noopener">ABSLORANK</a>.</p>'},
contact:{title:"Contact",lead:"Questions, bug reports and tool requests are welcome.",
 body:'<h2>Send a message</h2><p>This form opens your email app with the message filled in — the site itself has no server to receive it, which is rather the point of AbsloVid.</p>'+
 '<form id="contactForm" class="settings" style="border-top:0;margin-top:10px;padding-top:0">'+
 '<div class="field"><label for="cfName">Your name</label><input type="text" id="cfName" required></div>'+
 '<div class="field"><label for="cfTopic">Topic</label><select id="cfTopic"><option>Bug report</option><option>Tool request</option><option>Question</option><option>Other</option></select></div>'+
 '<div class="field" style="grid-column:1/-1"><label for="cfMsg">Message</label><textarea id="cfMsg" required placeholder="Which tool, which browser, what happened? File format and rough size help — please do not attach the video."></textarea></div>'+
 '<div class="actions" style="grid-column:1/-1;margin-top:0"><button class="btn primary" type="submit">Open in email app</button></div></form>'+
 '<h2>Reporting a processing failure</h2><p>Tell us the tool, your browser and device, the file format and approximate size, and the exact error message. That is usually enough to reproduce it with a test file of our own.</p>'},
privacy:{title:"Privacy Policy",lead:"Short version: your files are processed on your own device and are never uploaded to us.",
 body:'<h2>Your files</h2><p>Video, audio and image files you open in AbsloVid tools are processed locally in your browser using WebAssembly. They are not transmitted to our servers, not stored, and not accessible to us. Closing or reloading the tab clears them from memory.</p>'+
 '<h2>What the page loads</h2><p>The page loads fonts and the FFmpeg.wasm engine from public CDNs (Google Fonts, unpkg, jsDelivr). Those requests reveal standard technical information, such as your IP address, to the CDN operators, as with most websites.</p>'+
 '<h2>Cookies and advertising</h2><p>AbsloVid currently runs no advertising and sets no tracking cookies. Reserved ad slots exist in the layout but stay hidden until an ad programme is approved; if that changes, this policy and the <a href="/page/cookies/">Cookie Policy</a> will be updated first, and the consent banner will control any ad scripts.</p>'+
 '<h2>YouTube thumbnail tool</h2><p>That tool loads public thumbnail images directly from YouTube\'s image servers (i.ytimg.com) in your browser.</p>'},
terms:{title:"Terms of Service",lead:"By using AbsloVid you agree to these terms.",
 body:'<h2>The service</h2><p>AbsloVid provides browser-based video tools free of charge. Processing happens on your device; we do not receive or store your files.</p>'+
 '<h2>Your content</h2><p>You are responsible for the files you process and for having the rights to edit and distribute them. We claim no rights over your content or your results.</p>'+
 '<h2>Acceptable use</h2><ul><li>Do not use the tools to infringe copyright or anyone\'s privacy.</li><li>Do not attempt to disrupt the site or other users.</li></ul>'+
 '<h2>No warranty</h2><p>The tools are provided “as is”. In-browser processing depends on your device and browser; always keep your original file until you have checked the result. We are not liable for lost or corrupted files.</p>'+
 '<h2>Coming soon tools</h2><p>Tools listed as Coming soon are not yet available and make no promise of a launch date.</p>'},
disclaimer:{title:"Disclaimer",lead:"A few honest caveats about in-browser video processing.",
 body:'<h2>Your responsibility for content</h2><p><strong>You are responsible for having the rights to the videos you process</strong> — including copyright, privacy and publicity rights of anyone appearing in them. AbsloVid is a tool; what you make with it is yours, and so is the responsibility.</p>'+
 '<h2>Results vary by device</h2><p>Processing speed and the maximum workable file size depend on your device\'s memory and CPU. Very large files may fail or crash the browser tab; keep your originals.</p>'+
 '<h2>Quality</h2><p>Re-encoding video always discards some information. Settings labelled High minimise the loss but cannot make a low-quality source better than it was. Every result states the codec, container and quality used.</p>'+
 '<h2>Third-party names</h2><p>YouTube is a trademark of Google LLC. The YouTube Thumbnail Extractor is not affiliated with or endorsed by YouTube and only displays public thumbnail images. FFmpeg is a trademark of the FFmpeg project.</p>'},
cookies:{title:"Cookie Policy",lead:"What cookies AbsloVid uses today: essentially none.",
 body:'<h2>Current state</h2><p>AbsloVid sets no tracking or advertising cookies. The consent banner you may see records your choice on your device so the banner does not ask again and controls whether any future advertising scripts would be allowed to load.</p>'+
 '<h2>If advertising is enabled later</h2><p>Reserved ad slots exist in the layout but are hidden, and no ad scripts load. If an ad programme (such as Google AdSense) is approved in future, ads will only load after consent through the banner — Accept, Reject and Manage choices will be honoured — and this policy will list the cookies involved before anything goes live.</p>'+
 '<h2>Third-party requests</h2><p>Fonts and the processing engine load from public CDNs, which may set their own cookies under their own policies. The YouTube thumbnail tool loads images from i.ytimg.com.</p>'},
dmca:{title:"DMCA & Copyright",lead:"AbsloVid processes files on the user\'s own device. We do not host user content.",
 body:'<h2>No hosted content</h2><p>AbsloVid is a client-side tool. Files are processed in the user\'s browser and are never uploaded to, stored on, or served from our infrastructure. There is therefore no user content on this site to take down.</p>'+
 '<h2>Your responsibilities</h2><p>Users are responsible for having the rights to the videos they process. Do not use these tools to infringe copyright.</p>'+
 '<h2>Notices</h2><p>If you believe material on this site itself (guides, text, images) infringes your copyright, contact us via the <a href="/page/contact/">Contact</a> page with the URL, a description of the work, and your contact details. We will review and respond promptly.</p>'},
licenses:{title:"Open Source & Licenses",lead:"AbsloVid stands on open-source work. Credit where it is due.",
 body:'<p class="mono">engine: FFmpeg.wasm · single-threaded core by default (multi-threaded when cross-origin isolation is available)</p><h2>FFmpeg</h2><p>Video processing uses <strong>FFmpeg</strong> via the <strong>FFmpeg.wasm</strong> WebAssembly build (@ffmpeg/ffmpeg, @ffmpeg/core, @ffmpeg/util). FFmpeg is licensed under the GNU Lesser General Public License (LGPL) v2.1 or later, with some components under the GNU General Public License (GPL). Source: ffmpeg.org and github.com/ffmpegwasm/ffmpeg.wasm.</p>'+
 '<h2>Codecs and libraries inside the core</h2><ul><li><strong>libx264</strong> — H.264 encoder, GPL v2 or later.</li><li><strong>libvpx</strong> — VP8/VP9 encoder, BSD-style licence.</li><li><strong>libmp3lame</strong> — MP3 encoder, LGPL.</li><li><strong>libvorbis / libopus</strong> — audio codecs, BSD-style licences.</li><li><strong>libwebp</strong> — WebP, BSD-style licence.</li><li><strong>FreeType / FriBidi / libass</strong> — text rendering for captions and titles.</li><li><strong>DejaVu Sans</strong> — caption font, permissive licence.</li></ul>'+
 '<h2>Other libraries</h2><ul><li><strong>JSZip</strong> — ZIP creation for multi-file results, MIT/GPLv3 dual licence.</li>'+
 '<li><strong>Fonts</strong> — Bricolage Grotesque, Manrope and IBM Plex Mono, SIL Open Font License.</li></ul>'+
 '<p>Full licence texts are available from each project. If you redistribute this site, the GPL components require you to offer corresponding source.</p>'}
};
function sitemapXml(){
 var base="https://vid.abslorank.top/";
 var urls=["","tools/","guides/"];
 CATEGORIES.forEach(function(c){urls.push("category/"+c.id+"/");});
 TOOLS.forEach(function(t){urls.push("tool/"+t.id+"/");});
 LANDINGS.forEach(function(l){urls.push("tool/"+l.slug+"/");});
 GUIDES.forEach(function(g){urls.push("guide/"+g.slug+"/");});
 Object.keys(INFO_PAGES).forEach(function(k){urls.push("page/"+k+"/");});
 urls.push("page/sitemap/");
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  urls.map(function(u){return "  <url><loc>"+base+u+"</loc></url>";}).join("\n")+"\n</urlset>\n";
}
function robotsTxt(){
 var base="https://vid.abslorank.top/";
 return "User-agent: *\nAllow: /\nDisallow: /coming-soon/\n\nSitemap: "+base+"sitemap.xml\n";
}
function headersTxt(){
 return "# Cloudflare Pages / Netlify _headers — enables the multi-threaded FFmpeg core.\n"+
 "/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n";
}
function adsTxt(){
 return "# ads.txt — no advertising programme is active yet.\n# Add the real publisher line here only after AdSense approval.\n# google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0\n";
}
function renderInfoPage(id){
 if(id==="sitemap"||id==="robots"||id==="headers"||id==="ads"){
  var conf={sitemap:["Sitemap","sitemap.xml",sitemapXml(),"application/xml"],
            robots:["Robots.txt","robots.txt",robotsTxt(),"text/plain"],
            headers:["_headers (deployment)","_headers",headersTxt(),"text/plain"],
            ads:["ads.txt","ads.txt",adsTxt(),"text/plain"]}[id];
  setMeta(conf[0]+" | AbsloVid","AbsloVid "+conf[0]+".",{},"noindex, follow");
  var htmlSitemap="";
  if(id==="sitemap"){
   htmlSitemap='<h2>HTML sitemap</h2><h3>Tools</h3><ul>'+TOOLS.map(function(t){return '<li><a href="/tool/'+t.id+'/">'+esc(t.name)+'</a></li>';}).join("")+'</ul>'+
    '<h3>Landing pages</h3><ul>'+LANDINGS.map(function(l){return '<li><a href="/tool/'+l.slug+'/">'+esc(l.name)+'</a></li>';}).join("")+'</ul>'+
    '<h3>Guides</h3><ul>'+GUIDES.map(function(g){return '<li><a href="/guide/'+g.slug+'/">'+esc(g.title)+'</a></li>';}).join("")+'</ul>'+
    '<h3>Company & legal</h3><ul>'+Object.keys(INFO_PAGES).map(function(k){return '<li><a href="/page/'+k+'/">'+esc(INFO_PAGES[k].title)+'</a></li>';}).join("")+
    '<li><a href="/coming-soon/">Coming soon</a></li><li><a href="/page/robots/">Robots.txt</a></li><li><a href="/page/headers/">_headers</a></li><li><a href="/page/ads/">ads.txt</a></li></ul>';
  }
  app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><span>'+esc(conf[0])+'</span></nav>'+
   '<div class="info"><h1>'+esc(conf[0])+'</h1>'+
   '<div class="actions" style="margin:18px 0"><button class="btn primary" id="dlMeta">'+icon("download",16)+' Download '+esc(conf[1])+'</button></div>'+
   '<div class="code-box">'+esc(conf[2])+'</div>'+htmlSitemap+'</div></div>';
  $("#dlMeta").addEventListener("click",function(){downloadBlob(new Blob([conf[2]],{type:conf[3]}),conf[1]);});
  return;
 }
 var page=INFO_PAGES[id];
 if(!page){render404();return;}
 setMeta(page.title+" | AbsloVid",page.lead,{"@context":"https://schema.org","@type":"WebPage","name":page.title});
 app.innerHTML='<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span><span>'+esc(page.title)+'</span></nav>'+
  '<div class="info"><h1>'+esc(page.title)+'</h1><p class="lead">'+esc(page.lead)+'</p>'+page.body+'</div></div>';
 var form=$("#contactForm");
 if(form)form.addEventListener("submit",function(e){
  e.preventDefault();
  var subject=encodeURIComponent("[AbsloVid] "+$("#cfTopic").value+" — "+$("#cfName").value);
  var body=encodeURIComponent($("#cfMsg").value+"\n\n— "+$("#cfName").value);
  var a=document.createElement("a");
  a.href="mailto:info@abslorank.top?subject="+subject+"&body="+body;
  document.body.appendChild(a);a.click();a.remove();
 });
}
function render404(){
 setMeta("Page not found | AbsloVid","That page does not exist. Browse the tools instead.",{},"noindex, follow");
 app.innerHTML='<div class="wrap"><div class="info" style="text-align:left"><p class="tc">ERROR · 00:00:404</p>'+
  '<h1 style="margin-top:8px">That frame is missing</h1><p class="lead">The page you asked for does not exist — it may have been renamed when tools were consolidated.</p>'+
  '<div class="actions"><a class="btn primary big" href="/tools/">Browse all tools</a><a class="btn ghost big" href="/">Go home</a></div>'+
  '<h2>Popular right now</h2><div class="alt-links">'+TOOLS.filter(function(t){return t.pop;}).slice(0,6).map(function(t){
   return '<a href="/tool/'+t.id+'/">'+esc(t.name)+'</a>';}).join("")+'</div></div></div>';
}
function downloadBlob(blob,name){
 var url=URL.createObjectURL(blob);
 var a=document.createElement("a");
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(function(){URL.revokeObjectURL(url);},4000);
}
function searchTools(q){
 q=q.toLowerCase().trim();if(!q)return[];
 var hits=TOOLS.filter(function(t){
  return (t.name+" "+(t.keywords||"")+" "+catById(t.cat).name).toLowerCase().indexOf(q)>-1;
 }).map(function(t){return {id:t.id,name:t.name,icon:t.icon,cat:catById(t.cat).name};});
 LANDINGS.forEach(function(l){
  if(l.name.toLowerCase().indexOf(q)>-1)hits.push({id:l.slug,name:l.name,icon:"convert",cat:"Convert"});
 });
 return hits.slice(0,8);
}
function attachSearch(input,drop){
 if(!input||!drop)return;
 function draw(){
  var q=input.value,results=searchTools(q);
  if(!q.trim()){drop.hidden=true;return;}
  drop.hidden=false;
  drop.innerHTML=results.length?results.map(function(t){
   return '<button type="button" data-tool="'+t.id+'">'+icon(t.icon,16)+'<span>'+esc(t.name)+'</span><span class="cat">'+esc(t.cat)+'</span></button>';
  }).join(""):'<div class="none">No tools match “'+esc(q)+'”. Press Enter to browse all tools.</div>';
  $$("button[data-tool]",drop).forEach(function(b){
   b.addEventListener("mousedown",function(e){e.preventDefault();drop.hidden=true;input.value="";navigate("/tool/"+b.getAttribute("data-tool")+"/");});
  });
 }
 input.addEventListener("input",draw);
 input.addEventListener("focus",draw);
 input.addEventListener("blur",function(){setTimeout(function(){drop.hidden=true;},150);});
 input.addEventListener("keydown",function(e){
  if(e.key==="Enter"){drop.hidden=true;navigate("/tools/?q="+encodeURIComponent(input.value));}
  if(e.key==="Escape")drop.hidden=true;
 });
}

/* ===== tool page ===== */
function controlHtml(c){
 var id="ctl-"+c.k;
 if(c.type==="advanced"){
  return '<details class="advanced"><summary>'+esc(c.label)+'</summary><div class="settings">'+c.controls.map(controlHtml).join("")+'</div></details>';
 }
 if(c.type==="formatgrid"){
  return '<div class="field" style="grid-column:1/-1"><label>'+esc(c.label)+'</label><div class="format-grid" data-formatgrid="'+c.k+'" role="group" aria-label="'+esc(c.label)+'">'+
   c.opts.map(function(o){return '<button type="button" data-v="'+esc(o[0])+'" class="'+(String(o[0])===String(c.val)?"on":"")+'">'+esc(o[1])+'<small>'+esc(o[2]||"")+'</small></button>';}).join("")+
   '</div></div>';
 }
 if(c.type==="select"){
  return '<div class="field"><label for="'+id+'">'+esc(c.label)+'</label><select id="'+id+'" data-k="'+c.k+'">'+
   c.opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(c.val)?" selected":"")+'>'+esc(o[1])+'</option>';}).join("")+
   '</select>'+(c.hint?'<p class="hint">'+esc(c.hint)+'</p>':"")+'</div>';
 }
 if(c.type==="seg"){
  return '<div class="field"><label>'+esc(c.label)+'</label><div class="seg" data-seg="'+c.k+'" role="group" aria-label="'+esc(c.label)+'">'+
   c.opts.map(function(o){return '<button type="button" data-v="'+esc(o[0])+'" class="'+(String(o[0])===String(c.val)?"on":"")+'">'+esc(o[1])+'</button>';}).join("")+
   '</div>'+(c.hint?'<p class="hint">'+esc(c.hint)+'</p>':"")+'</div>';
 }
 if(c.type==="range"){
  return '<div class="field"><label for="'+id+'">'+esc(c.label)+'</label>'+
   '<input type="range" id="'+id+'" data-k="'+c.k+'" min="'+c.min+'" max="'+c.max+'" step="1" value="'+c.val+'">'+
   '<p class="range-val"><b data-range-val="'+c.k+'">'+c.val+(c.unit||"")+'</b></p>'+
   (c.hint?'<p class="hint">'+esc(c.hint)+'</p>':"")+'</div>';
 }
 if(c.type==="check"){
  return '<div class="field check"><input type="checkbox" id="'+id+'" data-k="'+c.k+'"'+(c.val?" checked":"")+'><label for="'+id+'">'+esc(c.label)+
   (c.hint?'<span class="hint" style="display:block;font-weight:500">'+esc(c.hint)+'</span>':"")+'</label></div>';
 }
 if(c.type==="color"){
  return '<div class="field"><label for="'+id+'">'+esc(c.label)+'</label>'+
   '<input type="color" id="'+id+'" data-k="'+c.k+'" value="'+esc(c.val)+'" style="width:72px;height:44px;border:1px solid var(--border-strong);border-radius:6px;padding:4px;background:var(--field)"></div>';
 }
 var type=c.type==="number"?"number":"text";
 return '<div class="field"><label for="'+id+'">'+esc(c.label)+'</label>'+
  '<input type="'+type+'" id="'+id+'" data-k="'+c.k+'" value="'+esc(c.val==null?"":c.val)+'" step="any">'+
  (c.hint?'<p class="hint">'+esc(c.hint)+'</p>':"")+'</div>';
}
function flattenControls(controls){
 var out=[];
 (controls||[]).forEach(function(c){
  if(c.type==="advanced")out=out.concat(flattenControls(c.controls));
  else out.push(c);
 });
 return out;
}
var TOOL_GUIDES={
 "video-compressor":["compress-video-for-whatsapp","compress-video-for-discord-and-email","compress-without-losing-quality","video-bitrate-explained"],
 "trim-cut-split":["how-to-trim-a-video","compress-video-for-discord-and-email"],
 "video-converter":["mp4-vs-mov-vs-webm","h264-vs-h265"],
 "video-to-audio":["how-to-extract-audio-from-video","mp4-vs-mov-vs-webm"],
 "video-to-gif":["make-a-gif-from-a-video"],
 "gif-maker":["make-a-gif-from-a-video"],"gif-to-video":["make-a-gif-from-a-video"],
 "crop-video":["best-video-sizes-for-social"],"resize-video":["best-video-sizes-for-social"],
 "merge-videos":["how-to-trim-a-video"],"extract-frames":["best-video-sizes-for-social"],
 "thumbnail-maker":["best-video-sizes-for-social"],"youtube-thumbnail":["best-video-sizes-for-social"]
};
function renderTool(slug){
 var landing=landingBySlug(slug);
 var t=landing?toolById(landing.tool):toolById(slug);
 if(!t){render404();return;}
 var cat=catById(t.cat),faqs=toolFaqs(t,landing);
 var title=landing?landing.name:t.name;
 var intro=landing?landing.intro:t.desc;
 setMeta((t.seoTitle&&!landing?t.seoTitle:title)+" Online Free — No Upload | AbsloVid",
  intro+" Free, no sign-up, processed locally in your browser.",
  {"@context":"https://schema.org","@graph":[
   {"@type":"WebApplication","name":title+" — AbsloVid","applicationCategory":"MultimediaApplication",
    "operatingSystem":"Any (web browser)","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"description":intro},
   {"@type":"BreadcrumbList","itemListElement":[
    {"@type":"ListItem","position":1,"name":"Home","item":"https://vid.abslorank.top/"},
    {"@type":"ListItem","position":2,"name":cat.name,"item":"https://vid.abslorank.top/category/"+cat.id+"/"},
    {"@type":"ListItem","position":3,"name":title,"item":"https://vid.abslorank.top/tool/"+slug+"/"}]},
   {"@type":"FAQPage","mainEntity":faqs.map(function(f){
    return {"@type":"Question","name":f.q,"acceptedAnswer":{"@type":"Answer","text":f.a}};})}
  ]});
 recentTools=[t.id].concat(recentTools.filter(function(id){return id!==t.id;})).slice(0,5);
 var html='<div class="wrap">'+
  '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span class="sep">/</span>'+
  '<a href="/category/'+cat.id+'/">'+esc(cat.name)+'</a><span class="sep">/</span><span>'+esc(title)+'</span></nav>'+
  '<div class="tool-head"><p class="tc">'+esc(cat.name.toUpperCase())+' · RUNS ON YOUR DEVICE</p>'+
  '<h1 style="margin-top:6px">'+esc(title)+'</h1><p class="intro">'+esc(intro)+'</p>';
 if(t.method)html+='<p style="margin-top:13px"><span class="badge method">How it works</span> <span style="color:var(--muted);font-size:14.5px">'+esc(t.method)+'</span></p>';
 html+='<div class="privacy-line">'+icon("lock",16)+'<span><strong>No upload — your video opens instantly on your device</strong> and never leaves it. Processing happens in this browser tab; the download is instant too, because the result is already here. Limit on this device: '+MAX_LABEL+' per file'+(IS_MOBILE?" (mobile)":"")+'.</span></div>';
 html+='</div><div class="ad-slot" data-ad-slot="in-content" aria-hidden="true"></div><div id="workspace"></div>';
 html+='<div class="two-col"><div class="prose"><h2>How to use the '+esc(title)+'</h2><ol>'+
  toolSteps(t).map(function(s){return '<li>'+esc(s)+'</li>';}).join("")+'</ol>'+
  '<h3>Good to know</h3><p>'+esc(goodToKnow(t,landing))+'</p></div>'+
  '<aside class="side-card"><h3>Why use this tool</h3><ul>'+
  toolFeatures(t).map(function(f){return '<li>'+icon("check",15)+'<span>'+esc(f)+'</span></li>';}).join("")+
  '</ul></aside></div>';
 html+='<section class="block"><div class="sec-head"><div><h2>'+esc(title)+' — FAQ</h2></div></div>'+faqHtml(faqs)+'</section>';
 var relGuides=(TOOL_GUIDES[t.id]||[]).map(function(gs){var g=null;GUIDES.forEach(function(x){if(x.slug===gs)g=x;});return g;}).filter(Boolean);
 if(relGuides.length)html+='<section class="block"><div class="sec-head"><div><h2>Guides for this tool</h2></div><a class="more" href="/guides/">All guides →</a></div><div class="grid c3">'+relGuides.map(guideCard).join("")+'</div></section>';
 html+='<section class="block"><div class="sec-head"><div><h2>Related tools</h2></div>'+
  '<a class="more" href="/category/'+cat.id+'/">All '+esc(cat.name)+' tools →</a></div>'+
  '<div class="grid">'+relatedTools(t,4).map(toolCard).join("")+'</div></section>';
 html+='</div>';
 app.innerHTML=html;
 if(t.id==="subtitle-editor")renderSubEditor(t);
 else if(t.id==="srt-to-vtt")renderSrtVtt(t);
 else if(t.id==="youtube-thumbnail")renderYtThumb(t);
 else renderWorkspace(t,landing);
}

function renderWorkspace(t,landing){
 var S={tool:t,files:[],second:null,meta:{},busy:false,urls:[],previewUrls:[],resultUrls:[],startedAt:0,probedFile:null,trimEndTouched:false};
 var accept=t.accept||VIDEO_ACCEPT;
 var ws=$("#workspace");
 ws.innerHTML='<div class="workspace'+(t.id==="video-compressor"?" ws-compressor":"")+'">'+
  '<div id="dropArea"></div><div id="fileList"></div><div id="previewArea"></div>'+
  (t.timeline?'<div id="timelineArea"></div>':"")+
  (t.second?'<div id="secondArea" style="margin-top:16px"></div>':"")+
  '<div id="extraPanel"></div>'+
  (t.controls&&t.controls.length?'<div hidden class="settings'+(t.id==="video-compressor"?" compressor-settings":"")+'" id="settings"><h3>'+(t.id==="video-compressor"?"How small do you want it?":"Settings")+'</h3>'+t.controls.map(controlHtml).join("")+
   (t.id==="video-compressor"?'<div class="estimate" id="estimate">Add a video to see the estimated output size.</div>':"")+'</div>':"")+
  '<div id="alertArea"></div>'+
  '<div class="progress-wrap" id="progressWrap"><div class="progress-track"><div class="progress-fill indet" id="progressFill"></div></div>'+
  '<div class="progress-label"><span id="progressText" aria-live="polite">Processing…</span><span class="mono" id="progressPct"></span></div></div>'+
  '<div hidden class="actions" id="actions">'+
   (t.id==="video-compressor"?'<span class="action-status" id="actionStatus">Ready — no upload needed</span>':"")+
   '<button class="btn primary big" id="processBtn" disabled>'+icon("zap",17)+' '+esc(t.label||"Start processing")+'</button>'+
   '<button class="btn danger-ghost" id="cancelBtn" hidden>'+icon("x",16)+' Cancel</button>'+
   '<button class="btn ghost" id="resetBtn">Reset</button>'+
  '</div>'+
  '<div hidden class="sticky-bar" id="stickyBar"><button class="btn primary" id="stickyProcess" disabled>'+esc(t.label||"Start")+'</button></div>'+
  '<div id="resultArea"></div></div>';

 var dropArea=$("#dropArea"),fileList=$("#fileList"),previewArea=$("#previewArea");
 function alertBox(kind,msg,log){
  $("#alertArea").innerHTML=msg?'<div class="alert '+kind+'" role="alert">'+icon(kind==="error"?"x":kind==="warn"?"clock":"check",17)+'<span>'+esc(msg)+techLogHtml(log)+'</span></div>':"";
 }
 function makeUrl(blob,list){var u=trackBlobUrl(URL.createObjectURL(blob));if(list)list.push(u);return u;}
 function showDrop(){
  dropArea.innerHTML='<div class="dropzone" id="dz">'+
   '<span class="ic">'+icon(t.multiple?"layers":"upload",25)+'</span>'+
   '<h3>Drag &amp; drop your '+(t.acceptLabel||(t.multiple?"files":"video"))+' here</h3>'+
   '<p>Or browse, or paste from the clipboard. No upload — your video opens instantly on your device. Up to '+MAX_LABEL+' on this device.</p>'+
   '<button class="btn primary" type="button" id="browseBtn">'+icon("upload",16)+' Browse '+(t.multiple?"files":"file")+'</button></div>';
  var dz=$("#dz");
  $("#browseBtn").addEventListener("click",function(e){e.stopPropagation();pickFile(accept,t.multiple,addFiles);});
  dz.addEventListener("click",function(){pickFile(accept,t.multiple,addFiles);});
  dz.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();pickFile(accept,t.multiple,addFiles);}});
  ["dragover","dragenter"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag");});});
  ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag");});});
  dz.addEventListener("drop",function(e){addFiles(Array.prototype.slice.call(e.dataTransfer.files));});
 }
 document.onpaste=function(e){
  var files=e.clipboardData&&e.clipboardData.files;
  if(files&&files.length)addFiles(Array.prototype.slice.call(files));
 };
 function validate(file){
  var ext=extOf(file.name);
  if(file.size>MAX_FILE)return "“"+file.name+"” is "+fmtBytes(file.size)+", over the "+MAX_LABEL+" limit for this device. Why so low? Processing runs in your browser tab, which must hold the whole file, the result and working copies in memory at once — past this size the tab usually crashes mid-job and you lose everything, so we stop it upfront instead. Split or trim the video into smaller parts first (our Trim / Split tool handles up to "+MAX_LABEL+" per part), or process it in parts.";
  if(file.size===0)return "“"+file.name+"” is empty (0 bytes). Pick a different file.";
  if(t.id==="gif-to-video"&&ext!=="gif")return "“"+file.name+"” is not a GIF. This tool converts animated GIFs to video — for video files, try the Video Converter.";
  if(t.accept===IMAGE_ACCEPT&&!/^(jpg|jpeg|png|webp|bmp|gif)$/.test(ext))return "“"+file.name+"” does not look like an image. Add JPG, PNG or WebP images.";
  if(!t.accept&&!/^(mp4|mov|webm|mkv|avi|m4v|mpg|mpeg|wmv|flv|3gp|ts|gif)$/.test(ext)&&file.type.indexOf("video")!==0)
   return "“"+file.name+"” does not look like a video file. Supported: MP4, MOV, WebM, MKV, AVI and similar. If the extension is unusual, rename it to .mp4 only if it really is an MP4.";
  return null;
 }
 function addFiles(input){
  if(S.busy){alertBox("warn","A job is processing right now — wait for it to finish or press Cancel before adding another file.");return;}
  var list=Array.isArray(input)?input:(input?[input]:[]);
  if(!list.length)return;
  for(var i=0;i<list.length;i++){var err=validate(list[i]);if(err){alertBox("error",err);return;}}
  alertBox("","");
  if(!t.multiple){revokeBlobUrls(S.previewUrls);revokeBlobUrls(S.resultUrls);$("#resultArea").innerHTML="";S.probedFile=null;S.trimEndTouched=false;}
  if(t.multiple)S.files=S.files.concat(list);else S.files=[list[0]];
  var total=S.files.reduce(function(a,f){return a+f.size;},0);
  if(total>200*1024*1024)alertBox("warn","Heads up: "+fmtBytes(total)+" total is heavy for in-browser processing"+(IS_MOBILE?" on a phone — it can take a long time and needs plenty of free memory; if the tab crashes, trim the video into smaller parts first":"")+". Keep this tab open and in focus. You can cancel at any time.");
  if(t.id==="reverse-video")alertBox("warn","Reverse holds every frame in memory. Short clips (under ~90 seconds) work best; longer videos will be refused with an explanation.");
  if(t.id==="video-compressor"&&S.files.length){
   var presetNow=collectVals().preset||"custom";
   if(presetNow==="custom")applyPreset("custom");else applyPreset(presetNow);
  }
  drawFiles();drawPreview();updateProcessBtn();updateEstimate();
  if(t.kind==="ffmpeg"&&typeof ensureEngineScripts==="function")ensureEngineScripts().catch(function(){});
 }
 function drawFiles(){
  var has=S.files.length>0;
  var st=$("#settings");if(st)st.hidden=!has;
  var ac=$("#actions");if(ac)ac.hidden=!has;
  var sb=$("#stickyBar");if(sb)sb.hidden=!has;
  if(!has){fileList.innerHTML="";showDrop();return;}
  dropArea.innerHTML=t.multiple?'<div style="margin-bottom:12px"><button class="btn ghost" id="addMoreBtn">'+icon("upload",15)+' Add more files</button></div>':"";
  if(t.multiple)$("#addMoreBtn").addEventListener("click",function(){pickFile(accept,true,addFiles);});
  fileList.innerHTML=S.files.map(function(f,i){
   return '<div class="file-row"><span class="ic">'+icon(t.multiple&&t.accept===IMAGE_ACCEPT?"image":"film",18)+'</span>'+
    '<div class="meta"><div class="name">'+(t.multiple?(i+1)+". ":"")+esc(f.name)+'</div>'+
    '<div class="sub">'+fmtBytes(f.size)+'<span data-meta-sub="'+i+'"></span></div>'+
    '<div class="file-status" data-file-status="'+i+'">Ready — no upload needed, it is already on your device</div>'+
    '<div class="file-track"><div class="file-fill" data-file-fill="'+i+'"></div></div></div>'+
    (t.id==="merge-videos"&&S.files.length>1?
     '<button class="row-btn" data-up="'+i+'" aria-label="Move up" '+(i===0?"disabled style='opacity:.35'":"")+'>'+icon("up",15)+'</button>'+
     '<button class="row-btn" data-down="'+i+'" aria-label="Move down" '+(i===S.files.length-1?"disabled style='opacity:.35'":"")+'>'+icon("down",15)+'</button>':"")+
    '<button class="row-btn" data-remove="'+i+'" aria-label="Remove '+esc(f.name)+'">'+icon("x",15)+'</button></div>';
  }).join("");
  $$("[data-remove]",fileList).forEach(function(b){
   b.addEventListener("click",function(){if(S.busy)return;S.files.splice(+b.getAttribute("data-remove"),1);S.probedFile=null;drawFiles();drawPreview();updateProcessBtn();updateEstimate();});
  });
  $$("[data-up]",fileList).forEach(function(b){
   b.addEventListener("click",function(){var i=+b.getAttribute("data-up");if(i>0){var tmp=S.files[i-1];S.files[i-1]=S.files[i];S.files[i]=tmp;drawFiles();}});
  });
  $$("[data-down]",fileList).forEach(function(b){
   b.addEventListener("click",function(){var i=+b.getAttribute("data-down");if(i<S.files.length-1){var tmp=S.files[i+1];S.files[i+1]=S.files[i];S.files[i]=tmp;drawFiles();}});
  });
 }
 function drawPreview(){
  revokeBlobUrls(S.previewUrls);
  previewArea.innerHTML="";
  var tl=$("#timelineArea");if(tl)tl.innerHTML="";
  if(!S.files.length){S.meta={};return;}
  var f=S.files[0],ext=extOf(f.name);
  var url=makeUrl(f,S.previewUrls);
  if(t.multiple&&t.accept===IMAGE_ACCEPT){
   previewArea.innerHTML='<div class="frames-grid">'+S.files.map(function(file,i){
    var u=makeUrl(file,S.previewUrls);
    return '<figure><img src="'+u+'" alt="Image '+(i+1)+': '+esc(file.name)+'"><figcaption><span>'+(i+1)+'. '+esc(file.name)+'</span></figcaption></figure>';
   }).join("")+'</div>';
   return;
  }
  if(ext==="gif"||/^(jpg|jpeg|png|webp)$/.test(ext)){
   previewArea.innerHTML='<div class="preview-box"><div class="preview-wrap"><img src="'+url+'" alt="Preview of '+esc(f.name)+'"></div></div>';
   return;
  }
  previewArea.innerHTML='<div class="preview-box"><div class="preview-wrap" id="previewWrap">'+
   '<video id="previewVideo" controls playsinline preload="metadata" src="'+url+'"></video>'+
   (t.cropper?'<div class="crop-box" id="cropBox" hidden></div>':"")+'</div>'+
   '<div class="preview-cap" id="previewCap"></div></div>';
  var vid=$("#previewVideo");
  vid.addEventListener("loadedmetadata",function(){
   var prev=S.meta&&S.probedFile===f?S.meta:{};
   S.meta=Object.assign({},prev,{
    duration:(isFinite(vid.duration)&&vid.duration>0)?vid.duration:(prev.duration||0),
    width:vid.videoWidth||prev.width||0,height:vid.videoHeight||prev.height||0});
   syncTrimEnd();
   var cap=$("#previewCap");
   if(cap)cap.innerHTML=(vid.videoWidth?'<span>'+vid.videoWidth+'×'+vid.videoHeight+'</span>':"")+'<span>'+fmtTC(vid.duration)+'</span>';
   var sub=$('[data-meta-sub="0"]');
   if(sub&&vid.videoWidth)sub.textContent=" · "+vid.videoWidth+"×"+vid.videoHeight+" · "+fmtTime(vid.duration);
   if(t.timeline)drawTimeline(vid);
   if(t.cropper)drawCropBox(vid);
   drawExtraPanel(vid);
   updateEstimate();
  });
  vid.addEventListener("error",function(){
   var cap=$("#previewCap");
   if(cap)cap.innerHTML='<span>Preview unavailable for this format in your browser — reading the file details with the engine instead…</span>';
   /* Preview cannot decode it (MKV/HEVC/AVI in some browsers): probe
      with the engine now so duration/codecs/tracks and defaults such
      as the trim end time are correct before Process is pressed. */
   if(t.id==="video-compressor"||t.id==="video-converter"||t.id==="trim-cut-split")
    ensureProbe(null).then(function(ok){
     if(!ok&&cap)cap.innerHTML='<span>Preview unavailable for this format in your browser — processing should still work: the engine reads the file itself when you press Process.</span>';
    });
  });
 }
 function ensureProbe(ui){
  if(!S.files[0]||S.probedFile===S.files[0])return Promise.resolve(true);
  if(S.probePromise)return S.probePromise;
  var file=S.files[0];
  S.probePromise=probeFile(file,ui).then(function(probed){
   S.probePromise=null;
   if(probed&&S.files[0]===file){S.probedFile=file;applyProbe(probed);return true;}
   return false;
  },function(e){S.probePromise=null;throw e;});
  return S.probePromise;
 }
 function syncTrimEnd(){
  if(t.id!=="trim-cut-split"||S.trimEndTouched)return;
  var dur=S.meta.duration||0;
  if(dur>0)setControl("end",Math.round(dur*100)/100);
 }
 function applyProbe(meta){
  if(!meta)return;
  var m=S.meta||{};
  if(meta.duration>0&&!(isFinite(m.duration)&&m.duration>0))m.duration=meta.duration;
  if(meta.width&&!m.width){
   var swap=meta.rotation===90||meta.rotation===-90||meta.rotation===270;
   m.width=swap?meta.height:meta.width;m.height=swap?meta.width:meta.height;
  }
  ["fps","vcodec","acodec","hasAudio","hasSubtitles","subtitleCodecs","rotation"].forEach(function(k){
   if(meta[k]!=null)m[k]=meta[k];
  });
  m.probed=true;S.meta=m;
  var cap=$("#previewCap");
  if(cap&&(meta.vcodec||meta.acodec)){
   cap.innerHTML='<span>'+(m.width?m.width+"×"+m.height+" · ":"")+fmtTC(m.duration)+
    (meta.vcodec?" · "+esc(meta.vcodec.toUpperCase()):"")+(meta.fps?" "+Math.round(meta.fps)+"fps":"")+
    (meta.hasAudio?" · audio "+esc((meta.acodec||"").toUpperCase()):" · no audio track")+
    (meta.hasSubtitles?" · subtitles ("+esc((meta.subtitleCodecs||[]).join(", "))+")":"")+'</span>';
  }
  var sub=$('[data-meta-sub="0"]');
  if(sub&&m.width)sub.textContent=" · "+m.width+"×"+m.height+" · "+fmtTime(m.duration);
  /* Disable options the probed file makes impossible. */
  if(t.id==="video-compressor"){
   var ca=$("#ctl-copyAudio");
   if(ca&&(meta.hasAudio===false||(meta.acodec&&meta.acodec!=="aac"&&meta.acodec!=="mp3"))){
    ca.disabled=true;
    ca.title=meta.hasAudio===false?"This video has no audio track":"Original audio ("+meta.acodec+") will be re-encoded to AAC so the MP4 plays everywhere";
   }else if(ca){ca.disabled=false;ca.title="";}
  }
  syncTrimEnd();
  if(S.refreshTimeline)S.refreshTimeline();
  updateEstimate();
 }
 function drawTimeline(vid){
  var area=$("#timelineArea");if(!area)return;
  var dur=S.meta.duration||0;
  area.innerHTML='<div class="timeline"><div class="track" id="tlTrack" role="slider" aria-label="Video timeline" tabindex="0">'+
   '<div class="sel" id="tlSel"></div><div class="playhead" id="tlHead" style="left:0"></div></div>'+
   '<div class="times"><span id="tlStart">00:00:00:00</span><span id="tlNow">00:00:00:00</span><span>'+fmtTC(dur)+'</span></div>'+
   '<p class="keys">Click the timeline to seek. Press <kbd>[</kbd> to set start at the playhead, <kbd>]</kbd> for end, <kbd>Space</kbd> to play/pause.</p></div>';
  var track=$("#tlTrack"),sel=$("#tlSel"),head=$("#tlHead");
  function refresh(){
   var v=collectVals(),start=clamp(num(v.start,0),0,dur),end=num(v.end,0);
   if(v.mode==="trim"&&end<=0)end=dur;
   end=clamp(end,0,dur);
   sel.style.left=(dur?start/dur*100:0)+"%";
   sel.style.width=(dur?Math.max(0,(end-start)/dur*100):0)+"%";
   $("#tlStart").textContent=fmtTC(start)+" → "+fmtTC(end);
  }
  vid.addEventListener("timeupdate",function(){
   head.style.left=(dur?vid.currentTime/dur*100:0)+"%";
   $("#tlNow").textContent=fmtTC(vid.currentTime);
  });
  track.addEventListener("click",function(e){
   var r=track.getBoundingClientRect();
   vid.currentTime=clamp((e.clientX-r.left)/r.width,0,1)*dur;
  });
  track.addEventListener("keydown",function(e){
   if(e.key==="["){setControl("start",vid.currentTime.toFixed(2));refresh();}
   else if(e.key==="]"){setControl("end",vid.currentTime.toFixed(2));refresh();}
   else if(e.key===" "){e.preventDefault();if(vid.paused)vid.play();else vid.pause();}
   else if(e.key==="ArrowLeft"){vid.currentTime=Math.max(0,vid.currentTime-1);}
   else if(e.key==="ArrowRight"){vid.currentTime=Math.min(dur,vid.currentTime+1);}
  });
  ["ctl-start","ctl-end"].forEach(function(id){
   var el=document.getElementById(id);
   if(el)el.addEventListener("input",refresh);
  });
  S.refreshTimeline=refresh;
  refresh();
 }
 function drawCropBox(vid){
  var box=$("#cropBox"),wrap=$("#previewWrap");
  if(!box||!wrap)return;
  function syncFromControls(){
   var v=collectVals();
   if(v.ratio!=="box"){box.hidden=true;return;}
   box.hidden=false;
   box.style.left=num(v.boxX,25)+"%";box.style.top=num(v.boxY,10)+"%";
   box.style.width=num(v.boxW,50)+"%";box.style.height=num(v.boxH,80)+"%";
  }
  S.syncCropBox=syncFromControls;
  syncFromControls();
  var drag=null;
  box.addEventListener("pointerdown",function(e){
   e.preventDefault();
   var r=wrap.getBoundingClientRect(),br=box.getBoundingClientRect();
   var resize=(e.clientX>br.right-22&&e.clientY>br.bottom-22);
   drag={resize:resize,startX:e.clientX,startY:e.clientY,
    x:num(collectVals().boxX,25),y:num(collectVals().boxY,10),
    w:num(collectVals().boxW,50),h:num(collectVals().boxH,80),rw:r.width,rh:r.height};
   box.setPointerCapture(e.pointerId);
  });
  box.addEventListener("pointermove",function(e){
   if(!drag)return;
   var dx=(e.clientX-drag.startX)/drag.rw*100,dy=(e.clientY-drag.startY)/drag.rh*100;
   if(drag.resize){
    setControl("boxW",clamp(drag.w+dx,5,100-drag.x).toFixed(0));
    setControl("boxH",clamp(drag.h+dy,5,100-drag.y).toFixed(0));
   }else{
    setControl("boxX",clamp(drag.x+dx,0,100-drag.w).toFixed(0));
    setControl("boxY",clamp(drag.y+dy,0,100-drag.h).toFixed(0));
   }
   syncFromControls();
  });
  box.addEventListener("pointerup",function(){drag=null;});
 }
 function drawExtraPanel(vid){
  var panel=$("#extraPanel");
  if(t.id==="thumbnail-maker"){
   panel.innerHTML='<div class="actions" style="margin-top:4px"><button class="btn ghost" id="useFrameBtn">'+icon("camera",15)+' Use current frame time</button>'+
    '<button class="btn ghost" id="captureBtn">'+icon("camera",15)+' Capture screenshot</button>'+
    '<span style="font-size:13.5px;color:var(--muted)">Pause on a strong frame first.</span></div>'+
    '<div id="thumbPreview" style="margin-top:14px"></div><div id="shotsArea"></div>';
   S.shots=S.shots||[];
   $("#useFrameBtn").addEventListener("click",function(){setControl("time",vid.currentTime.toFixed(1));});
   $("#captureBtn").addEventListener("click",function(){
    var canvas=document.createElement("canvas");
    canvas.width=vid.videoWidth;canvas.height=vid.videoHeight;
    canvas.getContext("2d").drawImage(vid,0,0);
    var fmt=collectVals().format||"jpg";
    canvas.toBlob(function(blob){
     if(!blob){alertBox("error","Could not capture that frame. Try pausing the video first.");return;}
     S.shots.push({name:baseName(S.files[0].name)+"-shot-"+(S.shots.length+1)+"."+fmt,blob:blob,cap:"At "+fmtTime(vid.currentTime)});
     var area=$("#shotsArea");
     area.innerHTML='<div class="frames-grid">'+S.shots.map(function(s,i){
      var u=makeUrl(s.blob,S.resultUrls);
      return '<figure><img src="'+u+'" alt="Screenshot '+(i+1)+'"><figcaption><span>'+esc(s.cap)+'</span><a href="'+u+'" download="'+esc(s.name)+'">Download</a></figcaption></figure>';
     }).join("")+'</div>'+(S.shots.length>1?'<div class="actions"><button class="btn ghost" id="zipShotsBtn">'+icon("download",15)+' Download all as ZIP</button></div>':"");
     var zb=$("#zipShotsBtn");
     if(zb)zb.addEventListener("click",async function(){
      var zip=await zipBlobs(S.shots,baseName(S.files[0].name)+"-screenshots.zip");
      downloadBlob(zip.blob,zip.name);
     });
    },fmt==="jpg"?"image/jpeg":"image/png",0.95);
   });
  }
 }
 function drawSecond(){
  if(!t.second)return;
  var area=$("#secondArea");
  if(!S.second){
   area.innerHTML='<div class="dropzone" id="dz2" style="padding:24px 18px">'+
    '<h3 style="font-size:16px;margin-top:0">'+esc(t.second.label)+(t.second.optional?' <span style="color:var(--muted);font-weight:600">(image mode)</span>':"")+'</h3>'+
    '<p>Drag &amp; drop or click to browse. Also processed locally.</p>'+
    '<button class="btn ghost" type="button" id="browse2">Browse file</button></div>';
   var dz=$("#dz2");
   function take(f){if(f){S.second=f;drawSecond();updateProcessBtn();}}
   $("#browse2").addEventListener("click",function(e){e.stopPropagation();pickFile(t.second.accept,false,take);});
   dz.addEventListener("click",function(){pickFile(t.second.accept,false,take);});
   dz.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();pickFile(t.second.accept,false,take);}});
   ["dragover","dragenter"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag");});});
   ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag");});});
   dz.addEventListener("drop",function(e){take(e.dataTransfer.files[0]);});
  }else{
   area.innerHTML='<div class="file-row"><span class="ic">'+icon("doc",18)+'</span>'+
    '<div class="meta"><div class="name">'+esc(S.second.name)+'</div><div class="sub">'+esc(t.second.label)+' · '+fmtBytes(S.second.size)+'</div></div>'+
    '<button class="row-btn" id="removeSecond" aria-label="Remove second file">'+icon("x",15)+'</button></div>';
   $("#removeSecond").addEventListener("click",function(){S.second=null;drawSecond();updateProcessBtn();});
  }
 }
 function collectVals(){
  var vals={};
  flattenControls(t.controls).forEach(function(c){vals[c.k]=c.val;});
  $$("[data-k]",ws).forEach(function(el){
   vals[el.getAttribute("data-k")]=el.type==="checkbox"?el.checked:el.value;
  });
  $$("[data-seg]",ws).forEach(function(group){
   var on=$("button.on",group);
   if(on)vals[group.getAttribute("data-seg")]=on.getAttribute("data-v");
  });
  $$("[data-formatgrid]",ws).forEach(function(group){
   var on=$("button.on",group);
   if(on)vals[group.getAttribute("data-formatgrid")]=on.getAttribute("data-v");
  });
  return vals;
 }
 function setControl(k,v){
  var el=$("#ctl-"+k);
  if(el){el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));}
  var group=$('[data-seg="'+k+'"]');
  if(group)$$("button",group).forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")===String(v));});
  var fg=$('[data-formatgrid="'+k+'"]');
  if(fg)$$("button",fg).forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")===String(v));});
 }
 /* seg / format grid / range wiring */
 $$("[data-seg]",ws).forEach(function(group){
  $$("button",group).forEach(function(b){
   b.addEventListener("click",function(){
    $$("button",group).forEach(function(x){x.classList.remove("on");});
    b.classList.add("on");
    var key=group.getAttribute("data-seg"),val=b.getAttribute("data-v");
    if(t.id==="video-compressor"&&key==="level"){
     setControl("mode","auto"); /* level/quality = explicit Quality mode, target ignored */
     if(val==="low"){setControl("quality",85);setControl("res","orig");}
     if(val==="medium"){setControl("quality",78);}
     if(val==="high"){setControl("quality",45);setControl("res","720");}
    }
    if(t.id==="video-compressor"&&key==="preset")applyPreset(val);
    if(t.id==="video-compressor"&&key==="targetChip"&&val!=="none"&&val!=="custom"){
     setControl("mode","target");setControl("targetMB",val);
     var dur=S.meta.duration||0;
     if(dur>0){
      var vk=(+val*1024*1024*8/dur/1000)*0.97-128;
      setControl("res",vk>=4500?"1080":vk>=1800?"720":vk>=800?"480":"360");
     }
    }
    if(t.id==="video-compressor"&&key==="targetChip"&&val==="custom"){setControl("mode","target");}
    if(S.refreshTimeline)S.refreshTimeline();
    if(S.syncCropBox)S.syncCropBox();
    updateEstimate();
   });
  });
 });
 $$("[data-formatgrid]",ws).forEach(function(group){
  $$("button",group).forEach(function(b){
   b.addEventListener("click",function(){
    $$("button",group).forEach(function(x){x.classList.remove("on");});
    b.classList.add("on");
   });
  });
 });
 $$('input[type="range"]',ws).forEach(function(r){
  r.addEventListener("input",function(){
   var c=flattenControls(t.controls).filter(function(x){return x.k===r.getAttribute("data-k");})[0];
   var label=$('[data-range-val="'+r.getAttribute("data-k")+'"]');
   if(label)label.textContent=r.value+(c&&c.unit?c.unit:"");
   if(t.id==="video-compressor"&&r.getAttribute("data-k")==="reducePct"&&S.files.length){
    var origMB=S.files[0].size/1024/1024;
    var tMB=Math.max(0.1,Math.round(origMB*(1-(+r.value)/100)*10)/10);
    setControl("mode","target");S.applyingPreset=true;setControl("targetMB",tMB);S.applyingPreset=false;
    var presetGroup=$('[data-seg="preset"]');if(presetGroup)$$("button",presetGroup).forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")==="custom");});
    var chip=$('[data-seg="targetChip"]');if(chip)$$("button",chip).forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")==="custom");});
   }
   updateEstimate();
   if(t.liveColor)applyLiveColor();
  });
 });
 $$("select,input",ws).forEach(function(el){
  el.addEventListener("input",function(){
   if(t.id==="trim-cut-split"&&el.getAttribute("data-k")==="end")S.trimEndTouched=true;
   if(t.id==="video-compressor"&&el.getAttribute("data-k")==="targetMB"&&+el.value>0){
    setControl("mode","target");
    if(!S.applyingPreset){var pg=$('[data-seg="preset"]');if(pg)$$("button",pg).forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")==="custom");});}
    syncReduceFromTarget();
   }
   updateEstimate();
  });
  el.addEventListener("change",function(){
   updateEstimate();
   if(S.syncCropBox)S.syncCropBox();
   if(t.liveColor)applyLiveColor();
  });
 });
 function applyLiveColor(){
  var vid=$("#previewVideo");if(!vid)return;
  var v=collectVals();
  var bright=1+num(v.bright,0)/100,contrast=num(v.contrast,100)/100,sat=num(v.sat,100)/100;
  var extra={grayscale:" grayscale(1)",sepia:" sepia(0.8)",invert:" invert(1)",blur:" blur(3px)"}[v.filter]||"";
  vid.style.filter="brightness("+bright+") contrast("+contrast+") saturate("+sat+")"+extra;
 }
 function syncReduceFromTarget(){
  if(!S.files.length)return;
  var el=$("#ctl-targetMB");if(!el||!(+el.value>0))return;
  var pct=Math.round(clamp((1-(+el.value)/(S.files[0].size/1024/1024))*100,0,95));
  var slider=$("#ctl-reducePct");
  if(slider){slider.value=pct;var rl=$('[data-range-val="reducePct"]');if(rl)rl.textContent=pct+"%";}
 }
 function applyPreset(p){
  var origMB=S.files.length?S.files[0].size/1024/1024:0;
  var half=origMB?Math.max(0.1,Math.round(origMB*0.5*10)/10):10;
  var presets={
   custom:{mode:"target",targetMB:half,format:"mp4"},
   email:{mode:"target",targetMB:20,res:"720",format:"mp4"},
   whatsapp:{mode:"target",targetMB:16,res:"720",format:"mp4"},
   discord10:{mode:"target",targetMB:9.5,res:"720",format:"mp4"},
   discord25:{mode:"target",targetMB:24,res:"1080",format:"mp4"},
   instagram:{mode:"target",targetMB:25,res:"1080",format:"mp4"},
   tiktok:{mode:"target",targetMB:25,res:"1080",format:"mp4"},
   youtube:{mode:"target",targetMB:origMB?Math.max(0.1,Math.round(origMB*0.7*10)/10):50,res:"orig",format:"mp4"}
  };
  var cfg=presets[p];if(!cfg)return;
  S.applyingPreset=true;
  Object.keys(cfg).forEach(function(k){setControl(k,cfg[k]);});
  S.applyingPreset=false;
  syncReduceFromTarget();
 }
 function updateEstimate(){
  if(t.id!=="video-compressor")return;
  var box=$("#estimate");if(!box)return;
  if(!S.files.length){box.innerHTML="Add a video to see the estimated output size.";return;}
  var v=collectVals(),orig=S.files[0].size,dur=S.meta.duration||0,est=null,note="";
  if(v.mode==="target"){
   est=num(v.targetMB,10)*1024*1024;
   note="Target-size mode: the result will land at or just under "+num(v.targetMB,10)+" MB (verified after encoding; re-encoded lower if needed).";
   if(est>=orig){est=Math.floor(orig*0.97);note="⚠ Your target ("+num(v.targetMB,10)+" MB) is at or above the original size ("+fmtBytes(orig)+"), so it is capped just under the original — a bigger target would only grow the file. If the result still is not smaller, you will be offered the original to keep.";}
   if(!dur)note+=" Duration is not readable from the preview yet; it will be read by the engine when you press Process.";
  }
  else if(v.mode==="custom"&&dur){est=(num(v.bitrate,1500)+num(v.audioBr,128))*1000/8*dur;note="Based on your bitrate and the video length.";}
  else{
   var crf=38-(num(v.quality,68)-10)/90*20;
   var factor=clamp(Math.pow(2,(23-crf)/6),0.04,1.6);
   est=orig*factor*0.55;
   if(v.res!=="orig"&&S.meta.height&&+v.res<S.meta.height)est*=Math.pow(+v.res/S.meta.height,1.6);
   note="Quality mode — the target size above is ignored and the final size will vary with the content. This is only a rough guess.";
  }
  var pct=orig?Math.round((1-est/orig)*100):0;
  var extra="";
  if(v.mode==="target"&&dur>0){
   var vk2=(num(v.targetMB,10)*1024*1024*8/dur/1000)*0.94-Math.min(num(v.audioBr,128),64);
   var sug=vk2>=4500?"1080p":vk2>=1800?"720p":vk2>=800?"480p":"360p";
   extra="<br><span style='font-size:13.5px'>Sensible resolution at this size: <b>"+sug+"</b>.</span>";
   if(vk2<500){
    var alt=num(v.targetMB,10)<10?10:num(v.targetMB,10)<16?16:25;
    extra+=" <span style='font-size:13.5px;color:var(--warning);font-weight:700'>Very small target for "+fmtTime(dur)+" — quality will drop visibly; "+alt+" MB would look cleaner.</span>";
   }
  }
  /* Honest time estimate: encode time scales with duration x pixels.
     Model calibrated on WASM encodes: single-thread ~0.22x realtime at
     720p Balanced, multi-thread scales with cores (capped). Shown as a
     range; weak devices can be slower. */
  var timeNote="";
  if(dur>0&&S.meta.width&&S.meta.height){
   var outH=(v.res!=="orig"&&+v.res<S.meta.height)?+v.res:S.meta.height;
   var pix=(S.meta.width*(outH/S.meta.height))*outH;
   var mt=!!window.crossOriginIsolated;
   var cores=navigator.hardwareConcurrency||4;
   var rt=0.22*(921600/Math.max(pix,1)); /* x realtime, ST balanced 720p */
   if(v.speed==="fast")rt*=1.7; else if(v.speed!=="best")rt*=0.75; /* Balanced=veryfast since 2 Jan 2027 */
   if(v.speed==="best")rt*=0.35;
   if(mt)rt*=Math.min(cores,8)*0.62;
   if(IS_MOBILE)rt*=0.55;
   var secs=dur/Math.max(rt,0.01);
   function fmtDur(x){if(x<90)return Math.max(5,Math.round(x))+" sec";if(x<5400)return Math.round(x/60)+" min";return (x/3600).toFixed(1)+" hours";}
   timeNote="<br><span style='font-size:13px'>Estimated time on this device: <b>roughly "+fmtDur(secs*0.7)+"–"+fmtDur(secs*1.5)+"</b> ("+(mt?"multi-threaded engine":"single-threaded engine")+", "+fmtTime(dur)+" video"+(outH!==S.meta.height?", "+outH+"p":"")+", "+(v.speed||"balanced")+" mode). Keep this tab open and in focus.</span>";
   if(secs>180){
    timeNote+="<br><span style='font-size:13px;color:var(--warning);font-weight:700'>That is a long encode. Browser processing cannot match a server for very long or 4K videos — trimming first or dropping resolution is usually the smarter move.</span>"+
     "<span style='display:flex;gap:8px;flex-wrap:wrap;margin-top:8px'>"+
     (outH>720?"<button type='button' class='btn ghost' data-speed-fix='720' style='min-height:44px'>Use 720p (much faster)</button>":"")+
     (v.speed!=="fast"?"<button type='button' class='btn ghost' data-speed-fix='fast' style='min-height:44px'>Use Fast mode</button>":"")+
     "<a class='btn ghost' href='/tool/trim-cut-split/' style='min-height:44px;display:inline-flex;align-items:center'>Trim it first</a></span>";
   }
  }
  if(!timeNote&&orig>50*1024*1024){
   timeNote="<br><span style='font-size:13px;color:var(--warning);font-weight:700'>Large file ("+fmtBytes(orig)+"): browser encoding can take many minutes, especially at 1080p/4K. Dropping resolution to 720p or trimming first will finish far sooner.</span>";
  }
  var head=v.mode==="target"
   ? "Result will be <b style='font-size:20px'>"+fmtBytes(est)+" or under</b>"
   : v.mode==="custom"
   ? "Estimated result: <b style='font-size:20px'>~"+fmtBytes(est)+"</b>"
   : "Quality mode — rough guess <b style='font-size:20px'>~"+fmtBytes(est)+"</b> <span style='font-size:13.5px'>(size will vary)</span>";
  box.innerHTML=head+"<br><span style='font-size:14px'>Original <b>"+fmtBytes(orig)+"</b>"+
   (pct>0?" → about <b>"+pct+"% smaller</b>":"")+"</span>"+
   "<br><span style='font-size:13.5px;color:var(--muted)'>"+note+"</span>"+extra+timeNote;
  $$("[data-speed-fix]",box).forEach(function(b){b.addEventListener("click",function(){
   var fix=b.getAttribute("data-speed-fix");
   if(fix==="720")setControl("res","720");
   if(fix==="fast")setControl("speed","fast");
   updateEstimate();
  });});
 }
 function updateProcessBtn(){
  var btn=$("#processBtn"),sticky=$("#stickyProcess");
  var ready=S.files.length>0&&(!t.second||t.second.optional||S.second)&&!S.busy;
  if(t.multiple)ready=S.files.length>=2&&!S.busy;
  btn.disabled=!ready;
  btn.innerHTML=icon("zap",17)+" "+esc(S.busy?"Processing…":(t.label||"Start processing"));
  if(sticky){sticky.disabled=!ready;sticky.textContent=S.busy?"Processing…":(t.label||"Start");}
  $("#cancelBtn").hidden=!S.busy;
  var rb=$("#resetBtn");if(rb)rb.disabled=S.busy;
 }
 function setProgress(ratio,msg){
  var wrap=$("#progressWrap"),fill=$("#progressFill");
  var st=$('[data-file-status="0"]'),ff=$('[data-file-fill="0"]');
  if(st&&msg)st.textContent=msg;
  if(st&&ratio!=null&&isFinite(ratio)&&ratio>0)st.textContent=(t.id==="video-compressor"?"Compressing ":"Processing ")+clamp(Math.round(ratio*100),1,100)+"% — on your device, no upload";
  if(ff&&ratio!=null&&isFinite(ratio)&&ratio>0)ff.style.width=clamp(Math.round(ratio*100),1,100)+"%";
  wrap.classList.add("show");
  if(msg)$("#progressText").textContent=msg;
  if(ratio==null||!isFinite(ratio)||ratio<=0){
   fill.classList.add("indet");fill.style.width="";$("#progressPct").textContent="";
  }else{
   fill.classList.remove("indet");
   var pct=clamp(Math.round(ratio*100),1,100);
   fill.style.width=pct+"%";
   var eta="";
   if(S.startedAt&&ratio>0.03&&ratio<1){
    var elapsed=(Date.now()-S.startedAt)/1000;
    var remain=Math.round(elapsed*(1-ratio)/ratio);
    eta=" · ~"+(remain>=60?Math.floor(remain/60)+"m "+(remain%60)+"s":remain+"s")+" left";
    if(S.meta&&S.meta.duration&&elapsed>2){
     var spd=ratio*S.meta.duration/elapsed;
     if(isFinite(spd)&&spd>0)eta+=" · "+(spd>=1?spd.toFixed(1):spd.toFixed(2))+"× realtime";
    }
   }
   $("#progressPct").textContent=pct+"%"+eta;
  }
 }
 function hideProgress(){$("#progressWrap").classList.remove("show");}
 async function process(){
  if(S.busy)return;
  alertBox("","");$("#resultArea").innerHTML="";
  revokeBlobUrls(S.resultUrls);
  var vals=collectVals();
  if(landing)Object.keys(landing.preset).forEach(function(k){if(vals[k]==null)vals[k]=landing.preset[k];});
  var ctx={tool:t,files:S.files,second:S.second,vals:vals,meta:S.meta,
           base:baseName(S.files[0]?S.files[0].name:"video")};
  S.busy=true;S.startedAt=Date.now();JOB_RUNNING=true;FF.cancelled=false;updateProcessBtn();
  setProgress(null,"Preparing…");
  var ui={onProgress:function(e){setProgress(e&&e.progress);},
          onStatus:function(m){setProgress(null,m);}};
  try{
   /* Probe with the engine before building the job for the tools where
      stream facts change the settings (compressor/converter/trim), and
      for any tool whose preview gave no duration. This is what makes
      target-size work on MKV/HEVC files the player cannot preview.
      Probe failure is non-fatal. */
   var needsProbe=S.files[0]&&t.id!=="thumbnail-maker"&&!t.multiple&&t.accept!==IMAGE_ACCEPT&&
    (t.id==="video-compressor"||t.id==="video-converter"||t.id==="trim-cut-split"||!(S.meta&&S.meta.duration>0));
   if(needsProbe&&S.probedFile!==S.files[0]){
    ui.onStatus("Reading video details (duration, codecs, tracks)…");
    await ensureProbe(ui);
    ctx.meta=S.meta;
   }
   if(S.meta&&S.meta.hasAudio===false&&
      (t.id==="video-compressor"||t.id==="video-converter"||t.id==="trim-cut-split"))
    alertBox("warn","This video has no audio track, so the result will be video-only.");
   var result;
   if(t.id==="thumbnail-maker")result=await makeThumbnail(ctx,ui);
   else if(t.kind==="custom")result=await HANDLERS[t.handler](ctx,ui);
   else result=await runGeneric(t,ctx,ui);
   /* Compressor output>input guard: never present a bigger file as a
      saving; offer the original to keep instead. */
   if(t.id==="video-compressor"&&result.files&&result.files.length===1&&S.files[0]&&
      result.files[0].blob.size>=S.files[0].size){
    result.keepOriginal={name:S.files[0].name,blob:S.files[0]};
    result.note=((result.note?result.note+" ":"")+
     "Already well compressed: the re-encoded result ("+fmtBytes(result.files[0].blob.size)+
     ") is not smaller than your original ("+fmtBytes(S.files[0].size)+
     "), so keeping the original is the better download. Both are offered below.");
   }
   hideProgress();
   showResult(result,ctx);
  }catch(err){
   hideProgress();
   if(err&&err.cancelled)alertBox("warn",err.message);
   else alertBox("error",(err&&err.message)||"Something went wrong while processing. Try a different file or settings.",err&&err.log);
  }finally{
   S.busy=false;JOB_RUNNING=false;updateProcessBtn();
  }
 }
 async function runGeneric(tool,ctx,ui){
  var inp=inputName(ctx.files[0],0);
  var inputs=[{name:inp,file:ctx.files[0]}];
  var secondName=null;
  if(ctx.second){secondName="second."+extOf(ctx.second.name);inputs.push({name:secondName,file:ctx.second});}
  var buildCtx={inp:inp,inps:inputs.map(function(i){return i.name;}),vals:ctx.vals,meta:ctx.meta,
                base:ctx.base,file:ctx.files[0],files:ctx.files,second:ctx.second,secondName:secondName};
  var built=tool.build(buildCtx);
  /* One encode attempt, with progress mapped into [segStart, segEnd] so
     two-pass and target verify-retries move the bar forwards only. */
  async function attempt(b,segStart,segEnd){
   var span=segEnd-segStart;
   function mapProg(frac){return function(e){ui.onProgress({progress:segStart+span*frac(e&&e.progress||0)});};}
   if(b.pass1Args){
    ui.onStatus("Pass 1 of 2 — analysing the video for accurate target size…");
    await runFFmpeg({inputs:inputs,args:b.pass1Args,outputs:[],
     preClean:["x264_2pass.log","x264_2pass.log.mbtree"],
     onProgress:mapProg(function(r){return r*0.5;}),onStatus:ui.onStatus});
    ui.onStatus("Pass 2 of 2 — encoding to target size…");
   }
   var res=await runFFmpeg({inputs:inputs,args:b.args,outputs:b.out?[b.out]:null,
    pattern:b.pattern||null,
    cleanupNames:b.pass1Args?["x264_2pass.log","x264_2pass.log.mbtree"]:[],
    onProgress:b.pass1Args?mapProg(function(r){return 0.5+r*0.5;}):mapProg(function(r){return r;}),
    onStatus:ui.onStatus,failMessage:b.failMessage,explain:b.explain});
   res.explain=b.explain;
   return res;
  }
  try{
   var hasTarget=!!(built.targetCheck&&built.targetCheck.bytes>0);
   var res=await attempt(built,0,hasTarget?0.7:1);
   /* Target verify-retry: if the result landed over target, re-encode
      at a proportionally lower bitrate (max 2 retries). */
   var retries=0;
   while(hasTarget&&res.files.length===1&&
         res.files[0].blob.size>built.targetCheck.bytes&&retries<2){
    retries++;
    var over=res.files[0].blob.size,target=built.targetCheck.bytes;
    var factor=targetRetryFactor(over,target);
    ui.onStatus("First result was "+fmtBytes(over)+", over your "+fmtBytes(target)+
     " target — re-encoding at a lower bitrate (attempt "+(retries+1)+" of 3)…");
    built=built.targetCheck.rebuild(factor);
    res=await attempt(built,retries===1?0.7:0.9,retries===1?0.9:1);
   }
   if(hasTarget&&res.files.length===1&&res.files[0].blob.size>built.targetCheck.bytes)
    res.note=((res.note?res.note+" ":"")+"Note: even after re-encoding at a lower bitrate the result is "+
     fmtBytes(res.files[0].blob.size)+", slightly over the "+fmtBytes(built.targetCheck.bytes)+
     " target — very short clips are the hardest to hit exactly. A slightly smaller target or Best quality will land under.");
   else if(retries>0)
    res.note=((res.note?res.note+" ":"")+"Size verified: the first encode landed over target, so it was re-encoded at a lower bitrate and now fits.");
   if(built.multi){
    var zip=await zipBlobs(res.files,built.zipName);
    return {files:[zip],frames:built.previewImages?res.files.map(function(f,i){return {name:f.name,blob:f.blob,cap:"Frame "+(i+1)};}):null,
     note:res.files.length+" file"+(res.files.length===1?"":"s")+" created and packed into one ZIP."+
      (res.droppedEmpty?" "+res.droppedEmpty+" empty file(s) were skipped.":""),
     explain:built.explain,log:res.log};
   }
   return res;
  }catch(e){
   if(built.retry&&!e.cancelled){
    ui.onStatus(e.engineCrash?"Engine restarted — retrying the job…":"That approach failed for this file — trying the fallback instead…");
    var retry=built.retry();
    var r2=await attempt(retry,0,1);
    return r2;
   }
   throw e;
  }
 }
 async function makeThumbnail(ctx,ui){
  ui.onStatus("Grabbing the frame and composing your thumbnail…");
  var vid=$("#previewVideo");
  if(!vid)throw new Error("Add a video first so a frame can be captured.");
  var target=clamp(num(ctx.vals.time,1),0,Math.max(0,(S.meta.duration||1)-0.05));
  await new Promise(function(resolve){
   var done=false;
   function ok(){if(!done){done=true;vid.removeEventListener("seeked",ok);resolve();}}
   vid.addEventListener("seeked",ok);
   vid.currentTime=target;
   setTimeout(ok,2500);
  });
  var canvas=document.createElement("canvas");canvas.width=1280;canvas.height=720;
  var g=canvas.getContext("2d");
  var vw=vid.videoWidth||1280,vh=vid.videoHeight||720;
  var scale=Math.max(1280/vw,720/vh),dw=vw*scale,dh=vh*scale;
  g.fillStyle="#000";g.fillRect(0,0,1280,720);
  g.drawImage(vid,(1280-dw)/2,(720-dh)/2,dw,dh);
  var title=String(ctx.vals.title||"").trim();
  if(title&&ctx.vals.style!=="none"){
   g.font="800 72px 'Bricolage Grotesque', sans-serif";
   g.textAlign="center";g.textBaseline="middle";
   var words=title.split(/\s+/),lines=[],line="";
   words.forEach(function(w){
    var test=line?line+" "+w:w;
    if(g.measureText(test).width>1120&&line){lines.push(line);line=w;}else line=test;
   });
   if(line)lines.push(line);
   lines=lines.slice(0,3);
   var lineH=84,blockH=lines.length*lineH;
   if(ctx.vals.style==="bar"){
    g.fillStyle="rgba(10,12,16,0.85)";
    g.fillRect(0,720-blockH-56,1280,blockH+56);
    g.fillStyle=ctx.vals.color||"#ffffff";
    lines.forEach(function(l,i){g.fillText(l,640,720-blockH-28+lineH/2+i*lineH);});
   }else{
    g.lineWidth=10;g.strokeStyle="rgba(0,0,0,0.9)";g.fillStyle=ctx.vals.color||"#ffffff";
    lines.forEach(function(l,i){
     var y=720-blockH-40+lineH/2+i*lineH;
     g.strokeText(l,640,y);g.fillText(l,640,y);
    });
   }
  }
  var fmt=ctx.vals.format||"jpg";
  var blob=await new Promise(function(r){canvas.toBlob(r,fmt==="jpg"?"image/jpeg":"image/png",0.95);});
  if(!blob)throw new Error("Could not render the thumbnail. Try a different frame time.");
  var preview=$("#thumbPreview");
  if(preview){
   var u=makeUrl(blob,S.resultUrls);
   preview.innerHTML='<img class="thumb-canvas" src="'+u+'" alt="Thumbnail preview">';
  }
  return {files:[{name:ctx.base+"-thumbnail."+fmt,blob:blob}],
   note:"1280×720 thumbnail ready for YouTube.",
   explain:"Composed on a canvas in your browser from the frame at "+fmtTime(target)+"."};
 }
 function showResult(result,ctx){
  var st=$('[data-file-status="0"]'),ff=$('[data-file-fill="0"]');
  if(st)st.textContent="Done — download below, it starts instantly";
  if(ff)ff.style.width="100%";
  var area=$("#resultArea");
  if(result.empty){
   area.innerHTML='<div class="alert warn" style="margin-top:22px">'+icon("clock",17)+'<span>'+esc(result.note)+'</span></div>';
   return;
  }
  var totalOut=result.files.reduce(function(a,f){return a+f.blob.size;},0);
  var origTotal=S.files.reduce(function(a,f){return a+f.size;},0);
  var pct=origTotal?Math.round((1-totalOut/origTotal)*100):0;
  var first=result.files[0],ext=extOf(first.name);
  var url=makeUrl(first.blob,S.resultUrls);
  var preview="";
  if(t.id==="video-compressor"&&/^(mp4|webm|mov)$/.test(ext)&&S.files[0]){
   var origUrl=makeUrl(S.files[0],S.resultUrls);
   preview='<div class="compare-slider"><video src="'+origUrl+'" muted playsinline preload="metadata"></video>'+
    '<div class="after" id="cmpAfter" style="clip-path:inset(0 50% 0 0)"><video src="'+url+'" muted playsinline preload="metadata"></video></div>'+
    '<span class="tag" style="left:12px">BEFORE '+fmtBytes(origTotal)+'</span>'+
    '<span class="tag" style="right:12px">AFTER '+fmtBytes(totalOut)+'</span>'+
    '<input type="range" id="cmpRange" min="0" max="100" value="50" aria-label="Before and after comparison slider"></div>'+
    '<p style="font-size:13px;color:var(--muted);margin-top:8px">Drag the slider to compare. Left of the line is the compressed result.</p>';
  }else if(/^(mp4|mov|webm)$/.test(ext))preview='<div class="preview-box"><div class="preview-wrap"><video controls playsinline src="'+url+'"></video></div></div>';
  else if(/^(mp3|wav|ogg|m4a|aac|flac)$/.test(ext))preview='<div class="preview-box"><audio controls src="'+url+'"></audio></div>';
  else if(/^(jpg|jpeg|png|gif|webp)$/.test(ext))preview='<div class="preview-box"><div class="preview-wrap"><img src="'+url+'" alt="Processed result preview"></div></div>';
  var frames="";
  if(result.frames&&result.frames.length){
   frames='<div class="frames-grid">'+result.frames.slice(0,60).map(function(f){
    var u=makeUrl(f.blob,S.resultUrls);
    return '<figure><img src="'+u+'" alt="'+esc(f.cap||f.name)+'" loading="lazy"><figcaption><span>'+esc(f.cap||f.name)+'</span>'+
     '<a href="'+u+'" download="'+esc(f.name)+'">Download</a></figcaption></figure>';
   }).join("")+'</div>'+(result.frames.length>60?'<p style="font-size:13px;color:var(--muted);margin-top:10px">Showing the first 60 of '+result.frames.length+' frames — all of them are in the ZIP.</p>':"");
  }
  area.innerHTML='<div class="result"><h3>'+icon("check",19)+' Done — your file is ready</h3>'+
   (result.note?'<p style="color:var(--muted);margin-top:8px;font-size:14.5px">'+esc(result.note)+'</p>':"")+
   preview+frames+
   '<div class="compare"><div class="col"><h4>Original</h4><div class="size">'+fmtBytes(origTotal)+'</div>'+
   '<div class="detail">'+esc(S.files.map(function(f){return f.name;}).join(", "))+'</div></div>'+
   '<div class="col"><h4>Result</h4><div class="size">'+fmtBytes(totalOut)+'</div>'+
   '<div class="detail">'+esc(first.name)+'</div></div></div>'+
   (result.keepOriginal?"":pct>0?'<p class="saving">'+pct+'% smaller than the original</p>':pct<0?'<p class="saving" style="color:var(--muted)">'+Math.abs(pct)+'% larger than the original (settings favour quality)</p>':"")+
   (t.id==="video-compressor"&&ctx&&ctx.vals&&ctx.vals.mode==="target"
     ?'<p class="saving" style="color:'+(totalOut<=num(ctx.vals.targetMB,10)*1024*1024?"var(--success)":"var(--warning)")+'">Target '+num(ctx.vals.targetMB,10)+' MB — result '+fmtBytes(totalOut)+(totalOut<=num(ctx.vals.targetMB,10)*1024*1024?" ✓ target hit":" — over target, try Best quality or a slightly smaller target")+'</p>'
     :t.id==="video-compressor"&&ctx&&ctx.vals&&ctx.vals.mode==="auto"
     ?'<p class="saving" style="color:var(--muted)">Quality mode was used, so no target size applied.</p>':"")+
   (result.explain?'<p class="encode-note">'+esc(result.explain)+'</p>'+techLogHtml(result.log):"")+
   (result.keepOriginal?'<p class="saving" style="color:var(--warning)">Already well compressed — keeping your original is recommended.</p>':"")+
   (result.explain?"":techLogHtml(result.log))+
   '<p style="font-size:13.5px;color:var(--muted);margin-top:12px">Download starts instantly — the result is already on your device, no server round-trip.</p><div class="actions">'+
   (result.keepOriginal?'<a class="btn primary big" href="'+makeUrl(result.keepOriginal.blob,S.resultUrls)+'" download="'+esc(result.keepOriginal.name)+'">'+icon("download",17)+' Download original (recommended)</a>':"")+
   result.files.map(function(f){
    var u=makeUrl(f.blob,S.resultUrls);
    return '<a class="btn '+(result.keepOriginal?"ghost":"primary")+' big" href="'+u+'" download="'+esc(f.name)+'">'+icon("download",17)+' Download '+esc(f.name)+'</a>';
   }).join("")+
   '<button class="btn ghost" id="againBtn">'+(t.id==="video-compressor"?"Compress another":"Process another")+'</button></div></div>';
  $("#againBtn").addEventListener("click",resetAll);
  var cmp=$("#cmpRange");
  if(cmp)cmp.addEventListener("input",function(){
   var after=$("#cmpAfter");
   if(after)after.style.clipPath="inset(0 "+(100-cmp.value)+"% 0 0)";
  });
  area.scrollIntoView({behavior:"smooth",block:"nearest"});
 }
 function resetAll(){
  if(S.busy)return;
  S.files=[];S.second=null;S.meta={};S.shots=[];S.probedFile=null;S.trimEndTouched=false;
  revokeBlobUrls(S.urls);revokeBlobUrls(S.previewUrls);revokeBlobUrls(S.resultUrls);
  $("#resultArea").innerHTML="";alertBox("","");hideProgress();
  drawFiles();drawPreview();drawSecond();updateProcessBtn();updateEstimate();
  var panel=$("#extraPanel");if(panel)panel.innerHTML="";
  window.scrollTo({top:0,behavior:"smooth"});
 }
 $("#processBtn").addEventListener("click",process);
 $("#stickyProcess").addEventListener("click",process);
 $("#cancelBtn").addEventListener("click",function(){
  cancelFFmpeg();
  setProgress(null,"Cancelling…");
 });
 $("#resetBtn").addEventListener("click",resetAll);
 showDrop();drawSecond();
 if(landing)Object.keys(landing.preset).forEach(function(k){setControl(k,landing.preset[k]);});
 if(pendingPreset&&t.id==="video-compressor"){var pp=pendingPreset;pendingPreset=null;setControl("preset",pp);applyPreset(pp);updateEstimate();}
 updateProcessBtn();
 if(pendingFile&&!t.multiple){
  var pf=pendingFile;pendingFile=null;addFiles([pf]);
 }
}

/* ===== subtitle editor ===== */
function renderSubEditor(t){
 var ws=$("#workspace"),cues=[],fileBase="subtitles";
 ws.innerHTML='<div class="workspace">'+
  '<div class="dropzone" id="dz" style="padding:30px 18px"><span class="ic">'+icon("doc",23)+'</span>'+
  '<h3>Drop an SRT or VTT file</h3><p>Or paste subtitle text below. Everything stays in your browser.</p>'+
  '<button class="btn primary" type="button" id="browseBtn">'+icon("upload",15)+' Browse file</button></div>'+
  '<div class="settings"><div class="field" style="grid-column:1/-1"><label for="pasteBox">…or paste subtitle text</label>'+
  '<textarea id="pasteBox" placeholder="1&#10;00:00:01,000 --&gt; 00:00:03,500&#10;Hello world"></textarea></div></div>'+
  '<div class="actions"><button class="btn ghost" id="loadPasteBtn">Load pasted cues</button>'+
  '<button class="btn ghost" id="sampleBtn">Try a sample</button></div>'+
  '<div id="alertArea"></div><div id="editorArea"></div></div>';
 function alertBox(kind,msg){
  $("#alertArea").innerHTML=msg?'<div class="alert '+kind+'" role="alert">'+icon("clock",16)+'<span>'+esc(msg)+'</span></div>':"";
 }
 function load(text,name){
  cues=parseSubs(text);
  if(name)fileBase=baseName(name);
  if(!cues.length){alertBox("error","No subtitle cues found. Each cue needs a timing line like 00:00:01,000 --> 00:00:03,500 followed by text.");return;}
  alertBox("ok",cues.length+" cues loaded. Edit timings (seconds) or text, then download.");
  draw();
 }
 function draw(){
  var area=$("#editorArea");
  if(!cues.length){area.innerHTML="";return;}
  area.innerHTML='<div class="settings"><h3>Cues ('+cues.length+')</h3>'+
   '<div class="field"><label for="shiftSec">Shift all cues by (seconds)</label>'+
   '<input type="number" id="shiftSec" step="0.1" value="0"><p class="hint">Positive moves subtitles later, negative earlier.</p></div>'+
   '<div class="field" style="align-self:end"><button class="btn ghost" id="shiftBtn">Apply shift</button> '+
   '<button class="btn ghost" id="addCueBtn">Add cue</button></div></div>'+
   '<div class="cue-list">'+cues.map(function(c,i){
    return '<div class="cue-row"><input type="number" step="0.01" data-cue-start="'+i+'" value="'+c.start.toFixed(2)+'" aria-label="Cue '+(i+1)+' start (seconds)">'+
    '<input type="number" step="0.01" data-cue-end="'+i+'" value="'+c.end.toFixed(2)+'" aria-label="Cue '+(i+1)+' end (seconds)">'+
    '<textarea data-cue-text="'+i+'" aria-label="Cue '+(i+1)+' text">'+esc(c.text)+'</textarea>'+
    '<button class="row-btn" data-cue-del="'+i+'" aria-label="Delete cue '+(i+1)+'">'+icon("x",14)+'</button></div>';
   }).join("")+'</div>'+
   '<p class="hint" style="margin-top:10px;font-size:13px;color:var(--muted)">Columns: start (s) · end (s) · text. First cue: '+fmtSubTime(cues[0].start,false)+' → '+fmtSubTime(cues[0].end,false)+'.</p>'+
   '<div class="actions"><button class="btn primary big" id="dlSrt">'+icon("download",16)+' Download SRT</button>'+
   '<button class="btn ghost big" id="dlVtt">'+icon("download",16)+' Download VTT</button></div>';
  $$("[data-cue-start]",area).forEach(function(el){el.addEventListener("change",function(){cues[+el.getAttribute("data-cue-start")].start=Math.max(0,num(el.value,0));});});
  $$("[data-cue-end]",area).forEach(function(el){el.addEventListener("change",function(){cues[+el.getAttribute("data-cue-end")].end=Math.max(0,num(el.value,0));});});
  $$("[data-cue-text]",area).forEach(function(el){el.addEventListener("input",function(){cues[+el.getAttribute("data-cue-text")].text=el.value;});});
  $$("[data-cue-del]",area).forEach(function(el){el.addEventListener("click",function(){cues.splice(+el.getAttribute("data-cue-del"),1);draw();});});
  $("#shiftBtn").addEventListener("click",function(){
   var s=num($("#shiftSec").value,0);
   cues.forEach(function(c){c.start=Math.max(0,c.start+s);c.end=Math.max(0.1,c.end+s);});
   draw();alertBox("ok","All cues shifted by "+s+"s.");
  });
  $("#addCueBtn").addEventListener("click",function(){
   var last=cues[cues.length-1];
   cues.push({start:last?last.end+0.5:0,end:last?last.end+2.5:2,text:"New caption"});
   draw();
  });
  function sorted(){return cues.filter(function(c){return c.text.trim();}).sort(function(a,b){return a.start-b.start;});}
  $("#dlSrt").addEventListener("click",function(){downloadBlob(new Blob([cuesToSRT(sorted())],{type:"application/x-subrip"}),fileBase+"-edited.srt");});
  $("#dlVtt").addEventListener("click",function(){downloadBlob(new Blob([cuesToVTT(sorted())],{type:"text/vtt"}),fileBase+"-edited.vtt");});
 }
 var dz=$("#dz");
 function take(f){if(f)f.text().then(function(text){$("#pasteBox").value=text;load(text,f.name);});}
 $("#browseBtn").addEventListener("click",function(e){e.stopPropagation();pickFile(".srt,.vtt",false,take);});
 dz.addEventListener("click",function(){pickFile(".srt,.vtt",false,take);});
 ["dragover","dragenter"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag");});});
 ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag");});});
 dz.addEventListener("drop",function(e){take(e.dataTransfer.files[0]);});
 $("#loadPasteBtn").addEventListener("click",function(){load($("#pasteBox").value);});
 $("#sampleBtn").addEventListener("click",function(){
  var sample="1\n00:00:01,000 --> 00:00:03,500\nWelcome to the subtitle editor.\n\n2\n00:00:04,000 --> 00:00:06,500\nEdit any line, shift the timing,\nthen download SRT or VTT.\n";
  $("#pasteBox").value=sample;load(sample,"sample.srt");
 });
}
/* ===== SRT <-> VTT ===== */
function renderSrtVtt(t){
 var ws=$("#workspace"),fileBase="subtitles";
 ws.innerHTML='<div class="workspace">'+
  '<div class="dropzone" id="dz" style="padding:28px 18px"><span class="ic">'+icon("doc",23)+'</span>'+
  '<h3>Drop an SRT or VTT file</h3><p>Conversion is instant and happens in your browser.</p>'+
  '<button class="btn primary" type="button" id="browseBtn">'+icon("upload",15)+' Browse file</button></div>'+
  '<div class="settings">'+controlHtml(t.controls[0])+
  '<div class="field"><label for="inBox">Input</label><textarea id="inBox" placeholder="Paste subtitle text here…"></textarea></div>'+
  '<div class="field"><label for="outBox">Converted output</label><textarea id="outBox" readonly placeholder="The converted file appears here."></textarea></div></div>'+
  '<div id="alertArea"></div>'+
  '<div class="actions"><button class="btn primary big" id="dlBtn" disabled>'+icon("download",16)+' Download converted file</button>'+
  '<button class="btn ghost" id="copyBtn">Copy output</button></div></div>';
 var dir="srt2vtt";
 $$("[data-seg] button",ws).forEach(function(b){
  b.addEventListener("click",function(){
   $$("[data-seg] button",ws).forEach(function(x){x.classList.remove("on");});
   b.classList.add("on");dir=b.getAttribute("data-v");convert();
  });
 });
 function convert(){
  var text=$("#inBox").value,out=$("#outBox"),dl=$("#dlBtn");
  if(!text.trim()){out.value="";dl.disabled=true;$("#alertArea").innerHTML="";return;}
  var cues=parseSubs(text);
  if(!cues.length){
   out.value="";dl.disabled=true;
   $("#alertArea").innerHTML='<div class="alert error" role="alert">'+icon("x",16)+'<span>No subtitle cues found. Each cue needs a timing line like 00:00:01,000 --&gt; 00:00:03,500.</span></div>';
   return;
  }
  $("#alertArea").innerHTML='<div class="alert ok">'+icon("check",16)+'<span>'+cues.length+' cues converted.</span></div>';
  out.value=dir==="srt2vtt"?cuesToVTT(cues):cuesToSRT(cues);
  dl.disabled=false;
  dl.innerHTML=icon("download",16)+" Download "+fileBase+(dir==="srt2vtt"?".vtt":".srt");
 }
 $("#inBox").addEventListener("input",convert);
 $("#dlBtn").addEventListener("click",function(){
  var ext=dir==="srt2vtt"?"vtt":"srt";
  downloadBlob(new Blob([$("#outBox").value],{type:ext==="vtt"?"text/vtt":"application/x-subrip"}),fileBase+"."+ext);
 });
 $("#copyBtn").addEventListener("click",function(){
  var out=$("#outBox");if(!out.value)return;
  out.select();
  if(navigator.clipboard)navigator.clipboard.writeText(out.value);
  $("#copyBtn").textContent="Copied";
  setTimeout(function(){$("#copyBtn").textContent="Copy output";},1600);
 });
 var dz=$("#dz");
 function take(f){
  if(!f)return;
  fileBase=baseName(f.name);
  if(extOf(f.name)==="vtt"){dir="vtt2srt";$$("[data-seg] button",ws).forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")==="vtt2srt");});}
  f.text().then(function(text){$("#inBox").value=text;convert();});
 }
 $("#browseBtn").addEventListener("click",function(e){e.stopPropagation();pickFile(".srt,.vtt",false,take);});
 dz.addEventListener("click",function(){pickFile(".srt,.vtt",false,take);});
 ["dragover","dragenter"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag");});});
 ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag");});});
 dz.addEventListener("drop",function(e){take(e.dataTransfer.files[0]);});
}
/* ===== YouTube thumbnail ===== */
function renderYtThumb(t){
 var ws=$("#workspace");
 ws.innerHTML='<div class="workspace"><div class="settings" style="border-top:0;padding-top:0;margin-top:0">'+
  '<div class="field" style="grid-column:1/-1"><label for="ytUrl">YouTube video URL or ID</label>'+
  '<input type="text" id="ytUrl" placeholder="https://www.youtube.com/watch?v=… or youtu.be/… or the 11-character ID">'+
  '<p class="hint">Thumbnails load directly from YouTube\'s image servers. Full HD (1280×720) exists only when the uploader provided it. This tool shows thumbnail images only — AbsloVid does not download videos.</p></div></div>'+
  '<div id="alertArea"></div>'+
  '<div class="actions"><button class="btn primary big" id="ytBtn">'+icon("image",16)+' Get thumbnails</button></div>'+
  '<div id="ytResults"></div></div>';
 function extractId(s){
  s=String(s||"").trim();
  if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
  var m=s.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?m[1]:null;
 }
 function run(){
  var id=extractId($("#ytUrl").value);
  if(!id){
   $("#alertArea").innerHTML='<div class="alert error" role="alert">'+icon("x",16)+'<span>That does not look like a YouTube link or video ID. Paste a watch, youtu.be, Shorts or embed URL.</span></div>';
   $("#ytResults").innerHTML="";return;
  }
  $("#alertArea").innerHTML="";
  var qualities=[["maxresdefault","Full HD — 1280×720"],["sddefault","SD — 640×480"],["hqdefault","High — 480×360"],["mqdefault","Medium — 320×180"]];
  $("#ytResults").innerHTML='<div class="yt-grid">'+qualities.map(function(q){
   var url="https://i.ytimg.com/vi/"+id+"/"+q[0]+".jpg";
   return '<figure><img src="'+url+'" alt="YouTube thumbnail ('+q[1]+') for video '+id+'" loading="lazy" '+
    'onerror="this.closest(\'figure\').style.display=\'none\'">'+
    '<figcaption><span>'+q[1]+'</span><button class="btn ghost" data-yt-dl="'+url+'" data-yt-name="youtube-'+id+'-'+q[0]+'.jpg">'+icon("download",14)+' Download</button></figcaption></figure>';
  }).join("")+'</div>'+
  '<p style="font-size:13.5px;color:var(--muted);margin-top:14px">If Full HD is missing, the video has no HD thumbnail — the smaller sizes still work. Please respect the video owner\'s copyright when reusing thumbnails.</p>';
  $$("[data-yt-dl]",ws).forEach(function(b){
   b.addEventListener("click",async function(){
    var url=b.getAttribute("data-yt-dl"),name=b.getAttribute("data-yt-name");
    b.disabled=true;b.textContent="Downloading…";
    try{
     var r=await fetch(url);
     if(!r.ok)throw new Error("fetch failed");
     downloadBlob(await r.blob(),name);
    }catch(e){window.open(url,"_blank","noopener");}
    finally{b.disabled=false;b.innerHTML=icon("download",14)+" Download";}
   });
  });
 }
 $("#ytBtn").addEventListener("click",run);
 $("#ytUrl").addEventListener("keydown",function(e){if(e.key==="Enter")run();});
}

/* ===== chrome: mega menu, theme, cookie, router ===== */
function navigate(url){
 if(JOB_RUNNING&&!window.confirm("A video job is still processing in this tab. Leaving this page will lose it. Leave anyway?"))return;
 if(location.pathname+location.search===url){route();return;}
 revokeAllBlobUrls();
 try{history.pushState(null,"",url);}catch(e){location.href=url;return;}
 route();
}
function buildMega(){
 var mega=$("#megaMenu");
 mega.innerHTML='<div class="mega-in">'+CATEGORIES.map(function(cat){
  return '<div><h4>'+esc(cat.name)+'</h4><ul>'+toolsInCat(cat.id).map(function(t){
   return '<li><a href="/tool/'+t.id+'/">'+esc(t.name)+'</a></li>';}).join("")+'</ul></div>';
 }).join("")+'</div>';
 $$("a",mega).forEach(function(a){a.addEventListener("click",function(){mega.hidden=true;$("#megaBtn").setAttribute("aria-expanded","false");});});
}
function initTheme(){
 var saved=null;try{saved=localStorage.getItem("abslovid-theme-v2");}catch(e){}
 document.documentElement.setAttribute("data-theme",saved==="dark"?"dark":"light");
 updateThemeBtn();
}
function updateThemeBtn(){
 var dark=document.documentElement.getAttribute("data-theme")==="dark";
 $("#themeBtn").innerHTML=icon(dark?"sun2":"moon",18);
 $("#themeBtn").setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");
}
var ADS_ENABLED=false; /* flip only when ads + publisher ID are live */
function showCookieBar(){
 if(!ADS_ENABLED||cookieChoice)return;
 var area=$("#cookieArea");
 area.innerHTML='<div class="cookie-bar" role="dialog" aria-label="Cookie consent">'+
  '<p><strong>Cookies &amp; ads.</strong> Your choice controls ad cookies. See the <a href="/page/cookies/">Cookie Policy</a>.</p>'+
  '<div id="cookieManage" hidden><p style="margin-top:10px"><label style="display:flex;gap:9px;align-items:center;font-weight:600;color:var(--ink)"><input type="checkbox" id="cookieAds" style="width:19px;height:19px;accent-color:var(--accent)"> Allow advertising cookies (only if ads are ever enabled)</label></p></div>'+
  '<div class="actions"><button class="btn primary" id="cookieAccept">Accept</button>'+
  '<button class="btn ghost" id="cookieReject">Reject</button>'+
  '<button class="btn ghost" id="cookieManageBtn">Manage</button>'+
  '<button class="btn ghost" id="cookieSave" hidden>Save choice</button></div></div>';
 function done(choice){cookieChoice=choice;try{localStorage.setItem("abslovid-cookie-choice",choice);}catch(e){}try{document.cookie="abslovid-cookie-choice="+encodeURIComponent(choice)+"; max-age=15552000; path=/; SameSite=Lax";}catch(e){}area.innerHTML="";}
 $("#cookieAccept").addEventListener("click",function(){done("all");});
 $("#cookieReject").addEventListener("click",function(){done("none");});
 $("#cookieManageBtn").addEventListener("click",function(){
  $("#cookieManage").hidden=false;$("#cookieSave").hidden=false;
 });
 $("#cookieSave").addEventListener("click",function(){done($("#cookieAds").checked?"ads":"none");});
}
function route(){
 document.onpaste=null;
 if(!JOB_RUNNING)revokeAllBlobUrls();
 /* legacy "#/..." URLs -> clean URL */
 if(location.hash&&location.hash.indexOf("#/")===0){
  var legacy=location.hash.slice(1);
  var lq=legacy.indexOf("?");
  var lpath=lq>-1?legacy.slice(0,lq):legacy;
  var lquery=lq>-1?legacy.slice(lq):"";
  if(lpath.length>1&&lpath.slice(-1)!=="/")lpath+="/";
  try{history.replaceState(null,"",lpath+lquery);}catch(e){}
 }
 var parts=location.pathname.split("/").filter(Boolean);
 var query=location.search?location.search.slice(1):"";
 if(!parts.length||parts[0]==="index.html")renderHome();
 else if(parts[0]==="tools")renderAllTools(new URLSearchParams(query).get("q")||"");
 else if(parts[0]==="tool"&&parts[1])renderTool(parts[1]);
 else if(parts[0]==="category"&&parts[1])renderCategory(parts[1]);
 else if(parts[0]==="guides")renderGuides();
 else if(parts[0]==="guide"&&parts[1])renderGuide(parts[1]);
 else if(parts[0]==="coming-soon")renderComingSoon();
 else if(parts[0]==="page"&&parts[1])renderInfoPage(parts[1]);
 else render404();
 window.scrollTo(0,0);
 var nav=$("#mainNav");if(nav)nav.classList.remove("open");
 document.body.classList.remove("nav-open");
 var mb=$("#menuBtn");if(mb)mb.setAttribute("aria-expanded","false");
 var mega=$("#megaMenu");if(mega)mega.hidden=true;
 if(typeof fitSearchPlaceholder==="function")fitSearchPlaceholder();
}
window.addEventListener("popstate",route);
window.addEventListener("hashchange",function(){
 if(location.hash&&location.hash.indexOf("#/")===0)route();
});
/* instant clean-URL navigation, full-page fallback if JS/router fails */
document.addEventListener("click",function(e){
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 var a=e.target.closest?e.target.closest("a[href]"):null;
 if(!a||a.target==="_blank"||a.hasAttribute("download"))return;
 var href=a.getAttribute("href");
 if(!href||href.charAt(0)!=="/"||href.indexOf("//")===0)return;
 if(/\.(xml|txt|svg|png|jpg|jpeg|webp|zip|webmanifest)$/i.test(href.split("?")[0]))return;
 e.preventDefault();
 navigate(href);
});
$("#menuBtn").addEventListener("click",function(){
 var nav=$("#mainNav"),open=nav.classList.toggle("open");
 document.body.classList.toggle("nav-open",open);
 this.setAttribute("aria-expanded",open?"true":"false");
 this.setAttribute("aria-label",open?"Close menu":"Open menu");
 if(open){var f=$("a,button",nav);if(f)f.focus();}
});
$("#megaBtn").addEventListener("click",function(){
 var mega=$("#megaMenu");
 if(window.innerWidth<=840){navigate("/tools/");return;}
 mega.hidden=!mega.hidden;
 this.setAttribute("aria-expanded",mega.hidden?"false":"true");
});
document.addEventListener("click",function(e){
 var mega=$("#megaMenu");
 if(!mega.hidden&&!mega.contains(e.target)&&e.target.id!=="megaBtn"&&!$("#megaBtn").contains(e.target))mega.hidden=true;
});
$("#themeBtn").addEventListener("click",function(){
 var cur=document.documentElement.getAttribute("data-theme");
 var next=cur==="dark"?"light":"dark";
 document.documentElement.setAttribute("data-theme",next);
 try{localStorage.setItem("abslovid-theme-v2",next);}catch(e){}
 updateThemeBtn();
});
document.addEventListener("keydown",function(e){
 if(e.key==="/"&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)&&!document.activeElement.isContentEditable){
  e.preventDefault();
  var hs=$("#heroSearch");
  if(hs){hs.focus();hs.scrollIntoView({block:"center"});}
  else{navigate("/");setTimeout(function(){var h=$("#heroSearch");if(h)h.focus();},60);}
 }
 if(e.key==="Escape"){
  var navEl=$("#mainNav");
  if(navEl&&navEl.classList.contains("open")){navEl.classList.remove("open");document.body.classList.remove("nav-open");$("#menuBtn").setAttribute("aria-expanded","false");$("#menuBtn").focus();}
  var mega=$("#megaMenu");
  if(mega&&!mega.hidden){mega.hidden=true;$("#megaBtn").setAttribute("aria-expanded","false");$("#megaBtn").focus();}
 }
});
$("#megaBtn").addEventListener("keydown",function(e){
 if(e.key==="ArrowDown"){e.preventDefault();var mega=$("#megaMenu");mega.hidden=false;this.setAttribute("aria-expanded","true");var first=$("a",mega);if(first)first.focus();}
});
var msb=$("#mobileSearchBtn");
if(msb)msb.addEventListener("click",function(){
 var hs=$("#heroSearch");
 if(hs){hs.focus();hs.scrollIntoView({block:"center"});}
 else{navigate("/");setTimeout(function(){var h=$("#heroSearch");if(h)h.focus();},60);}
});
document.addEventListener("keydown",function(e){
 if(e.key!=="Tab")return;
 var navEl=$("#mainNav");
 if(!navEl||!navEl.classList.contains("open")||window.innerWidth>840)return;
 var items=$$("a[href],button:not([disabled])",navEl).filter(function(el){return el.offsetParent!==null;});
 if(!items.length)return;
 var first=items[0],last=items[items.length-1];
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
 else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
});
attachSearch($("#headerSearch"),$("#headerDrop"));
function fitSearchPlaceholder(){var hs=$("#heroSearch");if(hs)hs.placeholder=window.innerWidth<480?"Search tools":"Search tools — try compress or mp3 ( / )";}
window.addEventListener("resize",fitSearchPlaceholder);
buildMega();
initTheme();
$("#year").textContent=new Date().getFullYear();
/* engine note now lives on the Open Source Licenses page */
route();
showCookieBar();

