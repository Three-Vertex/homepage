// three vertex — animated vertex field. <tv-vertex-field src="assets/threevertex-field-16x9.svg" interactive="true">
// Scan-in → hold → dissolve loop (13s), shallow 3D bowl around the logomark, pointer parallax + hover highlight.
// Respects prefers-reduced-motion (static full field, no loop).
(() => {
  if (customElements.get('tv-vertex-field')) return;
  class TVVertexField extends HTMLElement {
    connectedCallback() {
      this.style.cssText += ';position:absolute;inset:0;display:block;overflow:hidden';
      this.setAttribute('aria-hidden', 'true');
      this.mount();
    }
    disconnectedCallback() {
      cancelAnimationFrame(this.raf);
      removeEventListener('resize', this.onResize);
      removeEventListener('pointermove', this.onMove);
      document.removeEventListener('pointerleave', this.onLeave);
    }
    async mount() {
      const host = this;
      const src = this.getAttribute('src') || 'assets/threevertex-field-16x9.svg';
      const interactive = this.getAttribute('interactive') !== 'false';
      const CYC = +(this.getAttribute('cycle') || 13);
      const txt = await (await fetch(src)).text();
      if (!host.isConnected) return;
      host.innerHTML = txt;
      const svg = host.querySelector('svg');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      const far = svg.querySelector('.tv-field__far'), mid = svg.querySelector('.tv-field__mid'), near = svg.querySelector('.tv-field__near');
      const cv = document.createElement('canvas');
      cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      host.appendChild(cv);
      const ctx = cv.getContext('2d');
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let W = 0, H = 0, dpr = 1;
      const resize = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
      resize(); this.onResize = resize; addEventListener('resize', resize);

      const rnd = (a, b) => a + Math.random() * (b - a);
      const MK = [[1548, 770], [1672, 677], [1608, 863]];
      const C0 = [(1548 + 1672 + 1608) / 3, (770 + 677 + 863) / 3];
      const D = 1700;
      const verts = new Map();
      const vert = (x, y) => {
        const k = Math.round(x) + ',' + Math.round(y);
        if (!verts.has(k)) {
          const dx = x - C0[0], dy = y - C0[1], dist = Math.hypot(dx, dy);
          const z = dist * 0.38 + rnd(-70, 70);
          verts.set(k, { dist, X: dx * (D + z) / D, Y: dy * (D + z) / D, Z: z, s: 0, h: 0, sx: 0, sy: 0, k: 1, lines: [] });
        }
        return verts.get(k);
      };
      const lines = [...mid.querySelectorAll('line')].map(l => {
        let a = vert(+l.getAttribute('x1'), +l.getAttribute('y1')), b = vert(+l.getAttribute('x2'), +l.getAttribute('y2'));
        if (b.dist < a.dist) [a, b] = [b, a];
        const o = { a, b, op: +(l.getAttribute('opacity') || 1), sw: +l.getAttribute('stroke-width'),
          keep: l.getAttribute('stroke-width') === '1.55', d: (a.dist + b.dist) / 2 + rnd(0, 90), h: 0, s: 0 };
        a.lines.push(o); b.lines.push(o);
        return o;
      });
      const dots = [...mid.querySelectorAll('circle')].map(c => {
        const v = vert(+c.getAttribute('cx'), +c.getAttribute('cy'));
        return { v, r: +c.getAttribute('r'), op: +(c.getAttribute('opacity') || 1), keep: v.lines.some(l => l.keep), d: v.dist + rnd(0, 90) };
      });
      mid.style.display = 'none'; near.style.display = 'none';
      const Rmax = Math.max(...lines.map(l => l.d), ...dots.map(d => d.d)) + 120;
      const VS = [...verts.values()];

      const ptr = { x: -1e4, y: -1e4 }, aim = { x: 0, y: 0 }, cam = { x: 0, y: 0 };
      if (interactive) {
        this.onMove = e => { const r = host.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; aim.x = ptr.x / W * 2 - 1; aim.y = ptr.y / H * 2 - 1; };
        this.onLeave = () => { ptr.x = ptr.y = -1e4; aim.x = aim.y = 0; };
        addEventListener('pointermove', this.onMove);
        document.addEventListener('pointerleave', this.onLeave);
      }
      const ss = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
      const HR = 120, t0 = performance.now();
      const hov = (x, y) => { const d = Math.hypot(x - ptr.x, y - ptr.y); return d < HR ? Math.pow(1 - d / HR, 1.3) : 0; };
      const scanEnd = CYC * 5 / 13, killStart = CYC * 9 / 13, killDur = CYC * 3.5 / 13;
      let mh = [0, 0, 0];
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        cam.x += (aim.x - cam.x) * 0.04; cam.y += (aim.y - cam.y) * 0.04;
        const yaw = 0.22 * cam.x + (reduce ? 0 : 0.06 * Math.sin(t * 0.13));
        const pitch = -0.16 * cam.y + (reduce ? 0 : 0.03 * Math.sin(t * 0.09));
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        const sc = Math.max(W / 1920, H / 1080), ox = W - 1920 * sc, oy = H - 1080 * sc;
        const cx0 = ox + C0[0] * sc, cy0 = oy + C0[1] * sc;
        far.setAttribute('transform', `translate(${(-cam.x * 14).toFixed(1)} ${(-cam.y * 10).toFixed(1)})`);
        const u = t % CYC;
        const rScan = reduce ? 1e5 : ss(u / scanEnd) * Rmax;
        const rKill = reduce ? -1 : (u < killStart ? -1 : ss((u - killStart) / killDur) * Rmax * 1.05);
        const scanning = !reduce && u < scanEnd + 0.6;
        const life = d => { let s = ss((rScan - d) / 160); if (rKill > d) s *= 1 - ss((rKill - d) / 200); return s; };
        const flashAt = d => scanning ? Math.exp(-Math.pow((rScan - d) / 110, 2)) : 0;
        for (const l of lines) l.s = l.keep ? 1 : life(l.d);
        for (const v of VS) {
          v.s = v.lines.length ? Math.max(...v.lines.map(l => l.s)) : life(v.dist);
          const Z = v.Z + (1 - v.s) * 420;
          const x1 = v.X * cy + Z * sy, z1 = -v.X * sy + Z * cy;
          const y2 = v.Y * cp - z1 * sp, z2 = v.Y * sp + z1 * cp;
          v.k = D / (D + z2);
          v.sx = cx0 + x1 * v.k * sc; v.sy = cy0 + y2 * v.k * sc;
          v.h += (hov(v.sx, v.sy) - v.h) * 0.14;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = '#FF9D55'; ctx.fillStyle = '#FF9D55'; ctx.lineCap = 'round';
        for (const l of lines) {
          const { a, b } = l;
          l.h += (hov((a.sx + b.sx) / 2, (a.sy + b.sy) / 2) - l.h) * 0.14;
          const s = Math.max(l.s, l.h);
          if (s < 0.02) continue;
          const fl = flashAt(l.d);
          const growing = rKill < 0 || rKill < l.d;
          const p0 = growing ? [a.sx, a.sy] : [a.sx + (b.sx - a.sx) * (1 - s), a.sy + (b.sy - a.sy) * (1 - s)];
          const p1 = growing ? [a.sx + (b.sx - a.sx) * s, a.sy + (b.sy - a.sy) * s] : [b.sx, b.sy];
          ctx.globalAlpha = Math.min(1, l.op + fl * 0.75 + l.h * (0.95 - l.op));
          ctx.lineWidth = l.sw * sc * (1 + 0.8 * Math.max(fl, l.h)) * (a.k + b.k) / 2;
          ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke();
        }
        for (const c of dots) {
          const v = c.v, vis = Math.max(c.keep ? 1 : v.s, v.h);
          if (vis < 0.02) continue;
          const fl = flashAt(c.d);
          ctx.globalAlpha = Math.min(1, c.op * vis + fl * 0.6 + (1 - c.op) * v.h);
          ctx.beginPath(); ctx.arc(v.sx, v.sy, c.r * sc * v.k * vis * (1 + 1.8 * Math.max(v.h, fl * 0.6)), 0, 6.2832); ctx.fill();
        }
        const M = MK.map(([x, y]) => [ox + x * sc, oy + y * sc]);
        mh = mh.map((h, i) => h + (hov(M[i][0], M[i][1]) - h) * 0.14);
        ctx.globalAlpha = 1; ctx.lineWidth = 2.32 * sc;
        ctx.beginPath(); ctx.moveTo(...M[0]); ctx.lineTo(...M[1]); ctx.lineTo(...M[2]); ctx.closePath(); ctx.stroke();
        M.forEach(([x, y], i) => { ctx.beginPath(); ctx.arc(x, y, 15.5 * sc * (1 + 0.35 * mh[i]), 0, 6.2832); ctx.fill(); });
        this.raf = requestAnimationFrame(tick);
      };
      tick();
    }
  }
  customElements.define('tv-vertex-field', TVVertexField);
})();
