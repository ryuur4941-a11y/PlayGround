(() => {
  const canvas = document.querySelector('#race-canvas');
  const ctx = canvas.getContext('2d');
  const startScreen = document.querySelector('#start-screen');
  const resultScreen = document.querySelector('#result-screen');
  const startButton = document.querySelector('#start-button');
  const replayButton = document.querySelector('#replay-button');
  const speedOutput = document.querySelector('#speed-value');
  const distanceOutput = document.querySelector('#distance-value');
  const timeOutput = document.querySelector('#time-value');
  const toast = document.querySelector('#toast');
  const soundToggle = document.querySelector('#sound-toggle');
  const input = { left: false, right: false, gas: false, brake: false };
  const state = { running: false, ended: false, speed: 0, distance: 0, time: 60, player: 0, curve: 0, shake: 0, flash: 0, traffic: [], spawn: 0, scenery: [], last: 0, toast: 0 };
  const FINISH_DISTANCE = 2.25;
  let width = 0, height = 0, dpr = 1, audio = null, soundOn = false;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const random = (min, max) => min + Math.random() * (max - min);
  const roadCenter = (z, distance) => Math.sin(distance * 1.05 + z * 4.1) * 0.21 + Math.sin(distance * 0.47 + z * 8.4) * 0.075;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);

  function roundedRect(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawMountain(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, points[0][1]);
    for (const [x, y] of points) ctx.lineTo(x * width, y * height);
    ctx.lineTo(width, height * .56);
    ctx.lineTo(0, height * .56);
    ctx.closePath();
    ctx.fill();
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, height * .58);
    sky.addColorStop(0, '#091319'); sky.addColorStop(.55, '#263c43'); sky.addColorStop(1, '#e27354');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height * .62);
    const glow = ctx.createRadialGradient(width * .72, height * .39, 2, width * .72, height * .39, height * .48);
    glow.addColorStop(0, '#ffbf7880'); glow.addColorStop(.28, '#e9805550'); glow.addColorStop(1, '#e9805500');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height * .7);
    // A scattering of stars still hangs over the pre-dawn horizon.
    for (let i = 0; i < 38; i++) {
      const x = ((i * 97.13) % 997) / 997 * width;
      const y = ((i * 31.7) % 91) / 100 * height * .29;
      ctx.globalAlpha = .25 + (i % 4) * .12;
      ctx.fillStyle = '#e2e5d7'; ctx.fillRect(x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    drawMountain([[0,.43],[.08,.3],[.17,.4],[.29,.23],[.4,.39],[.55,.26],[.66,.41],[.78,.25],[.91,.39],[1,.29]], '#26343a');
    drawMountain([[0,.49],[.1,.38],[.2,.47],[.33,.31],[.45,.46],[.58,.34],[.72,.48],[.85,.32],[1,.45]], '#1b292c');
    // Distant town lights along the valley.
    for (let i = 0; i < 30; i++) {
      const x = (i * 53.7 % 997) / 997 * width;
      const y = height * (.455 + (i % 3) * .014);
      ctx.fillStyle = i % 4 === 0 ? '#ffd79b' : '#ff9566';
      ctx.globalAlpha = .3 + (i % 5) * .09;
      ctx.fillRect(x, y, 2, 1 + (i % 3));
    }
    ctx.globalAlpha = 1;
  }

  function project(lane, z, distance) {
    const horizon = height * .4;
    const p = 1 - z;
    const y = horizon + p * p * (height * .69);
    const roadHalf = width * (.025 + p * .39);
    const center = width * (.5 + roadCenter(z, distance));
    return { x: center + lane * roadHalf, y, roadHalf, p };
  }

  function drawRoad() {
    const horizon = height * .4;
    const ground = ctx.createLinearGradient(0, horizon, 0, height);
    ground.addColorStop(0, '#455247'); ground.addColorStop(.5, '#293c35'); ground.addColorStop(1, '#152b2a');
    ctx.fillStyle = ground; ctx.fillRect(0, horizon, width, height - horizon);
    const step = .035;
    for (let z = 0; z < 1; z += step) {
      const z2 = Math.min(1, z + step);
      const a = project(0, z, state.distance), b = project(0, z2, state.distance);
      const roadA = a.roadHalf, roadB = b.roadHalf;
      // Shoulder and alternating safety blocks.
      ctx.beginPath(); ctx.moveTo(a.x-roadA*1.13,a.y);ctx.lineTo(b.x-roadB*1.13,b.y);ctx.lineTo(b.x+roadB*1.13,b.y);ctx.lineTo(a.x+roadA*1.13,a.y);ctx.closePath();ctx.fillStyle='#b9b39a';ctx.fill();
      ctx.beginPath(); ctx.moveTo(a.x-roadA,a.y);ctx.lineTo(b.x-roadB,b.y);ctx.lineTo(b.x+roadB,b.y);ctx.lineTo(a.x+roadA,a.y);ctx.closePath();
      const stripe = (Math.floor((z + state.distance * .18) * 68) % 2) === 0;
      ctx.fillStyle = stripe ? '#303838' : '#343b3a'; ctx.fill();
      // Broken center line scrolls toward the driver.
      const lineA = ((z + state.distance * .09) % .16) < .07;
      if (lineA) {
        const lineWidthA = Math.max(1, roadA * .018), lineWidthB = Math.max(1, roadB * .018);
        ctx.beginPath();ctx.moveTo(a.x-lineWidthA/2,a.y);ctx.lineTo(b.x-lineWidthB/2,b.y);ctx.lineTo(b.x+lineWidthB/2,b.y);ctx.lineTo(a.x+lineWidthA/2,a.y);ctx.closePath();ctx.fillStyle='#e6d5a4';ctx.fill();
      }
      // Edge markers.
      for (const side of [-1, 1]) {
        const post = project(side * 1.13, z2, state.distance);
        if (Math.floor((z2 + state.distance * .1) * 80) % 3 === 0) {
          const w = Math.max(1, post.p * 5);
          ctx.fillStyle = '#ded8c0';ctx.fillRect(post.x-w/2,post.y-w*2,w,w*2);
          ctx.fillStyle = '#e96048';ctx.fillRect(post.x-w/2,post.y-w*2,w,w*.6);
        }
      }
    }
  }

  function drawScenery() {
    for (const item of state.scenery) {
      const p = project(item.side * item.lane, item.z, state.distance);
      const size = 5 + p.p * 45;
      if (item.kind === 'tree') {
        ctx.fillStyle = '#172623';ctx.fillRect(p.x-size*.08,p.y-size*.13,size*.16,size*.72);
        ctx.fillStyle = item.tint ? '#263b32' : '#1b302b';
        ctx.beginPath();ctx.moveTo(p.x,p.y-size*1.2);ctx.lineTo(p.x-size*.52,p.y+size*.3);ctx.lineTo(p.x+size*.52,p.y+size*.3);ctx.closePath();ctx.fill();
        ctx.beginPath();ctx.moveTo(p.x,p.y-size*.8);ctx.lineTo(p.x-size*.68,p.y+size*.6);ctx.lineTo(p.x+size*.68,p.y+size*.6);ctx.closePath();ctx.fill();
      } else {
        const postH = size * 1.45;
        ctx.fillStyle = '#d0d0ba';ctx.fillRect(p.x-size*.09,p.y-postH,size*.18,postH);
        ctx.fillStyle = '#ff6848';ctx.fillRect(p.x-size*.09,p.y-postH,size*.18,postH*.25);
        if (item.kind === 'sign' && p.p > .48) {
          roundedRect(p.x-size*1.1,p.y-postH*1.7,size*2.2,size*.85,2,'#14302e');
          ctx.fillStyle = '#e8e6d8';ctx.font = `600 ${Math.max(6,size*.26)}px sans-serif`;ctx.textAlign='center';ctx.fillText('箱根',p.x,p.y-postH*1.12);
        }
      }
    }
  }

  function drawCar(x, y, scale, color, isPlayer = false) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.fillStyle = isPlayer ? '#ff6848aa' : '#0009';ctx.beginPath();ctx.ellipse(0,4,24,7,0,0,Math.PI*2);ctx.fill();
    // compact rear-view coupe silhouette
    ctx.fillStyle = color;ctx.beginPath();ctx.moveTo(-20,4);ctx.lineTo(-18,-7);ctx.lineTo(-12,-11);ctx.lineTo(-8,-21);ctx.quadraticCurveTo(0,-25,8,-21);ctx.lineTo(13,-11);ctx.lineTo(18,-8);ctx.lineTo(20,4);ctx.lineTo(15,8);ctx.lineTo(-15,8);ctx.closePath();ctx.fill();
    ctx.fillStyle = '#24373b';ctx.beginPath();ctx.moveTo(-10,-12);ctx.lineTo(-6,-20);ctx.quadraticCurveTo(0,-22,6,-20);ctx.lineTo(10,-12);ctx.closePath();ctx.fill();
    ctx.fillStyle = '#ff513c';ctx.fillRect(-16,-2,5,3);ctx.fillRect(11,-2,5,3);
    ctx.fillStyle = '#111718';ctx.fillRect(-20,-2,4,8);ctx.fillRect(16,-2,4,8);
    if (isPlayer) {ctx.fillStyle='#f1eee1';ctx.font='bold 6px sans-serif';ctx.textAlign='center';ctx.fillText('86',0,-6)}
    ctx.restore();
  }

  function drawTraffic() {
    for (const car of state.traffic) {
      const p = project(car.lane, car.z, state.distance);
      drawCar(p.x, p.y, .28 + p.p * .72, car.color, false);
    }
  }

  function drawPlayer() {
    const p = project(state.player, .025, state.distance);
    if (state.shake > 0 && Math.floor(state.shake * 35) % 2 === 0) return;
    drawCar(p.x, height * .84, Math.max(.9, width / 640), '#e6e8df', true);
    // Headlight spill on the road.
    const beam = ctx.createLinearGradient(p.x, height*.81, p.x, height*.52);
    beam.addColorStop(0,'#fff0bd1c');beam.addColorStop(1,'#fff0bd00');
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(p.x-28,height*.81);ctx.lineTo(p.x-100,height*.5);ctx.lineTo(p.x+100,height*.5);ctx.lineTo(p.x+28,height*.81);ctx.closePath();ctx.fill();
  }

  function render() {
    if (!width || !height) resize();
    ctx.clearRect(0,0,width,height);
    drawBackground();drawRoad();drawScenery();drawTraffic();drawPlayer();
    if (state.flash > 0) {ctx.fillStyle=`rgba(255,74,49,${state.flash*.22})`;ctx.fillRect(0,0,width,height)}
    // Subtle cinematic edge fade.
    const shade=ctx.createRadialGradient(width*.5,height*.48,height*.2,width*.5,height*.5,height*.75);
    shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#02070899');ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);
  }

  function makeScenery() {
    state.scenery = [];
    for (let i=0;i<34;i++) {
      const kind = i % 11 === 4 ? 'sign' : (i % 4 === 0 ? 'post' : 'tree');
      state.scenery.push({z:(i/34),side:i%2?1:-1,lane:random(1.2,1.72),kind,tint:i%3===0});
    }
  }

  function update(dt) {
    if (!state.running) return;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = input.gas ? 220 : 145;
    state.speed += (target - state.speed) * Math.min(1, dt * (input.gas ? .75 : .18));
    if (input.brake) state.speed = Math.max(0, state.speed - 150 * dt);
    state.player += steer * dt * (.8 + state.speed / 120);
    state.player = clamp(state.player, -1.3, 1.3);
    if (Math.abs(state.player) > .92) {
      state.speed = Math.max(48, state.speed - dt * 54);
      state.shake = Math.min(1, state.shake + dt * 2.5);
      if (state.shake > .9 && state.toast <= 0) showToast('⚠  ROAD EDGE — STEER BACK');
    } else state.shake = Math.max(0,state.shake-dt*2.2);
    const pace = state.speed / 3600 * 1.24;
    state.distance += pace * dt;
    state.time -= dt;
    state.spawn -= dt;
    if (state.spawn <= 0) {
      state.traffic.push({z:random(.08,.36),lane:random(-.56,.56),speed:random(65,110),color:['#c2c8bc','#a74c37','#719090','#c79c58'][Math.floor(random(0,4))]});
      state.spawn = random(2.7,4.6);
    }
    for (const car of state.traffic) {
      car.z += dt * (.08 + Math.max(0,state.speed-car.speed)/750);
      if (car.z > .94 && car.z < 1 && Math.abs(car.lane-state.player) < .24 && state.shake <= 0) {
        car.z = 1.2;state.speed=Math.max(55,state.speed-65);state.shake=.7;state.flash=.9;showToast('IMPACT — KEEP YOUR LINE');
      }
    }
    state.traffic = state.traffic.filter(car=>car.z<1.08);
    for (const item of state.scenery) { item.z += dt * (.13 + state.speed / 900); if(item.z>1.03){item.z-=1.03;item.side=Math.random()<.5?-1:1;item.kind=Math.random()<.12?'sign':(Math.random()<.25?'post':'tree')} }
    state.flash=Math.max(0,state.flash-dt*2.8);state.toast=Math.max(0,state.toast-dt);
    if (state.toast<=0) toast.classList.remove('show');
    updateHud();
    if (state.distance >= FINISH_DISTANCE || state.time <= 0) finish(state.distance >= FINISH_DISTANCE);
    updateAudio();
  }

  function updateHud() {
    speedOutput.textContent = String(Math.round(state.speed)).padStart(3,'0');
    distanceOutput.textContent = state.distance.toFixed(1).padStart(5,'0');
    timeOutput.textContent = Math.max(0,state.time).toFixed(1);
  }
  function showToast(message) { toast.textContent=message;toast.classList.add('show');state.toast=1.5 }
  function finish(won) {
    state.running=false;state.ended=true;
    document.querySelector('#result-title').textContent=won?'FINISH!':'TIME UP';
    document.querySelector('#result-copy').textContent=won?'箱根の頂上へ到着。最高のラインだ。':'あと少し。もう一度、峠へ。';
    document.querySelector('#final-distance').innerHTML=`${state.distance.toFixed(2)} <small>km</small>`;
    resultScreen.classList.remove('hidden');
    updateAudio();
  }
  function start() {
    state.running=true;state.ended=false;state.speed=95;state.distance=0;state.time=60;state.player=0;state.shake=0;state.flash=0;state.traffic=[];state.spawn=2.2;state.last=performance.now();
    makeScenery();updateHud();startScreen.classList.add('hidden');resultScreen.classList.add('hidden');
    if(soundOn) startAudio();
  }
  function frame(now) {
    const dt=Math.min(.04,(now-(state.last||now))/1000);state.last=now;
    update(dt);render();requestAnimationFrame(frame);
  }

  function setKey(key, down) {
    const k=key.toLowerCase();
    if (k==='arrowleft'||k==='a') input.left=down;
    if (k==='arrowright'||k==='d') input.right=down;
    if (k==='arrowup'||k==='w') input.gas=down;
    if (k==='arrowdown'||k==='s') input.brake=down;
    if (down && (k==='enter'||k===' ') && !state.running) start();
  }
  window.addEventListener('keydown', e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();setKey(e.key,true)});
  window.addEventListener('keyup',e=>setKey(e.key,false));
  window.addEventListener('blur',()=>{input.left=input.right=input.gas=input.brake=false});
  startButton.addEventListener('click',start);replayButton.addEventListener('click',start);
  document.querySelectorAll('[data-steer]').forEach(button=>{
    const direction=button.dataset.steer==='-1'?'left':'right';
    button.addEventListener('pointerdown',e=>{e.preventDefault();input[direction]=true;button.setPointerCapture(e.pointerId)});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>input[direction]=false);
  });
  function startAudio(){
    if(!audio){const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;audio=new AudioContext();const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.type='sawtooth';gain.gain.value=.012;oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();audio.oscillator=oscillator;audio.gain=gain}
    audio.context.resume();
  }
  function updateAudio(){if(audio){audio.oscillator.frequency.setTargetAtTime(48+state.speed*.72,audio.context.currentTime,.08);audio.gain.gain.setTargetAtTime(soundOn&&state.running?.018:0,audio.context.currentTime,.08)}}
  soundToggle.addEventListener('click',()=>{soundOn=!soundOn;soundToggle.innerHTML=`♫ <span>SOUND ${soundOn?'ON':'OFF'}</span>`;soundToggle.setAttribute('aria-label',`Sound is ${soundOn?'on':'off'}`);if(soundOn)startAudio();updateAudio()});

  makeScenery();resize();render();requestAnimationFrame(frame);
})();
