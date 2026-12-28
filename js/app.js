(() => {
  'use strict';

  const { bones: BONES, labels: LABELS, shortcuts: SHORTCUTS, wiggle: WIGGLE, vanillaPoses: VANILLA } = window.ARMOR_STAND_DATA;
  const $ = id => document.getElementById(id);

  const clonePoses = (blank = false) => VANILLA.map(p => ({
    key: p.key,
    bones: Object.fromEntries(BONES.map(b => [b, blank ? [0, 0, 0] : p.bones[b].slice()]))
  }));

  const state = {
    mode: 'custom',
    model: 'Classic',
    showOuter: true,
    showGizmo: true,
    step: 5,
    poseIdx: 0,
    bone: 'rightarm',
    camX: -14,
    camY: 28,
    zoom: 1,
    posesCustom: clonePoses(false),
    posesVanilla: clonePoses(false),
    clip: null,
    packZip: null,
    skinCanvas: null,
    skinBytes: null,
    skinExportable: false,
    ringStartVal: 0
  };

  const AXIS_NAME = ['X', 'Y', 'Z'];

  const msg = (el, text, cls = '') => {
    el.textContent = text;
    el.className = 'msg' + (cls ? ' ' + cls : '');
  };

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    }));

  const poseList = () => state.mode === 'skin' ? state.posesVanilla : state.posesCustom;
  const activePose = () => poseList()[state.poseIdx];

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
      state.ringStartVal = activePose().bones[state.bone][axis] || 0;
      updateHud(` · ${AXIS_NAME[axis]} ${state.ringStartVal}°`);
      return;
    }
    if (done === true) {
      updateHud();
      return;
    }
    const next = Math.max(-360, Math.min(360, Math.round(state.ringStartVal + delta)));
    activePose().bones[state.bone][axis] = next;
    Preview3D.applyPose(activePose());
    syncSliders();
    updateHud(` · ${AXIS_NAME[axis]} ${next}°`);
  }

  function rebuild() {
    if (!state.skinCanvas) return;
    Preview3D.build({
      container: $('rig'),
      skinCanvas: state.skinCanvas,
      model: state.model,
      showOuter: state.showOuter,
      activeBone: state.bone,
      showGizmo: state.showGizmo && state.mode === 'custom',
      onSelect: selectBone,
      onRingDrag
    });
    Preview3D.applyPose(activePose());
  }

  function syncSliders() {
    const [x, y, z] = activePose().bones[state.bone] || [0, 0, 0];
    $('rx').value = $('nx').value = x;
    $('ry').value = $('ny').value = y;
    $('rz').value = $('nz').value = z;
  }

  function selectBone(b) {
    state.bone = b;
    document.querySelectorAll('#boneBar [data-bone]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.bone === b);
    });
    Preview3D.setHighlight(b, state.showGizmo && state.mode === 'custom');
    updateHud();
    syncSliders();
  }

  function setAxis(axis, val) {
    if (state.mode !== 'custom') return;
    const v = Math.max(-360, Math.min(360, Math.round(Number(val) || 0)));
    activePose().bones[state.bone][axis] = v;
    Preview3D.applyPose(activePose());
    syncSliders();
  }

  function nudge(axis, delta) {
    if (state.mode !== 'custom') return;
    setAxis(axis, (activePose().bones[state.bone][axis] || 0) + delta);
  }

  function renderPoses() {
    const wrap = $('poses');
    wrap.innerHTML = '';
    poseList().forEach((_, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pose-btn' + (i === state.poseIdx ? ' active' : '');
      btn.textContent = '#' + (i + 1);
      btn.addEventListener('click', () => {
        state.poseIdx = i;
        renderPoses();
        Preview3D.applyPose(activePose());
        updateHud();
        syncSliders();
      });
      wrap.appendChild(btn);
    });
  }

  function setMode(m) {
    state.mode = m;
    document.querySelectorAll('.mode').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    const isSkin = m === 'skin';
    $('controls').classList.toggle('disabled', isSkin);
    $('poseActions').style.display = isSkin ? 'none' : 'flex';
    $('posesLabel').textContent = isSkin ? 'Vanilla Poses' : 'Poses';
    Preview3D.setHighlight(state.bone, state.showGizmo && !isSkin);
    renderPoses();
    Preview3D.applyPose(activePose());
    syncSliders();
  }

  function loadBuiltinSkin(which) {
    const img = new Image();
    img.onload = () => {
      const n = Preview3D.normalizeSkin(img);
      state.skinCanvas = n.canvas;
      state.skinBytes = null;
      state.skinExportable = false;
      $('skinThumb').src = n.canvas.toDataURL('image/png');
      $('skinName').textContent = which + '.png';
      $('btnSteve').classList.toggle('active', which === 'steve');
      $('btnAlex').classList.toggle('active', which === 'alex');
      msg($('skinMsg'), '');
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

  async function handleSkinFile(file) {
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

      const n = Preview3D.normalizeSkin(img);
      state.skinCanvas = n.canvas;
      $('skinThumb').src = n.canvas.toDataURL('image/png');
      $('skinName').textContent = file.name;
      $('btnSteve').classList.remove('active');
      $('btnAlex').classList.remove('active');

      if (n.isLegacy) {
        state.skinBytes = null;
        state.skinExportable = false;
        msg($('skinMsg'), '64×32 preview only', 'warn');
      } else if (n.w === n.h && n.w >= 64) {
        state.skinBytes = bytes;
        state.skinExportable = true;
        msg($('skinMsg'), `${n.w}×${n.h} ready`, 'ok');
      } else {
        state.skinBytes = null;
        state.skinExportable = false;
        msg($('skinMsg'), `${n.w}×${n.h} preview only`, 'warn');
      }
      rebuild();
    } catch (e) {
      msg($('skinMsg'), e.message, 'err');
    }
  }

  async function handlePackFile(file) {
    if (!file) return;
    try {
      const zip = await JSZip.loadAsync(file);
      const mf = zip.file('manifest.json');
      if (!mf) throw new Error('No manifest.json');
      const manifest = JSON.parse(await mf.async('string'));
      state.packZip = zip;
      $('packName').value = manifest.header?.name || 'Custom Armor Stand';

      const af = zip.file('subpacks/Classic/animations/armor_stand.animation.json');
      if (af) {
        const aj = JSON.parse(await af.async('string'));
        if (aj.animations) {
          state.posesCustom = VANILLA.map(p => {
            const entry = aj.animations['animation.armor_stand.' + p.key];
            const bones = {};
            for (const b of BONES) {
              const r = entry?.bones?.[b]?.rotation;
              bones[b] = Array.isArray(r) ? r.slice(0, 3).map(v => Math.round(Number(v) || 0)) : p.bones[b].slice();
            }
            return { key: p.key, bones };
          });
        }
      }

      $('btnExport').disabled = false;
      msg($('packMsg'), file.name, 'ok');
      renderPoses();
      Preview3D.applyPose(activePose());
      syncSliders();
    } catch (e) {
      msg($('packMsg'), e.message, 'err');
    }
  }

  function buildAnimJson(list) {
    const animations = {};
    list.forEach(p => {
      const bones = {};
      BONES.forEach(b => { bones[b] = { rotation: p.bones[b].map(Number) }; });
      bones.rightitem = { rotation: [0, 0, 0] };
      animations['animation.armor_stand.' + p.key] = { loop: true, bones };
    });
    animations['animation.armor_stand.wiggle'] = WIGGLE;
    return { format_version: '1.8.0', animations };
  }

  function saveFile(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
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
      const title = $('packName').value.trim() || 'Custom Armor Stand';
      manifest.header.name = title;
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

      const animStr = JSON.stringify(buildAnimJson(poseList()), null, 2);
      out.file('subpacks/Classic/animations/armor_stand.animation.json', animStr);
      out.file('subpacks/Slim/animations/armor_stand.animation.json', animStr);

      const blob = await out.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      saveFile(blob, `${title}.mcpack`);
      msg($('exportMsg'), 'Exported', 'ok');
    } catch (e) {
      msg($('exportMsg'), e.message, 'err');
    } finally {
      $('btnExport').disabled = false;
    }
  }

  function bindDrop(label, input, fn) {
    input.addEventListener('change', () => { if (input.files[0]) fn(input.files[0]); input.value = ''; });
    ['dragenter', 'dragover'].forEach(ev => label.addEventListener(ev, e => { e.preventDefault(); label.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => label.addEventListener(ev, e => { e.preventDefault(); label.classList.remove('dragover'); }));
    label.addEventListener('drop', e => { if (e.dataTransfer.files[0]) fn(e.dataTransfer.files[0]); });
  }

  // Events
  document.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  bindDrop($('packDrop'), $('packFile'), handlePackFile);
  bindDrop($('skinDrop'), $('skinFile'), handleSkinFile);

  $('btnSteve').addEventListener('click', () => loadBuiltinSkin('steve'));
  $('btnAlex').addEventListener('click', () => loadBuiltinSkin('alex'));
  $('btnOuter').addEventListener('click', () => {
    state.showOuter = !state.showOuter;
    $('btnOuter').classList.toggle('active', state.showOuter);
    rebuild();
  });

  document.querySelectorAll('[data-model]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.model = btn.dataset.model;
      document.querySelectorAll('[data-model]').forEach(b => b.classList.toggle('active', b === btn));
      rebuild();
    });
  });

  document.querySelectorAll('#boneBar [data-bone]').forEach(btn => {
    btn.addEventListener('click', () => selectBone(btn.dataset.bone));
  });

  $('btnGizmo').addEventListener('click', () => {
    state.showGizmo = !state.showGizmo;
    $('btnGizmo').classList.toggle('active', state.showGizmo);
    Preview3D.setHighlight(state.bone, state.showGizmo && state.mode === 'custom');
  });

  document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = btn.dataset.cam;
      if (c === 'front') { state.camX = -4; state.camY = 0; }
      if (c === 'side')  { state.camX = -4; state.camY = 90; }
      if (c === 'back')  { state.camX = -4; state.camY = 180; }
      state.zoom = 1;
      updateCam();
    });
  });

  $('btnCamReset').addEventListener('click', () => {
    state.camX = -14; state.camY = 28; state.zoom = 1;
    updateCam();
  });

  [[$('rx'), $('nx'), 0], [$('ry'), $('ny'), 1], [$('rz'), $('nz'), 2]].forEach(([r, n, i]) => {
    r.addEventListener('input', () => setAxis(i, r.value));
    n.addEventListener('input', () => setAxis(i, n.value));
  });

  document.querySelectorAll('#steps [data-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.step = Number(btn.dataset.step);
      document.querySelectorAll('#steps [data-step]').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  document.querySelectorAll('.nudge-grid button').forEach(btn => {
    btn.addEventListener('click', () => nudge(Number(btn.dataset.axis), Number(btn.dataset.dir) * state.step));
  });

  $('btnZeroBone').addEventListener('click', () => {
    if (state.mode !== 'custom') return;
    activePose().bones[state.bone] = [0, 0, 0];
    Preview3D.applyPose(activePose());
    syncSliders();
  });

  $('btnCopy').addEventListener('click', () => { state.clip = JSON.parse(JSON.stringify(activePose().bones)); });
  $('btnPaste').addEventListener('click', () => {
    if (!state.clip || state.mode !== 'custom') return;
    activePose().bones = JSON.parse(JSON.stringify(state.clip));
    Preview3D.applyPose(activePose());
    syncSliders();
  });
  $('btnMirror').addEventListener('click', () => {
    if (state.mode !== 'custom') return;
    const b = activePose().bones;
    const swap = (a, c) => {
      const ta = [b[a][0], -b[a][1], -b[a][2]];
      const tc = [b[c][0], -b[c][1], -b[c][2]];
      b[a] = tc; b[c] = ta;
    };
    swap('leftarm', 'rightarm');
    swap('leftleg', 'rightleg');
    b.head = [b.head[0], -b.head[1], -b.head[2]];
    b.body = [b.body[0], -b.body[1], -b.body[2]];
    Preview3D.applyPose(activePose());
    syncSliders();
  });
  $('btnZeroPose').addEventListener('click', () => {
    if (state.mode !== 'custom') return;
    BONES.forEach(b => activePose().bones[b] = [0, 0, 0]);
    Preview3D.applyPose(activePose());
    syncSliders();
  });
  $('btnBlankAll').addEventListener('click', () => {
    if (state.mode !== 'custom') return;
    state.posesCustom = clonePoses(true);
    Preview3D.applyPose(activePose());
    syncSliders();
  });
  $('btnVanilla').addEventListener('click', () => {
    if (state.mode !== 'custom') return;
    state.posesCustom = clonePoses(false);
    Preview3D.applyPose(activePose());
    syncSliders();
  });

  $('btnExport').addEventListener('click', exportPack);
  $('btnJson').addEventListener('click', () => {
    saveFile(new Blob([JSON.stringify(buildAnimJson(poseList()), null, 2)], { type: 'application/json' }), 'armor_stand.animation.json');
  });

  // Orbit & zoom
  let drag = false, lx = 0, ly = 0;
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('face') || e.target.classList.contains('ring') || e.target.closest('.vp-top')) return;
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
    state.zoom = Math.max(0.55, Math.min(1.8, state.zoom - e.deltaY * 0.001));
    updateCam();
  }, { passive: false });

  // Keyboard
  window.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const step = e.shiftKey ? 10 : state.step;
    if (e.key === 'ArrowUp')    { e.preventDefault(); nudge(0, -step); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); nudge(0, step); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); nudge(1, -step); }
    if (e.key === 'ArrowRight') { e.preventDefault(); nudge(1, step); }
    if (e.key === 'q' || e.key === 'Q') nudge(2, -step);
    if (e.key === 'e' || e.key === 'E') nudge(2, step);
    if (e.key >= '1' && e.key <= '6') selectBone(SHORTCUTS[Number(e.key) - 1]);
  });

  // Boot
  updateCam();
  setMode('custom');
  loadBuiltinSkin('steve');
})();
