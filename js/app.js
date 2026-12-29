(() => {
  'use strict';

  /* ==================== DATA ==================== */
  const BONES = ['body', 'head', 'leftarm', 'rightarm', 'leftleg', 'rightleg'];
  const LABELS = {
    head: 'Head', body: 'Body',
    rightarm: 'R.Arm', leftarm: 'L.Arm',
    rightleg: 'R.Leg', leftleg: 'L.Leg'
  };
  const AXIS = ['X', 'Y', 'Z'];
  const WIGGLE = {
    loop: true,
    bones: {
      baseplate: {
        rotation: [0, 'math.sin((variable.armor_stand.hurt_time - query.frame_alpha) * 120) * 3', 0]
      }
    }
  };

  const VANILLA = [
    { key: 'default_pose',   bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[-10,0,-10],  rightarm:[-15,0,10],   leftleg:[-1,0,-1],    rightleg:[1,0,1] } },
    { key: 'no_pose',        bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[0,0,0],      rightarm:[0,0,0],      leftleg:[0,0,0],      rightleg:[0,0,0] } },
    { key: 'solemn_pose',    bones: { body:[0,0,2],   head:[15,0,0],   leftarm:[-30,15,15],  rightarm:[-60,-20,-10],leftleg:[-1,0,-1],    rightleg:[1,0,1] } },
    { key: 'athena_pose',    bones: { body:[0,0,0],   head:[-5,0,0],   leftarm:[10,0,-5],    rightarm:[-60,20,-10], leftleg:[-3,-3,-3],   rightleg:[3,3,3] } },
    { key: 'brandish_pose',  bones: { body:[0,0,-2],  head:[-15,0,0],  leftarm:[20,0,-10],   rightarm:[-110,50,0],  leftleg:[5,-3,-3],    rightleg:[-5,3,3] } },
    { key: 'honor_pose',     bones: { body:[0,0,0],   head:[-15,0,0],  leftarm:[-110,35,0],  rightarm:[-110,-35,0], leftleg:[5,-3,-3],    rightleg:[-5,3,3] } },
    { key: 'entertain_pose', bones: { body:[0,0,0],   head:[-15,0,0],  leftarm:[-110,-35,0], rightarm:[-110,35,0],  leftleg:[5,-3,-3],    rightleg:[-5,3,3] } },
    { key: 'salute_pose',    bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[10,0,-5],    rightarm:[-70,-40,0],  leftleg:[-1,0,-1],    rightleg:[1,0,1] } },
    { key: 'riposte_pose',   bones: { body:[0,0,0],   head:[16,20,0],  leftarm:[4,8,237],    rightarm:[246,0,89],   leftleg:[-14,-18,-16],rightleg:[8,20,4] } },
    { key: 'zombie_pose',    bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[-90,0,0],    rightarm:[-90,0,0],    leftleg:[0,0,0],      rightleg:[0,0,0] } },
    { key: 'cancan_a_pose',  bones: { body:[0,22,0],  head:[-5,18,0],  leftarm:[8,0,-114],   rightarm:[0,84,111],   leftleg:[-111,55,0],  rightleg:[0,23,-13] } },
    { key: 'cancan_b_pose',  bones: { body:[0,-18,0], head:[-10,-20,0],leftarm:[0,0,-112],   rightarm:[8,90,111],   leftleg:[0,0,13],     rightleg:[-119,-42,0] } },
    { key: 'hero_pose',      bones: { body:[0,8,0],   head:[-4,67,0],  leftarm:[16,32,-8],   rightarm:[-99,63,0],   leftleg:[0,-75,-8],   rightleg:[4,63,8] } }
  ];

  const clonePoses = (src = VANILLA) => src.map(p => ({
    key: p.key,
    bones: Object.fromEntries(BONES.map(b => [b, (p.bones[b] || [0, 0, 0]).slice(0, 3).map(Number)]))
  }));

  const clampDeg = v => Math.max(-360, Math.min(360, Math.round(Number(v) || 0)));
  const $ = id => document.getElementById(id);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    }));

  /* ==================== SINGLE SOURCE OF TRUTH ==================== */
  const state = {
    model: 'Classic',       // 'Classic' | 'Slim'
    poseIdx: 0,
    bone: 'rightarm',
    poses: clonePoses(),    // Live state read by BOTH 3D preview and .mcpack exporter
    history: [],
    future: [],
    camX: -14,
    camY: 24,
    zoom: window.innerWidth <= 520 ? 0.78 : (window.innerWidth <= 820 ? 0.88 : 1.0),
    packZip: null,
    packName: 'Custom Armor Stand',
    skinCanvas: null,
    skinBytes: null,
    skinExportable: false,
    ringStart: 0
  };

  const curPose = () => state.poses[state.poseIdx];
  const isPoseModified = idx => {
    const p = state.poses[idx];
    const v = VANILLA[idx];
    return BONES.some(b => {
      const a = p.bones[b];
      const o = v.bones[b];
      return a[0] !== o[0] || a[1] !== o[1] || a[2] !== o[2];
    });
  };
  const countModified = () => state.poses.reduce((n, _, i) => n + (isPoseModified(i) ? 1 : 0), 0);

  /* ==================== UNDO / REDO ==================== */
  const snap = () => JSON.stringify(state.poses);
  function pushHistory() {
    const s = snap();
    if (state.history[state.history.length - 1] === s) return;
    state.history.push(s);
    if (state.history.length > 60) state.history.shift();
    state.future.length = 0;
    syncHistoryButtons();
  }
  function undo() {
    if (!state.history.length) return;
    state.future.push(snap());
    state.poses = JSON.parse(state.history.pop());
    syncAll();
    say('Undo', 'ok');
  }
  function redo() {
    if (!state.future.length) return;
    state.history.push(snap());
    state.poses = JSON.parse(state.future.pop());
    syncAll();
    say('Redo', 'ok');
  }
  function syncHistoryButtons() {
    $('btnUndo').disabled = !state.history.length;
    $('btnRedo').disabled = !state.future.length;
  }

  /* ==================== UI FEEDBACK ==================== */
  let toastTimer = null;
  function say(text, cls = '') {
    const el = $('msg');
    el.textContent = text;
    el.className = 'toast' + (cls ? ' ' + cls : '');
    clearTimeout(toastTimer);
    if (text) toastTimer = setTimeout(() => { el.textContent = ''; el.className = 'toast'; }, 2800);
  }

  function updateCam() {
    const w = $('world');
    w.style.setProperty('--camX', state.camX + 'deg');
    w.style.setProperty('--camY', state.camY + 'deg');
    w.style.setProperty('--zoom', state.zoom);
  }

  function updateHud(extra = '') {
    const shortKey = curPose().key.replace('_pose', '');
    $('hudPill').textContent = `#${state.poseIdx + 1} · ${shortKey} · ${LABELS[state.bone]}${extra}`;
  }

  function syncStats() {
    const mod = countModified();
    const badge = $('modBadge');
    badge.textContent = `${mod}/13`;
    badge.classList.toggle('has-mod', mod > 0);
    $('statPoses').textContent = String(state.poses.length);
    $('statMod').textContent = String(mod);
    $('statModel').textContent = state.model;
    $('statBase').textContent = state.packZip ? 'Loaded' : 'Missing';
    $('btnExport').disabled = !state.packZip;
  }

  function syncSliders() {
    const [x, y, z] = curPose().bones[state.bone] || [0, 0, 0];
    $('rx').value = $('nx').value = x;
    $('ry').value = $('ny').value = y;
    $('rz').value = $('nz').value = z;
  }

  function renderPoseGrid() {
    const grid = $('poseGrid');
    grid.innerHTML = '';
    state.poses.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pose-btn' +
        (i === state.poseIdx ? ' active' : '') +
        (isPoseModified(i) ? ' modified' : '');
      btn.textContent = String(i + 1);
      btn.title = p.key.replace('_pose', '');
      btn.onclick = () => {
        state.poseIdx = i;
        syncAll();
      };
      grid.appendChild(btn);
    });
  }

  function syncAll() {
    renderPoseGrid();
    applyPose3D(curPose());
    syncSliders();
    updateHud();
    syncStats();
    syncHistoryButtons();
  }

  /* ==================== 3D PREVIEW ==================== */
  const PX = 10;
  let rigNodes = {};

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

  function makeCube(w, h, d, uv, skinCanvas, infl, isOuter, boneId) {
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
      { cls: 'f-front',  fw: W, fh: H, tf: `translateZ(${D / 2}px)`,                     u: uv.u + d,         v: uv.v + d, sw: w, sh: h },
      { cls: 'f-back',   fw: W, fh: H, tf: `rotateY(180deg) translateZ(${D / 2}px)`,     u: uv.u + d + w + d, v: uv.v + d, sw: w, sh: h },
      { cls: 'f-right',  fw: D, fh: H, tf: `rotateY(-90deg) translateZ(${W / 2}px)`,     u: uv.u,             v: uv.v + d, sw: d, sh: h },
      { cls: 'f-left',   fw: D, fh: H, tf: `rotateY(90deg) translateZ(${W / 2}px)`,      u: uv.u + d + w,     v: uv.v + d, sw: d, sh: h },
      { cls: 'f-top',    fw: W, fh: D, tf: `translateY(${-D / 2}px) rotateX(90deg)`,     u: uv.u + d,         v: uv.v,     sw: w, sh: d, top: true },
      { cls: 'f-bottom', fw: W, fh: D, tf: `translateY(${H - D / 2}px) rotateX(-90deg)`, u: uv.u + d + w,     v: uv.v,     sw: w, sh: d, top: true }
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
          selectBone(boneId);
        });
      }
      cube.appendChild(el);
    }
    return cube;
  }

  function makeRing(axis, cls) {
    const r = document.createElement('div');
    r.className = `ring ${cls}`;
    r.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      r.classList.add('dragging');
      r.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startY = e.clientY;
      pushHistory();
      state.ringStart = curPose().bones[state.bone][axis] || 0;
      updateHud(` · ${AXIS[axis]} ${state.ringStart}°`);

      const onMove = ev => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const delta = axis === 1 ? dx * 0.8 : (axis === 0 ? -dy * 0.8 : dx * 0.7);
        const next = clampDeg(state.ringStart + delta);
        curPose().bones[state.bone][axis] = next;
        applyPose3D(curPose());
        syncSliders();
        updateHud(` · ${AXIS[axis]} ${next}°`);
      };
      const onUp = () => {
        r.classList.remove('dragging');
        r.removeEventListener('pointermove', onMove);
        r.removeEventListener('pointerup', onUp);
        r.removeEventListener('pointercancel', onUp);
        renderPoseGrid();
        syncStats();
        updateHud();
      };
      r.addEventListener('pointermove', onMove);
      r.addEventListener('pointerup', onUp);
      r.addEventListener('pointercancel', onUp);
    });
    return r;
  }

  function buildRig() {
    if (!state.skinCanvas) return;
    const container = $('rig');
    container.innerHTML = '';
    rigNodes = {};

    const slim = state.model === 'Slim';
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
      inner.appendChild(makeCube(s.w, s.h, s.d, s.uv, state.skinCanvas, 0, false, s.id));
      inner.appendChild(makeCube(s.w, s.h, s.d, s.ouv, state.skinCanvas, s.infl, true, s.id));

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
      container.appendChild(bone);
      rigNodes[s.id] = { bone, gizmo };
    }
    setHighlight(state.bone);
    applyPose3D(curPose());
  }

  // Exact Bedrock entity space -> CSS 3D space mapping (Degrees, ZYX order)
  function applyPose3D(pose) {
    for (const b of Object.keys(rigNodes)) {
      const [rx, ry, rz] = pose.bones[b] || [0, 0, 0];
      rigNodes[b].bone.style.transform = `rotateZ(${rz}deg) rotateY(${-ry}deg) rotateX(${-rx}deg)`;
    }
  }

  function setHighlight(activeBone) {
    for (const b of Object.keys(rigNodes)) {
      const sel = b === activeBone;
      rigNodes[b].bone.classList.toggle('selected', sel);
      rigNodes[b].gizmo.classList.toggle('show', sel);
    }
  }

  function selectBone(b) {
    state.bone = b;
    document.querySelectorAll('#boneBar [data-bone]').forEach(el => {
      el.classList.toggle('active', el.dataset.bone === b);
    });
    setHighlight(b);
    updateHud();
    syncSliders();
  }

  function setAxis(axis, val, recordHistory = true) {
    if (recordHistory) pushHistory();
    curPose().bones[state.bone][axis] = clampDeg(val);
    applyPose3D(curPose());
    syncSliders();
    renderPoseGrid();
    syncStats();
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

  async function canvasToPngBytes(canvas) {
    const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  }


  /* ==================== LOADERS ==================== */
  function loadBuiltinSkin(which) {
    const img = new Image();
    img.onload = () => {
      const n = normalizeSkin(img);
      state.skinCanvas = n.canvas;
      state.skinBytes = null;
      state.skinExportable = false;
      $('skinLabel').textContent = 'Drop skin.png';
      $('skinMeta').textContent = `Active: ${which === 'steve' ? 'Steve' : 'Alex'}`;
      $('btnSteve').classList.toggle('active', which === 'steve');
      $('btnAlex').classList.toggle('active', which === 'alex');
      buildRig();
    };
    img.onerror = () => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#c6906f';
      ctx.fillRect(0, 0, 64, 64);
      state.skinCanvas = c;
      buildRig();
    };
    img.src = `assets/${which}.png`;
  }

  async function loadSkin(file) {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error('Invalid PNG'));
        i.src = url;
      });
      URL.revokeObjectURL(url);

      const n = normalizeSkin(img);
      state.skinCanvas = n.canvas;
      state.skinBytes = n.isLegacy ? await canvasToPngBytes(n.canvas) : bytes;
      state.skinExportable = n.w >= 64 && (n.w === n.h || n.isLegacy);
      $('skinLabel').textContent = file.name;
      $('skinMeta').textContent = `${n.w}×${n.h}${n.isLegacy ? ' → 64×64' : ''}`;
      $('btnSteve').classList.remove('active');
      $('btnAlex').classList.remove('active');
      buildRig();
      say(`Skin loaded (${n.w}×${n.h})`, 'ok');
    } catch (e) {
      say(e.message, 'err');
    }
  }

  async function loadPack(file) {
    if (!file) return;
    try {
      const zip = await JSZip.loadAsync(file);
      const mf = zip.file('manifest.json');
      if (!mf) throw new Error('Missing manifest.json');
      const manifest = JSON.parse(await mf.async('string'));
      state.packZip = zip;
      state.packName = manifest.header?.name || 'Custom Armor Stand';
      $('packName').value = state.packName;
      $('packLabel').textContent = file.name;

      // Search for existing armor_stand.animation.json in subpacks or root
      const animPath = Object.keys(zip.files).find(k =>
        /(?:^|\/)animations\/armor_stand\.animation\.json$/i.test(k) && !zip.files[k].dir
      );
      if (animPath) {
        const aj = JSON.parse(await zip.file(animPath).async('string'));
        if (aj.animations) {
          pushHistory();
          state.poses = VANILLA.map(p => {
            const entry = aj.animations['animation.armor_stand.' + p.key];
            const bones = {};
            BONES.forEach(b => {
              const r = entry?.bones?.[b]?.rotation;
              bones[b] = Array.isArray(r) ? r.slice(0, 3).map(clampDeg) : p.bones[b].slice();
            });
            return { key: p.key, bones };
          });
        }
      }

      syncAll();
      say(`Loaded ${file.name}`, 'ok');
    } catch (e) {
      say(e.message, 'err');
    }
  }

  /* ==================== BEDROCK .MCPACK BUILDER ==================== */
  function buildAnimationsJson() {
    const animations = {};
    state.poses.forEach(p => {
      const bones = {};
      BONES.forEach(b => {
        bones[b] = { rotation: p.bones[b].map(v => Number(v) || 0) };
      });
      bones.rightitem = { rotation: [0, 0, 0] };
      animations['animation.armor_stand.' + p.key] = { loop: true, bones };
    });
    animations['animation.armor_stand.wiggle'] = WIGGLE;
    return { format_version: '1.8.0', animations };
  }


  async function exportPack() {
    if (!state.packZip) {
      say('Load .mcpack first', 'warn');
      return;
    }
    const btn = $('btnExport');
    btn.disabled = true;
    try {
      const packName = ($('packName').value || '').trim() || 'Custom Armor Stand';
      const animObj = buildAnimationsJson();
      const animStr = JSON.stringify(animObj, null, 2);
      const skinOut = state.skinExportable && state.skinBytes
        ? state.skinBytes
        : (state.skinCanvas ? await canvasToPngBytes(state.skinCanvas) : null);

      const out = new JSZip();

      {
        // Copy all existing files from loaded base .mcpack
        for (const name of Object.keys(state.packZip.files)) {
          const entry = state.packZip.files[name];
          if (!entry.dir) out.file(name, await entry.async('uint8array'));
        }

        // Fresh manifest UUIDs + pack name + subpack priority
        const manifest = JSON.parse(await state.packZip.file('manifest.json').async('string'));
        manifest.header.name = packName;
        manifest.header.uuid = uuid();
        if (manifest.modules?.[0]) manifest.modules[0].uuid = uuid();
        if (Array.isArray(manifest.subpacks)) {
          manifest.subpacks.sort((a, b) => (a.folder_name === state.model ? 1 : 0) - (b.folder_name === state.model ? 1 : 0));
        }
        out.file('manifest.json', JSON.stringify(manifest, null, 2));

        // Update skin everywhere it exists in the base pack
        if (skinOut) {
          const texPaths = Object.keys(state.packZip.files).filter(k =>
            /(?:textures\/armor_stand\/skin\.png|textures\/entity\/armor_stand\.png)$/i.test(k) && !state.packZip.files[k].dir
          );
          if (texPaths.length) {
            texPaths.forEach(p => out.file(p, skinOut));
          } else {
            out.file('textures/entity/armor_stand.png', skinOut);
          }
        }

        // Write updated animation JSON to EVERY matching path + root fallback
        const animPaths = Object.keys(state.packZip.files).filter(k =>
          /(?:^|\/)animations\/armor_stand\.animation\.json$/i.test(k) && !state.packZip.files[k].dir
        );
        if (animPaths.length) {
          animPaths.forEach(p => out.file(p, animStr));
        } else {
          out.file('animations/armor_stand.animation.json', animStr);
        }
        if (state.packZip.file('subpacks/Classic/manifest.json') || Object.keys(state.packZip.files).some(k => k.startsWith('subpacks/Classic/'))) {
          out.file('subpacks/Classic/animations/armor_stand.animation.json', animStr);
        }
        if (state.packZip.file('subpacks/Slim/manifest.json') || Object.keys(state.packZip.files).some(k => k.startsWith('subpacks/Slim/'))) {
          out.file('subpacks/Slim/animations/armor_stand.animation.json', animStr);
        }
      }

      const blob = await out.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const safeName = packName.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'armor_stand';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${safeName}.mcpack`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);

      say(`Exported ${safeName}.mcpack (${countModified()} modified)`, 'ok');
    } catch (e) {
      say(e.message, 'err');
    } finally {
      btn.disabled = !state.packZip;
    }
  }

  /* ==================== ACTIONS ==================== */
  function mirrorPose() {
    pushHistory();
    const b = curPose().bones;
    const invYZ = arr => [arr[0], -arr[1], -arr[2]];
    const la = invYZ(b.leftarm);
    const ra = invYZ(b.rightarm);
    const ll = invYZ(b.leftleg);
    const rl = invYZ(b.rightleg);
    b.leftarm = ra;
    b.rightarm = la;
    b.leftleg = rl;
    b.rightleg = ll;
    b.head = invYZ(b.head);
    b.body = invYZ(b.body);
    syncAll();
    say(`#${state.poseIdx + 1} mirrored`, 'ok');
  }

  function zeroPose() {
    pushHistory();
    BONES.forEach(b => { curPose().bones[b] = [0, 0, 0]; });
    syncAll();
    say(`#${state.poseIdx + 1} zeroed`, 'ok');
  }

  function resetPose() {
    pushHistory();
    const v = VANILLA[state.poseIdx];
    BONES.forEach(b => { curPose().bones[b] = v.bones[b].slice(); });
    syncAll();
    say(`#${state.poseIdx + 1} reset`, 'ok');
  }

  function openJsonModal() {
    $('jsonText').value = JSON.stringify(curPose().bones, null, 2);
    $('jsonModal').hidden = false;
    $('jsonText').focus();
  }

  function applyJsonModal() {
    try {
      const parsed = JSON.parse($('jsonText').value);
      const src = parsed.bones || parsed;
      pushHistory();
      BONES.forEach(b => {
        const val = Array.isArray(src[b]) ? src[b] : src[b]?.rotation;
        if (Array.isArray(val)) curPose().bones[b] = val.slice(0, 3).map(clampDeg);
      });
      $('jsonModal').hidden = true;
      syncAll();
      say('Pose JSON applied', 'ok');
    } catch {
      say('Invalid JSON', 'err');
    }
  }

  /* ==================== EVENTS ==================== */
  // Tabs
  document.querySelectorAll('.tab').forEach(tab => {
    tab.onclick = () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + tab.dataset.tab));
      syncStats();
    };
  });

  // Bone selector
  document.querySelectorAll('#boneBar [data-bone]').forEach(btn => {
    btn.onclick = () => selectBone(btn.dataset.bone);
  });

  // Sliders & numbers (push history once on drag start)
  [[$('rx'), $('nx'), 0], [$('ry'), $('ny'), 1], [$('rz'), $('nz'), 2]].forEach(([r, n, i]) => {
    r.addEventListener('pointerdown', () => pushHistory());
    r.addEventListener('input', () => setAxis(i, r.value, false));
    n.addEventListener('change', () => setAxis(i, n.value, true));
  });

  // Practical actions
  $('btnMirror').onclick = mirrorPose;
  $('btnZero').onclick = zeroPose;
  $('btnReset').onclick = resetPose;
  $('btnJson').onclick = openJsonModal;
  $('btnUndo').onclick = undo;
  $('btnRedo').onclick = redo;
  $('btnCamReset').onclick = () => {
    state.camX = -14;
    state.camY = 24;
    state.zoom = window.innerWidth <= 520 ? 0.78 : (window.innerWidth <= 820 ? 0.88 : 1.0);
    updateCam();
  };

  // JSON Modal
  $('jsonClose').onclick = () => { $('jsonModal').hidden = true; };
  $('jsonModal').addEventListener('click', e => { if (e.target.id === 'jsonModal') $('jsonModal').hidden = true; });
  $('jsonCopy').onclick = () => {
    navigator.clipboard?.writeText($('jsonText').value).then(() => say('Copied', 'ok')).catch(() => say('Copy failed', 'err'));
  };
  $('jsonApply').onclick = applyJsonModal;

  // Skin / Model / Base Pack
  $('skinFile').addEventListener('change', e => { if (e.target.files[0]) loadSkin(e.target.files[0]); e.target.value = ''; });
  $('packFile').addEventListener('change', e => { if (e.target.files[0]) loadPack(e.target.files[0]); e.target.value = ''; });
  $('btnSteve').onclick = () => loadBuiltinSkin('steve');
  $('btnAlex').onclick = () => loadBuiltinSkin('alex');

  document.querySelectorAll('[data-model]').forEach(btn => {
    btn.onclick = () => {
      state.model = btn.dataset.model;
      document.querySelectorAll('[data-model]').forEach(b => b.classList.toggle('active', b === btn));
      buildRig();
      syncStats();
    };
  });

  // Drag & drop on skin & pack dropzones
  [['skinDrop', loadSkin], ['packDrop', loadPack]].forEach(([id, fn]) => {
    const el = $(id);
    ['dragenter', 'dragover'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); el.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); el.classList.remove('drag'); }));
    el.addEventListener('drop', e => { if (e.dataTransfer.files[0]) fn(e.dataTransfer.files[0]); });
  });

  $('btnExport').onclick = exportPack;

  // Orbit & Zoom
  let dragging = false, lx = 0, ly = 0;
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.face, .ring, .hud-actions')) return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    state.camY += (e.clientX - lx) * 0.55;
    state.camX = Math.max(-75, Math.min(75, state.camX - (e.clientY - ly) * 0.45));
    lx = e.clientX; ly = e.clientY;
    updateCam();
  });
  ['pointerup', 'pointercancel'].forEach(ev => stage.addEventListener(ev, () => { dragging = false; }));
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    state.zoom = Math.max(0.55, Math.min(1.6, state.zoom - e.deltaY * 0.001));
    updateCam();
  }, { passive: false });

  // Keyboard shortcuts
  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
      e.preventDefault();
      redo();
      return;
    }
    if (e.key === 'Escape' && !$('jsonModal').hidden) {
      $('jsonModal').hidden = true;
      return;
    }
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const step = e.shiftKey ? 10 : 5;
    if (e.key === 'ArrowUp')    { e.preventDefault(); setAxis(0, curPose().bones[state.bone][0] - step); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); setAxis(0, curPose().bones[state.bone][0] + step); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); setAxis(1, curPose().bones[state.bone][1] - step); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setAxis(1, curPose().bones[state.bone][1] + step); }
    if (e.key.toLowerCase() === 'q') setAxis(2, curPose().bones[state.bone][2] - step);
    if (e.key.toLowerCase() === 'e') setAxis(2, curPose().bones[state.bone][2] + step);
  });


  /* ==================== LIVE UI EDITOR ==================== */
  const uie = {
    on: false,
    sel: null,
    hover: null,
    log: {
      theme: {},
      renamed: {},
      removed: [],
      added: [],
      styled: {},
      notes: {},
      reordered: []
    },
    origText: new WeakMap()
  };

  const uieSkip = el => !el || el.closest('#uiePanel, #jsonModal, #btnUiEdit, .scene, .hud-actions svg');
  const uieKey = el => {
    if (!el) return '';
    if (el.id) return '#' + el.id;
    if (el.dataset?.bone) return `[data-bone="${el.dataset.bone}"]`;
    if (el.dataset?.model) return `[data-model="${el.dataset.model}"]`;
    if (el.dataset?.tab) return `[data-tab="${el.dataset.tab}"]`;
    const cls = (typeof el.className === 'string' ? el.className : '')
      .replace(/uie-selected|active/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    const txt = (el.textContent || '').trim().slice(0, 24);
    return (el.tagName.toLowerCase() + (cls ? '.' + cls : '') + (txt ? `("${txt}")` : ''));
  };

  const rgbToHex = rgb => {
    const m = (rgb || '').match(/\d+/g);
    if (!m || m.length < 3) return '#262626';
    return '#' + m.slice(0, 3).map(v => Number(v).toString(16).padStart(2, '0')).join('');
  };

  function uieSelect(el) {
    if (uie.sel) uie.sel.classList.remove('uie-selected');
    uie.sel = el;
    if (!el) {
      $('uieSelLabel').textContent = 'Click any element';
      return;
    }
    el.classList.add('uie-selected');
    const key = uieKey(el);
    $('uieSelLabel').textContent = key;
    if (!uie.origText.has(el)) uie.origText.set(el, (el.childNodes.length === 1 && el.childNodes[0].nodeType === 3) ? el.textContent : '');
    const cs = getComputedStyle(el);
    const isLeafText = el.childNodes.length === 1 && el.childNodes[0].nodeType === 3;
    $('uieText').disabled = !isLeafText;
    $('uieText').value = isLeafText ? el.textContent.trim() : '';
    $('uieBg').value = rgbToHex(cs.backgroundColor);
    $('uieFg').value = rgbToHex(cs.color);
    $('uieSize').value = parseInt(cs.fontSize, 10) || 13;
    $('uieRadius').value = parseInt(cs.borderRadius, 10) || 0;
    $('uieNote').value = uie.log.notes[key]?.note || '';
  }

  function uieSetOn(flag) {
    uie.on = flag;
    document.body.classList.toggle('ui-edit-on', flag);
    $('btnUiEdit').classList.toggle('active', flag);
    $('uiePanel').hidden = !flag;
    if (!flag && uie.sel) { uie.sel.classList.remove('uie-selected'); uie.sel = null; }
    if (!flag && uie.hover) { uie.hover.removeAttribute('data-uie-hover'); uie.hover = null; }
  }

  $('btnUiEdit').onclick = () => uieSetOn(!uie.on);
  $('uieCloseBtn').onclick = () => uieSetOn(false);

  $('uieThemeBtn').onclick = () => {
    const showTheme = $('uieThemeView').hidden;
    $('uieThemeView').hidden = !showTheme;
    $('uieElView').hidden = showTheme;
    $('uieThemeBtn').textContent = showTheme ? 'Element' : 'Theme';
  };

  document.addEventListener('pointerover', e => {
    if (!uie.on) return;
    if (uieSkip(e.target)) return;
    if (uie.hover) uie.hover.removeAttribute('data-uie-hover');
    uie.hover = e.target;
    uie.hover.setAttribute('data-uie-hover', '1');
  });

  document.addEventListener('click', e => {
    if (!uie.on || uieSkip(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    uieSelect(e.target);
  }, true);

  // Live element edits
  $('uieText').addEventListener('input', () => {
    if (!uie.sel) return;
    const val = $('uieText').value;
    const key = uieKey(uie.sel);
    const from = uie.origText.get(uie.sel) || '';
    uie.sel.textContent = val;
    uie.log.renamed[key] = { from: from.trim(), to: val };
  });

  const styleEdit = (prop, cssVal) => {
    if (!uie.sel) return;
    const key = uieKey(uie.sel);
    uie.sel.style[prop] = cssVal;
    uie.log.styled[key] = uie.log.styled[key] || {};
    uie.log.styled[key][prop] = cssVal;
  };
  $('uieBg').addEventListener('input', () => styleEdit('backgroundColor', $('uieBg').value));
  $('uieFg').addEventListener('input', () => styleEdit('color', $('uieFg').value));
  $('uieSize').addEventListener('input', () => styleEdit('fontSize', $('uieSize').value + 'px'));
  $('uieRadius').addEventListener('input', () => styleEdit('borderRadius', $('uieRadius').value + 'px'));

  $('uieNote').addEventListener('input', () => {
    if (!uie.sel) return;
    const key = uieKey(uie.sel);
    const note = $('uieNote').value.trim();
    if (note) uie.log.notes[key] = { text: (uie.sel.textContent || '').trim().slice(0, 40), note };
    else delete uie.log.notes[key];
  });

  // Move up / down
  $('uieMoveUp').onclick = () => {
    if (!uie.sel || !uie.sel.previousElementSibling) return;
    const key = uieKey(uie.sel);
    uie.sel.parentNode.insertBefore(uie.sel, uie.sel.previousElementSibling);
    uie.log.reordered.push({ target: key, move: 'up' });
    say('Moved up', 'ok');
  };
  $('uieMoveDown').onclick = () => {
    if (!uie.sel || !uie.sel.nextElementSibling) return;
    const key = uieKey(uie.sel);
    uie.sel.parentNode.insertBefore(uie.sel.nextElementSibling, uie.sel);
    uie.log.reordered.push({ target: key, move: 'down' });
    say('Moved down', 'ok');
  };

  // Delete (hide) & Restore
  $('uieDelete').onclick = () => {
    if (!uie.sel) return;
    const key = uieKey(uie.sel);
    const text = (uie.sel.textContent || '').trim().slice(0, 40);
    const note = $('uieNote').value.trim();
    uie.sel.classList.add('uie-hidden');
    uie.sel.classList.remove('uie-selected');
    uie.log.removed.push({ target: key, text, ...(note ? { note } : {}) });
    uieSelect(null);
    say(`Hidden: ${key}`, 'warn');
  };

  $('uieRestore').onclick = () => {
    document.querySelectorAll('.uie-hidden').forEach(el => el.classList.remove('uie-hidden'));
    uie.log.removed = [];
    say('Restored hidden elements', 'ok');
  };

  // Add new element
  $('uieAddBtn').onclick = () => {
    const type = $('uieAddType').value;
    const label = ($('uieAddLabel').value || '').trim() || (type === 'divider' ? '' : 'New ' + type);
    const anchor = uie.sel || document.querySelector('.pane.active') || $('pane-pose');
    const parent = (anchor.classList.contains('pane') ? anchor : anchor.parentNode);

    let el;
    if (type === 'button') {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'btn-sub uie-custom-el';
      el.textContent = label;
    } else if (type === 'label') {
      el = document.createElement('div');
      el.className = 'field-label uie-custom-el';
      el.style.padding = '4px 6px';
      el.textContent = label;
    } else if (type === 'input') {
      el = document.createElement('input');
      el.type = 'text';
      el.className = 'text-in uie-custom-el';
      el.placeholder = label;
    } else {
      el = document.createElement('div');
      el.className = 'divider uie-custom-el';
    }

    if (anchor !== parent && anchor.nextSibling) parent.insertBefore(el, anchor.nextSibling);
    else parent.appendChild(el);

    uie.log.added.push({
      type,
      label,
      near: uieKey(anchor),
      parent: uieKey(parent)
    });
    $('uieAddLabel').value = '';
    uieSelect(el);
    say(`Added ${type}: ${label}`, 'ok');
  };

  // Theme live vars
  document.querySelectorAll('#uieThemeView input[data-var]').forEach(inp => {
    inp.addEventListener('input', () => {
      const v = inp.dataset.var;
      document.documentElement.style.setProperty(v, inp.value);
      uie.log.theme[v] = inp.value;
    });
  });
  $('uieGlobalR').addEventListener('input', () => {
    const val = $('uieGlobalR').value + 'px';
    document.documentElement.style.setProperty('--r', val);
    uie.log.theme['--r'] = val;
  });
  $('uiePanelW').addEventListener('input', () => {
    const val = $('uiePanelW').value;
    $('uiePWVal').textContent = val;
    document.documentElement.style.setProperty('--panelW', val + 'px');
    uie.log.theme['panelWidth'] = val + 'px';
  });

  // Output JSON (reuses the modal for easy copy + send back)
  $('uieExportBtn').onclick = () => {
    const payload = {
      tool: 'Custom Armor Stand UI Edits',
      timestamp: new Date().toISOString(),
      theme: uie.log.theme,
      renamed: uie.log.renamed,
      removed: uie.log.removed,
      added: uie.log.added,
      styled: uie.log.styled,
      reordered: uie.log.reordered,
      notes: uie.log.notes
    };
    const json = JSON.stringify(payload, null, 2);
    $('jsonText').value = json;
    $('jsonModal').hidden = false;
    navigator.clipboard?.writeText(json).then(() => say('UI changes copied!', 'ok')).catch(() => say('Ready to copy', 'ok'));
  };

  $('uieReset').onclick = () => {
    if (!confirm('Reset all UI edits & reload?')) return;
    location.reload();
  };

  // Draggable UI Editor panel
  (() => {
    const head = $('uieDrag');
    const panel = $('uiePanel');
    let drag = false, ox = 0, oy = 0;
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      drag = true;
      const r = panel.getBoundingClientRect();
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      panel.style.bottom = 'auto';
      panel.style.right = 'auto';
      panel.style.left = r.left + 'px';
      panel.style.top = r.top + 'px';
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', e => {
      if (!drag) return;
      panel.style.left = Math.max(4, Math.min(window.innerWidth - 200, e.clientX - ox)) + 'px';
      panel.style.top = Math.max(4, Math.min(window.innerHeight - 80, e.clientY - oy)) + 'px';
    });
    ['pointerup', 'pointercancel'].forEach(ev => head.addEventListener(ev, () => { drag = false; }));
  })();

  // Boot
  updateCam();
  syncAll();
  loadBuiltinSkin('steve');
})();
