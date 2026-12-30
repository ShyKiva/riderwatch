(() => {
  const match=/^\?rw=([we])(\/(?:filme\/(?:tt)?[1-9]\d{0,9}|(?:serie|anime|dorama)\/[1-9]\d{0,9}(?:\/\d{1,4}\/[1-9]\d{0,4})?))(&auto=1)?(&windows=1)?$/.exec(location.search);
  if(!match)return;
  const origin=match[1]==='w'?'https://warezcdn.click':'https://myembed.shop';
  const frame=document.createElement('iframe');
  frame.id='rw-frame';
  frame.title='Player do provedor';
  frame.dataset.src=origin+match[2];
  frame.dataset.origins=JSON.stringify([origin]);
  frame.dataset.resume=String(Math.min(172800,Number((location.hash||'').slice(1))||0));
  frame.allow='autoplay '+(match[3]?'*':"'none'")+'; encrypted-media *; picture-in-picture *; fullscreen *';
  frame.allowFullscreen=true;
  if(!match[4]) frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation allow-forms');
  frame.src=frame.dataset.src;
  document.getElementById('notice').replaceWith(frame);
  window.riderHosted=true;
})();
