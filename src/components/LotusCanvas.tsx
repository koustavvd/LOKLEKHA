import {useEffect, useRef} from 'react';

interface PetalDef {
  tier: number;
  baseAngle: number;
  tilt: number;
  length: number;
  width: number;
  curve: number;
  zOffset: number;
  hueShift: number;
}

interface Ember {
  x: number;
  y: number;
  z: number;
  r: number;
  speed: number;
  phase: number;
  alpha: number;
}

function buildLotusPetals(): PetalDef[] {
  const petals: PetalDef[] = [];
  // Inner crown — upright golden bud petals
  for (let i = 0; i < 8; i++) {
    petals.push({
      tier: 0,
      baseAngle: (i / 8) * Math.PI * 2,
      tilt: 0.42,
      length: 0.62,
      width: 0.27,
      curve: 0.28,
      zOffset: 0.04,
      hueShift: 0,
    });
  }
  // Middle tier — graceful blooming saffron-gold petals
  for (let i = 0; i < 12; i++) {
    petals.push({
      tier: 1,
      baseAngle: (i / 12) * Math.PI * 2 + Math.PI / 12,
      tilt: 0.78,
      length: 0.94,
      width: 0.34,
      curve: 0.36,
      zOffset: 0,
      hueShift: 1,
    });
  }
  // Outer royal tier — wide open sunlit antique-gold petals
  for (let i = 0; i < 16; i++) {
    petals.push({
      tier: 2,
      baseAngle: (i / 16) * Math.PI * 2 + Math.PI / 32,
      tilt: 1.12,
      length: 1.28,
      width: 0.39,
      curve: 0.4,
      zOffset: -0.05,
      hueShift: 2,
    });
  }
  // Base luminous halo petals — delicate floating silhouette
  for (let i = 0; i < 20; i++) {
    petals.push({
      tier: 3,
      baseAngle: (i / 20) * Math.PI * 2,
      tilt: 1.38,
      length: 1.62,
      width: 0.32,
      curve: 0.28,
      zOffset: -0.1,
      hueShift: 3,
    });
  }
  return petals;
}

function buildEmbers(count: number): Ember[] {
  const arr: Ember[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 0.25 + ((i * 73) % 100) / 70;
    arr.push({
      x: Math.cos(a) * rad,
      y: (((i * 37) % 100) / 50 - 1) * 0.95,
      z: Math.sin(a) * rad,
      r: 0.9 + ((i * 19) % 10) * 0.22,
      speed: 0.06 + ((i * 13) % 10) * 0.012,
      phase: i * 0.7,
      alpha: 0.25 + ((i * 29) % 10) * 0.06,
    });
  }
  return arr;
}

type Vec3 = [number, number, number];

function rotX([x, y, z]: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x, y * c - z * s, y * s + z * c];
}

function rotY([x, y, z]: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
}

function normalize([x, y, z]: Vec3): Vec3 {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Interactive 60fps 3D Golden Sacred Lotus rendered directly on Canvas 2D
 * with true perspective projection, painter's depth sorting, and dynamic
 * mouse / trackpad / keyboard specular reflection across every petal.
 */
export function LotusCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const petals = buildLotusPetals();
    const embers = buildEmbers(54);

    let cw = 0;
    let ch = 0;
    let dpr = 1;
    let rafId = 0;
    let alive = true;

    // Interactive camera / light target driven smoothly by mouse, trackpad, or arrow/WASD keys
    let targetPointerX = 0; // -1..1
    let targetPointerY = 0; // -1..1
    let pointerX = 0;
    let pointerY = 0;
    let keyOffsetY = 0; // continuous spin from Left/Right arrows
    let keyOffsetX = 0; // tilt from Up/Down arrows
    let keySpinVel = 0;
    let keyTiltVel = 0;
    let time = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = window.innerWidth;
      ch = window.innerHeight;
      canvas.width = Math.max(1, Math.round(cw * dpr));
      canvas.height = Math.max(1, Math.round(ch * dpr));
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      targetPointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      targetPointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };

    const onWheel = (e: WheelEvent) => {
      // Gentle reflective spin when user scrolls trackpad horizontally/vertically on backdrop
      const el = e.target as HTMLElement | null;
      if (el && el.closest('[data-results-scroll]')) return;
      keySpinVel += (e.deltaX * 0.00018 + e.deltaY * 0.00009);
      keySpinVel = Math.max(-0.04, Math.min(0.04, keySpinVel));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Never hijack typing inside inputs/textareas
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        keySpinVel += 0.012;
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        keySpinVel -= 0.012;
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        keyTiltVel -= 0.01;
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        keyTiltVel += 0.01;
      }
    };

    const drawFrame = (t: number) => {
      // Smooth inertia interpolation
      pointerX += (targetPointerX - pointerX) * 0.055;
      pointerY += (targetPointerY - pointerY) * 0.055;
      keyOffsetY += keySpinVel;
      keyOffsetX = Math.max(-0.45, Math.min(0.45, keyOffsetX + keyTiltVel));
      keySpinVel *= 0.94;
      keyTiltVel *= 0.92;

      const cx = cw * 0.5;
      const cy = ch * 0.74;
      const scale = Math.min(cw, ch) * 0.38;
      const fov = 4.2;

      // Rich warm deep obsidian-bronze backdrop (never dead flat black)
      const bg = ctx.createRadialGradient(
        cx + pointerX * cw * 0.12,
        cy + pointerY * ch * 0.08,
        scale * 0.08,
        cx,
        cy,
        Math.max(cw, ch) * 0.85,
      );
      bg.addColorStop(0, '#2A190C');
      bg.addColorStop(0.32, '#180E07');
      bg.addColorStop(0.68, '#0D0805');
      bg.addColorStop(1, '#070403');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      // Subtle atmospheric golden aura tracking pointer reflection
      const sheen = ctx.createRadialGradient(
        cx + pointerX * cw * 0.22,
        cy - scale * 0.25 + pointerY * ch * 0.16,
        0,
        cx + pointerX * cw * 0.14,
        cy,
        scale * 1.95,
      );
      sheen.addColorStop(0, 'rgba(246, 204, 112, 0.22)');
      sheen.addColorStop(0.45, 'rgba(212, 146, 52, 0.09)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, cw, ch);

      // Subtle sacred 24-spoke mandala halo ring far behind the lotus
      const haloR = scale * 1.72;
      ctx.save();
      ctx.translate(cx, cy - scale * 0.04);
      ctx.rotate(t * 0.03 + pointerX * 0.18 + keyOffsetY * 0.4);
      ctx.strokeStyle = 'rgba(233, 194, 116, 0.11)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, haloR * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * haloR * 0.88, Math.sin(a) * haloR * 0.88);
        ctx.lineTo(Math.cos(a) * haloR * 1.04, Math.sin(a) * haloR * 1.04);
        ctx.stroke();
      }
      ctx.restore();

      // Camera rotation & interactive light vector
      const yaw = t * 0.11 + pointerX * 0.48 + keyOffsetY;
      const pitch = 0.44 + Math.sin(t * 0.32) * 0.05 + pointerY * 0.24 + keyOffsetX;
      const breathe = Math.sin(t * 0.55) * 0.075;

      const lightDir = normalize([
        pointerX * 1.35 + Math.sin(t * 0.4) * 0.25,
        -0.72 + pointerY * 0.85,
        1.15,
      ]);
      const viewDir: Vec3 = [0, 0, 1];
      const halfVec = normalize([
        lightDir[0] + viewDir[0],
        lightDir[1] + viewDir[1],
        lightDir[2] + viewDir[2],
      ]);

      const project = (pt: Vec3): [number, number, number] => {
        const p1 = rotY(pt, yaw);
        const p2 = rotX(p1, pitch);
        const persp = fov / (fov + p2[2] + 1.2);
        return [cx + p2[0] * scale * persp, cy + p2[1] * scale * persp, p2[2]];
      };

      const transformPoint = (pt: Vec3): Vec3 => rotX(rotY(pt, yaw), pitch);

      // Compute 3D petals & depth-sort back-to-front
      const drawList = petals.map((p) => {
        const angle = p.baseAngle + (p.tier % 2 === 0 ? 1 : -1) * Math.sin(t * 0.18) * 0.04;
        const tilt = p.tilt + breathe * (0.45 + p.tier * 0.22);
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const st = Math.sin(tilt);
        const ct = Math.cos(tilt);

        const localToWorld = (u: number, v: number, lift: number): Vec3 => {
          // u: 0 (base) -> 1 (tip), v: -1..1 (side), lift: subtle arch
          const rad = u * p.length * st + lift * ct;
          const y = -u * p.length * ct + lift * st + p.zOffset;
          const side = v * p.width * Math.sin(Math.pow(u, 0.72) * Math.PI);
          const x = rad * ca - side * sa;
          const z = rad * sa + side * ca;
          return [x, y, z];
        };

        const base = localToWorld(0.06, 0, 0);
        const midL = localToWorld(0.46, -1, p.curve * 0.22);
        const midR = localToWorld(0.46, 1, p.curve * 0.22);
        const upL = localToWorld(0.76, -0.62, p.curve * 0.12);
        const upR = localToWorld(0.76, 0.62, p.curve * 0.12);
        const tip = localToWorld(1.0, 0, -p.curve * 0.28);

        const tBase = transformPoint(base);
        const tMidL = transformPoint(midL);
        const tMidR = transformPoint(midR);
        const tTip = transformPoint(tip);

        // Curved petal surface normal for real specular reflection
        const e1: Vec3 = [tTip[0] - tBase[0], tTip[1] - tBase[1], tTip[2] - tBase[2]];
        const e2: Vec3 = [tMidR[0] - tMidL[0], tMidR[1] - tMidL[1], tMidR[2] - tMidL[2]];
        let n = normalize(cross(e1, e2));
        if (n[2] < 0) n = [-n[0], -n[1], -n[2]]; // double-sided translucent sheen

        const diff = Math.max(0, dot(n, lightDir));
        const spec = Math.pow(Math.max(0, dot(n, halfVec)), 14);
        const rim = Math.pow(1 - Math.abs(n[2]), 2.2);

        const avgZ = (tBase[2] + tMidL[2] + tMidR[2] + tTip[2]) * 0.25;
        return {
          p,
          avgZ,
          diff,
          spec,
          rim,
          pts: {
            base: project(base),
            midL: project(midL),
            midR: project(midR),
            upL: project(upL),
            upR: project(upR),
            tip: project(tip),
          },
        };
      });

      drawList.sort((a, b) => b.avgZ - a.avgZ);

      // Draw soft lotus center glow behind inner petals
      const coreP = project([0, -0.05, 0]);
      const coreGlow = ctx.createRadialGradient(coreP[0], coreP[1], 0, coreP[0], coreP[1], scale * 0.56);
      coreGlow.addColorStop(0, 'rgba(255, 232, 160, 0.58)');
      coreGlow.addColorStop(0.42, 'rgba(230, 152, 54, 0.28)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(coreP[0], coreP[1], scale * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Render every 3D petal with dynamic gradient + specular highlight + rim gold line
      for (const item of drawList) {
        const {p, diff, spec, rim, pts} = item;
        const baseAlpha = p.tier === 3 ? 0.3 : p.tier === 2 ? 0.58 : p.tier === 1 ? 0.72 : 0.82;
        const lBoost = 0.22 + diff * 0.58 + spec * 0.52;

        const rTop = Math.min(255, Math.round(218 + 37 * lBoost));
        const gTop = Math.min(255, Math.round((p.tier === 0 ? 170 : p.tier === 1 ? 142 : 124) + 84 * lBoost));
        const bTop = Math.min(255, Math.round(52 + 128 * spec + 36 * diff));

        const rBot = Math.min(255, Math.round(92 + 58 * diff));
        const gBot = Math.min(255, Math.round(48 + 42 * diff));
        const bBot = Math.min(255, Math.round(18 + 20 * diff));

        const grad = ctx.createLinearGradient(pts.base[0], pts.base[1], pts.tip[0], pts.tip[1]);
        grad.addColorStop(0, `rgba(${rBot}, ${gBot}, ${bBot}, ${baseAlpha * 0.9})`);
        grad.addColorStop(0.55, `rgba(${Math.min(255, Math.round(185 + 65 * diff))}, ${Math.min(255, Math.round(112 + 65 * diff))}, ${Math.min(255, Math.round(42 + 45 * spec))}, ${baseAlpha})`);
        grad.addColorStop(1, `rgba(${rTop}, ${gTop}, ${bTop}, ${Math.min(0.95, baseAlpha + spec * 0.22)})`);

        ctx.beginPath();
        ctx.moveTo(pts.base[0], pts.base[1]);
        ctx.bezierCurveTo(
          pts.midL[0],
          pts.midL[1],
          pts.upL[0],
          pts.upL[1],
          pts.tip[0],
          pts.tip[1],
        );
        ctx.bezierCurveTo(
          pts.upR[0],
          pts.upR[1],
          pts.midR[0],
          pts.midR[1],
          pts.base[0],
          pts.base[1],
        );
        ctx.closePath();

        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp reflective gold vein & edge highlight
        const edgeAlpha = Math.min(0.82, 0.16 + rim * 0.36 + spec * 0.56);
        ctx.strokeStyle = `rgba(255, 224, 148, ${edgeAlpha.toFixed(3)})`;
        ctx.lineWidth = p.tier === 3 ? 0.8 : 1.15;
        ctx.stroke();

        // Center golden rib reflection
        ctx.beginPath();
        ctx.moveTo(pts.base[0], pts.base[1]);
        ctx.quadraticCurveTo(
          (pts.midL[0] + pts.midR[0]) * 0.5,
          (pts.midL[1] + pts.midR[1]) * 0.5,
          pts.tip[0],
          pts.tip[1],
        );
        ctx.strokeStyle = `rgba(255, 240, 192, ${(0.08 + spec * 0.45).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Inner luminous golden stamen dots
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const stPt = project([Math.cos(a) * 0.18, -0.14, Math.sin(a) * 0.18]);
        const glow = 0.45 + 0.35 * Math.sin(t * 1.4 + i);
        ctx.fillStyle = `rgba(255, 232, 152, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(stPt[0], stPt[1], 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating reflective golden pollen embers
      for (const e of embers) {
        const yy = ((e.y + t * e.speed + 1) % 2) - 1;
        const xx = e.x + Math.sin(t * 0.45 + e.phase) * 0.08;
        const zz = e.z + Math.cos(t * 0.35 + e.phase) * 0.08;
        const sp = project([xx, yy * 0.9, zz]);
        const twinkle = e.alpha * (0.62 + 0.38 * Math.sin(t * 2.1 + e.phase));
        const gradE = ctx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], e.r * 3.4);
        gradE.addColorStop(0, `rgba(255, 238, 178, ${twinkle.toFixed(3)})`);
        gradE.addColorStop(1, 'rgba(255, 196, 86, 0)');
        ctx.fillStyle = gradE;
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], e.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();
    drawFrame(0);

    window.addEventListener('resize', resize, {passive: true});
    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('wheel', onWheel, {passive: true});
    window.addEventListener('keydown', onKeyDown);

    if (!prefersReduced) {
      let last = performance.now();
      const tick = (now: number) => {
        if (!alive) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        drawFrame(time);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 block h-full w-full select-none"
    />
  );
}
