(() => {
  'use strict';
  const songs = [
    { title: "Soft Signals", artist: "演示合成音轨", src: "assets/demo-one.mp3", cover: "assets/cover-one.webp" },
    { title: "夜航", artist: "演示合成音轨", src: "assets/demo-two.mp3", cover: "assets/cover-two.webp" }
  ];
  const get = id => document.getElementById(id);
  const audio=get('audio'), music=get('music'), toggle=get('music-toggle'), panel=get('player-panel');
  const play=get('play'), progress=get('progress'), volume=get('volume'), vis=get('visualizer');
  const miniCover=get('mini-cover'), tip=get('music-tip'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const bars=Array.from({length:40},(_,i)=>{
    const bar=document.createElement('span');
    bar.style.setProperty('--rot',`${i*9}deg`);
    bar.style.setProperty('--bar-size','0px');
    vis.appendChild(bar);
    return bar;
  });
  const levels=new Float32Array(20), spectrumCache=new Map();
  let index=Math.floor(Math.random()*songs.length), spectrum=null, trackSerial=0;
  let context, analyser, source, frequencies, analysisUnavailable=false;
  let frame=0, lastFrame=0, lastBars=0, coverAngle=0, visualActive=false, buffering=false;
  let wantsPlay=true, manuallyPaused=false, hasPlayed=false, needsGesture=false;
  let requestSerial=0, pendingPlay=false, autoplayAttempts=0;
  const format=value=>!Number.isFinite(value)?'0:00':`${Math.floor(value/60)}:${String(Math.floor(value%60)).padStart(2,'0')}`;
  const notify=text=>window.notify?.(text);

  function showTip(text='♫ 点击悬浮球播放音乐') {
    tip.textContent=text;
    tip.classList.remove('hidden');
  }
  function hideTip() { tip.classList.add('hidden'); }
  function setOpen(open) {
    music.classList.toggle('open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'收起音乐播放器':'展开音乐播放器');
    panel.setAttribute('aria-hidden',String(!open));
    panel.inert=!open;
  }
  function readCoverAngle() {
    const transform=getComputedStyle(miniCover).transform;
    const parts=transform.match(/^matrix\(([^)]+)\)$/);
    if(!parts) return 0;
    const values=parts[1].split(',').map(Number);
    return Math.atan2(values[1],values[0])*180/Math.PI;
  }
  function collapseVisuals() {
    cancelAnimationFrame(frame);
    frame=0;
    lastFrame=0;
    lastBars=0;
    coverAngle=0;
    miniCover.style.transform='rotate(0deg)';
    levels.fill(0);
    bars.forEach(bar=>bar.style.setProperty('--bar-size','0px'));
    vis.dataset.mode='paused';
  }
  function attachAnalyser() {
    // Do not divert native media output into a suspended AudioContext on phones.
    if(source || analysisUnavailable || context?.state!=='running') return;
    try {
      const node=context.createAnalyser();
      node.fftSize=2048;
      node.smoothingTimeConstant=.72;
      node.minDecibels=-90;
      node.maxDecibels=-20;
      const input=context.createMediaElementSource(audio);
      input.connect(context.destination);
      source=input;
      try { input.connect(node); analyser=node; frequencies=new Uint8Array(node.frequencyBinCount); }
      catch { analysisUnavailable=true; }
    } catch { analysisUnavailable=true; }
  }
  function ensureAnalyser() {
    if(analysisUnavailable) return;
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass) { analysisUnavailable=true; return; }
    try {
      if(!context) {
        context=new AudioContextClass();
        context.addEventListener('statechange',()=>{
          if(context.state==='running') attachAnalyser();
          if(!audio.paused) startVisuals();
        });
      }
      if(context.state==='running') attachAnalyser();
      else if(context.state!=='closed') {
        // Check the real state every time; iOS can interrupt a previously resumed context.
        const resumed=context.resume();
        if(resumed?.then) resumed.then(attachAnalyser).catch(()=>{});
      }
    } catch { analysisUnavailable=true; }
  }
  async function loadSpectrum(songIndex,serial) {
    try {
      if(!spectrumCache.has(songIndex)) spectrumCache.set(songIndex,
        fetch(`assets/spectrum/song-${songIndex}.v1.json`).then(response=>{
          if(!response.ok) throw new Error('Spectrum unavailable');
          return response.json();
        }).then(data=>{
          if(data.version!==1||data.bands!==20||data.fps!==15) throw new Error('Invalid spectrum');
          const samples=Uint8Array.from(atob(data.data),char=>char.charCodeAt(0));
          if(samples.length!==data.frames*data.bands) throw new Error('Invalid samples');
          return {...data,samples};
        }));
      const result=await spectrumCache.get(songIndex);
      if(serial===trackSerial) spectrum=result;
    } catch { spectrumCache.delete(songIndex); }
  }
  function readLevels() {
    let signal=false;
    if(analyser&&context?.state==='running') {
      try {
        analyser.getByteFrequencyData(frequencies);
        let peak=0;
        for(let i=0;i<frequencies.length;i++) peak=Math.max(peak,frequencies[i]);
        if(peak>2) {
          const hzPerBin=context.sampleRate/analyser.fftSize;
          for(let band=0;band<20;band++) {
            const low=Math.max(1,Math.floor(60*Math.pow(5500/60,band/20)/hzPerBin));
            const high=Math.min(frequencies.length,Math.max(low+1,Math.ceil(60*Math.pow(5500/60,(band+1)/20)/hzPerBin)));
            let value=0;
            for(let bin=low;bin<high;bin++) value=Math.max(value,frequencies[bin]);
            levels[band]=value/255;
          }
          signal=true;
        }
      } catch { /* Keep native audio and use the time-synchronized track data. */ }
    }
    if(signal) { vis.dataset.mode='live'; return; }
    if(spectrum) {
      const position=Math.max(0,Math.min(spectrum.frames-1,audio.currentTime*spectrum.fps));
      const first=Math.floor(position), next=Math.min(first+1,spectrum.frames-1), mix=position-first;
      for(let band=0;band<20;band++) levels[band]=(spectrum.samples[first*20+band]*(1-mix)+spectrum.samples[next*20+band]*mix)/255;
      vis.dataset.mode='track';
    } else { levels.fill(0); vis.dataset.mode='loading'; }
  }
  function draw(now) {
    frame=0;
    if(audio.paused||audio.ended||document.hidden) return;
    const elapsed=lastFrame?Math.min(now-lastFrame,100):0;
    lastFrame=now;
    if(!buffering&&audio.readyState>=2) {
      if(!reduced.matches) {
        coverAngle=((coverAngle+elapsed*360/14000+180)%360+360)%360-180;
        miniCover.style.transform=`rotate(${coverAngle}deg)`;
      }
      const interval=reduced.matches?100:1000/30;
      if(now-lastBars>=interval) {
        lastBars=now;
        readLevels();
        bars.forEach((bar,i)=>{
          const band=i<20?i:39-i;
          const size=(reduced.matches?2:3)+levels[band]*(reduced.matches?8:(innerWidth<=720?21:27));
          bar.style.setProperty('--bar-size',`${size.toFixed(2)}px`);
        });
      }
    }
    frame=requestAnimationFrame(draw);
  }
  function startVisuals() {
    if(!frame&&!audio.paused&&!document.hidden) frame=requestAnimationFrame(draw);
  }
  function sync() {
    const active=!audio.paused&&!audio.ended;
    if(active&&!visualActive) {
      coverAngle=readCoverAngle();
      miniCover.style.transform=`rotate(${coverAngle}deg)`;
    }
    visualActive=active;
    play.textContent=active?'Ⅱ':'▶';
    play.setAttribute('aria-label',active?'暂停音乐':'播放音乐');
    play.title=active?'暂停':'播放';
    vis.classList.toggle('playing',active);
    music.classList.toggle('playing',active);
    music.querySelector('.note').style.opacity=active?'0':'1';
    if(active) startVisuals(); else collapseVisuals();
  }
  function started() {
    if(!wantsPlay) { audio.pause(); return; }
    hasPlayed=true;
    needsGesture=false;
    buffering=false;
    audio.autoplay=false;
    hideTip();
    ensureAnalyser();
    sync();
  }
  function requestPlay(fromUser=false) {
    wantsPlay=true;
    manuallyPaused=false;
    const serial=++requestSerial;
    pendingPlay=true;
    // Both calls happen in the original click stack; awaiting resume() loses iOS activation.
    if(fromUser) ensureAnalyser();
    let result;
    try { result=audio.play(); }
    catch(error) { result=Promise.reject(error); }
    Promise.resolve(result).then(()=>{
      if(serial===requestSerial&&wantsPlay&&!audio.paused) started();
    }).catch(error=>{
      if(serial!==requestSerial||!wantsPlay||error.name==='AbortError') return;
      if(!hasPlayed) {
        needsGesture=true;
        audio.autoplay=false;
        showTip();
      }
      if(fromUser&&error.name!=='NotAllowedError') notify('音乐正在加载，请稍候再试');
      sync();
    }).finally(()=>{ if(serial===requestSerial) pendingPlay=false; });
  }
  function pause() {
    requestSerial++;
    pendingPlay=false;
    wantsPlay=false;
    manuallyPaused=true;
    needsGesture=false;
    audio.autoplay=false;
    hideTip();
    audio.pause();
    sync();
  }
  function loadSong(songIndex) {
    requestSerial++;
    pendingPlay=false;
    index=(songIndex+songs.length)%songs.length;
    const song=songs[index];
    spectrum=null;
    loadSpectrum(index,++trackSerial);
    get('song-title').textContent=song.title;
    get('song-artist').textContent=song.artist;
    get('cover').src=miniCover.src=song.cover;
    progress.value=0;
    get('current').textContent='0:00';
    get('duration').textContent='0:00';
    audio.src=encodeURI(song.src);
    audio.load();
  }
  function skip(delta,fromUser=true) { loadSong(index+delta); requestPlay(fromUser); }
  function attemptAutoplay() {
    if(hasPlayed||manuallyPaused||needsGesture||pendingPlay||autoplayAttempts>=2||document.hidden) return;
    autoplayAttempts++;
    requestPlay(false);
  }
  toggle.addEventListener('click',()=>{
    setOpen(!music.classList.contains('open'));
    toggle.classList.remove('clicked');
    void toggle.offsetWidth;
    toggle.classList.add('clicked');
    if(!hasPlayed&&!manuallyPaused&&wantsPlay&&audio.paused) requestPlay(true);
    else if(!audio.paused) ensureAnalyser();
  });
  toggle.addEventListener('animationend',()=>toggle.classList.remove('clicked'));
  play.addEventListener('click',()=>audio.paused?requestPlay(true):pause());
  get('prev').addEventListener('click',()=>skip(-1));
  get('next').addEventListener('click',()=>skip(1));
  document.addEventListener('keydown',event=>{ if(event.key==='Escape'&&music.classList.contains('open')) { setOpen(false); toggle.focus({preventScroll:true}); } });
  audio.addEventListener('play',sync);
  audio.addEventListener('playing',started);
  audio.addEventListener('pause',sync);
  audio.addEventListener('waiting',()=>{ buffering=true; });
  audio.addEventListener('canplay',attemptAutoplay);
  audio.addEventListener('ended',()=>skip(1,false));
  audio.addEventListener('error',()=>{ buffering=false; sync(); notify('音乐文件加载失败，请稍后重试'); });
  audio.addEventListener('loadedmetadata',()=>{ get('duration').textContent=format(audio.duration); });
  audio.addEventListener('timeupdate',()=>{
    progress.value=Number.isFinite(audio.duration)&&audio.duration>0?audio.currentTime/audio.duration*100:0;
    get('current').textContent=format(audio.currentTime);
  });
  progress.addEventListener('input',()=>{ if(Number.isFinite(audio.duration)) audio.currentTime=audio.duration*Number(progress.value)/100; });
  volume.addEventListener('input',()=>{ audio.volume=Number(volume.value); });
  const recoverAnalysis=()=>{ if(!audio.paused) ensureAnalyser(); };
  document.addEventListener('pointerup',recoverAnalysis,{passive:true});
  document.addEventListener('touchend',recoverAnalysis,{passive:true});
  document.addEventListener('keydown',recoverAnalysis);
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(frame); frame=0; lastFrame=0;
    if(!document.hidden) { recoverAnalysis(); sync(); attemptAutoplay(); }
  });
  window.addEventListener('pageshow',()=>{ recoverAnalysis(); sync(); attemptAutoplay(); });
  window.addEventListener('pagehide',()=>{ cancelAnimationFrame(frame); frame=0; });
  // Embedded WeChat browsers announce when their native media bridge becomes usable.
  document.addEventListener('WeixinJSBridgeReady',()=>{
    if(!hasPlayed&&!manuallyPaused&&wantsPlay) requestPlay(false);
  },{once:true});
  reduced.addEventListener('change',()=>{ if(reduced.matches) { coverAngle=0; miniCover.style.transform='rotate(0deg)'; } startVisuals(); });
  if('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play',()=>requestPlay(true));
      navigator.mediaSession.setActionHandler('pause',pause);
      navigator.mediaSession.setActionHandler('previoustrack',()=>skip(-1));
      navigator.mediaSession.setActionHandler('nexttrack',()=>skip(1));
    } catch {}
  }
  audio.preload='auto';
  audio.muted=false;
  audio.volume=.7;
  audio.autoplay=true;
  audio.setAttribute('playsinline','');
  audio.setAttribute('webkit-playsinline','');
  setOpen(false);
  loadSong(index);
  attemptAutoplay();
  setTimeout(()=>{ if(!hasPlayed&&!manuallyPaused&&audio.paused) showTip(); },3500);
})();
