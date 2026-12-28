window.Preview3D = (() => {
  const PX = 10;
  let rigEl = null;
  let nodes = {};
  let dragCallback = null;

  function sliceFace(canvas, u, v, w, h) {
    const s = canvas.width / 64;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, u * s, v * s, w * s, h * s, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  function makeCube(w, h, d, uv, skinCanvas, infl, isOuter, boneId, onSelect) {
    const W = (w + infl * 2) * PX;
    const H = (h + infl * 2) * PX;
    const D = (d + infl * 2) * PX;
    const cube = document.createElement('div');
    cube.className = 'cube';
    cube.style.width = W + 'px';
    cube.style.height = H + 'px';
    cube.style.left = (-W / 2) + 'px';
    cube.style.top = (-infl * PX) + 'px';

    const faces = [
      { cls: 'f-front',  fw: W, fh: H, tf: `translateZ(${D / 2}px)`,                        u: uv.u + d,         v: uv.v + d, sw: w, sh: h },
      { cls: 'f-back',   fw: W, fh: H, tf: `rotateY(180deg) translateZ(${D / 2}px)`,        u: uv.u + d + w + d, v: uv.v + d, sw: w, sh: h },
      { cls: 'f-right',  fw: D, fh: H, tf: `rotateY(-90deg) translateZ(${W / 2}px)`,        u: uv.u,             v: uv.v + d, sw: d, sh: h },
      { cls: 'f-left',   fw: D, fh: H, tf: `rotateY(90deg) translateZ(${W / 2}px)`,         u: uv.u + d + w,     v: uv.v + d, sw: d, sh: h },
      { cls: 'f-top',    fw: W, fh: D, tf: `translateY(${-D / 2}px) rotateX(90deg)`,        u: uv.u + d,         v: uv.v,     sw: w, sh: d, top: true },
      { cls: 'f-bottom', fw: W, fh: D, tf: `translateY(${H - D / 2}px) rotateX(-90deg)`,    u: uv.u + d + w,     v: uv.v,     sw: w, sh: d, top: true }
    ];

    for (const f of faces) {
      const el = document.createElement('div');
      el.className = `face ${f.cls} ${isOuter ? 'outer' : 'inner'}`;
      el.style.width = f.fw + 'px';
      el.style.height = f.fh + 'px';
      el.style.left = ((W - f.fw) / 2) + 'px';
      el.style.top = f.top ? '0px' : ((H - f.fh) / 2) + 'px';
      el.style.transform = f.tf;
      el.style.backgroundImage = `url(${sliceFace(skinCanvas, f.u, f.v, f.sw, f.sh)})`;
      if (!isOuter) {
        el.addEventListener('click', e => {
          e.stopPropagation();
          onSelect(boneId);
        });
      }
      cube.appendChild(el);
    }
    return cube;
  }

  function makeRing(axis, cls) {
    const r = document.createElement('div');
    r.className = `ring ${cls}`;
    r.dataset.axis = String(axis);
    r.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      if (!dragCallback) return;
      r.classList.add('dragging');
      r.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startY = e.clientY;
      const onMove = ev => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const delta = axis === 1 ? dx * 0.8 : (axis === 0 ? -dy * 0.8 : dx * 0.7);
        dragCallback(axis, delta, false);
      };
      const onUp = () => {
        r.classList.remove('dragging');
        r.removeEventListener('pointermove', onMove);
        r.removeEventListener('pointerup', onUp);
        r.removeEventListener('pointercancel', onUp);
        dragCallback(axis, 0, true);
      };
      dragCallback(axis, 0, null); // start marker
      r.addEventListener('pointermove', onMove);
      r.addEventListener('pointerup', onUp);
      r.addEventListener('pointercancel', onUp);
    });
    return r;
  }

  function build({ container, skinCanvas, model, showOuter, activeBone, showGizmo, onSelect, onRingDrag }) {
    rigEl = container;
    rigEl.innerHTML = '';
    nodes = {};
    dragCallback = onRingDrag;

    const slim = model === 'Slim';
    const aw = slim ? 3 : 4;
    const apx = slim ? 5.5 : 6;
    const apy = slim ? -5.5 : -6;

    const specs = [
      { id: 'body',     px: 0,    py: -8,  w: 8,  h: 12, d: 4, uv: {u:16,v:16}, ouv: {u:16,v:32}, oy: 0,  infl: 0.25 },
      { id: 'head',     px: 0,    py: -8,  w: 8,  h: 8,  d: 8, uv: {u:0,v:0},   ouv: {u:32,v:0},  oy: -8, infl: 0.5  },
      { id: 'rightarm', px: -apx, py: apy, w: aw, h: 12, d: 4, uv: {u:40,v:16}, ouv: {u:40,v:32}, oy: -2, infl: 0.25 },
      { id: 'leftarm',  px: apx,  py: apy, w: aw, h: 12, d: 4, uv: {u:32,v:48}, ouv: {u:48,v:48}, oy: -2, infl: 0.25 },
      { id: 'rightleg', px: -2,   py: 4,   w: 4,  h: 12, d: 4, uv: {u:0,v:16},  ouv: {u:0,v:32},  oy: 0,  infl: 0.25 },
      { id: 'leftleg',  px: 2,    py: 4,   w: 4,  h: 12, d: 4, uv: {u:16,v:48}, ouv: {u:0,v:48},  oy: 0,  infl: 0.25 }
    ];

    for (const s of specs) {
      const bone = document.createElement('div');
      bone.className = 'bone';
      bone.style.left = (s.px * PX) + 'px';
      bone.style.top = (s.py * PX) + 'px';
      bone.style.transformOrigin = '0 0 0';

      const inner = document.createElement('div');
      inner.className = 'bone-inner';
      inner.style.top = (s.oy * PX) + 'px';
      inner.appendChild(makeCube(s.w, s.h, s.d, s.uv, skinCanvas, 0, false, s.id, onSelect));
      if (showOuter) {
        inner.appendChild(makeCube(s.w, s.h, s.d, s.ouv, skinCanvas, s.infl, true, s.id, onSelect));
      }

      const gizmo = document.createElement('div');
      gizmo.className = 'gizmo';
      gizmo.appendChild(makeRing(0, 'x'));
      gizmo.appendChild(makeRing(1, 'y'));
      gizmo.appendChild(makeRing(2, 'z'));
      const dot = document.createElement('div');
      dot.className = 'pivot-dot';
      gizmo.appendChild(dot);

      bone.appendChild(inner);
      bone.appendChild(gizmo);
      rigEl.appendChild(bone);
      nodes[s.id] = { bone, gizmo };
    }
    setHighlight(activeBone, showGizmo);
  }

  function applyPose(pose) {
    for (const b of Object.keys(nodes)) {
      const [rx, ry, rz] = pose.bones[b] || [0, 0, 0];
      nodes[b].bone.style.transform = `rotateZ(${rz}deg) rotateY(${-ry}deg) rotateX(${-rx}deg)`;
    }
  }

  function setHighlight(activeBone, showGizmo) {
    for (const b of Object.keys(nodes)) {
      const sel = b === activeBone;
      nodes[b].bone.classList.toggle('selected', sel);
      nodes[b].gizmo.classList.toggle('show', sel && showGizmo);
    }
  }

  function normalizeSkin(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const isLegacy = w === 64 && h === 32;
    const out = document.createElement('canvas');
    out.width = isLegacy ? 64 : w;
    out.height = isLegacy ? 64 : h;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);

    if (isLegacy) {
      const mirror = (sx, sy, sw, sh, dx, dy) => {
        ctx.save();
        ctx.translate(dx + sw, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        ctx.restore();
      };
      mirror(4,16,4,4,20,48); mirror(8,16,4,4,24,48);
      mirror(0,20,4,12,24,52); mirror(4,20,4,12,20,52);
      mirror(8,20,4,12,16,52); mirror(12,20,4,12,28,52);
      mirror(44,16,4,4,36,48); mirror(48,16,4,4,40,48);
      mirror(40,20,4,12,40,52); mirror(44,20,4,12,36,52);
      mirror(48,20,4,12,32,52); mirror(52,20,4,12,44,52);
    }
    return { canvas: out, isLegacy, w, h };
  }

  return { build, applyPose, setHighlight, normalizeSkin };
})();
