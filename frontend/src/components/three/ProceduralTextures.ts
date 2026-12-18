import * as THREE from 'three';

/**
 * Generates deterministic procedural PBR texture sets (albedo + bump + roughness)
 * so anatomical and educational meshes have realistic organic microstructure
 * without external hotlinked image dependencies.
 */

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finishTexture(canvas: HTMLCanvasElement, isColor: boolean, repeat = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const cache = new Map<string, PBRTextureSet>();

export function getTissueTextures(
  kind: 'cortex' | 'lung' | 'muscle' | 'bone' | 'viral_membrane' | 'liver' | 'vessel',
): PBRTextureSet {
  if (cache.has(kind)) return cache.get(kind)!;

  const size = kind === 'cortex' || kind === 'lung' ? 512 : 256;
  const [cMap, ctxMap] = makeCanvas(size);
  const [cBump, ctxBump] = makeCanvas(size);
  const [cRough, ctxRough] = makeCanvas(size);
  const rand = seededRand(kind.length * 1337 + kind.charCodeAt(0) * 97);

  if (kind === 'cortex') {
    // High-detail realistic pinkish-ivory cerebral cortex with deep sulcal AO and pia micro-vessels
    ctxMap.fillStyle = '#d7b0a5';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#a8a8a8';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#828282';
    ctxRough.fillRect(0, 0, size, size);

    // Subtle organic mottled tissue base
    for (let i = 0; i < 320; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 10 + rand() * 34;
      ctxMap.fillStyle = rand() > 0.5 ? 'rgba(232, 200, 190, 0.18)' : 'rgba(176, 118, 109, 0.14)';
      ctxMap.beginPath();
      ctxMap.arc(x, y, r, 0, Math.PI * 2);
      ctxMap.fill();
    }

    // Winding deep sulcal creases + raised gyral highlights
    for (let i = 0; i < 145; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 20 + rand() * 44;
      const start = rand() * Math.PI * 2;
      const sweep = 1.4 + rand() * 2.2;

      // Wide soft sulcal AO shadow
      ctxMap.strokeStyle = `rgba(110, 56, 54, ${0.22 + rand() * 0.24})`;
      ctxMap.lineWidth = 10 + rand() * 9;
      ctxMap.lineCap = 'round';
      ctxMap.beginPath();
      ctxMap.arc(x, y, r, start, start + sweep);
      ctxMap.stroke();

      // Inner dark sulcus line
      ctxMap.strokeStyle = `rgba(82, 38, 39, ${0.28 + rand() * 0.22})`;
      ctxMap.lineWidth = 3 + rand() * 3.5;
      ctxMap.beginPath();
      ctxMap.arc(x, y, r, start, start + sweep);
      ctxMap.stroke();

      // Bump deep groove
      ctxBump.strokeStyle = `rgba(18, 18, 18, ${0.6 + rand() * 0.3})`;
      ctxBump.lineWidth = 11 + rand() * 9;
      ctxBump.lineCap = 'round';
      ctxBump.beginPath();
      ctxBump.arc(x, y, r, start, start + sweep);
      ctxBump.stroke();

      // Adjacent raised gyral crest highlight
      ctxMap.strokeStyle = 'rgba(244, 222, 212, 0.24)';
      ctxMap.lineWidth = 5 + rand() * 4;
      ctxMap.beginPath();
      ctxMap.arc(x + 3, y - 3, r + 6, start + 0.1, start + sweep - 0.1);
      ctxMap.stroke();

      ctxBump.strokeStyle = 'rgba(235, 235, 235, 0.45)';
      ctxBump.lineWidth = 7 + rand() * 5;
      ctxBump.beginPath();
      ctxBump.arc(x + 3, y - 3, r + 6, start + 0.1, start + sweep - 0.1);
      ctxBump.stroke();

      // Roughness: sulci slightly rougher, gyri gently moist
      ctxRough.strokeStyle = 'rgba(210, 210, 210, 0.42)';
      ctxRough.lineWidth = 9;
      ctxRough.beginPath();
      ctxRough.arc(x, y, r, start, start + sweep);
      ctxRough.stroke();
    }

    // Delicate branching pia mater capillaries tucked near grooves
    for (let i = 0; i < 95; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      ctxMap.strokeStyle = i % 4 === 0 ? 'rgba(116, 44, 58, 0.3)' : 'rgba(148, 52, 56, 0.26)';
      ctxMap.lineWidth = 0.8 + rand() * 1.3;
      ctxMap.beginPath();
      ctxMap.moveTo(sx, sy);
      const mx = sx + (rand() - 0.5) * 60;
      const my = sy + (rand() - 0.5) * 60;
      ctxMap.quadraticCurveTo(mx, my, mx + (rand() - 0.5) * 58, my + (rand() - 0.5) * 58);
      ctxMap.stroke();
    }
  } else if (kind === 'lung') {
    // Detailed spongy rose-mauve lung parenchyma with polygonal interlobular septa
    ctxMap.fillStyle = '#c88b90';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#8a8a8a';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#8c8c8c';
    ctxRough.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 8 + rand() * 22;
      ctxMap.fillStyle =
        rand() > 0.42
          ? `rgba(222, 168, 170, ${0.18 + rand() * 0.16})`
          : `rgba(140, 86, 98, ${0.18 + rand() * 0.18})`;
      ctxMap.beginPath();
      ctxMap.arc(x, y, r, 0, Math.PI * 2);
      ctxMap.fill();

      ctxMap.strokeStyle = 'rgba(84, 52, 64, 0.26)';
      ctxMap.lineWidth = 1.2 + rand() * 1.1;
      ctxMap.stroke();

      ctxBump.fillStyle = rand() > 0.5 ? 'rgba(218,218,218,0.4)' : 'rgba(55,55,55,0.38)';
      ctxBump.beginPath();
      ctxBump.arc(x, y, r * 0.86, 0, Math.PI * 2);
      ctxBump.fill();

      ctxRough.fillStyle = rand() > 0.5 ? 'rgba(120,120,120,0.32)' : 'rgba(190,190,190,0.28)';
      ctxRough.beginPath();
      ctxRough.arc(x, y, r * 0.9, 0, Math.PI * 2);
      ctxRough.fill();
    }

    // Fine subpleural vascular tracery
    for (let i = 0; i < 60; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctxMap.strokeStyle = 'rgba(116, 62, 74, 0.24)';
      ctxMap.lineWidth = 1 + rand() * 1.4;
      ctxMap.beginPath();
      ctxMap.moveTo(x, y);
      ctxMap.quadraticCurveTo(x + (rand() - 0.5) * 48, y + (rand() - 0.5) * 48, x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 80);
      ctxMap.stroke();
    }
  } else if (kind === 'muscle') {
    // Striated skeletal muscle fibers
    ctxMap.fillStyle = '#8f3f3c';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#7f7f7f';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#9c9c9c';
    ctxRough.fillRect(0, 0, size, size);

    for (let x = 0; x < size; x += 3) {
      const shade = Math.floor((rand() - 0.5) * 35);
      ctxMap.fillStyle = `rgb(${148 + shade}, ${62 + Math.floor(shade * 0.4)}, ${58 + Math.floor(shade * 0.4)})`;
      ctxMap.fillRect(x, 0, 2, size);

      const b = Math.floor(100 + rand() * 80);
      ctxBump.fillStyle = `rgb(${b},${b},${b})`;
      ctxBump.fillRect(x, 0, 2, size);
    }
    // Thin fascia streaks
    for (let i = 0; i < 18; i++) {
      ctxMap.strokeStyle = 'rgba(225, 195, 185, 0.16)';
      ctxMap.lineWidth = 1 + rand() * 2;
      ctxMap.beginPath();
      const sx = rand() * size;
      ctxMap.moveTo(sx, 0);
      ctxMap.lineTo(sx + (rand() - 0.5) * 18, size);
      ctxMap.stroke();
    }
  } else if (kind === 'bone') {
    ctxMap.fillStyle = '#dcd4c2';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#808080';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#b5b5b5';
    ctxRough.fillRect(0, 0, size, size);

    for (let i = 0; i < 400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctxMap.fillStyle = rand() > 0.5 ? 'rgba(245, 240, 228, 0.35)' : 'rgba(170, 156, 136, 0.22)';
      ctxMap.fillRect(x, y, 2 + rand() * 14, 1 + rand() * 4);
      ctxBump.fillStyle = rand() > 0.5 ? 'rgba(175,175,175,0.35)' : 'rgba(80,80,80,0.35)';
      ctxBump.fillRect(x, y, 4 + rand() * 10, 2);
    }
  } else if (kind === 'viral_membrane') {
    // Organic lipid bilayer subtle pebbling for editorial viral illustration
    ctxMap.fillStyle = '#2d4d53';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#808080';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#707070';
    ctxRough.fillRect(0, 0, size, size);

    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 7;
      ctxMap.fillStyle = rand() > 0.5 ? 'rgba(82, 138, 144, 0.26)' : 'rgba(22, 42, 48, 0.28)';
      ctxMap.beginPath();
      ctxMap.arc(x, y, r, 0, Math.PI * 2);
      ctxMap.fill();

      ctxBump.fillStyle = rand() > 0.4 ? 'rgba(220,220,220,0.45)' : 'rgba(40,40,40,0.4)';
      ctxBump.beginPath();
      ctxBump.arc(x, y, r * 0.8, 0, Math.PI * 2);
      ctxBump.fill();

      ctxRough.fillStyle = rand() > 0.5 ? 'rgba(140,140,140,0.3)' : 'rgba(70,70,70,0.3)';
      ctxRough.beginPath();
      ctxRough.arc(x, y, r, 0, Math.PI * 2);
      ctxRough.fill();
    }
  } else if (kind === 'liver') {
    ctxMap.fillStyle = '#6f322c';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#808080';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#666666';
    ctxRough.fillRect(0, 0, size, size);
    for (let i = 0; i < 250; i++) {
      ctxMap.fillStyle = rand() > 0.5 ? 'rgba(128, 60, 52, 0.24)' : 'rgba(82, 32, 28, 0.25)';
      ctxMap.beginPath();
      ctxMap.arc(rand() * size, rand() * size, 4 + rand() * 12, 0, Math.PI * 2);
      ctxMap.fill();
    }
  } else {
    ctxMap.fillStyle = '#99373a';
    ctxMap.fillRect(0, 0, size, size);
    ctxBump.fillStyle = '#808080';
    ctxBump.fillRect(0, 0, size, size);
    ctxRough.fillStyle = '#5a5a5a';
    ctxRough.fillRect(0, 0, size, size);
  }

  const set: PBRTextureSet = {
    map: finishTexture(cMap, true, kind === 'viral_membrane' ? 3 : 2),
    bumpMap: finishTexture(cBump, false, kind === 'viral_membrane' ? 3 : 2),
    roughnessMap: finishTexture(cRough, false, kind === 'viral_membrane' ? 3 : 2),
  };
  cache.set(kind, set);
  return set;
}
