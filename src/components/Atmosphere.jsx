import { useEffect, useRef } from "react";

// The burning background, in the style of the Verzum wiki: a dark red glow from the top, a darkened edge, a faint grain,
// and embers (gold, orange and red sparks with a few dim smoke puffs) rising up the screen. It sits behind the page,
// takes no clicks, stops while the tab is hidden, and shows no embers when the system asks for reduced motion.
const COLOURS = ["#f2c46a", "#e8863a", "#c9402e"];

// A soft round sprite drawn once: a white-hot centre fading through the colour (or a dim brown puff for smoke).
function sprite(colour, size, smoke) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"), r = size / 2, grad = g.createRadialGradient(r, r, 0, r, r, r);
  if (smoke) {
    grad.addColorStop(0, "rgba(120,60,40,.30)"); grad.addColorStop(.5, "rgba(90,40,30,.11)"); grad.addColorStop(1, "rgba(60,20,20,0)");
  } else {
    grad.addColorStop(0, "#fff1c8"); grad.addColorStop(.08, colour); grad.addColorStop(.3, colour + "99");
    grad.addColorStop(.6, colour + "33"); grad.addColorStop(1, "rgba(0,0,0,0)");
  }
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  return c;
}

const rnd = (a, b) => a + Math.random() * (b - a);

export default function Atmosphere() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !canvas.getContext || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    const sparks = COLOURS.map(c => sprite(c, 48, false)), puff = sprite("", 220, true);
    let w = 0, h = 0, embers = [], smoke = [], raf = 0, last = 0;

    // an ember starts below the screen (or anywhere on it when the page opens) and drifts up while it flickers
    const ember = anywhere => ({
      x: rnd(0, w), y: anywhere ? rnd(0, h) : h + rnd(0, 40), vx: rnd(-8, 8), vy: rnd(-70, -22),
      size: rnd(3, 9), life: 0, max: rnd(5, 11), img: sparks[Math.floor(Math.random() * 3)], phase: rnd(0, 6.3),
    });
    const cloud = anywhere => ({ x: rnd(0, w), y: anywhere ? rnd(0, h) : h + 110, vx: rnd(-4, 4), vy: rnd(-14, -6), size: rnd(160, 300), life: 0, max: rnd(14, 24) });

    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = w <= 760 ? 30 : 70, puffs = w <= 760 ? 2 : 5;
      while (embers.length < count) embers.push(ember(true));
      embers.length = count;
      while (smoke.length < puffs) smoke.push(cloud(true));
      smoke.length = puffs;
    };

    // fade in over the first fifth of a life, out over the last half
    const fade = p => (p < .2 ? p / .2 : p > .5 ? Math.max(0, (1 - p) / .5) : 1);

    const frame = now => {
      const dt = Math.min(.05, (now - (last || now)) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < smoke.length; i++) {
        const s = smoke[i];
        s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life >= s.max || s.y < -s.size) { smoke[i] = cloud(false); continue; }
        ctx.globalAlpha = fade(s.life / s.max);
        ctx.drawImage(puff, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      }
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt; e.phase += dt * 2.2;
        e.x += (e.vx + Math.sin(e.phase) * 14) * dt; e.y += e.vy * dt;
        if (e.life >= e.max || e.y < -20) { embers[i] = ember(false); continue; }
        ctx.globalAlpha = fade(e.life / e.max) * (.65 + .35 * Math.sin(e.phase * 3.1));
        const s = e.size * 4;
        ctx.drawImage(e.img, e.x - s / 2, e.y - s / 2, s, s);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const onVisible = () => (document.hidden ? stop() : start());

    resize(); start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisible);
    return () => { stop(); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  return (
    <div className="atmo" aria-hidden="true">
      <div className="atmo-grad" />
      <canvas ref={ref} className="atmo-embers" />
      <div className="atmo-vignette" />
      <div className="atmo-grain" />
    </div>
  );
}
