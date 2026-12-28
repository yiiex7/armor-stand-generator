(() => {
  'use strict';

  const { bones: BONES, labels: LABELS, wiggle: WIGGLE, vanillaPoses: VANILLA } = window.ARMOR_STAND_DATA;
  const $ = id => document.getElementById(id);

  const clonePoses = (blank = false) => VANILLA.map(p => ({
    key: p.key,
    bones: Object.fromEntries(BONES.map(b => [b, blank ? [0, 0, 0] : p.bones[b].slice()]))
  }));

  const state = {
    mode: 'custom',
    model: 'Classic',
    poseIdx: 0,
    bone: 'rightarm',
    camX: -14,
    camY: 26,
    zoom: window.innerWidth <= 520 ? 0.72 : (window.innerWidth <= 800 ? 0.85 : 0.96),
    posesCustom: clonePoses(false),
    posesVanilla: clonePoses(false),
    packZip: null,
    packName: 'Custom Armor Stand',
    skinCanvas: null,
    skinBytes: null,
    skinExportable: false,
    ringStart: 0
  };

  const AXIS = ['X', 'Y', 'Z'];
  const list = () => state.mode === 'skin' ? state.posesVanilla : state.posesCustom;
  const pose = () => list()[state.poseIdx];

  const say = (text, cls = '') => {
    $('msg').textContent = text;
    $('msg').className = 'msg' + (cls ? ' ' + cls : '');
  };

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    }));

  function updateCam() {
    $('world').style.setProperty('--camX', state.camX + 'deg');
    $('world').style.setProperty('--camY', state.camY + 'deg');
    $('world').style.setProperty('--zoom', state.zoom);
  }

  function updateHud(extra = '') {
    $('hudPill').textContent = `#${state.poseIdx + 1} · ${LABELS[state.bone]}${extra}`;
  }

  function onRingDrag(axis, delta, done) {
    if (state.mode !== 'custom') return;
    if (done === null) {
      state.ringStart = pose().bones[state.bone][axis] || 0;
      updateHud(` · ${AXIS[axis]} ${state.ringStart}°`);
      return;
    }
    if (done === true) {
      updateHud();
      return;
    }
    const next = Math.max(-360, Math.min(360, Math.round(state.ringStart + delta)));
    pose().bones[state.bone][axis] = next;
    Preview3D.applyPose(pose());
    syncSliders();
    updateHud(` · ${AXIS[axis]} ${next}°`);
  }

  function rebuild() {
    if (!state.skinCanvas) return;
    Preview3D.build({
      container: $('rig'),
      skinCanvas: state.skinCanvas,
      model: state.model,
      showOuter: true,
      activeBone: state.bone,
      showGizmo: state.mode === 'custom',
      onSelect: selectBone,
      onRingDrag
    });
    Preview3D.applyPose(pose());
  }

  function syncSliders() {
    const [x, y, z] = pose().bones[state.bone] || [0, 0, 0];
    $('rx').value = $('nx').value = x;
    $('ry').value = $('ny').value = y;
    $('rz').value = $('nz').value = z;
  }

  function selectBone(b) {
    state.bone = b;
    document.querySelectorAll('#boneBar [data-bone]').forEach(el => {
      el.classList.toggle('active', el.dataset.bone === b);
    });
    Preview3D.setHighlight(b, state.mode === 'custom');
    updateHud();
    syncSliders();
  }

  function setAxis(axis, val) {
    if (state.mode !== 'custom') return;
    pose().bones[state.bone][axis] = Math.max(-360, Math.min(360, Math.round(Number(val) || 0)));
    Preview3D.applyPose(pose());
    syncSliders();
  }

  function renderPoses() {
    const wrap = $('poses');
    wrap.innerHTML = '';
    list().forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pose-btn' + (i === state.poseIdx ? ' active' : '');
      b.textContent = '#' + (i + 1);
      b.onclick = () => {
        state.poseIdx = i;
        renderPoses();
        Preview3D.applyPose(pose());
        updateHud();
        syncSliders();
      };
      wrap.appendChild(b);
    });
  }

  function setMode(m) {
    state.mode = m;
    document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    $('poseSection').classList.toggle('readonly', m === 'skin');
    Preview3D.setHighlight(state.bone, m === 'custom');
    renderPoses();
    Preview3D.applyPose(pose());
    syncSliders();
  }

  function loadBuiltinSkin(which) {
    const img = new Image();
    img.onload = () => {
      const n = Preview3D.normalizeSkin(img);
      state.skinCanvas = n.canvas;
      state.skinBytes = null;
      state.skinExportable = false;
      $('skinLabel').textContent = 'Load skin.png';
      $('btnSteve').classList.toggle('active', which === 'steve');
      $('btnAlex').classList.toggle('active', which === 'alex');
      rebuild();
    };
    img.onerror = () => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#c6906f'; ctx.fillRect(0, 0, 64, 64);
      state.skinCanvas = c;
      rebuild();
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
        i.onerror = () => rej(new Error('Bad PNG'));
        i.src = url;
      });
      URL.revokeObjectURL(url);

      const n = Preview3D.normalizeSkin(img);
      state.skinCanvas = n.canvas;
      $('skinLabel').textContent = file.name;
      $('btnSteve').classList.remove('active');
      $('btnAlex').classList.remove('active');

      if (n.w === n.h && n.w >= 64) {
        state.skinBytes = bytes;
        state.skinExportable = true;
        say(`${n.w}x${n.h} skin ready`, 'ok');
      } else {
        state.skinBytes = null;
        state.skinExportable = false;
        say(`${n.w}x${n.h} preview only`, 'warn');
      }
      rebuild();
    } catch (e) {
      say(e.message, 'err');
    }
  }

  async function loadPack(file) {
    if (!file) return;
    try {
      const zip = await JSZip.loadAsync(file);
      const mf = zip.file('manifest.json');
      if (!mf) throw new Error('No manifest.json');
      const manifest = JSON.parse(await mf.async('string'));
      state.packZip = zip;
      state.packName = manifest.header?.name || 'Custom Armor Stand';
      $('packLabel').textContent = file.name;

      const af = zip.file('subpacks/Classic/animations/armor_stand.animation.json');
      if (af) {
        const aj = JSON.parse(await af.async('string'));
        if (aj.animations) {
          state.posesCustom = VANILLA.map(p => {
            const entry = aj.animations['animation.armor_stand.' + p.key];
            const bones = {};
            BONES.forEach(b => {
              const r = entry?.bones?.[b]?.rotation;
              bones[b] = Array.isArray(r) ? r.slice(0, 3).map(v => Math.round(Number(v) || 0)) : p.bones[b].slice();
            });
            return { key: p.key, bones };
          });
        }
      }

      $('btnExport').disabled = false;
      say('Pack loaded', 'ok');
      renderPoses();
      Preview3D.applyPose(pose());
      syncSliders();
    } catch (e) {
      say(e.message, 'err');
    }
  }

  function buildAnim(items) {
    const animations = {};
    items.forEach(p => {
      const bones = {};
      BONES.forEach(b => { bones[b] = { rotation: p.bones[b].map(Number) }; });
      bones.rightitem = { rotation: [0, 0, 0] };
      animations['animation.armor_stand.' + p.key] = { loop: true, bones };
    });
    animations['animation.armor_stand.wiggle'] = WIGGLE;
    return { format_version: '1.8.0', animations };
  }

  async function exportPack() {
    if (!state.packZip) return;
    $('btnExport').disabled = true;
    try {
      const out = new JSZip();
      for (const name of Object.keys(state.packZip.files)) {
        const entry = state.packZip.files[name];
        if (!entry.dir) out.file(name, await entry.async('uint8array'));
      }

      const manifest = JSON.parse(await state.packZip.file('manifest.json').async('string'));
      manifest.header.uuid = uuid();
      if (manifest.modules?.[0]) manifest.modules[0].uuid = uuid();
      if (Array.isArray(manifest.subpacks)) {
        manifest.subpacks.sort((a, b) => (a.folder_name === state.model ? 1 : 0) - (b.folder_name === state.model ? 1 : 0));
      }
      out.file('manifest.json', JSON.stringify(manifest, null, 2));

      if (state.skinExportable && state.skinBytes) {
        out.file('subpacks/Classic/textures/armor_stand/skin.png', state.skinBytes);
        out.file('subpacks/Slim/textures/armor_stand/skin.png', state.skinBytes);
      }

      const animStr = JSON.stringify(buildAnim(list()), null, 2);
      out.file('subpacks/Classic/animations/armor_stand.animation.json', animStr);
      out.file('subpacks/Slim/animations/armor_stand.animation.json', animStr);

      const blob = await out.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${state.packName}.mcpack`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      say('Exported!', 'ok');
    } catch (e) {
      say(e.message, 'err');
    } finally {
      $('btnExport').disabled = false;
    }
  }

  // Events
  $('packFile').addEventListener('change', e => { if (e.target.files[0]) loadPack(e.target.files[0]); e.target.value = ''; });
  $('skinFile').addEventListener('change', e => { if (e.target.files[0]) loadSkin(e.target.files[0]); e.target.value = ''; });
  $('btnSteve').onclick = () => loadBuiltinSkin('steve');
  $('btnAlex').onclick = () => loadBuiltinSkin('alex');

  document.querySelectorAll('[data-model]').forEach(btn => {
    btn.onclick = () => {
      state.model = btn.dataset.model;
      document.querySelectorAll('[data-model]').forEach(b => b.classList.toggle('active', b === btn));
      rebuild();
    };
  });

  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.onclick = () => setMode(btn.dataset.mode);
  });

  document.querySelectorAll('#boneBar [data-bone]').forEach(btn => {
    btn.onclick = () => selectBone(btn.dataset.bone);
  });

  [[$('rx'), $('nx'), 0], [$('ry'), $('ny'), 1], [$('rz'), $('nz'), 2]].forEach(([r, n, i]) => {
    r.oninput = () => setAxis(i, r.value);
    n.oninput = () => setAxis(i, n.value);
  });

  $('btnBlank').onclick = () => {
    if (state.mode !== 'custom') return;
    BONES.forEach(b => { pose().bones[b] = [0, 0, 0]; });
    Preview3D.applyPose(pose());
    syncSliders();
    say(`#${state.poseIdx + 1} blanked`, 'ok');
  };

  $('btnReset').onclick = () => {
    if (state.mode !== 'custom') return;
    const v = VANILLA[state.poseIdx];
    BONES.forEach(b => { pose().bones[b] = v.bones[b].slice(); });
    Preview3D.applyPose(pose());
    syncSliders();
    say(`#${state.poseIdx + 1} reset`, 'ok');
  };

  $('btnExport').onclick = exportPack;

  // Drag orbit & zoom
  let drag = false, lx = 0, ly = 0;
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('face') || e.target.classList.contains('ring')) return;
    drag = true; lx = e.clientX; ly = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    state.camY += (e.clientX - lx) * 0.55;
    state.camX = Math.max(-75, Math.min(75, state.camX - (e.clientY - ly) * 0.45));
    lx = e.clientX; ly = e.clientY;
    updateCam();
  });
  ['pointerup', 'pointercancel'].forEach(ev => stage.addEventListener(ev, () => { drag = false; }));
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    state.zoom = Math.max(0.55, Math.min(1.5, state.zoom - e.deltaY * 0.001));
    updateCam();
  }, { passive: false });

  // Arrow keys
  window.addEventListener('keydown', e => {
    if (state.mode !== 'custom' || /INPUT/.test(e.target.tagName)) return;
    const step = e.shiftKey ? 10 : 5;
    if (e.key === 'ArrowUp')    { e.preventDefault(); setAxis(0, pose().bones[state.bone][0] - step); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); setAxis(0, pose().bones[state.bone][0] + step); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); setAxis(1, pose().bones[state.bone][1] - step); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setAxis(1, pose().bones[state.bone][1] + step); }
    if (e.key === 'q' || e.key === 'Q') setAxis(2, pose().bones[state.bone][2] - step);
    if (e.key === 'e' || e.key === 'E') setAxis(2, pose().bones[state.bone][2] + step);
  });

  updateCam();
  setMode('custom');
  loadBuiltinSkin('steve');
})();
