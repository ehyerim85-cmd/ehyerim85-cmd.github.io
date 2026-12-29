// The artwork is the original 1024 × 1024 portrait. All face landmarks are in its pixels.
(() => {
  const anchor = document.querySelector('.portrait');
  const source = anchor.querySelector('img');
  const frame = anchor.closest('.frame');
  const onHome = frame.classList.contains('home');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  function smooth(a, b, x) {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  // Keep the original words and line breaks in the document while revealing them.
  function welcome() {
    const bubble = frame.querySelector('.greeting');
    const intro = frame.querySelector('.intro');
    const icons = [...frame.querySelectorAll('.shortcut')];
    const greeting = bubble.textContent;
    if (reduce.matches || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
    const lines = [...intro.childNodes].filter(node => node.nodeType === Node.TEXT_NODE);
    intro.setAttribute('aria-label', lines.map(node => node.data).join(' '));
    const words = lines.map(node => {
      const typed = document.createElement('span');
      const pending = document.createElement('span');
      pending.className = 'untyped';
      pending.textContent = node.data;
      node.replaceWith(typed,pending);
      return {typed,pending,text:node.data};
    });
    const count = words.reduce((sum,line) => sum + line.text.length,0);
    const started = performance.now();
    const listeners = new AbortController();
    let id, revealed = false, prev = -1;
    const arrivals = [];
    for (const icon of icons) {
      icon.style.opacity = '0';
      icon.style.pointerEvents = 'none';
    }
    bubble.classList.add('loading');
    function reveal(animate) {
      if (revealed) return;
      revealed = true;
      bubble.textContent = greeting;
      bubble.classList.remove('loading');
      if (animate) arrivals.push(bubble.animate(
        [{scale:'.84',opacity:.35},{scale:'1.055',offset:.65},{scale:'1',opacity:1}],
        {duration:330,easing:'ease-out'}));
      icons.forEach((icon,i) => {
        icon.style.removeProperty('opacity');
        icon.style.removeProperty('pointer-events');
        if (animate) arrivals.push(icon.animate(
          [{opacity:0,translate:'0 10px',scale:'.86'},{opacity:1,translate:'0 0',scale:'1'}],
          {delay:90+i*70,duration:350,fill:'backwards',easing:'cubic-bezier(.2,.68,.3,1)'}));
      });
    }
    function finish() {
      cancelAnimationFrame(id);
      listeners.abort();
      reveal(false);
      arrivals.forEach(a => a.cancel());
      words.forEach(({typed,pending,text}) => {
        typed.replaceWith(document.createTextNode(text));
        pending.remove();
      });
      intro.removeAttribute('aria-label');
    }
    function step(now) {
      const ms = now - started;
      if (ms < 2620) {
        const t = clamp((ms-100)/2150);
        const loading = Math.floor(100*(1-(1-t)**2));
        bubble.textContent = 'loading ' + loading + '%';
      } else {
        reveal(true);
        let n = Math.max(0,Math.floor((ms-2940)/46));
        if (n >= count) return finish();
        if (n !== prev) {
          prev = n;
          for (const {typed,pending,text} of words) {
            typed.textContent = text.slice(0,n);
            pending.textContent = text.slice(n);
            typed.classList.toggle('typing',n > 0 && n <= text.length);
            n = Math.max(0,n-text.length);
          }
        }
      }
      id = requestAnimationFrame(step);
    }
    // The introduction never blocks a visitor who wants to navigate immediately.
    const options = {signal:listeners.signal};
    document.addEventListener('pointerdown',finish,options);
    document.addEventListener('keydown',finish,options);
    reduce.addEventListener('change',finish,options);
    step(started);
  }

  // Key only the pale blue backdrop. Fine, semitransparent hairs at the jaw
  // need a luminance matte so that the original background doesn't follow them.
  function isolate(pixels) {
    const data = pixels.data;
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        const i = (y * 1024 + x) * 4;
        const r = data[i], b = data[i + 2];
        if (y > 629 && b > r && (x < 325 || x > 684)) {
          const light = x < 325 ? 239 : 249 - (y - 630) * .012;
          const alpha = clamp((light - b - 10) / 171);
          if (alpha < 1) {
            data[i] = 44;
            data[i+1] = 41;
            data[i+2] = 43;
            data[i+3] = 255 * alpha;
          }
        } else {
          // Retain the highlights inside the part and on the glasses.
          const interior = ((x-504)/264)**2 + ((y-479)/336)**2 < 1;
          data[i + 3] = interior ? 255 : 255 * (1 - smooth(162, 207, r) * smooth(3, 11, b - r));
        }
      }
    }
  }

  // Store small patches in source resolution. Only the eyes, brows and lips are
  // repainted. The skin around them, the glasses, and the specular highlights stay put.
  function patch(ctx, x, y, w, h) {
    const original = ctx.getImageData(x, y, w, h);
    const output = ctx.getImageData(x, y, w, h);
    const src = original.data, dst = output.data;
    function sample(i, u, v) {
      const px = clamp(u - x, 0, w - 1.001), py = clamp(v - y, 0, h - 1.001);
      const X = px | 0, Y = py | 0, fx = px - X, fy = py - Y;
      const a = 4 * (Y * w + X), b = a + 4 * w;
      for (let c = 0; c < 3; c++) {
        dst[i+c] = (src[a+c] * (1-fx) + src[a+4+c] * fx) * (1-fy) +
                   (src[b+c] * (1-fx) + src[b+4+c] * fx) * fy;
      }
    }
    return {src, dst, sample, paint: () => ctx.putImageData(output, x, y)};
  }

  // Each eye has an independent lid, sclera, and the iris from the portrait.
  // Trace the lash line from the outer corner toward the tear duct.
  function makeEye(ctx, right) {
    const cx = right ? 618 : 389, cy = 515;
    const x0 = cx - 59, y0 = 475, w = 118, h = 74;
    const {src, dst, sample, paint} = patch(ctx, x0, y0, w, h);
    const columns = [];
    for (let x = x0; x < x0 + w; ++x) {
      const u = right ? 1007 - x : x;
      if (u < 334 || u > 437) continue;
      const top = 499.6 + .01065 * (u - 378) ** 2;
      const bottom = 543 - (u < 387 ? .00745 : .00185) * (u - 387) ** 2;
      const opening = Math.max(0, bottom - top);
      const outer = smooth(420, 353, u);
      const white = (right ? 169 : 180) + (right ? -5 : 32) * outer;
      columns.push({x, top, bottom, opening, white});
    }
    return (dx, dy, blink) => {
      dst.set(src);
      for (const {x, top, bottom, opening, white} of columns) {
        const lid = top + blink * opening;
        for (let y = y0; y <= bottom; y++) {
          const i = 4 * ((y - y0) * w + x - x0);
          if (y < lid) {
            // Bring the existing eyeliner down with the eyelid, not the pupil.
            if (blink > 0) sample(i, x, y - (lid - top) * clamp((y-y0) / (lid-y0-10)));
            continue;
          }
          const u = x - cx - dx, v = y - cy - dy;
          const radius = u*u + v*v;
          const oldRadius = (x-cx)**2 + (y-cy)**2;
          if (radius > 900 && oldRadius > 900) continue;
          const iris = 1 - smooth(604, 741, radius);
          const cover = 1 - smooth(751, 900, Math.min(radius, oldRadius));
          const shadow = .57 + .43 * smooth(0, 18, y - lid);
          const rim = .82 + .18 * smooth(0, 6, bottom - y);
          const light = white * shadow * rim;
          if (iris) sample(i, cx + u, Math.max(502, cy + v));
          const lash = .52 + .48 * smooth(0, 5, y - lid);
          for (let c = 0; c < 3; c++) {
            const sclera = light - (c === 0 ? 0 : c === 1 ? 12 : 16);
            const color = iris * dst[i+c] * lash + (1 - iris) * sclera;
            dst[i+c] = src[i+c] + cover * (color - src[i+c]);
          }
        }
      }
      paint();
    };
  }

  // Local muscle weights fall to zero before the edge of each patch.
  function expression(ctx, x0, y0, w, h, weights) {
    const {sample, paint} = patch(ctx, x0, y0, w, h);
    const map = new Float32Array(w * h * 4);
    for (let y = 0; y < h; ++y) {
      for (let x = 0; x < w; ++x) {
        map.set(weights(x+x0, y+y0), 4 * (y*w+x));
      }
    }
    return (smile, pout) => {
      for (let y = 0, i = 0; y < h; ++y) {
        for (let x = 0; x < w; ++x, i+=4) {
          sample(i, x+x0 + smile * map[i] + pout * map[i+2],
                    y+y0 + smile * map[i+1] + pout * map[i+3]);
        }
      }
      paint();
    };
  }

  function faceControls(ctx, display) {
    // Filter fine strands before the compositor rotates the head. At 1x screen
    // density, sampling the full-size portrait directly makes them flicker.
    const screen = display.getContext('2d');
    function refresh() {
      const resolution = anchor.clientWidth * window.devicePixelRatio > 540 ? 1024 : 512;
      if (display.width === resolution) return;
      display.width = display.height = resolution;
      screen.imageSmoothingQuality = 'high';
      screen.drawImage(ctx.canvas,0,0,resolution,resolution);
    }
    refresh();
    new ResizeObserver(refresh).observe(anchor);
    function repaint(x, y, w, h) {
      const scale = display.width / 1024;
      screen.drawImage(ctx.canvas,x,y,w,h,x*scale,y*scale,w*scale,h*scale);
    }
    const eyes = [makeEye(ctx, false), makeEye(ctx, true)];
    const brows = [380, 627].map(cx => expression(ctx, cx - 78, 397, 156, 68, (x,y) => {
      const weight = smooth(76, 38, Math.abs(x-cx)) * smooth(32, 10, Math.abs(y-431));
      return [0, 5 * weight, 0, -2 * weight];
    }));
    const mouth = expression(ctx, 386, 684, 235, 115, (x,y) => {
      const u = x-503, v = y-739;
      const fade = smooth(114, 80, Math.abs(u)) * smooth(54, 19, Math.abs(v));
      const corner = smooth(10, 81, Math.abs(u));
      return [-.085*u*fade, (16*corner-1)*fade,
               .19*u*fade, (-.17*v - 4*corner + 2)*fade];
    });
    let lastX, lastY, lastBlink, lastSmile, lastPout;
    return (x,y,blink,smile,pout) => {
      if (x !== lastX || y !== lastY || lastBlink !== blink) {
        eyes.forEach(draw => draw(x,y,blink));
        repaint(328,474,350,76);
        lastX = x; lastY = y; lastBlink = blink;
      }
      if (lastSmile !== smile || lastPout !== pout) {
        mouth(smile, pout);
        brows.forEach(draw => draw(smile,pout));
        repaint(386,684,236,116);
        repaint(302,396,404,70);
        lastSmile = smile; lastPout = pout;
      }
    };
  }

  // Grid-aligned blue specks behind the portrait and the project shortcuts.
  function pointerTrail() {
    if (!onHome) return {resize(){}, leave(){}, move(){}, draw(){}};
    const canvas = document.createElement('canvas');
    canvas.className = 'pointer-trail';
    canvas.setAttribute('aria-hidden','true');
    frame.prepend(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return {resize(){}, leave(){}, move(){}, draw(){}};
    const dots = new Map();
    const step = 5;
    const ripples = [];
    let previous = null, bounds, stride;
    function resize() {
      bounds = canvas.getBoundingClientRect();
      canvas.width = Math.round(bounds.width);
      canvas.height = Math.round(bounds.height);
      ctx.fillStyle = '#577199';
      stride = Math.ceil(bounds.width / step);
      previous = null;
      dots.clear();
      ripples.length = 0;
    }
    resize();
    function stamp(x,y,time) {
      for (let k = 0; k < 53; k++) {
        const angle = Math.random() * 2 * Math.PI, r = Math.random() ** .72 * 94;
        const col = Math.round((x + Math.cos(angle) * r) / step);
        const row = Math.round((y + Math.sin(angle) * r) / step);
        if (col < 0 || col >= stride || row < 0 || row*step >= bounds.height) continue;
        dots.set(row * stride + col, {x:col*step,y:row*step,t:time,alpha:(1-r/115)*(.1+Math.random()*.19)});
      }
    }
    return {
      resize,
      leave() { previous = null; },
      move(event,time) {
        const x = event.clientX - bounds.x, y = event.clientY - bounds.y;
        const last = previous && time-previous.t < 90 ? previous : {x,y};
        const count = Math.min(80, Math.ceil(Math.hypot(x-last.x, y-last.y) / 7) || 1);
        if (!ripples.length || time - ripples.at(-1).t > 62) ripples.push({x,y,t:time});
        for (let n = 1; n <= count; n++) stamp(last.x+(x-last.x)*n/count,last.y+(y-last.y)*n/count,time);
        previous = {x,y,t:time};
      },
      draw(now) {
        if (!dots.size && !ripples.length) return;
        ctx.clearRect(0,0,bounds.width,bounds.height);
        while (ripples.length && now-ripples[0].t > 1250) ripples.shift();
        for (const r of ripples) {
          const age = (now-r.t)/1250;
          const size = 110+age*126;
          const x = r.x+age*32, y = r.y-age*46;
          const light = ctx.createRadialGradient(x,y,0,x,y,size);
          light.addColorStop(0,'#8faddf');
          light.addColorStop(.57,'#b7caea90');
          light.addColorStop(1,'#acc6ed00');
          ctx.globalAlpha = .11*(1-age);
          ctx.fillStyle = light;
          ctx.fillRect(x-size,y-size,size*2,size*2);
        }
        ctx.fillStyle = '#5c77a1';
        for (const [id,dot] of dots) {
          const age = (now-dot.t) / 920;
          if (age >= 1) dots.delete(id);
          else {
            ctx.globalAlpha = dot.alpha * (1-age)**1.45;
            ctx.fillRect(dot.x, dot.y, 2.65, 2.65);
          }
        }
      }
    };
  }

  function animate(render) {
    // Motion is attached to the container so it also works on the original still.
    const trail = pointerTrail();
    const origin = performance.now();
    let raf, bounds, last = origin, moved = -Infinity, greeted = -Infinity;
    let targetX=0, targetY=0, gazeX=0, gazeY=0, roll=0, nod=0;
    let blinkAt=origin + 1780, glanceAt=origin + 2900, glanceX=0, glanceY=0;
    function measure() {
      bounds = anchor.getBoundingClientRect();
      trail.resize();
    }
    measure();
    const layout = new ResizeObserver(measure);
    layout.observe(anchor);
    layout.observe(frame);
    frame.addEventListener('scroll', () => {
      bounds = anchor.getBoundingClientRect();
      trail.leave();
    }, {passive:true});

    function follow(event) {
      if (reduce.matches || document.hidden) return;
      const now = performance.now();
      const x = event.clientX - bounds.x - bounds.width * .4925;
      const y = event.clientY - bounds.y - bounds.height * .503;
      targetX = Math.tanh(x / (innerWidth * .265));
      targetY = Math.tanh(y / (innerHeight * .32));
      moved = now;
      if (event.type === 'pointermove' || event.pointerType === 'touch') trail.move(event, now);
      if (event.type === 'pointerdown' && Math.hypot(x,y) < bounds.width * .34) greeted = now;
    }
    function leave() {
      targetX = targetY = 0;
      moved = -Infinity;
      trail.leave();
    }
    document.addEventListener('pointermove', follow, {passive:true});
    document.addEventListener('pointerdown', follow, {passive:true});
    document.addEventListener('pointerup', e => {
      if (e.pointerType !== 'mouse') moved = performance.now()-1100;
    },{passive:true});
    document.documentElement.addEventListener('pointerleave',event => {
      if (event.pointerType !== 'touch') leave();
    });
    window.addEventListener('blur',leave);

    const round = v => Math.round(v * 12) / 12;
    function tick(now) {
      const dt = clamp(now - last, 0, 65);
      last = now;
      const seconds = (now-origin) / 1000;
      const still = now - moved;
      const idle = smooth(1050, 2250, still);
      if (now >= glanceAt) {
        glanceX = (Math.random()-.5) * 8;
        glanceY = (Math.random()-.5) * 4;
        glanceAt = now + 1200 + Math.random()*2050;
      }
      // Eyes lead the head, then glance away briefly while the head holds its tilt.
      const gazeWeight = 1 - idle * smooth(0,1,Math.sin(seconds*1.35)) * .91;
      const turnWeight = 1 - smooth(4900, 8500, still);
      const eyeEase = 1 - Math.exp(-dt/67);
      const headEase = 1 - Math.exp(-dt/152);
      const aimX = clamp(targetX*17*gazeWeight + glanceX*idle,-18,18);
      const aimY = clamp(targetY*7*gazeWeight + glanceY*idle,-8,8);
      gazeX += (aimX - gazeX) * eyeEase;
      gazeY += (aimY - gazeY) * eyeEase;
      roll += (targetX*turnWeight - roll)*headEase;
      nod += (targetY*turnWeight - nod)*headEase;
      const bob = 1.32*Math.cos(seconds*2*Math.PI/3);
      const dx = 2.7*roll, dy = 1.75*nod + bob;
      const face = anchor.lastElementChild;
      face.style.transform = 'translate3d(' + dx.toFixed(3) + '%, ' + dy.toFixed(3) +
        '%,0) perspective(900px) rotateY('+(roll*5).toFixed(2)+'deg) rotateX('+
        (-nod*4).toFixed(2)+'deg) rotate(' + (roll*2.7).toFixed(2) + 'deg)';

      const t = now - blinkAt;
      const blink = smooth(0,87,t) * (1-smooth(98,245,t));
      if (t > 245) blinkAt = now + 2050 + Math.random()*3230;
      const cycle = seconds % 10.8;
      const smile = Math.max(smooth(1,1.77,cycle)*(1-smooth(2.85,3.74,cycle))*.84,
        smooth(0,230,now-greeted)*(1-smooth(860,1510,now-greeted)));
      const pout = smooth(6.1,6.9,cycle)*(1-smooth(7.9,8.7,cycle))*.85;
      render(round(gazeX),round(gazeY),Math.round(blink*100)/100,
             Math.round(smile*60)/60,Math.round(pout*60)/60);
      trail.draw(now);
      raf = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(raf);
      if (reduce.matches || document.hidden) {
        leave();
        anchor.lastElementChild.style.transform = 'none';
        trail.resize();
        render(0,0,0,0,0);
      } else {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }
    reduce.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    sync();
  }

  function prepareFace() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    if (!ctx) return;
    ctx.drawImage(source,0,0,1024,1024);
    const photo = ctx.getImageData(0,0,1024,1024);
    isolate(photo);
    ctx.putImageData(photo,0,0);
    const display = document.createElement('canvas');
    const render = faceControls(ctx,display);
    source.replaceWith(display);
    return render;
  }

  async function start() {
    let paint = () => {};
    if (onHome) welcome();
    frame.classList.add('entrance-ready');
    animate((...args) => paint(...args));
    if (location.protocol === 'file:') {
      // Local image files have opaque origins in some browsers.
      const local = document.createElement('script');
      local.src = 'cases/portrait-file.js';
      await new Promise(resolve => {
        local.onload = local.onerror = resolve;
        document.head.append(local);
      });
      local.remove();
    }
    try {
      await source.decode();
      paint = prepareFace() || paint;
      paint(0,0,0,0,0);
    } catch (error) {
      console.warn('Facial detail unavailable. Keeping the full animated portrait.',error.name);
    }
  }
  start();
})();
