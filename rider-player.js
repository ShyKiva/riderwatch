// Rider Watch: independent client for the documented Player.js postMessage protocol.
// Spec: https://github.com/embedly/player.js/blob/master/SPEC.rst
// Runs ONLY in the generated local parent page. No native Javascript interface.
(() => {
  'use strict';
  let frame, allowed, remote = null, version = '0.0.11', methods = [], events = [];
  let seconds = 0, duration = 0, fresh = false, playing = false, ended = false, error = 0;
  let resumed = false, pendingResume = false, resume = 0, ready = false, subscribing = false;
  let lastEvent = 0;
  function send(method, value, listener) {
    if (!remote || !frame || !methods.includes(method)) return;
    const d = {context:'player.js',version,method};
    if (value !== undefined) d.value=value;
    if (listener) d.listener=listener;
    frame.contentWindow.postMessage(JSON.stringify(d),remote);
  }
  function maybeSeek() {
    if (resumed || !ready) return;
    if (!methods.includes('setCurrentTime') || resume < 10) {resumed=true;return;}
    if (duration <= 0) return;
    resumed=true;
    if (resume < duration - 5 && resume < duration * 0.9) {
      pendingResume=true; fresh=false;
      send('setCurrentTime',resume);
    }
  }
  function sample(s,d) {
    if (typeof s!=='number'||typeof d!=='number'||!Number.isFinite(s)||!Number.isFinite(d)||d<=0||d>172800||s<0||s>d+2) return;
    duration=d;
    maybeSeek();
    // Ignore old samples during seeking until provider confirms a position near the request.
    if(pendingResume) {
      if(Math.abs(s-resume)>15)return;
      pendingResume=false;
    }
    seconds=Math.min(s,d);fresh=true; lastEvent=Date.now();
  }
  window.addEventListener('message',e=>{
    if(!frame||!allowed||e.source!==frame.contentWindow||!allowed.has(e.origin))return;
    let d=e.data;
    if(typeof d==='string') {if(d.length>16384)return;try{d=JSON.parse(d)}catch(_){return;}}
    if(!d||typeof d!=='object'||d.context!=='player.js'||typeof d.event!=='string')return;
    if(d.event==='ready') {
      const v=d.value;
      if(!v||typeof v.src!=='string'||!Array.isArray(v.events)||!Array.isArray(v.methods))return;
      // Don't attach progress from a different title, even if the origin is approved.
      try {
        if(new URL(v.src,frame.dataset.src).href!==new URL(frame.dataset.src).href) {
          // The child navigated to a different title; don't keep attributing its progress.
          ready=false;subscribing=false;fresh=false;playing=false;ended=false;remote=null;
          methods=[];events=[];duration=0;seconds=0;error=0;pendingResume=false;resumed=false;
          return;
        }
      } catch(_){return;}
      if(ready || subscribing) return;
      remote=e.origin;
      if(typeof d.version==='string'&&/^\d+\.\d+\.\d+$/.test(d.version))version=d.version;
      methods=v.methods.filter(x=>typeof x==='string').slice(0,80);
      events=v.events.filter(x=>typeof x==='string').slice(0,80);
      subscribing=true; ready=true;
      for(const name of ['timeupdate','play','pause','ended','error']) {
        if(events.includes(name))send('addEventListener',name,'rw-'+name);
      }
      if(methods.includes('getDuration'))send('getDuration',undefined,'rw-duration');
      maybeSeek();
      return;
    }
    if(!ready||e.origin!==remote)return;
    const name=d.event;
    if(name==='getDuration'&&d.listener==='rw-duration'&&typeof d.value==='number'&&Number.isFinite(d.value)&&d.value>0&&d.value<=172800){
        duration=d.value;maybeSeek();return;
    }
    if(name==='getCurrentTime'&&d.listener==='rw-position') {sample(d.value,duration);return;}
    if(!events.includes(name)||(d.listener!=null&&d.listener!=='rw-'+name))return;
    if(name==='timeupdate'&&d.value){sample(d.value.seconds,d.value.duration);if(!pendingResume)error=0;}
    if(name==='play'){playing=true;ended=false;error=0;}
    if(name==='pause')playing=false;
    if(name==='ended'){playing=false;ended=fresh&&duration>0&&seconds>=duration*.9;}
    if(name==='error'){playing=false;error=Number.isInteger(d.value?.code)&&[1,2,-1].includes(d.value.code)?d.value.code:-1;}
  });
  document.addEventListener('DOMContentLoaded',()=>{
    frame=document.getElementById('rw-frame');
    if(!frame)return;
    try{allowed=new Set(JSON.parse(frame.dataset.origins).map(x=>new URL(x).origin));resume=Math.max(0,Number(frame.dataset.resume)||0);}catch(_){return;}
    // Static iframe works even if the progress adapter is unavailable.
    if (!frame.src) frame.src=frame.dataset.src;
  });
  // Only request the getters if the provider doesn't emit regular time updates.
  window.RiderWatchPlayerState=()=>{
    if(ready&&(!events.includes('timeupdate')||Date.now()-lastEvent>10000)) {
      if(methods.includes('getDuration')&&duration<=0)send('getDuration',undefined,'rw-duration');
      if(methods.includes('getCurrentTime')&&duration>0)send('getCurrentTime',undefined,'rw-position');
    }
    return {ready,seek:ready&&methods.includes('setCurrentTime'),fresh,playing,ended,error,seconds,duration,pendingResume};
  };
})();
