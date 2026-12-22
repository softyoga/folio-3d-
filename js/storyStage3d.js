import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CURATED_EDITIONS } from './editions.js';
import {
  computeBookDimensions,
  computeItemTransform,
  edgeTaper,
  normalizeLoopTime,
  shortestAngleDelta,
} from './choreography.js';
import {
  createContactShadowTexture,
  createPageEdgeTexture,
  createPaperBumpTexture,
  drawBackCoverCanvas,
  drawFrontCoverCanvas,
  drawSpineCanvas,
  drawSpreadPageCanvas,
  loadImageCached,
} from './coverTexture.js';

function detectSoftwareWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createStoryBookRig(slotIndex, bumpTex, maxAniso, onTexReady) {
  const ed = CURATED_EDITIONS[slotIndex % CURATED_EDITIONS.length];
  const spec = {
    title: ed.title,
    subtitle: ed.subtitle,
    issue: ed.issue,
    spineText: ed.spineText,
    imageUrl: ed.imageUrl,
    spreadImageUrl: ed.spreadImageUrl || ed.imageUrl,
    coverColor: ed.coverColor,
    spineColor: ed.spineColor,
    pageColor: ed.pageColor,
    textColor: ed.textColor,
    accentColor: ed.accentColor,
    layoutStyle: ed.layoutStyle,
    schemeTopic: ed.schemeTopic,
    isMagazine: ed.format === 'magazine' || ed.format === 'spread',
  };

  const dims = computeBookDimensions(
    ed.format,
    ed.format === 'magazine' ? 0.09 : 0.24,
    0.76
  );
  const disposables = [];

  const frontCanvas = document.createElement('canvas');
  const spineCanvas = document.createElement('canvas');
  const backCanvas = document.createElement('canvas');
  const spreadCanvasA = document.createElement('canvas');
  const spreadCanvasB = document.createElement('canvas');

  const coverImg = loadImageCached(spec.imageUrl, () => {
    drawFrontCoverCanvas(frontCanvas, spec, loadImageCached(spec.imageUrl));
    frontTex.needsUpdate = true;
    onTexReady();
  });
  const spreadImg = loadImageCached(spec.spreadImageUrl, () => {
    drawSpreadPageCanvas(spreadCanvasB, spec, loadImageCached(spec.spreadImageUrl), 2);
    spreadTexB.needsUpdate = true;
    onTexReady();
  });

  drawFrontCoverCanvas(frontCanvas, spec, coverImg);
  drawSpineCanvas(spineCanvas, spec);
  drawBackCoverCanvas(backCanvas, spec);
  drawSpreadPageCanvas(spreadCanvasA, spec, spreadImg, 1);
  drawSpreadPageCanvas(spreadCanvasB, spec, spreadImg, 2);

  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = maxAniso;

  const spineTex = new THREE.CanvasTexture(spineCanvas);
  spineTex.colorSpace = THREE.SRGBColorSpace;
  spineTex.anisotropy = maxAniso;

  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = maxAniso;

  const spreadTexA = new THREE.CanvasTexture(spreadCanvasA);
  spreadTexA.colorSpace = THREE.SRGBColorSpace;
  spreadTexA.anisotropy = maxAniso;

  const spreadTexB = new THREE.CanvasTexture(spreadCanvasB);
  spreadTexB.colorSpace = THREE.SRGBColorSpace;
  spreadTexB.anisotropy = maxAniso;

  const edgeTex = createPageEdgeTexture(spec.pageColor);
  disposables.push(frontTex, spineTex, backTex, spreadTexA, spreadTexB, edgeTex);

  const root = new THREE.Group();
  const halfW = dims.width / 2;
  const halfD = dims.depth / 2;
  const coverT = dims.coverThickness;
  const innerW = Math.max(0.2, dims.width - dims.overhang);
  const innerH = Math.max(0.2, dims.height - dims.overhang * 2);
  const innerD = Math.max(0.02, dims.depth - coverT * 2);

  const isGlossy = ed.format === 'magazine';
  const coverEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.spineColor),
    roughness: 0.65,
    metalness: 0.04,
  });
  const frontMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: frontTex,
    bumpMap: bumpTex,
    bumpScale: isGlossy ? 0.002 : 0.006,
    roughness: isGlossy ? 0.18 : 0.6,
    metalness: 0.04,
    clearcoat: isGlossy ? 0.8 : 0.1,
    clearcoatRoughness: 0.16,
  });
  const backMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: backTex,
    bumpMap: bumpTex,
    bumpScale: 0.004,
    roughness: isGlossy ? 0.22 : 0.65,
    metalness: 0.03,
    clearcoat: isGlossy ? 0.6 : 0.08,
  });
  const spineMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: spineTex,
    roughness: 0.55,
    metalness: 0.04,
  });
  const endpaperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.pageColor),
    roughness: 0.9,
  });
  const pageEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: edgeTex,
    roughness: 0.92,
  });
  const spreadMatA = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: spreadTexA,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const spreadMatB = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: spreadTexB,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  disposables.push(
    coverEdgeMat,
    frontMat,
    backMat,
    spineMat,
    endpaperMat,
    pageEdgeMat,
    spreadMatA,
    spreadMatB
  );

  const coverGeo = new THREE.BoxGeometry(dims.width, dims.height, coverT);
  const spineGeo = new THREE.CylinderGeometry(
    halfD,
    halfD,
    dims.height,
    14,
    1,
    false,
    Math.PI,
    Math.PI
  );
  const pageBlockGeo = new THREE.BoxGeometry(innerW, innerH, innerD);
  disposables.push(coverGeo, spineGeo, pageBlockGeo);

  const backBoard = new THREE.Mesh(coverGeo, [
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    endpaperMat,
    backMat,
  ]);
  backBoard.position.set(0, 0, -halfD + coverT * 0.5);
  root.add(backBoard);

  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spineMesh.position.set(-halfW, 0, 0);
  root.add(spineMesh);

  const pageBlock = new THREE.Mesh(pageBlockGeo, [
    pageEdgeMat,
    endpaperMat,
    pageEdgeMat,
    pageEdgeMat,
    spreadMatA,
    endpaperMat,
  ]);
  pageBlock.position.set(-dims.overhang * 0.5, 0, 0);
  root.add(pageBlock);

  const frontHinge = new THREE.Group();
  frontHinge.position.set(-halfW, 0, halfD - coverT * 0.5);
  const frontBoard = new THREE.Mesh(coverGeo, [
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    frontMat,
    endpaperMat,
  ]);
  frontBoard.position.set(halfW, 0, 0);
  frontHinge.add(frontBoard);
  root.add(frontHinge);

  const turningPages = [];
  const pageGeo = new THREE.PlaneGeometry(innerW * 0.985, innerH * 0.99, 8, 1);
  const posAttr = pageGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const u = (px + (innerW * 0.985) / 2) / (innerW * 0.985);
    posAttr.setZ(i, Math.sin(u * Math.PI) * 0.036);
  }
  pageGeo.computeVertexNormals();
  disposables.push(pageGeo);

  for (let p = 0; p < 3; p++) {
    const pivot = new THREE.Group();
    pivot.position.set(-halfW + 0.015, 0, halfD - coverT - 0.006 - p * 0.004);
    const sheet = new THREE.Mesh(pageGeo, p % 2 === 0 ? spreadMatB : spreadMatA);
    sheet.position.set((innerW * 0.985) / 2, 0, 0);
    pivot.add(sheet);
    root.add(pivot);
    turningPages.push(pivot);
  }

  return {
    root,
    frontHinge,
    turningPages,
    disposables,
    curPos: new THREE.Vector3(0, 0, 0),
    curRot: new THREE.Euler(0, 0, 0),
    curScale: 0.85,
    curOpen: 0,
  };
}

export function mountScrollStoryStage3D(container, storyState) {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 320);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: isSoftwareGl,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.shadowMap.enabled = false;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const curBgColor = new THREE.Color('#F6F4EF');
  const targetBgColor = new THREE.Color('#F6F4EF');
  scene.background = curBgColor;
  scene.fog = new THREE.Fog('#F6F4EF', 18, 42);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
  camera.position.set(0, 0.4, 9.6);
  camera.lookAt(0, 0, 0);

  const hemiLight = new THREE.HemisphereLight('#F6F8FF', '#DCD6CC', 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFF9F2', 2.25);
  keyLight.position.set(5.5, 7.2, 6.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#DCE8FF', 1.3);
  rimLight.position.set(-6.0, 3.8, -5.0);
  scene.add(rimLight);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(14, 14);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -2.75;
  scene.add(shadowPlane);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const bumpTex = createPaperBumpTexture('matte');
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  let disposed = false;
  let frameId = 0;
  let renderBusy = false;
  let lastMs = performance.now();
  let elapsedTime = 0;
  let initializedTransforms = false;

  const pointer = new THREE.Vector2(0, 0);
  const smoothPointer = new THREE.Vector2(0, 0);

  const onPointerMove = (e) => {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    pointer.x = (e.clientX / w) * 2 - 1;
    pointer.y = -((e.clientY / h) * 2 - 1);
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const BOOK_COUNT = 9;
  const rigs = [];
  for (let i = 0; i < BOOK_COUNT; i++) {
    const rig = createStoryBookRig(i, bumpTex, maxAniso, () => requestRender());
    worldGroup.add(rig.root);
    rigs.push(rig);
  }

  const curGroupPos = new THREE.Vector3(0, 0, 0);
  const curGroupRot = new THREE.Euler(0, 0, 0);
  let curGroupScale = 1;
  let prevModeKey = '';

  function afterDraw(cb) {
    const gl = renderer.getContext();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 65);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function stepAndRender() {
    const now = performance.now();
    const dt = Math.min(0.08, (now - lastMs) / 1000);
    lastMs = now;
    elapsedTime += dt;

    const st = storyState;
    const aspect = camera.aspect || 1.6;
    const isNarrow = aspect < 1.05;

    const pAlpha = 1 - Math.exp(-4.2 * dt);
    smoothPointer.x += (pointer.x - smoothPointer.x) * pAlpha;
    smoothPointer.y += (pointer.y - smoothPointer.y) * pAlpha;

    targetBgColor.set(st.bgHex || '#F6F4EF');
    const bgAlpha = 1 - Math.exp(-9.5 * dt);
    curBgColor.lerp(targetBgColor, bgAlpha);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(curBgColor);
    }
    const lum = curBgColor.r * 0.299 + curBgColor.g * 0.587 + curBgColor.b * 0.114;
    shadowMat.opacity = lum < 0.35 ? 0.06 : 0.22;

    const gAlpha = initializedTransforms ? 1 - Math.exp(-5.2 * dt) : 1;
    const responsiveOffsetX = isNarrow ? 0 : st.stageOffsetX;
    const responsiveOffsetY = isNarrow
      ? st.stageOffsetX !== 0
        ? 0.92
        : st.stageOffsetY
      : st.stageOffsetY;
    const responsiveScale = isNarrow ? st.stageScale * 0.66 : st.stageScale;

    curGroupPos.x += (responsiveOffsetX - curGroupPos.x) * gAlpha;
    curGroupPos.y += (responsiveOffsetY - curGroupPos.y) * gAlpha;
    curGroupRot.x += shortestAngleDelta(curGroupRot.x, st.groupRotX + smoothPointer.y * 0.06) * gAlpha;
    curGroupRot.y += shortestAngleDelta(curGroupRot.y, st.groupRotY + smoothPointer.x * 0.11) * gAlpha;
    curGroupRot.z += shortestAngleDelta(curGroupRot.z, st.groupRotZ) * gAlpha;
    curGroupScale += (responsiveScale - curGroupScale) * gAlpha;

    worldGroup.position.copy(curGroupPos);
    worldGroup.rotation.copy(curGroupRot);
    worldGroup.scale.setScalar(curGroupScale);
    shadowPlane.position.x = curGroupPos.x;

    const tNorm = normalizeLoopTime(elapsedTime * 0.72 + st.progress * 8, 10);
    const maxOpenRad = (145 * Math.PI) / 180;
    const itemAlpha = initializedTransforms ? 1 - Math.exp(-5.2 * dt) : 1;

    const modeKey = st.isometricWall ? 'isometricWall' : `${st.preset}:${st.soloFocus ? '1' : '0'}`;
    const sameMode = initializedTransforms && modeKey === prevModeKey;
    prevModeKey = modeKey;

    for (let i = 0; i < BOOK_COUNT; i++) {
      const rig = rigs[i];
      let tx = 0;
      let ty = 0;
      let tz = 0;
      let trx = 0;
      let try_ = 0;
      let trz = 0;
      let tscale = 0.82;
      let topen = 0;
      let pagePhase = tNorm;

      if (st.isometricWall) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const colCenter = col - 1;
        const rowCenter = row - 1;
        const dir = col === 1 ? -1 : 1;
        const rawPhase =
          (((st.wallScrollShift * 0.52 * dir + (rowCenter + 1.5) / 3) % 1) + 1) % 1;
        const scrollDrift = (rawPhase - 0.5) * 6.75;
        const wallEdgeFade = edgeTaper(rawPhase, 0.09);
        tx = colCenter * 1.66;
        ty = scrollDrift;
        tz = Math.sin(elapsedTime * 0.9 + col + row) * 0.14;
        trx = -0.26;
        try_ = 0.34;
        trz = -0.34;
        tscale = Math.max(0.001, 0.66 * wallEdgeFade);
        topen = 0;
      } else if (st.soloFocus && i > 0) {
        tx = 0;
        ty = 0;
        tz = -1.2;
        trx = 0;
        try_ = 0;
        trz = 0;
        tscale = 0.001;
        topen = 0;
        pagePhase = tNorm;
      } else {
        const isDistorted =
          Math.abs(st.bend) > 0.01 || Math.abs(st.twist) > 0.01 || st.warp > 0.01;
        const compactSpacing =
          st.preset === 'stack'
            ? 0.68
            : st.preset === 'marquee' && isDistorted
              ? 1.18
              : st.preset === 'grid'
                ? 0.82
                : st.preset === 'field'
                  ? 0.72
                  : st.preset === 'carousel' || st.preset === 'roll' || st.preset === 'ring'
                    ? 0.74
                    : 0.86;
        const tr = computeItemTransform(
          st.preset,
          st.soloFocus ? 0 : i,
          st.soloFocus ? 1 : BOOK_COUNT,
          tNorm,
          {
            spacing: compactSpacing,
            scale: st.soloFocus ? 1.12 : 0.8,
            tiltDeg: st.preset === 'grid' ? 8 : 10,
            waveDepth: st.preset === 'stack' ? 0.65 : 0.82,
            baseOpenAngleDeg: st.openAngleDeg,
            breathingGaps: st.preset === 'stack' ? 8 : 14,
            steadyDrift: 'off',
            stagger: 22,
            direction: 'forward',
            easing: 'easeInOut',
            bend: st.bend,
            twist: st.twist,
            warp: st.warp,
          }
        );
        tx = tr.x;
        ty = tr.y;
        tz = tr.z;
        trx = tr.rotX;
        try_ = tr.rotY;
        trz = tr.rotZ;
        tscale = tr.scale;
        topen = tr.openAmount;
        pagePhase = tr.pageFlipPhase;
      }

      const jumpDist = Math.hypot(
        tx - rig.curPos.x,
        ty - rig.curPos.y,
        tz - rig.curPos.z
      );
      const isWrapJump = sameMode && jumpDist > 2.4 && (tscale < 0.18 || rig.curScale < 0.18);

      if (isWrapJump) {
        rig.curPos.set(tx, ty, tz);
        rig.curRot.set(trx, try_, trz);
        rig.curScale = tscale;
        rig.curOpen = topen;
      } else {
        rig.curPos.x += (tx - rig.curPos.x) * itemAlpha;
        rig.curPos.y += (ty - rig.curPos.y) * itemAlpha;
        rig.curPos.z += (tz - rig.curPos.z) * itemAlpha;

        rig.curRot.x += shortestAngleDelta(rig.curRot.x, trx) * itemAlpha;
        rig.curRot.y += shortestAngleDelta(rig.curRot.y, try_) * itemAlpha;
        rig.curRot.z += shortestAngleDelta(rig.curRot.z, trz) * itemAlpha;

        rig.curScale += (tscale - rig.curScale) * itemAlpha;
        rig.curOpen += (topen - rig.curOpen) * itemAlpha;
      }

      rig.root.visible = rig.curScale > 0.025;
      rig.root.position.copy(rig.curPos);
      rig.root.rotation.copy(rig.curRot);
      rig.root.scale.setScalar(Math.max(0.001, rig.curScale));

      const coverOpenRad = rig.curOpen * maxOpenRad;
      rig.frontHinge.rotation.y = -coverOpenRad;

      for (let p = 0; p < rig.turningPages.length; p++) {
        const pageGroup = rig.turningPages[p];
        if (coverOpenRad < 0.03) {
          pageGroup.visible = false;
          pageGroup.rotation.y = 0;
        } else {
          pageGroup.visible = true;
          const ratio = (p + 1) / (rig.turningPages.length + 1);
          const flutter = Math.sin(pagePhase * Math.PI * 2 - p * 0.9) * 0.2 * rig.curOpen;
          pageGroup.rotation.y = -Math.max(
            0.02,
            Math.min(coverOpenRad - 0.04, coverOpenRad * ratio + flutter)
          );
        }
      }
    }

    initializedTransforms = true;
    renderer.render(scene, camera);
  }

  function requestRender() {
    if (disposed) return;
    if (renderBusy) return;
    renderBusy = true;
    frameId = requestAnimationFrame(() => {
      if (disposed) return;
      stepAndRender();
      const done = () => {
        renderBusy = false;
        if (disposed) return;
        requestRender();
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  stepAndRender();
  requestRender();

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const w = Math.max(200, Math.floor(entry.contentRect.width));
      const h = Math.max(200, Math.floor(entry.contentRect.height));
      if (w === renderer.domElement.width && h === renderer.domElement.height) continue;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    }
  });
  resizeObserver.observe(container);

  return {
    destroy() {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      for (const rig of rigs) {
        for (const d of rig.disposables) d.dispose();
      }
      bumpTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
