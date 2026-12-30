// Robot portrait. The static headshot stays available if either asset fails.
(() => {
  const portrait = document.querySelector('.portrait');
  const photo = portrait.querySelector('img');
  const button = portrait.querySelector('button');
  const canvas = button.querySelector('canvas');
  const g = canvas.getContext('2d');
  if (!g) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const outline = new Image();
  outline.src = new URL('portrait-sketch.png', document.currentScript.src).href;

  // Use a 320px circle with a 48px margin for the two joints and pen.
  const size = 320;
  const blend = (a, b, t) => a + (b - a) * t;
  const clamp = x => Math.max(0, Math.min(1, x));
  const path = [];
  const layer = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c.getContext('2d');
  };
  const original = layer();
  const painted = layer();
  const guide = layer();

  function prepare() {
    original.beginPath();
    original.arc(160, 160, 160, 0, 2 * Math.PI);
    original.clip();
    original.drawImage(photo, size * .065, 0, size * .87, size * 1.16);

    guide.fillStyle = '#d9e2eb';
    for (let x = 2; x < size; x += 14) {
      for (let y = 2; y < size; y += 14) guide.fillRect(x, y, 1.5, 1.5);
    }
    guide.drawImage(outline, 0, 0);
    // Alternate scan directions, following the shoulders near the bottom.
    for (let row = 0; row < 14; row++) {
      const y = 22 + row * 22;
      const half = y > 230
        ? Math.min(Math.sqrt(160 ** 2 - (y - 160) ** 2), 56 + (y - 229) * 1.9)
        : (y < 57 ? 76 : 96);
      const start = 160 + (row % 2 ? half : -half);
      if (row) {
        const last = path[path.length - 1];
        for (let i = 1; i <= 10; i++) {
          path.push([blend(last[0], start, i / 10), blend(last[1], y, i / 10)]);
        }
      }
      for (let i = 0; i < 74; i++) {
        path.push([blend(start, size - start, i / 73), y + 1.8 * Math.sin(i / 11)]);
      }
    }
  }

  function stroke(x, y, endX, endY, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(endX, endY);
    g.stroke();
  }

  function dot(x, y, radius, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, 2 * Math.PI);
    g.fill();
  }

  function joint(x, y, r) {
    dot(x, y, r + 3, '#14293e');
    dot(x, y, r, '#c0cfdc');
    dot(x, y, r * .63, '#375168');
    dot(x, y, r * .24, '#f9aa37');
  }

  function segment(x, y, u, v, width, color) {
    stroke(x + 2, y + 4, u + 2, v + 4, width + 4, '#22354824');
    stroke(x, y, u, v, width + 4, '#203343');
    stroke(x, y, u, v, width, color);
    stroke(x - 1, y - 1, u - 1, v - 1, width * .42, '#ffffff61');
  }

  function arm(x, y) {
    const wx = x + 22, wy = y + 13;
    const bx = 332, by = 324, upper = 175, lower = 179;
    const dx = wx - bx, dy = wy - by, d = Math.hypot(dx, dy);
    // Solve the elbow angle. Let the forearm slide at the upper arm's stop.
    const cos = (upper ** 2 + d ** 2 - lower ** 2) / (2 * upper * d);
    const angle = Math.min(-1.47, Math.atan2(dy, dx) + Math.acos(Math.max(-1, Math.min(1, cos))));
    const ex = bx + upper * Math.cos(angle), ey = by + upper * Math.sin(angle);
    const sleeve = Math.min(1, 85 / Math.hypot(ex - wx, ey - wy));

    stroke(312, 344, 361, 344, 14, '#16354b');
    stroke(320, 332, 354, 332, 18, '#47657c');
    segment(bx, by, ex, ey, 26, '#eda02e');
    joint(bx, by, 21);
    segment(ex, ey, wx, wy, 12, '#c1d0dc');
    segment(ex, ey, blend(ex, wx, sleeve), blend(ey, wy, sleeve), 18, '#f2b23d');
    joint(ex, ey, 15);
    stroke(wx, wy, x, y, 7, '#162f4a');
    stroke(wx, wy, x + 9, y + 6, 13, '#29485f');
    joint(wx, wy, 9);
    dot(x, y, 3.5, '#f5752b');
  }

  function draw(t) {
    const progress = clamp(t / .84);
    const end = Math.floor(progress * (path.length - 1));
    const fade = clamp((t - .84) / .16);
    const opacity = 1 - fade * fade * (3 - 2 * fade);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.translate(48, 48);
    g.globalAlpha = .82 * opacity;
    g.drawImage(guide.canvas, 0, 0);
    g.globalAlpha = 1;
    if (progress === 1) {
      g.drawImage(original.canvas, 0, 0);
    } else {
      // Clip the color layer to the area the pen has already crossed.
      painted.clearRect(0, 0, size, size);
      painted.beginPath();
      painted.moveTo(...path[0]);
      for (let i = 1; i <= end; i++) painted.lineTo(...path[i]);
      painted.lineCap = painted.lineJoin = 'round';
      painted.lineWidth = 27;
      painted.stroke();
      painted.globalCompositeOperation = 'source-in';
      painted.drawImage(original.canvas, 0, 0);
      painted.globalCompositeOperation = 'source-over';
      g.drawImage(painted.canvas, 0, 0);
    }
    g.globalAlpha = opacity;
    arm(...path[end]);
    g.restore();
  }

  let frame = 0;
  function setPlaying(active) {
    portrait.classList.toggle('drawing', active);
    button.title = active ? 'Skip to finished portrait' : 'Replay robot sketch';
    button.setAttribute('aria-label', button.title);
  }
  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    setPlaying(false);
  }
  function play() {
    let start;
    function tick(now) {
      if (start === undefined) start = now;
      const t = (now - start) / 4900;
      if (t >= 1) return finish();
      draw(t);
      frame = requestAnimationFrame(tick);
    }
    setPlaying(true);
    frame = requestAnimationFrame(tick);
  }

  Promise.all([photo.decode(), outline.decode()]).then(() => {
    prepare();
    button.hidden = false;
    button.addEventListener('click', () => frame ? finish() : play());
    reduced.addEventListener('change', () => { if (reduced.matches) finish(); });
    if (reduced.matches) finish();
    else play();
  }).catch(() => {
    finish();
    button.hidden = true;
  });
})();
