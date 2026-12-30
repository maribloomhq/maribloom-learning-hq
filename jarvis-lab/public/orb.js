// The glowing ring. It moves more while Jarvis rings or talks.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export function orb(canvas, slot, { active, energy }) {
  const ctx = canvas.getContext("2d");
  const stars = Array.from({ length: 260 }, () => ({ a: Math.random() * 6.283, d: 0.2 + Math.random() ** 0.7 * 2.6, s: 0.5 + Math.random() * 1.5, v: 0.01 + Math.random() * 0.03 }));
  let level = 0;

  function circle(cx, cy, r, width, color) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 6.2832);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function wave(cx, cy, r, t, shift, width, color) {
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * 6.2832;
      const w = Math.sin(a * 3 + t * 1.1 + shift) + Math.sin(a * 7 - t * 1.7 + shift) * 0.5 + Math.sin(a * 13 + t * 2.3) * 0.25;
      const q = r * (1 + w * (0.008 + level * 0.03));
      ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function paint(ms) {
    const box = canvas.getBoundingClientRect(), at = slot.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    ctx.globalCompositeOperation = "lighter";
    const t = ms / 1000, cx = at.left - box.left + at.width / 2, cy = at.top - box.top + at.height / 2, r = Math.min(at.width, at.height) * 0.42;
    level += (energy() - level) * 0.08;

    for (const s of stars) {
      const a = s.a + t * s.v;
      ctx.fillStyle = `rgba(95,230,224,${0.25 + 0.35 * Math.abs(Math.sin(t * 0.6 + s.a * 9))})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * s.d * r, cy + Math.sin(a) * s.d * r, s.s, 0, 6.2832);
      ctx.fill();
    }
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.7);
    glow.addColorStop(0, `rgba(95,230,224,${0.2 + level * 0.25})`);
    glow.addColorStop(1, "rgba(95,230,224,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    for (const k of [0.92, 0.84, 0.72]) circle(cx, cy, r * k, 1, "rgba(95,230,224,.35)");
    for (const [k, beat] of [[0.62, 0.02], [0.45, 0.05]]) {
      const q = r * (k + Math.sin(t * 5) * beat * level);
      circle(cx, cy, q, r * 0.05, "rgba(63,208,201,.25)");
      circle(cx, cy, q, r * 0.018, "rgba(125,240,234,.9)");
    }
    wave(cx, cy, r, t, 0, r * 0.2, "rgba(32,130,190,.16)");
    wave(cx, cy, r, t, 0.3, r * 0.1, "rgba(63,208,201,.28)");
    wave(cx, cy, r * 1.012, t, 0.9, r * 0.03, "rgba(255,214,110,.35)");
    wave(cx, cy, r, t, 0.5, r * 0.028, "rgba(205,255,252,.95)");
  }
  function loop(ms) {
    if (active()) paint(calm.matches ? 0 : ms);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
