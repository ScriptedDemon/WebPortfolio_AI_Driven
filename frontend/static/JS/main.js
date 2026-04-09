/* ── Background Removal via Canvas ── */
function removeBg(imgEl, canvasEl, options = {}) {
  const {
    bgColor    = null,
    tolerance  = 40,
    feather    = 8,
    edgeFade   = true,
  } = options;

  const img = imgEl;
  if (!img.complete) { img.onload = () => removeBg(imgEl, canvasEl, options); return; }

  const w = img.naturalWidth, h = img.naturalHeight;
  canvasEl.width = w; canvasEl.height = h;
  const ctx = canvasEl.getContext('2d');
  ctx.drawImage(img, 0, 0);

  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  function cornerAvg() {
    const samples = [
      [0,0], [w-1,0], [0,h-1], [w-1,h-1],
      [Math.floor(w/2),0], [0,Math.floor(h/2)],
    ];
    let r=0,g=0,b=0,n=0;
    samples.forEach(([x,y])=>{
      const i=(y*w+x)*4;
      r+=px[i]; g+=px[i+1]; b+=px[i+2]; n++;
    });
    return [r/n, g/n, b/n];
  }

  const [br, bg2, bb] = bgColor ?? cornerAvg();

  const visited = new Uint8Array(w * h);
  const toAlpha = new Float32Array(w * h);

  function colorDist(i, r2, g2, b2) {
    const dr = px[i]-r2, dg = px[i+1]-g2, db = px[i+2]-b2;
    return Math.sqrt(dr*dr + dg*dg + db*db);
  }

  const queue = [];
  function seedEdge() {
    for (let x=0;x<w;x++) { queue.push(x, 0); queue.push(x, h-1); }
    for (let y=0;y<h;y++) { queue.push(0, y); queue.push(w-1, y); }
  }
  seedEdge();

  let qi = 0;
  while (qi < queue.length) {
    const x = queue[qi++], y = queue[qi++];
    if (x<0||x>=w||y<0||y>=h) continue;
    const idx = y*w+x;
    if (visited[idx]) continue;
    visited[idx] = 1;
    const pi = idx*4;
    if (colorDist(pi, br, bg2, bb) < tolerance) {
      toAlpha[idx] = 1;
      queue.push(x+1,y, x-1,y, x,y+1, x,y-1);
    }
  }

  if (feather > 0) {
    const dist = new Float32Array(w * h).fill(999);
    for (let i=0;i<w*h;i++) if (toAlpha[i]===1) dist[i]=0;
    const q2 = [];
    for (let i=0;i<w*h;i++) if (toAlpha[i]===1) q2.push(i);
    let q2i=0;
    while(q2i<q2.length){
      const i=q2[q2i++];
      const x=i%w, y=Math.floor(i/w);
      [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].forEach(([nx,ny])=>{
        if(nx<0||nx>=w||ny<0||ny>=h)return;
        const ni=ny*w+nx;
        if(dist[ni]>dist[i]+1){ dist[ni]=dist[i]+1; q2.push(ni); }
      });
    }
    for(let i=0;i<w*h;i++){
      if(toAlpha[i]===1){ px[i*4+3]=0; continue; }
      if(dist[i]<feather){
        const t=dist[i]/feather;
        const smooth=t*t*(3-2*t);
        px[i*4+3]=Math.round(smooth*255);
      }
    }
  } else {
    for(let i=0;i<w*h;i++) if(toAlpha[i]===1) px[i*4+3]=0;
  }

  if (edgeFade) {
    const cx=w/2, cy=h/2, maxR=Math.sqrt(cx*cx+cy*cy);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      if(px[i+3]===0) continue;
      const dx=x-cx, dy=y-cy;
      const r=Math.sqrt(dx*dx+dy*dy)/maxR;
      if(r>0.85){
        const fade=1-((r-0.85)/0.15);
        px[i+3]=Math.round(px[i+3]*Math.max(0,fade));
      }
    }
  }

  ctx.putImageData(data, 0, 0);
}

/* ── Init Background Removal ── */
const heroImg    = document.getElementById('heroImg');
const heroCanvas = document.getElementById('heroCanvas');
removeBg(heroImg, heroCanvas, { tolerance: 38, feather: 10, edgeFade: true });


/* ── Starfield ── */
const canvas = document.getElementById('stars');
const ctx = canvas.getContext('2d');
let stars = [];

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function initStars() {
  stars = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.4 + 0.3,
    alpha: Math.random(),
    speed: Math.random() * 0.008 + 0.003,
    phase: Math.random() * Math.PI * 2,
  }));
}

function drawStars(t) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  stars.forEach(s => {
    const a = 0.15 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase + t * s.speed));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fill();
  });
  requestAnimationFrame(ts => drawStars(ts / 1000));
}

resize(); initStars(); drawStars(0);
window.addEventListener('resize', () => { resize(); initStars(); });


/* ── Scroll Reveal ── */
const observer = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => observer.observe(el));