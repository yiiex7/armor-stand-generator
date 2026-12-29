(() => {
  'use strict';

  const DATA = window.ARMOR_STAND_DATA;
  const BONES = DATA.bones;
  const LABELS = DATA.labels;
  const VANILLA = DATA.vanillaPoses;
  const PRESETS = DATA.presets;
  const WIGGLE = DATA.wiggle;
  const AXIS = ['X', 'Y', 'Z'];
  const MAX_HISTORY = 60;

  const $ = id => document.getElementById(id);

  function clonePoseBones(srcBones) {
    const out = {};
    BONES.forEach(b => {
      const r = srcBones[b] || [0, 0, 0];
      out[b] = [clampDeg(r[0]), clampDeg(r[1]), clampDeg(r[2])];
    });
    return out;
  }

  function cloneAllPoses(srcList) {
    return srcList.map(p => ({
      key: p.key,
      label: p.label,
      bones: clonePoseBones(p.bones)
    }));
  }

  function clampDeg(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-360, Math.min(360, Math.round(n)));
  }

  function makeUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }

  // SINGLE SOURCE OF TRUTH
  const state = {
    tab: 'skin',
    model: 'Classic',
    builtinSkin: 'steve',
    skinSourceLabel: 'Built-in Steve',
    poseIdx: 0,
    bone: 'rightarm',
    showGizmo: true,
    camX: -14,
    camY: 26,
    zoom: window.innerWidth <= 480 ? 0.64 : (window.innerWidth <= 860 ? 0.78 : 0.94),
    poses: cloneAllPoses(VANILLA),
    history: [],
    future: [],
    packZip: null,
    packFileName: null,
    packName: 'Custom Armor Stand',
    skinCanvas: null,
    skinBytes: null,
    iconBytes: null,
    ringStart: 0,
    ringDirty: false,
    modalMode: 'paste'
  };

  const currentPose = () => state.poses[state.poseIdx];

  function say(text, cls = '') {
    const el = $('msg');
    el.textContent = text;
    el.className = 'msg' + (cls ? ' ' + cls : '');
  }

  function isPoseModified(idx) {
    const cur = state.poses[idx];
    const van = VANILLA[idx];
    if (!cur || !van) return false;
    return BONES.some(b => {
      const a = cur.bones[b] || [0, 0, 0];
      const v = van.bones[b] || [0, 0, 0];
      return a[0] !== v[0] || a[1] !== v[1] || a[2] !== v[2];
    });
  }

  function countModifiedPoses() {
    let count = 0;
    for (let i = 0; i < state.poses.length; i++) {
      if (isPoseModified(i)) count++;
    }
    return count;
  }

  function pushHistory() {
    state.history.push(cloneAllPoses(state.poses));
    if (state.history.length > MAX_HISTORY) state.history.shift();
    state.future = [];
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    $('btnUndo').disabled = state.history.length === 0;
    $('btnRedo').disabled = state.future.length === 0;
  }

  function undo() {
    if (state.history.length === 0) return;
    state.future.push(cloneAllPoses(state.poses));
    state.poses = state.history.pop();
    updateHistoryButtons();
    syncAllViews();
    say('Undid last change', 'ok');
  }

  function redo() {
    if (state.future.length === 0) return;
    state.history.push(cloneAllPoses(state.poses));
    state.poses = state.future.pop();
    updateHistoryButtons();
    syncAllViews();
    say('Redid change', 'ok');
  }

  function updateCam() {
    const w = $('world');
    w.style.setProperty('--camX', state.camX + 'deg');
    w.style.setProperty('--camY', state.camY + 'deg');
    w.style.setProperty('--zoom', String(state.zoom));
  }

  function resetCam() {
    state.camX = -14;
    state.camY = 26;
    state.zoom = window.innerWidth <= 480 ? 0.64 : (window.innerWidth <= 860 ? 0.78 : 0.94);
    updateCam();
  }

  function updateHud(extra = '') {
    const p = currentPose();
    $('hudPill').textContent = `#${state.poseIdx + 1} ${p.label} · ${LABELS[state.bone]}${extra}`;
    $('poseNameLabel').textContent = p.label;
  }

  function syncSliders() {
    const [x, y, z] = currentPose().bones[state.bone] || [0, 0, 0];
    $('rx').value = Math.max(-180, Math.min(180, x));
    $('ry').value = Math.max(-180, Math.min(180, y));
    $('rz').value = Math.max(-180, Math.min(180, z));
    $('nx').value = x;
    $('ny').value = y;
    $('nz').value = z;
    $('axisHint').textContent = `X: ${x}° · Y: ${y}° · Z: ${z}°`;
  }

  function renderPoseGrid() {
    const wrap = $('poseGrid');
    wrap.innerHTML = '';
    state.poses.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pose-btn' +
        (i === state.poseIdx ? ' active' : '') +
        (isPoseModified(i) ? ' modified' : '');
      btn.textContent = '#' + (i + 1);
      btn.title = `${p.label} (${p.key})`;
      btn.onclick = () => {
        state.poseIdx = i;
        syncAllViews();
      };
      wrap.appendChild(btn);
    });
  }

  function renderPresets() {
    const wrap = $('presetGrid');
    wrap.innerHTML = '';
    PRESETS.forEach(pr => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.textContent = pr.name;
      btn.onclick = () => applyPreset(pr);
      wrap.appendChild(btn);
    });
  }

  function updateValidationBadge() {
    const customCount = countModifiedPoses();
    const vanillaOnly = $('chkVanillaOnly').checked;
    const bakedCustom = vanillaOnly ? 0 : customCount;
    const totalAnims = state.poses.length + 1; // 13 poses + wiggle

    $('topModelPill').textContent = state.model === 'Slim' ? 'Slim (Alex)' : 'Classic (Steve)';
    $('topCustomPill').textContent = `${customCount} custom ${customCount === 1 ? 'pose' : 'poses'}`;

    const tabBadge = $('exportTabBadge');
    tabBadge.textContent = String(bakedCustom);
    tabBadge.classList.toggle('has-custom', bakedCustom > 0);

    $('statCustomCount').textContent = `${bakedCustom} / ${state.poses.length}`;
    $('statTotalAnims').textContent = String(totalAnims);
    $('statModel').textContent = state.model === 'Slim' ? 'Slim (Alex)' : 'Classic (Steve)';
    $('statSkin').textContent = state.skinSourceLabel;

    const valDot = $('valDot');
    const valTitle = $('valTitle');
    if (vanillaOnly) {
      valDot.classList.remove('custom');
      valTitle.textContent = 'Vanilla Poses Only Selected';
    } else if (customCount > 0) {
      valDot.classList.add('custom');
      valTitle.textContent = `${customCount} custom ${customCount === 1 ? 'pose' : 'poses'} will be baked`;
    } else {
      valDot.classList.remove('custom');
      valTitle.textContent = 'Ready to Export (Vanilla Poses)';
    }

    $('exportSourceNote').textContent = state.packZip
      ? `Patching loaded pack "${state.packFileName}" with live state poses (degrees).`
      : 'Builds standalone Bedrock RP (Classic + Slim subpacks, degrees, matched entity & animation refs).';
  }

  function syncAllViews() {
    renderPoseGrid();
    Preview3D.applyPose(currentPose());
    syncSliders();
    updateHud();
    updateValidationBadge();
  }

  function rebuild3D() {
    if (!state.skinCanvas) return;
    Preview3D.build({
      container: $('rig'),
      skinCanvas: state.skinCanvas,
      model: state.model,
      showOuter: true,
      activeBone: state.bone,
      showGizmo: state.showGizmo,
      onSelect: selectBone,
      onRingDrag
    });
    Preview3D.applyPose(currentPose());
  }

  function setTab(tabName) {
    state.tab = tabName;
    document.querySelectorAll('[data-tab]').forEach(btn => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === 'pane-' + tabName);
    });
    if (tabName === 'export') {
      updateValidationBadge();
    }
  }

  function selectBone(b) {
    state.bone = b;
    document.querySelectorAll('#boneBar [data-bone]').forEach(el => {
      el.classList.toggle('active', el.dataset.bone === b);
    });
    Preview3D.setHighlight(b, state.showGizmo);
    syncSliders();
    updateHud();
  }

  function setAxis(axisIdx, rawVal, recordHistory = true) {
    const next = clampDeg(rawVal);
    if (currentPose().bones[state.bone][axisIdx] === next) {
      syncSliders();
      return;
    }
    if (recordHistory) pushHistory();
    currentPose().bones[state.bone][axisIdx] = next;
    Preview3D.applyPose(currentPose());
    syncSliders();
    renderPoseGrid();
    updateValidationBadge();
  }

  let sliderSnapshotTaken = false;
  function onSliderInput(axisIdx, val) {
    if (!sliderSnapshotTaken) {
      pushHistory();
      sliderSnapshotTaken = true;
    }
    setAxis(axisIdx, val, false);
  }

  function onSliderCommit() {
    sliderSnapshotTaken = false;
  }

  function onRingDrag(axis, delta, done) {
    if (done === null) {
      state.ringStart = currentPose().bones[state.bone][axis] || 0;
      state.ringDirty = false;
      pushHistory();
      updateHud(` · ${AXIS[axis]} ${state.ringStart}°`);
      return;
    }
    if (done === true) {
      if (!state.ringDirty && state.history.length > 0) {
        state.history.pop();
        updateHistoryButtons();
      }
      updateHud();
      return;
    }
    const next = clampDeg(state.ringStart + delta);
    if (next !== currentPose().bones[state.bone][axis]) {
      state.ringDirty = true;
      currentPose().bones[state.bone][axis] = next;
      Preview3D.applyPose(currentPose());
      syncSliders();
      renderPoseGrid();
      updateValidationBadge();
    }
    updateHud(` · ${AXIS[axis]} ${next}°`);
  }

  function applyPreset(preset) {
    pushHistory();
    if (preset.bones === null) {
      currentPose().bones = clonePoseBones(VANILLA[state.poseIdx].bones);
      say(`Reset #${state.poseIdx + 1} to vanilla ${currentPose().label}`, 'ok');
    } else {
      currentPose().bones = clonePoseBones(preset.bones);
      say(`Applied "${preset.name}" to #${state.poseIdx + 1}`, 'ok');
    }
    syncAllViews();
  }

  function mirrorCurrentPose() {
    pushHistory();
    const b = currentPose().bones;
    const mirrorVec = v => [clampDeg(v[0]), clampDeg(-v[1]), clampDeg(-v[2])];
    const next = {
      head: mirrorVec(b.head),
      body: mirrorVec(b.body),
      rightarm: mirrorVec(b.leftarm),
      leftarm: mirrorVec(b.rightarm),
      rightleg: mirrorVec(b.leftleg),
      leftleg: mirrorVec(b.rightleg)
    };
    currentPose().bones = next;
    syncAllViews();
    say(`Mirrored #${state.poseIdx + 1} ${currentPose().label}`, 'ok');
  }

  function resetActiveJoint() {
    pushHistory();
    const v = VANILLA[state.poseIdx].bones[state.bone] || [0, 0, 0];
    currentPose().bones[state.bone] = [v[0], v[1], v[2]];
    syncAllViews();
    say(`Reset ${LABELS[state.bone]} on #${state.poseIdx + 1}`, 'ok');
  }

  function resetActivePose() {
    pushHistory();
    currentPose().bones = clonePoseBones(VANILLA[state.poseIdx].bones);
    syncAllViews();
    say(`Reset all joints on #${state.poseIdx + 1}`, 'ok');
  }

  function buildPoseJsonPayload() {
    const p = currentPose();
    return JSON.stringify({ key: p.key, label: p.label, bones: clonePoseBones(p.bones) }, null, 2);
  }

  function openJsonModal(mode, text = '') {
    state.modalMode = mode;
    $('jsonModalTitle').textContent = mode === 'copy' ? `Pose JSON (#${state.poseIdx + 1} ${currentPose().label})` : `Paste Pose JSON (#${state.poseIdx + 1})`;
    $('jsonModalText').value = text;
    $('btnModalApply').style.display = mode === 'copy' ? 'none' : 'inline-flex';
    $('jsonModal').hidden = false;
    $('jsonModalText').focus();
    if (mode === 'copy') $('jsonModalText').select();
  }

  function closeJsonModal() {
    $('jsonModal').hidden = true;
  }

  async function copyPoseJson() {
    const json = buildPoseJsonPayload();
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(json);
        say(`Copied #${state.poseIdx + 1} pose JSON`, 'ok');
        return;
      } catch (_) {
        // Fallback to modal
      }
    }
    openJsonModal('copy', json);
  }

  function applyPoseJsonString(raw) {
    const parsed = JSON.parse(raw);
    const srcBones = parsed && typeof parsed === 'object' && parsed.bones && typeof parsed.bones === 'object'
      ? parsed.bones
      : parsed;

    if (!srcBones || typeof srcBones !== 'object') {
      throw new Error('Invalid JSON structure');
    }

    let matched = 0;
    const nextBones = clonePoseBones(currentPose().bones);
    BONES.forEach(b => {
      const candidate = srcBones[b] && Array.isArray(srcBones[b].rotation)
        ? srcBones[b].rotation
        : srcBones[b];
      if (Array.isArray(candidate) && candidate.length >= 3) {
        nextBones[b] = [clampDeg(candidate[0]), clampDeg(candidate[1]), clampDeg(candidate[2])];
        matched++;
      }
    });

    if (matched === 0) {
      throw new Error('No matching bone arrays found (head, body, leftarm, rightarm, leftleg, rightleg)');
    }

    pushHistory();
    currentPose().bones = nextBones;
    syncAllViews();
    say(`Applied ${matched} joints from JSON`, 'ok');
  }

  async function pastePoseJson() {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim().startsWith('{')) {
          applyPoseJsonString(text);
          return;
        }
      } catch (_) {
        // Fallback to modal
      }
    }
    openJsonModal('paste', '');
  }

  // Skin & Pack Loading
  async function canvasToPngBytes(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async blob => {
        if (!blob) return reject(new Error('PNG export failed'));
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, 'image/png');
    });
  }

  async function fetchAssetBytes(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error('Asset not found: ' + path);
    return new Uint8Array(await res.arrayBuffer());
  }

  function loadBuiltinSkin(which) {
    const img = new Image();
    img.onload = async () => {
      const n = Preview3D.normalizeSkin(img);
      state.skinCanvas = n.canvas;
      state.builtinSkin = which;
      state.skinBytes = null;
      state.skinSourceLabel = which === 'alex' ? 'Built-in Alex' : 'Built-in Steve';
      $('skinLabel').textContent = 'Upload skin.png';
      $('btnSteve').classList.toggle('active', which === 'steve');
      $('btnAlex').classList.toggle('active', which === 'alex');
      rebuild3D();
      updateValidationBadge();
    };
    img.onerror = () => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#c6906f';
      ctx.fillRect(0, 0, 64, 64);
      state.skinCanvas = c;
      state.skinBytes = null;
      state.skinSourceLabel = 'Fallback skin';
      rebuild3D();
      updateValidationBadge();
    };
    img.src = `assets/${which}.png`;
  }

  async function loadSkinFile(file) {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error('Invalid PNG image'));
        i.src = url;
      });
      URL.revokeObjectURL(url);

      const n = Preview3D.normalizeSkin(img);
      state.skinCanvas = n.canvas;
      state.skinBytes = n.isLegacy ? await canvasToPngBytes(n.canvas) : bytes;
      state.skinSourceLabel = `${n.w}×${n.h}${n.isLegacy ? ' (upgraded)' : ''}`;
      $('skinLabel').textContent = file.name;
      $('btnSteve').classList.remove('active');
      $('btnAlex').classList.remove('active');
      rebuild3D();
      updateValidationBadge();
      say(`Loaded skin: ${file.name} (${state.skinSourceLabel})`, 'ok');
    } catch (e) {
      say(e.message, 'err');
    }
  }

  async function loadIconFile(file) {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      $('iconPreview').src = url;
      state.iconBytes = bytes;
      say(`Pack icon updated: ${file.name}`, 'ok');
    } catch (e) {
      say(e.message, 'err');
    }
  }

  function findMatchingPaths(zip, regex) {
    return Object.keys(zip.files).filter(name => !zip.files[name].dir && regex.test(name));
  }

  async function loadPackFile(file) {
    if (!file) return;
    try {
      const zip = await JSZip.loadAsync(file);
      const mf = zip.file('manifest.json');
      if (!mf) throw new Error('Loaded zip has no manifest.json');
      const manifest = JSON.parse(await mf.async('string'));

      state.packZip = zip;
      state.packFileName = file.name;
      state.packName = (manifest.header && manifest.header.name) ? manifest.header.name : 'Custom Armor Stand';
      $('packNameInput').value = state.packName;
      $('packLabel').textContent = file.name;

      // Search for existing armor_stand.animation.json anywhere in pack (subpacks or root)
      const animPaths = findMatchingPaths(zip, /armor_stand\.animation\.json$/i);
      if (animPaths.length > 0) {
        const aj = JSON.parse(await zip.file(animPaths[0]).async('string'));
        if (aj && aj.animations) {
          pushHistory();
          state.poses = VANILLA.map(p => {
            const entry = aj.animations['animation.armor_stand.' + p.key] || aj.animations[p.key];
            const bones = {};
            BONES.forEach(b => {
              const r = entry && entry.bones && entry.bones[b] && entry.bones[b].rotation;
              bones[b] = Array.isArray(r) && r.length >= 3
                ? [clampDeg(r[0]), clampDeg(r[1]), clampDeg(r[2])]
                : p.bones[b].slice();
            });
            return { key: p.key, label: p.label, bones };
          });
        }
      }

      syncAllViews();
      say(`Imported "${file.name}" (${animPaths.length} animation file${animPaths.length === 1 ? '' : 's'} detected)`, 'ok');
    } catch (e) {
      say(e.message, 'err');
    }
  }

  // Bedrock Animation Builder — strictly reads from live state poses in Degrees
  function buildAnimationsJson(posesSource) {
    const animations = {};
    posesSource.forEach(p => {
      const bones = {};
      BONES.forEach(b => {
        const rot = p.bones[b] || [0, 0, 0];
        bones[b] = {
          rotation: [clampDeg(rot[0]), clampDeg(rot[1]), clampDeg(rot[2])]
        };
      });
      bones.rightitem = { rotation: [0, 0, 0] };
      bones.leftitem = { rotation: [0, 0, 0] };
      animations['animation.armor_stand.' + p.key] = {
        loop: true,
        bones: bones
      };
    });
    animations['animation.armor_stand.wiggle'] = WIGGLE;

    return {
      format_version: '1.8.0',
      animations: animations
    };
  }

  function sanitizeFileName(name) {
    return (name || 'Custom_Armor_Stand').trim().replace(/[<>:"/\\|?*]+/g, '_').replace(/\s+/g, '_') || 'Custom_Armor_Stand';
  }

  async function resolveSkinBytesForExport() {
    if (state.skinBytes) return state.skinBytes;
    if (state.skinCanvas) return canvasToPngBytes(state.skinCanvas);
    return fetchAssetBytes(`assets/${state.builtinSkin}.png`);
  }

  async function resolveIconBytesForExport() {
    if (state.iconBytes) return state.iconBytes;
    try {
      return await fetchAssetBytes('assets/logo.png');
    } catch (_) {
      return null;
    }
  }

  async function exportPack() {
    const btn = $('btnExport');
    btn.disabled = true;
    try {
      const packName = ($('packNameInput').value || 'Custom Armor Stand').trim();
      const vanillaOnly = $('chkVanillaOnly').checked;
      // Single source of truth: always read directly from state.poses unless user explicitly checked Vanilla Only
      const posesToBake = vanillaOnly ? VANILLA : state.poses;
      const customCount = vanillaOnly ? 0 : countModifiedPoses();

      const animObj = buildAnimationsJson(posesToBake);
      const animStr = JSON.stringify(animObj, null, 2);
      const poseKeys = posesToBake.map(p => p.key);
      const entityStr = JSON.stringify(DATA.buildEntityJson(poseKeys), null, 2);
      const renderCtrlStr = JSON.stringify(DATA.buildRenderController(), null, 2);
      const skinBytes = await resolveSkinBytesForExport();
      const iconBytes = await resolveIconBytesForExport();

      const out = new JSZip();

      if (state.packZip) {
        // Clone uploaded pack cleanly
        for (const name of Object.keys(state.packZip.files)) {
          const entry = state.packZip.files[name];
          if (!entry.dir) {
            out.file(name, await entry.async('uint8array'));
          }
        }

        // Update manifest UUIDs, name, and subpack default order
        const manifest = JSON.parse(await state.packZip.file('manifest.json').async('string'));
        manifest.header = manifest.header || {};
        manifest.header.name = packName;
        manifest.header.uuid = makeUuid();
        if (Array.isArray(manifest.modules) && manifest.modules[0]) {
          manifest.modules[0].uuid = makeUuid();
        }
        if (Array.isArray(manifest.subpacks)) {
          manifest.subpacks.sort((a, b) =>
            (a.folder_name === state.model ? 1 : 0) - (b.folder_name === state.model ? 1 : 0)
          );
        }
        out.file('manifest.json', JSON.stringify(manifest, null, 2));

        if (iconBytes) out.file('pack_icon.png', iconBytes);

        // Patch ALL existing armor_stand.animation.json locations + ensure subpack/root safety
        const animTargets = new Set(findMatchingPaths(state.packZip, /armor_stand\.animation\.json$/i));
        if (animTargets.size === 0) {
          if (Array.isArray(manifest.subpacks) && manifest.subpacks.length > 0) {
            manifest.subpacks.forEach(sp => {
              animTargets.add(`subpacks/${sp.folder_name}/animations/armor_stand.animation.json`);
            });
          } else {
            animTargets.add('animations/armor_stand.animation.json');
          }
        }
        animTargets.forEach(path => out.file(path, animStr));

        // Ensure entity references match exported animation names when entity file exists
        const entityTargets = findMatchingPaths(state.packZip, /armor_stand\.entity\.json$/i);
        entityTargets.forEach(path => {
          out.file(path, entityStr);
        });

        // Update skin textures in all known skin locations
        const skinTargets = new Set(findMatchingPaths(state.packZip, /textures\/armor_stand\/skin\.png$/i));
        if (skinTargets.size === 0) {
          if (Array.isArray(manifest.subpacks) && manifest.subpacks.length > 0) {
            manifest.subpacks.forEach(sp => {
              skinTargets.add(`subpacks/${sp.folder_name}/textures/armor_stand/skin.png`);
            });
          } else {
            skinTargets.add('textures/armor_stand/skin.png');
          }
        }
        skinTargets.forEach(path => out.file(path, skinBytes));
      } else {
        // Standalone fresh Bedrock Resource Pack (Classic Steve + Slim Alex subpacks)
        const subpacks = [
          { folder_name: 'Classic', name: 'Classic (Steve - 4px Arms)', memory_tier: 0 },
          { folder_name: 'Slim', name: 'Slim (Alex - 3px Arms)', memory_tier: 0 }
        ];
        // Put user's selected model last so Bedrock selects it as the top/default option
        subpacks.sort((a, b) => (a.folder_name === state.model ? 1 : 0) - (b.folder_name === state.model ? 1 : 0));

        const manifest = {
          format_version: 2,
          header: {
            name: packName,
            description: `Custom Armor Stand (${customCount} custom poses baked)`,
            uuid: makeUuid(),
            version: [1, 0, 0],
            min_engine_version: [1, 20, 0]
          },
          modules: [
            {
              type: 'resources',
              uuid: makeUuid(),
              version: [1, 0, 0]
            }
          ],
          subpacks: subpacks
        };

        out.file('manifest.json', JSON.stringify(manifest, null, 2));
        if (iconBytes) out.file('pack_icon.png', iconBytes);

        // Shared root files (fallback safety)
        out.file('animations/armor_stand.animation.json', animStr);
        out.file('entity/armor_stand.entity.json', entityStr);
        out.file('render_controllers/armor_stand.render_controllers.json', renderCtrlStr);
        out.file('textures/armor_stand/skin.png', skinBytes);

        // Classic (Steve) subpack
        out.file('subpacks/Classic/models/entity/armor_stand.geo.json', JSON.stringify(DATA.buildStandaloneGeometry(false), null, 2));
        out.file('subpacks/Classic/animations/armor_stand.animation.json', animStr);
        out.file('subpacks/Classic/entity/armor_stand.entity.json', entityStr);
        out.file('subpacks/Classic/render_controllers/armor_stand.render_controllers.json', renderCtrlStr);
        out.file('subpacks/Classic/textures/armor_stand/skin.png', skinBytes);

        // Slim (Alex) subpack
        out.file('subpacks/Slim/models/entity/armor_stand.geo.json', JSON.stringify(DATA.buildStandaloneGeometry(true), null, 2));
        out.file('subpacks/Slim/animations/armor_stand.animation.json', animStr);
        out.file('subpacks/Slim/entity/armor_stand.entity.json', entityStr);
        out.file('subpacks/Slim/render_controllers/armor_stand.render_controllers.json', renderCtrlStr);
        out.file('subpacks/Slim/textures/armor_stand/skin.png', skinBytes);
      }

      const blob = await out.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeFileName(packName)}.mcpack`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 1000);

      say(`Exported "${a.download}" (${customCount} custom poses, ${posesToBake.length + 1} animations)`, 'ok');
    } catch (e) {
      say('Export failed: ' + e.message, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  // Event Binding
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  document.querySelectorAll('[data-model]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.model = btn.dataset.model;
      document.querySelectorAll('[data-model]').forEach(b => b.classList.toggle('active', b === btn));
      rebuild3D();
      updateValidationBadge();
      say(`Switched model to ${state.model === 'Slim' ? 'Slim (Alex)' : 'Classic (Steve)'}`, 'ok');
    });
  });

  $('btnSteve').addEventListener('click', () => loadBuiltinSkin('steve'));
  $('btnAlex').addEventListener('click', () => loadBuiltinSkin('alex'));

  $('skinFile').addEventListener('change', e => {
    if (e.target.files[0]) loadSkinFile(e.target.files[0]);
    e.target.value = '';
  });
  $('packFile').addEventListener('change', e => {
    if (e.target.files[0]) loadPackFile(e.target.files[0]);
    e.target.value = '';
  });
  $('iconFile').addEventListener('change', e => {
    if (e.target.files[0]) loadIconFile(e.target.files[0]);
    e.target.value = '';
  });

  document.querySelectorAll('#boneBar [data-bone]').forEach(btn => {
    btn.addEventListener('click', () => selectBone(btn.dataset.bone));
  });

  [[$('rx'), $('nx'), 0], [$('ry'), $('ny'), 1], [$('rz'), $('nz'), 2]].forEach(([r, n, i]) => {
    r.addEventListener('input', () => onSliderInput(i, r.value));
    r.addEventListener('change', onSliderCommit);
    n.addEventListener('input', () => setAxis(i, n.value, true));
  });

  $('btnMirror').addEventListener('click', mirrorCurrentPose);
  $('btnResetJoint').addEventListener('click', resetActiveJoint);
  $('btnResetAll').addEventListener('click', resetActivePose);
  $('btnUndo').addEventListener('click', undo);
  $('btnRedo').addEventListener('click', redo);
  $('btnCopyJson').addEventListener('click', copyPoseJson);
  $('btnPasteJson').addEventListener('click', pastePoseJson);

  $('btnCloseModal').addEventListener('click', closeJsonModal);
  $('btnModalCancel').addEventListener('click', closeJsonModal);
  $('btnModalApply').addEventListener('click', () => {
    try {
      applyPoseJsonString($('jsonModalText').value);
      closeJsonModal();
    } catch (e) {
      say('Invalid Pose JSON: ' + e.message, 'err');
    }
  });

  $('btnResetCam').addEventListener('click', resetCam);
  $('btnToggleGizmo').addEventListener('click', () => {
    state.showGizmo = !state.showGizmo;
    $('btnToggleGizmo').classList.toggle('active', state.showGizmo);
    Preview3D.setHighlight(state.bone, state.showGizmo);
  });

  $('chkVanillaOnly').addEventListener('change', updateValidationBadge);
  $('btnExport').addEventListener('click', exportPack);

  // Camera Orbit & Zoom
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('face') || e.target.classList.contains('ring')) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    state.camY += (e.clientX - lastX) * 0.55;
    state.camX = Math.max(-75, Math.min(75, state.camX - (e.clientY - lastY) * 0.45));
    lastX = e.clientX;
    lastY = e.clientY;
    updateCam();
  });
  ['pointerup', 'pointercancel'].forEach(ev => {
    stage.addEventListener(ev, () => { dragging = false; });
  });
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    state.zoom = Math.max(0.5, Math.min(1.6, state.zoom - e.deltaY * 0.001));
    updateCam();
  }, { passive: false });

  // Keyboard Shortcuts: Undo/Redo + Joint Nudge
  window.addEventListener('keydown', e => {
    const inField = /INPUT|TEXTAREA/.test(e.target.tagName);

    if ((e.ctrlKey || e.metaKey) && !inField) {
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
        return;
      }
    }

    if (inField || !$('jsonModal').hidden) return;
    const step = e.shiftKey ? 10 : 5;
    const cur = currentPose().bones[state.bone];
    if (e.key === 'ArrowUp')    { e.preventDefault(); setAxis(0, cur[0] - step); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); setAxis(0, cur[0] + step); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); setAxis(1, cur[1] - step); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setAxis(1, cur[1] + step); }
    if (e.key === 'q' || e.key === 'Q') setAxis(2, cur[2] - step);
    if (e.key === 'e' || e.key === 'E') setAxis(2, cur[2] + step);
  });

  // Boot
  updateCam();
  renderPresets();
  updateHistoryButtons();
  syncAllViews();
  loadBuiltinSkin('steve');
})();
