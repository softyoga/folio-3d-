import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CURATED_EDITIONS } from './editions.js';
import {
  computeBookDimensions,
  computeItemTransform,
  evaluateCameraRoute,
  getCameraPose,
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

function getBackgroundHex(theme, customHex) {
  switch (theme) {
    case 'white':
      return '#FFFFFF';
    case 'obsidian':
      return '#0B0B0D';
    case 'graphite':
      return '#1A1A1E';
    case 'warm-stone':
      return '#EAE6DF';
    case 'custom':
      return customHex || '#F6F4EF';
    case 'alabaster':
    default:
      return '#F6F4EF';
  }
}

function getFinishMaterialParams(finish) {
  switch (finish) {
    case 'glossy':
      return { roughness: 0.16, metalness: 0.04, clearcoat: 0.85, clearcoatRoughness: 0.12, bumpScale: 0.002 };
    case 'linen':
      return { roughness: 0.88, metalness: 0.0, clearcoat: 0.0, clearcoatRoughness: 0.5, bumpScale: 0.014 };
    case 'foil':
      return { roughness: 0.24, metalness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.2, bumpScale: 0.005 };
    case 'matte':
    default:
      return { roughness: 0.68, metalness: 0.02, clearcoat: 0.06, clearcoatRoughness: 0.4, bumpScale: 0.006 };
  }
}

function buildEditionSpecForSlot(config, slotIndex, mediaLibrary) {
  const activeEdition =
    CURATED_EDITIONS.find((e) => e.id === config.activeEditionId) ?? CURATED_EDITIONS[0];

  if (config.ensembleMode === 'solo' || slotIndex === 0) {
    return {
      editionId: activeEdition.id,
      schemeTopic: activeEdition.schemeTopic || 'agronomy',
      title: config.title,
      subtitle: config.subtitle,
      issue: config.issue,
      spineText: config.spineText,
      imageUrl: config.customCoverDataUrl || activeEdition.imageUrl,
      spreadImageUrl:
        config.customSpreadDataUrl || activeEdition.spreadImageUrl || activeEdition.imageUrl,
      coverColor: config.coverColor,
      spineColor: config.spineColor,
      pageColor: config.pageColor,
      textColor: config.textColor,
      accentColor: config.accentColor,
      layoutStyle: config.layoutStyle,
      isMagazine: config.format === 'magazine' || config.format === 'spread',
      mediaFit: config.mediaFit,
    };
  }

  const activeAssets =
    config.selectedMediaIds.length > 0
      ? config.selectedMediaIds
          .map((id) => mediaLibrary.find((m) => m.id === id))
          .filter(Boolean)
      : [];

  if (activeAssets.length > 0) {
    const asset = activeAssets[slotIndex % activeAssets.length];
    const matchingEdition = CURATED_EDITIONS.find((e) => e.id === asset.editionId);
    if (matchingEdition) {
      return {
        editionId: matchingEdition.id,
        schemeTopic: matchingEdition.schemeTopic || 'agronomy',
        title: matchingEdition.title,
        subtitle: matchingEdition.subtitle,
        issue: matchingEdition.issue,
        spineText: matchingEdition.spineText,
        imageUrl: asset.url,
        spreadImageUrl: matchingEdition.spreadImageUrl || asset.url,
        coverColor: matchingEdition.coverColor,
        spineColor: matchingEdition.spineColor,
        pageColor: config.pageColor,
        textColor: matchingEdition.textColor,
        accentColor: matchingEdition.accentColor,
        layoutStyle: config.layoutStyle,
        isMagazine: config.format === 'magazine' || config.format === 'spread',
        mediaFit: config.mediaFit,
      };
    }
    return {
      editionId: activeEdition.id,
      schemeTopic: activeEdition.schemeTopic || 'agronomy',
      title: asset.name,
      subtitle: config.subtitle,
      issue: config.issue,
      spineText: asset.name,
      imageUrl: asset.url,
      spreadImageUrl: asset.url,
      coverColor: config.coverColor,
      spineColor: config.spineColor,
      pageColor: config.pageColor,
      textColor: config.textColor,
      accentColor: config.accentColor,
      layoutStyle: config.layoutStyle,
      isMagazine: config.format === 'magazine' || config.format === 'spread',
      mediaFit: config.mediaFit,
    };
  }

  const pool = [
    activeEdition,
    ...CURATED_EDITIONS.filter((e) => e.id !== activeEdition.id),
  ];
  const ed = pool[slotIndex % pool.length];
  return {
    editionId: ed.id,
    schemeTopic: ed.schemeTopic || 'agronomy',
    title: ed.title,
    subtitle: ed.subtitle,
    issue: ed.issue,
    spineText: ed.spineText,
    imageUrl: ed.imageUrl,
    spreadImageUrl: ed.spreadImageUrl || ed.imageUrl,
    coverColor: ed.coverColor,
    spineColor: ed.spineColor,
    pageColor: config.pageColor,
    textColor: ed.textColor,
    accentColor: ed.accentColor,
    layoutStyle: config.layoutStyle,
    isMagazine: config.format === 'magazine' || config.format === 'spread',
    mediaFit: config.mediaFit,
  };
}

function updatePageCurlGeometry(geo, width, height, curlHeight, cornerSkew = 0) {
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const u = Math.max(0, Math.min(1, (px + width / 2) / Math.max(0.001, width)));
    const vNorm = py / Math.max(0.001, height / 2); // -1..1
    const baseArch = Math.sin(u * Math.PI) * curlHeight;
    const cornerLift = u * vNorm * cornerSkew;
    posAttr.setZ(i, baseArch + cornerLift);
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
}

function createProceduralBookRig(config, spec, bumpTex, maxAnisotropy, onImageReady) {
  const disposables = [];
  const aspectOverride =
    config.cardAspect === '1:1'
      ? 1.0
      : config.cardAspect === '3:4'
        ? 0.75
        : config.cardAspect === '4:5'
          ? 0.8
          : config.aspectScale;

  const dims = computeBookDimensions(config.format, config.thickness, aspectOverride);
  const finishParams = getFinishMaterialParams(config.paperFinish);

  const frontCanvas = document.createElement('canvas');
  const spineCanvas = document.createElement('canvas');
  const backCanvas = document.createElement('canvas');
  const pageCanvases = Array.from({ length: 6 }, () => document.createElement('canvas'));
  const pageTextures = [];

  const redrawAllPages = (loadedSpreadImg) => {
    for (let idx = 0; idx < 6; idx++) {
      drawSpreadPageCanvas(pageCanvases[idx], spec, loadedSpreadImg, idx);
      if (pageTextures[idx]) pageTextures[idx].needsUpdate = true;
    }
  };

  const coverImg = loadImageCached(spec.imageUrl, () => {
    drawFrontCoverCanvas(frontCanvas, spec, loadImageCached(spec.imageUrl));
    frontTex.needsUpdate = true;
    onImageReady();
  });
  const spreadImg = loadImageCached(spec.spreadImageUrl, () => {
    redrawAllPages(loadImageCached(spec.spreadImageUrl));
    onImageReady();
  });

  drawFrontCoverCanvas(frontCanvas, spec, coverImg);
  drawSpineCanvas(spineCanvas, spec);
  drawBackCoverCanvas(backCanvas, spec);
  redrawAllPages(spreadImg);

  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.minFilter = THREE.LinearMipmapLinearFilter;
  frontTex.magFilter = THREE.LinearFilter;
  frontTex.anisotropy = maxAnisotropy;

  const spineTex = new THREE.CanvasTexture(spineCanvas);
  spineTex.colorSpace = THREE.SRGBColorSpace;
  spineTex.minFilter = THREE.LinearMipmapLinearFilter;
  spineTex.magFilter = THREE.LinearFilter;
  spineTex.anisotropy = maxAnisotropy;

  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.minFilter = THREE.LinearMipmapLinearFilter;
  backTex.magFilter = THREE.LinearFilter;
  backTex.anisotropy = maxAnisotropy;

  const pageMats = [];
  for (let idx = 0; idx < 6; idx++) {
    const tex = new THREE.CanvasTexture(pageCanvases[idx]);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAnisotropy;
    pageTextures.push(tex);
    disposables.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd4d2ca,
      map: tex,
      roughness: 0.99,
      metalness: 0.0,
      envMapIntensity: 0.04,
      side: THREE.FrontSide,
    });
    pageMats.push(mat);
    disposables.push(mat);
  }

  const edgeTex = createPageEdgeTexture(spec.pageColor);
  edgeTex.anisotropy = maxAnisotropy;

  disposables.push(frontTex, spineTex, backTex, edgeTex);

  const root = new THREE.Group();
  root.userData.editionId = spec.editionId;
  const bookPivot = new THREE.Group();
  root.add(bookPivot);

  const halfW = dims.width / 2;
  const halfD = dims.depth / 2;
  const coverT = dims.coverThickness;
  const innerW = Math.max(0.2, dims.width - dims.overhang);
  const innerH = Math.max(0.2, dims.height - dims.overhang * 2);
  const innerD = Math.max(0.02, dims.depth - coverT * 2);

  const coverEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.spineColor),
    roughness: Math.min(0.95, finishParams.roughness + 0.12),
    metalness: finishParams.metalness * 0.5,
  });

  const frontFaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: frontTex,
    bumpMap: bumpTex,
    bumpScale: finishParams.bumpScale,
    roughness: finishParams.roughness,
    metalness: finishParams.metalness,
    clearcoat: finishParams.clearcoat,
    clearcoatRoughness: finishParams.clearcoatRoughness,
  });

  const backFaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: backTex,
    bumpMap: bumpTex,
    bumpScale: finishParams.bumpScale,
    roughness: finishParams.roughness,
    metalness: finishParams.metalness,
    clearcoat: finishParams.clearcoat * 0.8,
    clearcoatRoughness: finishParams.clearcoatRoughness,
  });

  const spineMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: spineTex,
    bumpMap: bumpTex,
    bumpScale: finishParams.bumpScale,
    roughness: Math.max(0.2, finishParams.roughness + 0.08),
    metalness: finishParams.metalness,
    clearcoat: finishParams.clearcoat * 0.6,
  });

  const endpaperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.pageColor),
    roughness: 0.9,
    metalness: 0.0,
  });

  const pageEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: edgeTex,
    roughness: 0.92,
    metalness: 0.0,
  });

  disposables.push(
    coverEdgeMat,
    frontFaceMat,
    backFaceMat,
    spineMat,
    endpaperMat,
    pageEdgeMat
  );

  const coverGeo = new THREE.BoxGeometry(dims.width, dims.height, coverT);
  disposables.push(coverGeo);

  const backBoard = new THREE.Mesh(coverGeo, [
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    endpaperMat,
    backFaceMat,
  ]);
  backBoard.position.set(0, 0, -halfD + coverT * 0.5);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  bookPivot.add(backBoard);

  const spineGeo = new THREE.CylinderGeometry(
    halfD,
    halfD,
    dims.height,
    18,
    1,
    false,
    Math.PI,
    Math.PI
  );
  disposables.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spineMesh.position.set(-halfW, 0, 0);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  bookPivot.add(spineMesh);

  // Page block front face (+Z) carries final page 5 beneath sheets 0 & 1
  const pageBlockGeo = new THREE.BoxGeometry(innerW, innerH, innerD);
  disposables.push(pageBlockGeo);
  const pageBlock = new THREE.Mesh(pageBlockGeo, [
    pageEdgeMat,
    endpaperMat,
    pageEdgeMat,
    pageEdgeMat,
    pageMats[5],
    endpaperMat,
  ]);
  pageBlock.position.set(-dims.overhang * 0.5, 0, 0);
  pageBlock.castShadow = true;
  pageBlock.receiveShadow = true;
  bookPivot.add(pageBlock);

  const frontHinge = new THREE.Group();
  frontHinge.position.set(-halfW, 0, halfD - coverT * 0.5);

  // Front cover inner face (-Z index 5) carries inside front cover (Page 0 passport)
  const frontBoard = new THREE.Mesh(coverGeo, [
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    frontFaceMat,
    pageMats[0],
  ]);
  frontBoard.position.set(halfW, 0, 0);
  frontBoard.castShadow = true;
  frontBoard.receiveShadow = true;
  frontBoard.userData.isCover = true;
  frontHinge.add(frontBoard);

  if (config.format === 'hardcover' || config.format === 'monograph') {
    const bandGeo = new THREE.BoxGeometry(0.05, 0.025, innerD * 0.94);
    const bandMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentColor),
      roughness: 0.55,
      metalness: 0.1,
    });
    disposables.push(bandGeo, bandMat);
    const topBand = new THREE.Mesh(bandGeo, bandMat);
    topBand.position.set(-halfW + 0.03, innerH / 2 + 0.008, 0);
    const botBand = new THREE.Mesh(bandGeo, bandMat);
    botBand.position.set(-halfW + 0.03, -innerH / 2 - 0.008, 0);
    bookPivot.add(topBand, botBand);
  }

  bookPivot.add(frontHinge);

  // 2 interactive double-sided turning sheets -> 3 full readable spreads (0-1, 2-3, 4-5)
  const sheetW = innerW * 0.985;
  const sheetH = innerH * 0.99;
  const turningPages = [];
  const sheetConfigs = [
    { frontIdx: 1, backIdx: 2, zOffset: halfD - coverT + 0.012 },
    { frontIdx: 3, backIdx: 4, zOffset: halfD - coverT + 0.005 },
  ];

  for (let p = 0; p < sheetConfigs.length; p++) {
    const sc = sheetConfigs[p];
    const sheetGeo = new THREE.PlaneGeometry(sheetW, sheetH, 16, 6);
    updatePageCurlGeometry(sheetGeo, sheetW, sheetH, 0.028, 0);
    disposables.push(sheetGeo);

    const pivot = new THREE.Group();
    pivot.position.set(-halfW + 0.016, 0, sc.zOffset);

    const frontMesh = new THREE.Mesh(sheetGeo, pageMats[sc.frontIdx]);
    frontMesh.position.set(sheetW / 2, 0, 0.003);
    frontMesh.userData.pageSide = 'right';

    const backMesh = new THREE.Mesh(sheetGeo, pageMats[sc.backIdx]);
    backMesh.position.set(sheetW / 2, 0, -0.003);
    backMesh.rotation.y = Math.PI;
    backMesh.userData.pageSide = 'left';

    pivot.add(frontMesh, backMesh);
    bookPivot.add(pivot);
    turningPages.push({
      pivot,
      geo: sheetGeo,
      sheetW,
      sheetH,
      curFlip: 0,
      lastCurl: -1,
    });
  }

  if (config.ribbonBookmark) {
    const ribbonShape = new THREE.Shape();
    ribbonShape.moveTo(-0.045, 0);
    ribbonShape.lineTo(0.045, 0);
    ribbonShape.lineTo(0.045, -0.34);
    ribbonShape.lineTo(0, -0.27);
    ribbonShape.lineTo(-0.045, -0.34);
    ribbonShape.closePath();

    const ribbonGeo = new THREE.ShapeGeometry(ribbonShape);
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.accentColor),
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.35,
      side: THREE.DoubleSide,
    });
    disposables.push(ribbonGeo, ribbonMat);
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.position.set(halfW * 0.25, -dims.height / 2 + 0.04, 0.004);
    ribbon.rotation.z = 0.09;
    bookPivot.add(ribbon);
  }

  return {
    root,
    bookPivot,
    halfW,
    frontHinge,
    turningPages,
    disposables,
    curPos: new THREE.Vector3(),
    curRot: new THREE.Euler(),
    curScale: 1,
    curOpen: 0,
    initialized: false,
  };
}

function disposeBookRig(rig) {
  for (const d of rig.disposables) {
    d.dispose();
  }
}

function applyLightingMood(mood, keyLight, rimLight, hemiLight, renderer) {
  switch (mood) {
    case 'dramatic':
      keyLight.intensity = 2.8;
      keyLight.color.set('#FFF2E2');
      keyLight.position.set(6.5, 5.5, 5.0);
      rimLight.intensity = 1.85;
      rimLight.color.set('#D8E6FF');
      hemiLight.intensity = 0.45;
      renderer.toneMappingExposure = 1.05;
      break;
    case 'daylight':
      keyLight.intensity = 1.8;
      keyLight.color.set('#FFFFFF');
      keyLight.position.set(3.5, 7.5, 6.5);
      rimLight.intensity = 0.8;
      rimLight.color.set('#F4F7FF');
      hemiLight.intensity = 1.1;
      renderer.toneMappingExposure = 1.15;
      break;
    case 'rim':
      keyLight.intensity = 1.45;
      keyLight.color.set('#FFF7ED');
      keyLight.position.set(-5.0, 4.5, 4.5);
      rimLight.intensity = 2.6;
      rimLight.color.set('#E2ECFF');
      hemiLight.intensity = 0.65;
      renderer.toneMappingExposure = 1.1;
      break;
    case 'studio':
    default:
      keyLight.intensity = 2.2;
      keyLight.color.set('#FFF9F0');
      keyLight.position.set(5.2, 6.8, 6.4);
      rimLight.intensity = 1.2;
      rimLight.color.set('#DCE8FF');
      hemiLight.intensity = 0.85;
      renderer.toneMappingExposure = 1.12;
      break;
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountBookStage3D(
  hostContainer,
  {
    config,
    mediaLibrary = [],
    isPlaying = true,
    interactive = true,
    testId = 'studio-3d-stage',
    onBookInteract,
  }
) {
  let currentConfig = config;
  let currentMedia = mediaLibrary;
  let currentPlaying = isPlaying;
  let currentTime = 0;

  hostContainer.innerHTML = `
    <div class="relative w-full h-full overflow-hidden select-none" data-testid="${testId}" data-preset="${escapeHtml(config.preset)}" data-format="${escapeHtml(config.format)}" data-playing="${isPlaying ? 'true' : 'false'}">
      <div class="w-full h-full cursor-grab active:cursor-grabbing js-canvas-mount" style="border-radius: ${config.cornerRadius}px; overflow: hidden;"></div>
      <div class="js-overlay-root pointer-events-none absolute inset-0 flex justify-center px-6 text-center items-end pb-8 hidden"></div>
      <div class="js-context-lost absolute inset-0 flex items-center justify-center text-sm font-medium hidden" style="background-color:#F6F4EF;color:#181C17;">Восстановление 3D-сцены…</div>
    </div>
  `;

  const rootEl = hostContainer.firstElementChild;
  const container = rootEl.querySelector('.js-canvas-mount');
  const overlayEl = rootEl.querySelector('.js-overlay-root');
  const contextLostEl = rootEl.querySelector('.js-context-lost');

  function updateOverlayDom() {
    const cfg = currentConfig;
    rootEl.dataset.preset = cfg.preset;
    rootEl.dataset.format = cfg.format;
    rootEl.dataset.playing = currentPlaying ? 'true' : 'false';
    container.style.borderRadius = `${cfg.cornerRadius}px`;

    if (!cfg.overlayEnabled || (!cfg.overlayText && !cfg.overlaySubtext)) {
      overlayEl.classList.add('hidden');
      overlayEl.innerHTML = '';
      return;
    }

    const overlayFontClass =
      cfg.overlayFont === 'editorial'
        ? 'font-editorial font-semibold'
        : cfg.overlayFont === 'mono'
          ? 'font-mono-tabular uppercase tracking-wider'
          : 'font-display font-bold tracking-[-0.03em]';

    const overlayAlignClass =
      cfg.overlayPosition === 'top'
        ? 'items-start pt-8'
        : cfg.overlayPosition === 'bottom'
          ? 'items-end pb-8'
          : 'items-center';

    overlayEl.className = `js-overlay-root pointer-events-none absolute inset-0 flex justify-center px-6 text-center ${overlayAlignClass}`;
    overlayEl.innerHTML = `
      <div style="color: ${escapeHtml(cfg.overlayColor)}">
        ${
          cfg.overlayText
            ? `<div class="${overlayFontClass}" style="font-size: ${cfg.overlaySize}px; line-height: 0.98; text-shadow: 0 2px 18px rgba(0,0,0,0.22);">${escapeHtml(cfg.overlayText)}</div>`
            : ''
        }
        ${
          cfg.overlaySubtext
            ? `<div class="mt-2 text-[14px] font-medium opacity-85" style="text-shadow: 0 1px 10px rgba(0,0,0,0.25);">${escapeHtml(cfg.overlaySubtext)}</div>`
            : ''
        }
      </div>
    `;
  }

  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 280);
  const height = Math.max(container.clientHeight, 240);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: isSoftwareGl,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.5));
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const handleContextLost = (e) => {
    e.preventDefault();
    contextLostEl.classList.remove('hidden');
  };
  const handleContextRestored = () => {
    contextLostEl.classList.add('hidden');
    requestRender();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  const scene = new THREE.Scene();
  const initialBg = getBackgroundHex(currentConfig.backgroundTheme, currentConfig.customBgColor);
  scene.background = new THREE.Color(initialBg);
  scene.fog = new THREE.Fog(initialBg, 16, 38);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(currentConfig.fov, width / height, 0.1, 100);
  const getAspectComp = () => {
    const aspect = camera.aspect || 1;
    return aspect < 1 ? 1 / Math.max(0.64, Math.pow(aspect, 0.62)) : 1;
  };

  const initPose = getCameraPose(
    currentConfig.cameraPreset,
    currentConfig.cameraZoom / getAspectComp()
  );
  camera.position.set(...initPose.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = interactive;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.6;
  controls.maxDistance = 18;
  controls.target.set(...initPose.target);
  controls.update();

  const hemiLight = new THREE.HemisphereLight('#F3F6FF', '#D6CFC5', 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFF9F0', 2.2);
  keyLight.position.set(5.2, 6.8, 6.4);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#DCE8FF', 1.2);
  rimLight.position.set(-5.8, 3.6, -5.2);
  scene.add(rimLight);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -2.15;
  scene.add(shadowPlane);

  const booksGroup = new THREE.Group();
  scene.add(booksGroup);

  let bumpTex = createPaperBumpTexture(currentConfig.paperFinish);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  let frameId = 0;
  let disposed = false;
  let renderBusy = false;
  let renderDirty = false;
  let lastFrameMs = performance.now();
  let prevPresetId = currentConfig.preset;
  let rigsSettling = false;
  let rigs = [];
  let cameraGoalPos = null;
  let cameraGoalTarget = null;

  const pointerOffset = new THREE.Vector2(0, 0);
  const smoothPointer = new THREE.Vector2(0, 0);
  const _routePos = new THREE.Vector3();
  const _routeTarget = new THREE.Vector3();

  function afterDraw(cb) {
    const gl = renderer.getContext();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function rebuildBooks() {
    const cfg = currentConfig;
    const prevStates = rigs.map((r) => ({
      pos: r.curPos.clone(),
      rot: r.curRot.clone(),
      scale: r.curScale,
      open: r.curOpen,
      initialized: r.initialized,
    }));
    for (const rig of rigs) {
      booksGroup.remove(rig.root);
      disposeBookRig(rig);
    }
    rigs = [];

    bumpTex.dispose();
    bumpTex = createPaperBumpTexture(cfg.paperFinish);

    const count = cfg.ensembleMode === 'solo' ? 1 : Math.max(1, Math.min(12, cfg.itemCount));
    for (let i = 0; i < count; i++) {
      const spec = buildEditionSpecForSlot(cfg, i, currentMedia);
      const rig = createProceduralBookRig(cfg, spec, bumpTex, maxAniso, () => requestRender());
      const prev = prevStates[i];
      if (prev && prev.initialized) {
        rig.curPos.copy(prev.pos);
        rig.curRot.copy(prev.rot);
        rig.curScale = prev.scale;
        rig.curOpen = prev.open;
        rig.initialized = true;
      }
      booksGroup.add(rig.root);
      rigs.push(rig);
    }
    applyChoreographyAtCurrentTime(0.016, false);
    requestRender();
  }

  function updateStageAppearance() {
    const cfg = currentConfig;
    const bgHex = getBackgroundHex(cfg.backgroundTheme, cfg.customBgColor);
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 16, 38);
    shadowMat.opacity =
      cfg.backgroundTheme === 'obsidian' || cfg.backgroundTheme === 'graphite' ? 0.08 : 0.34;
    camera.fov = cfg.fov;
    camera.updateProjectionMatrix();
    applyLightingMood(cfg.lightingMood, keyLight, rimLight, hemiLight, renderer);
    requestRender();
  }

  controls.addEventListener('start', () => {
    cameraGoalPos = null;
    cameraGoalTarget = null;
  });
  controls.addEventListener('change', () => {
    if (!currentPlaying) requestRender();
  });

  let pointerDownXY = null;
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const onPointerMove = (e) => {
    if (!interactive) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerOffset.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerOffset.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };
  const onPointerDown = (e) => {
    pointerDownXY = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    if (!interactive || !onBookInteract || !pointerDownXY) return;
    const moved = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
    pointerDownXY = null;
    if (moved > 7) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(booksGroup.children, true);
    if (hits.length === 0) return;
    let obj = hits[0].object;
    let pageSide = obj.userData?.pageSide || null;
    while (obj && obj !== booksGroup && !obj.userData?.editionId) {
      if (!pageSide && obj.userData?.pageSide) pageSide = obj.userData.pageSide;
      obj = obj.parent;
    }
    const clickedEditionId = obj?.userData?.editionId || null;
    onBookInteract({ editionId: clickedEditionId, pageSide });
  };
  container.addEventListener('pointermove', onPointerMove, { passive: true });
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  function applyChoreographyAtCurrentTime(dt = 0.016, allowSmooth = true) {
    const cfg = currentConfig;
    const n = rigs.length;
    const tNorm = normalizeLoopTime(currentTime, cfg.loopDuration);
    const maxOpenRad = (158 * Math.PI) / 180;
    const samePreset = cfg.preset === prevPresetId;
    prevPresetId = cfg.preset;

    // Dramatic silky spring speed for book cover & page turns
    const alpha = allowSmooth ? 1 - Math.exp(-7.8 * Math.min(dt, 0.08)) : 1;
    const flipAlpha = allowSmooth ? 1 - Math.exp(-6.2 * Math.min(dt, 0.08)) : 1;
    const targetSpread = Math.max(0, Math.min(2, Math.round(cfg.spreadIndex ?? 0)));
    let anyMoving = false;

    for (let i = 0; i < n; i++) {
      const rig = rigs[i];
      const tr = computeItemTransform(cfg.preset, i, n, tNorm, {
        spacing: cfg.spacing,
        scale: cfg.scale,
        tiltDeg: cfg.tilt,
        waveDepth: cfg.waveDepth,
        baseOpenAngleDeg: cfg.openAngle,
        breathingGaps: cfg.breathingGaps,
        steadyDrift: cfg.steadyDrift,
        stagger: cfg.stagger,
        direction: cfg.direction,
        easing: cfg.easing,
        bend: cfg.bend,
        twist: cfg.twist,
        warp: cfg.warp,
      });
      const targetRotX = tr.rotX + smoothPointer.y * (cfg.openAngle > 20 ? 0.008 : 0.06);
      const targetRotY = tr.rotY + smoothPointer.x * (cfg.openAngle > 20 ? 0.015 : 0.1);
      const targetRotZ = tr.rotZ;

      const jumpDist = Math.hypot(
        tr.x - rig.curPos.x,
        tr.y - rig.curPos.y,
        tr.z - rig.curPos.z
      );
      const isWrapJump =
        samePreset && rig.initialized && jumpDist > 2.2 && (tr.scale < 0.18 || rig.curScale < 0.18);

      if (!rig.initialized || !allowSmooth || isWrapJump) {
        rig.curPos.set(tr.x, tr.y, tr.z);
        rig.curRot.set(targetRotX, targetRotY, targetRotZ);
        rig.curScale = tr.scale;
        // Start slightly closed on first frame of 'flip' preset so opening animation plays dramatically!
        rig.curOpen = !rig.initialized && cfg.preset === 'flip' && cfg.openAngle > 40 ? 0.04 : tr.openAmount;
        rig.initialized = true;
      } else {
        const dx = tr.x - rig.curPos.x;
        const dy = tr.y - rig.curPos.y;
        const dz = tr.z - rig.curPos.z;
        const drx = shortestAngleDelta(rig.curRot.x, targetRotX);
        const dry = shortestAngleDelta(rig.curRot.y, targetRotY);
        const drz = shortestAngleDelta(rig.curRot.z, targetRotZ);
        const ds = tr.scale - rig.curScale;
        const do_ = tr.openAmount - rig.curOpen;

        rig.curPos.x += dx * alpha;
        rig.curPos.y += dy * alpha;
        rig.curPos.z += dz * alpha;
        rig.curRot.x += drx * alpha;
        rig.curRot.y += dry * alpha;
        rig.curRot.z += drz * alpha;
        rig.curScale += ds * alpha;
        rig.curOpen += do_ * alpha;

        if (
          Math.abs(dx) +
            Math.abs(dy) +
            Math.abs(dz) +
            Math.abs(drx) +
            Math.abs(dry) +
            Math.abs(drz) +
            Math.abs(ds) +
            Math.abs(do_) >
          0.008
        ) {
          anyMoving = true;
        }
      }

      rig.root.visible = rig.curScale > 0.02;
      rig.root.position.copy(rig.curPos);
      rig.root.rotation.copy(rig.curRot);
      rig.root.scale.setScalar(Math.max(0.001, rig.curScale));

      const coverOpenRad = rig.curOpen * maxOpenRad;
      rig.frontHinge.rotation.y = -coverOpenRad;

      // Dynamic center-of-spread offset + anticipation lift arc when opening!
      const openLiftArc = Math.sin(Math.min(1, rig.curOpen) * Math.PI) * 0.18;
      const centerShiftX =
        cfg.ensembleMode === 'solo' || cfg.preset === 'flip'
          ? rig.curOpen * rig.halfW * 0.92
          : rig.curOpen * rig.halfW * 0.45;
      rig.bookPivot.position.set(centerShiftX, openLiftArc, rig.curOpen * 0.18);

      const pageCount = rig.turningPages.length;
      for (let p = 0; p < pageCount; p++) {
        const sheet = rig.turningPages[p];
        if (coverOpenRad < 0.04) {
          sheet.pivot.visible = false;
          sheet.pivot.rotation.y = 0;
          sheet.curFlip = 0;
        } else {
          sheet.pivot.visible = true;
          const wantsTurnedLeft = targetSpread >= p + 1 ? 1 : 0;
          const df = wantsTurnedLeft - sheet.curFlip;
          sheet.curFlip += df * flipAlpha;
          if (Math.abs(df) > 0.005) anyMoving = true;

          // Right-hand stack: smaller p (Sheet 0) MUST have larger angle (closer to +Z viewer) than Sheet 1!
          // Left-hand stack: larger p (Sheet 1, last flipped) MUST have smaller angle (closer to +Z viewer) than Sheet 0!
          const restRightAngle = 0.075 - p * 0.042;
          const restLeftAngle = Math.max(
            restRightAngle + 0.12,
            coverOpenRad - 0.035 - p * 0.055
          );
          const flutter =
            Math.abs(df) < 0.04
              ? Math.sin(tr.pageFlipPhase * Math.PI * 2 - p * 0.85) * 0.015 * rig.curOpen
              : 0;
          const curAngle = restRightAngle + (restLeftAngle - restRightAngle) * sheet.curFlip + flutter;
          sheet.pivot.rotation.y = -Math.max(0.015, Math.min(coverOpenRad - 0.02, curAngle));

          // Live paper curl deformation peaking mid-flight during flip OR opening!
          const flightBell = Math.sin(sheet.curFlip * Math.PI);
          const coverBell = Math.sin(Math.min(1, rig.curOpen) * Math.PI) * 0.35;
          const curlH = 0.022 + flightBell * 0.22 + coverBell * 0.1;
          const skew = flightBell * 0.085 * (wantsTurnedLeft ? 1 : -1);
          if (Math.abs(curlH - sheet.lastCurl) > 0.002) {
            updatePageCurlGeometry(sheet.geo, sheet.sheetW, sheet.sheetH, curlH, skew);
            sheet.lastCurl = curlH;
          }
        }
      }
    }
    rigsSettling = anyMoving;
  }

  function stepScene(dt) {
    const cfg = currentConfig;
    const clampedDt = Math.min(dt, 0.1);

    const pLerp = 1 - Math.exp(-5 * clampedDt);
    smoothPointer.x += (pointerOffset.x - smoothPointer.x) * pLerp;
    smoothPointer.y += (pointerOffset.y - smoothPointer.y) * pLerp;

    if (currentPlaying) {
      currentTime = (currentTime + clampedDt * cfg.speed) % cfg.loopDuration;
    }

    if (cfg.autoOrbit && currentPlaying) {
      booksGroup.rotation.y += clampedDt * 0.35 * cfg.speed;
    } else {
      booksGroup.rotation.y *= Math.exp(-6 * clampedDt);
    }

    const aspectComp = getAspectComp();
    const tNorm = normalizeLoopTime(currentTime, cfg.loopDuration);
    const routePose =
      cfg.cameraRoute && cfg.cameraRoute.length >= 2
        ? evaluateCameraRoute(cfg.cameraRoute, tNorm, cfg.cameraZoom / aspectComp)
        : null;

    if (routePose) {
      const rLerp = 1 - Math.exp(-6 * clampedDt);
      _routePos.set(...routePose.position);
      _routeTarget.set(...routePose.target);
      camera.position.lerp(_routePos, rLerp);
      controls.target.lerp(_routeTarget, rLerp);
    } else if (cameraGoalPos && cameraGoalTarget) {
      const camAlpha = 1 - Math.exp(-7 * clampedDt);
      camera.position.lerp(cameraGoalPos, camAlpha);
      controls.target.lerp(cameraGoalTarget, camAlpha);
      if (camera.position.distanceTo(cameraGoalPos) < 0.02) {
        camera.position.copy(cameraGoalPos);
        controls.target.copy(cameraGoalTarget);
        cameraGoalPos = null;
        cameraGoalTarget = null;
      }
    }

    controls.update();
    applyChoreographyAtCurrentTime(clampedDt, true);
  }

  function renderOnce() {
    const now = performance.now();
    const dt = (now - lastFrameMs) / 1000;
    lastFrameMs = now;
    stepScene(dt);
    renderer.render(scene, camera);
  }

  function requestRender() {
    if (disposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    frameId = requestAnimationFrame(() => {
      if (disposed) return;
      renderDirty = false;
      renderOnce();
      const done = () => {
        renderBusy = false;
        if (disposed) return;
        if (currentPlaying || cameraGoalPos !== null || rigsSettling || renderDirty) {
          requestRender();
        }
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  }

  rebuildBooks();
  updateStageAppearance();
  updateOverlayDom();
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  requestRender();

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const w = Math.max(120, Math.floor(entry.contentRect.width));
      const h = Math.max(120, Math.floor(entry.contentRect.height));
      if (w === renderer.domElement.width && h === renderer.domElement.height) continue;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (!currentConfig.cameraRoute || currentConfig.cameraRoute.length < 2) {
        const pose = getCameraPose(
          currentConfig.cameraPreset,
          currentConfig.cameraZoom / getAspectComp()
        );
        camera.position.set(...pose.position);
        controls.target.set(...pose.target);
        controls.update();
      }
      renderer.render(scene, camera);
      requestRender();
    }
  });
  resizeObserver.observe(container);

  const REBUILD_KEYS = [
    'activeEditionId',
    'ensembleMode',
    'format',
    'title',
    'subtitle',
    'issue',
    'spineText',
    'layoutStyle',
    'coverColor',
    'spineColor',
    'pageColor',
    'textColor',
    'accentColor',
    'customCoverDataUrl',
    'customSpreadDataUrl',
    'thickness',
    'aspectScale',
    'cardAspect',
    'mediaFit',
    'paperFinish',
    'ribbonBookmark',
    'itemCount',
    'selectedMediaIds',
  ];

  return {
    update(nextConfig, nextMediaLibrary, nextIsPlaying) {
      const prevConfig = currentConfig;
      const prevMedia = currentMedia;
      currentConfig = nextConfig;
      currentMedia = nextMediaLibrary;
      currentPlaying = nextIsPlaying;

      const needsRebuild =
        prevMedia !== nextMediaLibrary ||
        REBUILD_KEYS.some((k) => prevConfig[k] !== nextConfig[k]);

      const needsAppearance =
        prevConfig.backgroundTheme !== nextConfig.backgroundTheme ||
        prevConfig.customBgColor !== nextConfig.customBgColor ||
        prevConfig.lightingMood !== nextConfig.lightingMood ||
        prevConfig.fov !== nextConfig.fov;

      const needsCameraGoal =
        prevConfig.cameraPreset !== nextConfig.cameraPreset ||
        prevConfig.cameraZoom !== nextConfig.cameraZoom ||
        prevConfig.cameraRoute !== nextConfig.cameraRoute;

      if (needsRebuild) rebuildBooks();
      if (needsAppearance) updateStageAppearance();
      if (needsCameraGoal) {
        if (!nextConfig.cameraRoute || nextConfig.cameraRoute.length < 2) {
          const aspect = camera.aspect || 1;
          const aspectComp = aspect < 1 ? 1 / Math.max(0.64, Math.pow(aspect, 0.62)) : 1;
          const pose = getCameraPose(nextConfig.cameraPreset, nextConfig.cameraZoom / aspectComp);
          cameraGoalPos = new THREE.Vector3(...pose.position);
          cameraGoalTarget = new THREE.Vector3(...pose.target);
        }
      }

      updateOverlayDom();
      requestRender();
    },

    resetCamera() {
      const aspect = camera.aspect || 1;
      const aspectComp = aspect < 1 ? 1 / Math.max(0.64, Math.pow(aspect, 0.62)) : 1;
      const pose = getCameraPose(currentConfig.cameraPreset, currentConfig.cameraZoom / aspectComp);
      cameraGoalPos = new THREE.Vector3(...pose.position);
      cameraGoalTarget = new THREE.Vector3(...pose.target);
      requestRender();
    },

    resetTime() {
      currentTime = 0;
    },

    captureSnapshotPNG() {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },

    forceRender() {
      requestRender();
    },

    destroy() {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      for (const rig of rigs) {
        disposeBookRig(rig);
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
