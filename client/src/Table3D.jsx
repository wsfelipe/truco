import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const SUITS = {
  paus: 'clubs',
  ouros: 'coins',
  copas: 'cups',
  espadas: 'swords',
};

const CARD_WIDTH = 1.25;
const CARD_HEIGHT = 1.875;
const CARD_HOVER_DURATION = 504;
const DECK_POSITION = new THREE.Vector3(3.35, 0.15, -2.45);

function cardKey(card) {
  return `${card.s}:${card.r}`;
}

function roundedCardGeometry() {
  const width = CARD_WIDTH - 0.025;
  const height = CARD_HEIGHT - 0.025;
  const radius = 0.085;
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  const positions = geometry.getAttribute('position');
  const uvs = geometry.getAttribute('uv');
  for (let index = 0; index < positions.count; index++) {
    uvs.setXY(index, (positions.getX(index) - x) / width, (positions.getY(index) - y) / height);
  }
  uvs.needsUpdate = true;
  return geometry;
}

function createCanvasTexture(card, backSkin, backColor = '#e63946') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  if (backSkin) {
    context.fillStyle = '#fffaf0';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#171717';
    context.lineWidth = 22;
    context.strokeRect(11, 11, canvas.width - 22, canvas.height - 22);
    context.save();
    context.beginPath();
    context.rect(22, 22, canvas.width - 44, canvas.height - 44);
    context.clip();
    context.fillStyle = backColor;
    context.fillRect(22, 22, canvas.width - 44, canvas.height - 44);
    context.strokeStyle = '#fff6d6';
    if (backSkin === 'dots') {
      context.fillStyle = '#fff6d6';
      for (let y = 46; y < 744; y += 58) {
        for (let x = 46; x < 490; x += 58) {
          context.beginPath();
          context.arc(x, y, 10, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (backSkin === 'solid') {
      context.clearRect(22, 22, canvas.width - 44, canvas.height - 44);
      context.fillStyle = backColor;
      context.fillRect(22, 22, canvas.width - 44, canvas.height - 44);
    } else {
      context.lineWidth = backSkin === 'diamond' ? 12 : 18;
      const spacing = backSkin === 'diamond' ? 48 : 54;
      for (let offset = -800; offset < 900; offset += spacing) {
        context.beginPath();
        context.moveTo(offset, 0);
        context.lineTo(offset + 800, 768);
        context.stroke();
      }
      if (backSkin === 'diamond') {
        for (let offset = -800; offset < 900; offset += spacing) {
          context.beginPath();
          context.moveTo(offset, 768);
          context.lineTo(offset + 800, 0);
          context.stroke();
        }
      }
    }
    context.restore();
  } else {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      const ratio = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
      const width = image.naturalWidth * ratio;
      const height = image.naturalHeight * ratio;
      context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      texture.needsUpdate = true;
    };
    image.src = `/cards/card_${SUITS[card.s]}_${String(card.r).padStart(2, '0')}.svg`;
  }

  texture.needsUpdate = true;
  return texture;
}

function makeCard(card, back, backSkin, backColor) {
  const group = new THREE.Group();
  const frontTexture = createCanvasTexture(card, false);
  const backTexture = createCanvasTexture(card, backSkin, backColor);
  const front = new THREE.MeshLambertMaterial({ map: frontTexture });
  const backMaterial = new THREE.MeshLambertMaterial({ map: backTexture });
  const faceGeometry = roundedCardGeometry();
  const frontFace = new THREE.Mesh(faceGeometry, front);
  const backFace = new THREE.Mesh(faceGeometry, backMaterial);
  frontFace.position.z = 0.002;
  backFace.position.z = -0.002;
  backFace.rotation.y = Math.PI;
  frontFace.castShadow = true;
  backFace.castShadow = true;
  frontFace.receiveShadow = true;
  backFace.receiveShadow = true;
  group.add(frontFace, backFace);
  group.userData.card = card;
  group.userData.front = front;
  group.userData.back = backMaterial;
  group.userData.frontFace = frontFace;
  group.userData.backFace = backFace;
  group.userData.backVisible = Boolean(back);
  group.userData.basePosition = new THREE.Vector3();
  group.userData.baseQuaternion = new THREE.Quaternion();
  group.rotation.x = -Math.PI / 2;
  group.scale.setScalar(0.96);
  setCardBack(group, Boolean(back));
  return group;
}

function setCardBack(card, back) {
  card.userData.backVisible = back;
  card.userData.frontFace.visible = !back;
  card.userData.backFace.visible = back;
  card.userData.front.emissive.setHex(0);
}

function relativeSeat(seat, ownSeat, count) {
  return (seat - ownSeat + count) % count;
}

function seatTransform(seat, ownSeat, count, index, total, back = false) {
  const relative = relativeSeat(seat, ownSeat, count);
  const angle = relative * Math.PI * 2 / count;
  const isOwnSeat = relative === 0;
  const spacing = isOwnSeat ? (count === 2 ? 1.4 : 1.075) : (count === 2 ? 1.18 : 0.92);
  const distance = (index - (total - 1) / 2) * spacing;
  const pitch = isOwnSeat ? 0.27 : 0;
  const lift = isOwnSeat ? 0.102 + CARD_HEIGHT / 2 * Math.sin(pitch) + 0.02 : 0.42;
  const depth = isOwnSeat
    ? (count === 2 ? 3.08 : 3.31)
    : (count === 2 ? 3.65 : 4.05);
  const local = new THREE.Vector3(distance, lift, depth);
  const fanAngle = isOwnSeat ? -distance * 0.22 : -distance * 0.04;
  const position = local.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  const quaternion = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-Math.PI / 2 + pitch, angle, fanAngle),
  );
  return { position, quaternion };
}

function tableTransform(seat, ownSeat, count, index, angle = 0, back = false) {
  const relative = relativeSeat(seat, ownSeat, count);
  const seatAngle = relative * Math.PI * 2 / count;
  const seatDepth = relative === 0
    ? (count === 2 ? 3.08 : 3.31)
    : (count === 2 ? 3.65 : 4.05);
  const frontDepth = seatDepth - (count === 2 ? 1.55 : 1.7);
  const spacing = count === 2 ? 1.12 : 1.05;
  const distance = (index - 1) * spacing;
  const local = new THREE.Vector3(distance, 0.14 + index * 0.002, frontDepth);
  const position = local.applyAxisAngle(new THREE.Vector3(0, 1, 0), seatAngle);
  const quaternion = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 1, 0), seatAngle)
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
  if (back) quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    THREE.MathUtils.clamp(angle, -10, 10) * Math.PI / 180,
  ));
  return { position, quaternion };
}

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  const normalized = value.length === 3
    ? value.split('').map((digit) => digit + digit).join('')
    : value;
  const number = Number.parseInt(normalized, 16);
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
}

function createFeltTexture(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  const base = hexToRgb(color);
  context.fillStyle = `rgb(${base.r}, ${base.g}, ${base.b})`;
  context.fillRect(0, 0, 512, 512);

  const image = context.getImageData(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const index = (y * 512 + x) * 4;
      const warp = (x % 4 === 0) ? 2 : 0;
      const weft = (y % 4 === 0) ? -2 : 0;
      const cross = ((x + y) % 8 === 0) ? 1 : -1;
      const nap = warp + weft + cross * 0.35;
      image.data[index] = Math.max(0, Math.min(255, base.r + nap));
      image.data[index + 1] = Math.max(0, Math.min(255, base.g + nap));
      image.data[index + 2] = Math.max(0, Math.min(255, base.b + nap));
    }
  }
  context.putImageData(image, 0, 0);

  context.globalAlpha = 0.08;
  context.strokeStyle = '#effff2';
  context.lineWidth = 0.6;
  for (let y = 2; y < 512; y += 4) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(512, y);
    context.stroke();
  }

  context.globalAlpha = 0.07;
  context.strokeStyle = '#082416';
  context.lineWidth = 0.6;
  for (let x = 2; x < 512; x += 5) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, 512);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = 8;
  return texture;
}

function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');

  const gradient = context.createLinearGradient(0, 0, 512, 0);
  gradient.addColorStop(0, '#3b160b');
  gradient.addColorStop(0.18, '#75401f');
  gradient.addColorStop(0.42, '#4d2414');
  gradient.addColorStop(0.68, '#8a5028');
  gradient.addColorStop(1, '#35140a');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);

  context.globalAlpha = 0.32;
  for (let y = 8; y < 512; y += 18) {
    context.beginPath();
    context.moveTo(-30, y);
    for (let x = -30; x <= 542; x += 18) {
      const wobble = Math.sin(x * 0.035 + y * 0.11) * 4 + Math.sin(x * 0.09) * 2;
      context.lineTo(x, y + wobble);
    }
    context.strokeStyle = y % 54 === 8 ? '#c27a3c' : '#241007';
    context.lineWidth = y % 54 === 8 ? 3 : 2;
    context.stroke();
  }

  context.globalAlpha = 0.16;
  for (let i = 0; i < 38; i++) {
    const x = (i * 137) % 512;
    context.beginPath();
    context.moveTo(x, 0);
    context.bezierCurveTo(x - 30, 170, x + 42, 330, x - 12, 512);
    context.strokeStyle = i % 2 ? '#d08a50' : '#1a0905';
    context.lineWidth = 1 + (i % 4);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  texture.anisotropy = 8;
  return texture;
}

function createFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
  const plankHeight = canvas.height / 10;
  const plankSeeds = [0.17, 0.61, 0.33, 0.79, 0.46, 0.91, 0.27, 0.72, 0.39, 0.84];
  const plankLength = canvas.width / 4;

  const hashNoise = (x, y, seed) => {
    const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return (value - Math.floor(value)) * 2 - 1;
  };
  const smoothNoise = (x, y, seed) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = x - x0;
    const ty = y - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const top = hashNoise(x0, y0, seed) * (1 - sx)
      + hashNoise(x0 + 1, y0, seed) * sx;
    const bottom = hashNoise(x0, y0 + 1, seed) * (1 - sx)
      + hashNoise(x0 + 1, y0 + 1, seed) * sx;
    return top * (1 - sy) + bottom * sy;
  };

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const plank = Math.min(9, Math.floor(y / plankHeight));
      const localY = y - plank * plankHeight;
      const seed = plankSeeds[plank];
      const rowOffset = plank % 2 ? plankLength * 0.5 : 0;
      const board = Math.floor((x + rowOffset) / plankLength) % 4;
      const localX = (x + rowOffset) - board * plankLength;
      const boardSeed = seed + board * 0.13;
      const edgeDistance = Math.min(localY, plankHeight - localY);
      const seam = Math.exp(-edgeDistance / 18) * 22;
      const horizontalSeam = Math.exp(-Math.min(localX, plankLength - localX) / 14) * 18;
      const broadGrain = Math.sin(x * 0.021 + localY * 0.003 + boardSeed * 8) * 10;
      const mediumGrain = Math.sin(x * 0.064 + localY * 0.012 + boardSeed * 17) * 5;
      const fineGrain = Math.sin(x * 0.23 + localY * 0.032 + boardSeed * 29) * 2.4;
      const fiberNoise = smoothNoise(x * 0.018, y * 0.008, boardSeed) * 4.5
        + smoothNoise(x * 0.07, y * 0.024, boardSeed + 4) * 2.2;
      const knotCenterX = board * plankLength + plankLength * (0.24 + ((plank * 0.23 + seed * 0.31) % 0.52)) - rowOffset;
      const knotCenterY = y - (plank * plankHeight + plankHeight * (0.28 + seed * 0.43));
      const knotDx = (x - knotCenterX) / (72 + seed * 34);
      const knotDy = knotCenterY / (28 + seed * 17);
      const knotDistance = Math.sqrt(knotDx * knotDx + knotDy * knotDy);
      const knot = knotDistance < 2.2
        ? Math.cos(knotDistance * Math.PI * 3.1) * Math.exp(-knotDistance * 0.48) * 15
        : 0;
      const wear = smoothNoise(x * 0.004, y * 0.004, boardSeed + 5) > 0.78 ? -5 : 0;
      const colorVariation = plank * 3.4 + board * 2.8 + seed * 9 + Math.sin(plank * 1.7) * 5;
      const index = (y * canvas.width + x) * 4;

      image.data[index] = 132 + colorVariation + broadGrain + mediumGrain + fineGrain + fiberNoise + knot - seam - horizontalSeam - wear;
      image.data[index + 1] = 78 + colorVariation * 0.48 + broadGrain * 0.58 + mediumGrain * 0.42 + fineGrain * 0.35 + fiberNoise * 0.52 + knot * 0.46 - seam * 0.64 - horizontalSeam * 0.58 - wear;
      image.data[index + 2] = 40 + colorVariation * 0.18 + broadGrain * 0.26 + mediumGrain * 0.23 + fineGrain * 0.18 + fiberNoise * 0.28 + knot * 0.22 - seam * 0.38 - horizontalSeam * 0.35 - wear * 0.6;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  context.globalCompositeOperation = 'multiply';
  context.globalAlpha = 0.22;
  for (let plank = 0; plank < 10; plank++) {
    const y = plank * plankHeight;
    const rowOffset = plank % 2 ? plankLength * 0.5 : 0;
    for (let board = -1; board < 5; board++) {
      const x = board * plankLength - rowOffset;
      const gradient = context.createLinearGradient(x, y, x, y + plankHeight);
      gradient.addColorStop(0, '#2b170d');
      gradient.addColorStop(0.16, '#9a6139');
      gradient.addColorStop(0.43, '#4a2817');
      gradient.addColorStop(0.76, '#bd8150');
      gradient.addColorStop(1, '#321a10');
      context.fillStyle = gradient;
      context.fillRect(x, y, plankLength, plankHeight);
    }
  }
  context.globalCompositeOperation = 'source-over';
  context.globalAlpha = 1;

  context.lineCap = 'round';
  for (let plank = 0; plank < 10; plank++) {
    const y = plank * plankHeight;
    const seed = plankSeeds[plank];
    const rowOffset = plank % 2 ? plankLength * 0.5 : 0;
    context.strokeStyle = 'rgba(49, 25, 14, 0.72)';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, y + 2);
    context.lineTo(canvas.width, y + 2);
    context.stroke();

    context.strokeStyle = 'rgba(205, 143, 85, 0.24)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, y + 11);
    context.lineTo(canvas.width, y + 11);
    context.stroke();

    context.strokeStyle = 'rgba(37, 19, 11, 0.74)';
    context.lineWidth = 4;
    for (let seamX = -rowOffset; seamX < canvas.width; seamX += plankLength) {
      context.beginPath();
      context.moveTo(seamX, y);
      context.lineTo(seamX, y + plankHeight);
      context.stroke();
    }

    const board = Math.floor((canvas.width * (0.18 + seed * 0.58) + rowOffset) / plankLength);
    const crackX = board * plankLength - rowOffset + plankLength * (0.18 + seed * 0.54);
    const crackY = y + plankHeight * (0.34 + seed * 0.28);
    context.strokeStyle = 'rgba(37, 19, 11, 0.62)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(crackX, crackY);
    context.bezierCurveTo(
      crackX + 72,
      crackY - 18,
      crackX + 124,
      crackY + 22,
      crackX + 190,
      crackY - 8,
    );
    context.stroke();

    const knotBoard = Math.floor((canvas.width * (0.16 + ((plank * 0.23 + seed * 0.31) % 0.68)) + rowOffset) / plankLength);
    const knotX = knotBoard * plankLength - rowOffset + plankLength * (0.24 + seed * 0.42);
    const knotY = y + plankHeight * (0.28 + seed * 0.43);
    context.save();
    context.translate(knotX, knotY);
    context.rotate((seed - 0.5) * 0.38);
    for (let ring = 7; ring <= 58; ring += 7) {
      context.beginPath();
      context.ellipse(
        0,
        0,
        ring * (1.42 + seed * 0.18),
        ring * (0.42 + seed * 0.12),
        0,
        0,
        Math.PI * 2,
      );
      context.strokeStyle = ring > 40
        ? 'rgba(91, 49, 28, 0.34)'
        : 'rgba(43, 22, 13, 0.68)';
      context.lineWidth = ring % 21 === 0 ? 4 : 1.5;
      context.stroke();
    }
    context.strokeStyle = 'rgba(28, 14, 8, 0.82)';
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
    context.stroke();
    context.restore();

    context.strokeStyle = 'rgba(65, 33, 18, 0.26)';
    context.lineWidth = 1.5;
    for (let fiber = 0; fiber < 8; fiber++) {
      context.beginPath();
      context.moveTo(knotX - 120 - fiber * 11, knotY + (fiber - 4) * 7);
      context.bezierCurveTo(
        knotX - 55,
        knotY + (fiber - 4) * 12,
        knotX + 60,
        knotY - (fiber - 4) * 9,
        knotX + 180 + fiber * 13,
        knotY + (fiber - 4) * 4,
      );
      context.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = 16;
  return texture;
}

function createTable(scene, tableColor) {
  const feltTexture = createFeltTexture(tableColor);
  const woodTexture = createWoodTexture();
  const floorTexture = createFloorTexture();

  const woodMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughness: 0.48,
    metalness: 0.04,
  });
  const feltMaterial = new THREE.MeshStandardMaterial({
    map: feltTexture,
    bumpMap: feltTexture,
    bumpScale: 0.035,
    roughness: 0.88,
    roughnessMap: feltTexture,
  });
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTexture,
    roughness: 0.76,
    metalness: 0.02,
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    floorMaterial,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.43;
  floor.receiveShadow = true;
  scene.add(floor);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(5.38, 5.48, 0.72, 96),
    woodMaterial,
  );
  body.position.y = -0.34;
  body.castShadow = true;
  body.receiveShadow = true;
  scene.add(body);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(5.18, 5.18, 0.12, 96),
    woodMaterial,
  );
  top.position.y = -0.02;
  top.receiveShadow = true;
  scene.add(top);

  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(4.72, 4.72, 0.035, 96),
    feltMaterial,
  );
  felt.position.y = 0.075;
  felt.receiveShadow = true;
  scene.add(felt);

  const outerTrim = new THREE.Mesh(
    new THREE.TorusGeometry(5.16, 0.16, 18, 96),
    new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.42,
      metalness: 0.03,
    }),
  );
  outerTrim.rotation.x = Math.PI / 2;
  outerTrim.position.y = 0.11;
  outerTrim.castShadow = true;
  outerTrim.receiveShadow = true;
  scene.add(outerTrim);

  const innerTrim = new THREE.Mesh(
    new THREE.TorusGeometry(4.72, 0.055, 12, 96),
    new THREE.MeshStandardMaterial({
      color: '#4a2112',
      roughness: 0.5,
    }),
  );
  innerTrim.rotation.x = Math.PI / 2;
  innerTrim.position.y = 0.105;
  innerTrim.receiveShadow = true;
  scene.add(innerTrim);

  const pedestalProfile = [
    new THREE.Vector2(0.48, -0.68),
    new THREE.Vector2(0.72, -0.78),
    new THREE.Vector2(0.82, -0.98),
    new THREE.Vector2(0.68, -1.28),
    new THREE.Vector2(1.18, -1.48),
    new THREE.Vector2(1.52, -1.72),
    new THREE.Vector2(1.42, -1.98),
    new THREE.Vector2(1.78, -2.12),
    new THREE.Vector2(1.95, -2.24),
  ];
  const pedestal = new THREE.Mesh(
    new THREE.LatheGeometry(pedestalProfile, 96),
    woodMaterial,
  );
  pedestal.position.z = 1.05;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  scene.add(pedestal);

  const footBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 2.22, 0.18, 96),
    woodMaterial,
  );
  footBase.position.y = -2.31;
  footBase.position.z = 1.05;
  footBase.castShadow = true;
  footBase.receiveShadow = true;
  scene.add(footBase);

  const deck = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(1.03, 0.018, 1.53),
      new THREE.MeshStandardMaterial({ color: i % 2 ? '#f7ecd1' : '#c52837', roughness: 0.68 }),
    );
    slab.position.y = i * 0.018;
    deck.add(slab);
  }
  deck.position.copy(DECK_POSITION);
  deck.rotation.y = 0.12;
  scene.add(deck);

  return { feltMaterial, feltTexture, woodTexture, deck, deckShuffleStarted: null };
}

function createSoftShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  context.shadowColor = 'rgba(0, 0, 0, 0.8)';
  context.shadowBlur = 12;
  context.shadowOffsetX = 8;
  context.shadowOffsetY = 12;
  context.fillStyle = 'rgba(0, 0, 0, 0.42)';
  context.beginPath();
  context.moveTo(24, 16);
  context.lineTo(104, 16);
  context.quadraticCurveTo(112, 16, 112, 24);
  context.lineTo(112, 168);
  context.quadraticCurveTo(112, 176, 104, 176);
  context.lineTo(24, 176);
  context.quadraticCurveTo(16, 176, 16, 168);
  context.lineTo(16, 24);
  context.quadraticCurveTo(16, 16, 24, 16);
  context.fill();
  return new THREE.CanvasTexture(canvas);
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#fff4c7', '#153c25', 2.1));
  const key = new THREE.DirectionalLight('#fff1c8', 3.2);
  key.position.set(-4, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 4;
  key.shadow.camera.left = -8;
  key.shadow.camera.right = 8;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -8;
  scene.add(key);
}

export default function Table3D({ v, names, canPlay, onPlay, backSkin, backColor, tableColor = '#2a9d5c' }) {
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const handStateRef = useRef({ handId: v.handId, logLength: v.logLength });
  const [dealPhase, setDealPhase] = useState('idle');
  const stateRef = useRef({ v, canPlay, onPlay });
  stateRef.current = { v, canPlay, onPlay };

  useEffect(() => {
    const host = hostRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#102d22');
    scene.fog = new THREE.Fog('#102d22', 12, 24);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 10.8, 9.2);
    camera.lookAt(0, -1.1, 0.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    addLights(scene);
    const tableContext = createTable(scene, tableColor);
    scene.userData.tableContext = tableContext;

    const cards = new Map();
    const handShadows = new Map();
    const tweens = new Map();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hovered = null;
    let frame = 0;
    let lastTime = performance.now();

    const tween = (object, position, quaternion, duration = 420, arc = 0, delay = 0, targetScale = null, targetOpacity = null) => {
      const fromPosition = object.position.clone();
      const fromQuaternion = object.quaternion.clone();
      const fromScale = object.scale.clone();
      const fromOpacity = object.material?.opacity;
      const started = performance.now();
      tweens.set(object, { fromPosition, fromQuaternion, fromScale, fromOpacity, position, quaternion, targetScale, targetOpacity, started, duration, arc, delay });
    };

    const setHandShadowHover = (card, isHovered) => {
      const shadow = handShadows.get(`shadow:${card.userData.key}`);
      if (!shadow) return;
      const position = shadow.userData.basePosition.clone();
      if (isHovered) position.z -= 0.22;
      tweens.delete(shadow);
      tween(
        shadow,
        position,
        shadow.quaternion,
        CARD_HOVER_DURATION,
        0,
        0,
        isHovered ? 1.12 : 1,
        isHovered ? 0.62 : 0.85,
      );
    };

    const addCard = (key, card, back = false, seat = null, kind = null) => {
      const object = makeCard(card, back, backSkin, backColor);
      object.position.copy(DECK_POSITION);
      object.userData.key = key;
      object.userData.cardKey = cardKey(card);
      object.userData.handIndex = null;
      object.userData.seat = seat;
      object.userData.kind = kind;
      scene.add(object);
      cards.set(key, object);
      return object;
    };

    const animate = (now) => {
      frame = requestAnimationFrame(animate);
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      for (const [object, current] of tweens) {
        const progress = Math.min(Math.max((now - current.started - current.delay) / current.duration, 0), 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        object.position.lerpVectors(current.fromPosition, current.position, eased);
        object.position.y += Math.sin(Math.PI * progress) * current.arc;
        object.quaternion.copy(current.fromQuaternion).slerp(current.quaternion, eased);
        if (current.targetScale !== null) {
          const scale = THREE.MathUtils.lerp(current.fromScale.x, current.targetScale, eased);
          object.scale.setScalar(scale);
        }
        if (current.targetOpacity !== null && object.material) {
          object.material.opacity = THREE.MathUtils.lerp(current.fromOpacity, current.targetOpacity, eased);
        }
        if (progress >= 1) tweens.delete(object);
      }

      const { deck, deckShuffleStarted } = scene.userData.tableContext;
      if (deckShuffleStarted !== null) {
        const elapsed = now - deckShuffleStarted;
        if (elapsed < 900) {
          deck.rotation.y = 0.12 + Math.sin(elapsed / 55) * 0.32;
          deck.rotation.z = Math.sin(elapsed / 38) * 0.055;
          deck.position.y = DECK_POSITION.y + Math.abs(Math.sin(elapsed / 48)) * 0.14;
        } else {
          deck.rotation.set(0, 0.12, 0);
          deck.position.copy(DECK_POSITION);
          scene.userData.tableContext.deckShuffleStarted = null;
        }
      }

      renderer.render(scene, camera);
      if (delta > 0) scene.userData.lastDelta = delta;
    };

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      const distance = camera.aspect < 1 ? 13.5 : camera.aspect < 1.35 ? 12 : 10.8;
      camera.position.set(0, distance, distance * 0.85);
      camera.lookAt(0, -1.1, 0.4);
      camera.updateProjectionMatrix();
    };

    const updatePointer = (event) => {
      const bounds = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([...cards.values()], true);
      let next = null;
      for (const hit of hits) {
        let object = hit.object;
        while (object && !object.userData.key) object = object.parent;
        if (object?.userData.handIndex !== null) {
          next = object;
          break;
        }
      }
      if (hovered === next) return;
      if (hovered) {
        hovered.userData.front.emissive.setHex(0);
        tweens.delete(hovered);
        tween(
          hovered,
          hovered.userData.basePosition,
          hovered.userData.baseQuaternion,
          CARD_HOVER_DURATION,
          0,
        );
        setHandShadowHover(hovered, false);
      }
      hovered = next;
      if (hovered) {
        hovered.userData.front.emissive.setHex(0x382900);
        tweens.delete(hovered);
        const liftedPosition = hovered.userData.basePosition.clone();
        liftedPosition.y += 0.42;
        liftedPosition.z -= 0.22;
        tween(
          hovered,
          liftedPosition,
          hovered.userData.baseQuaternion,
          CARD_HOVER_DURATION,
          0,
        );
        setHandShadowHover(hovered, true);
      }
      host.style.cursor = hovered ? 'pointer' : 'default';
    };

    const onPointerMove = (event) => updatePointer(event);
    const onPointerLeave = () => {
      if (hovered) {
        hovered.userData.front.emissive.setHex(0);
        tweens.delete(hovered);
        tween(
          hovered,
          hovered.userData.basePosition,
          hovered.userData.baseQuaternion,
          CARD_HOVER_DURATION,
          0,
        );
        setHandShadowHover(hovered, false);
      }
      hovered = null;
      host.style.cursor = 'default';
    };
    const onClick = (event) => {
      updatePointer(event);
      if (!hovered) return;
      const index = hovered.userData.handIndex;
      if (index !== null && stateRef.current.canPlay(index)) stateRef.current.onPlay(index);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('click', onClick);
    resize();
    frame = requestAnimationFrame(animate);

    sceneRef.current = { scene, cards, handShadows, tweens, addCard, tween, setCardBack };

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.dispose();
      host.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (dealPhase === 'recycling') {
      const timer = window.setTimeout(() => setDealPhase('shuffling'), 420);
      return () => window.clearTimeout(timer);
    }
    if (dealPhase === 'shuffling') {
      const context = sceneRef.current;
      if (context) context.scene.userData.tableContext.deckShuffleStarted = performance.now();
      const timer = window.setTimeout(() => setDealPhase('dealing'), 900);
      return () => window.clearTimeout(timer);
    }
    if (dealPhase === 'dealing') {
      const timer = window.setTimeout(() => setDealPhase('idle'), 900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [dealPhase]);

  useEffect(() => {
    const context = sceneRef.current;
    if (!context) return;
    const { scene, cards, handShadows, addCard, tween, setCardBack } = context;
    const previousHand = handStateRef.current;
    const newHand = v.handId !== previousHand.handId || v.logLength < previousHand.logLength;
    handStateRef.current = { handId: v.handId, logLength: v.logLength };
    if (newHand) {
      setDealPhase('recycling');
      return;
    }
    const desired = new Map();

    const collecting = dealPhase === 'recycling' || dealPhase === 'shuffling';
    if (!collecting) {
      v.hand.forEach((card, index) => {
        const key = `hand:${cardKey(card)}`;
        desired.set(key, {
          card,
          back: false,
          handIndex: index,
          kind: 'hand',
          ...seatTransform(v.seat, v.seat, v.n, index, v.hand.length),
        });
      });

      const playIndexBySeat = Array(v.n).fill(0);
      v.table.forEach(({ seat, card, faceDown, angle }, index) => {
        const tableCard = card || { r: 1, s: 'espadas' };
        const key = `table:${seat}:${index}:${faceDown || !card ? 'hidden' : 'visible'}`;
        const seatPlayIndex = playIndexBySeat[seat]++;
        desired.set(key, {
          card: tableCard,
          back: faceDown,
          handIndex: null,
          seat,
          kind: 'table',
          hasCard: Boolean(card),
          ...tableTransform(seat, v.seat, v.n, seatPlayIndex, angle, faceDown),
        });
      });

      v.counts.forEach((count, seat) => {
        if (seat === v.seat) return;
        for (let index = 0; index < count; index++) {
          const key = `back:${seat}:${index}`;
          desired.set(key, {
            card: { r: 1, s: 'espadas' },
            back: true,
            handIndex: null,
            seat,
            kind: 'opponent-hand',
            ...seatTransform(seat, v.seat, v.n, index, count, true),
          });
        }
      });
    }

    for (const [key, target] of desired) {
      if (target.kind !== 'table' || cards.has(key)) continue;

      const sourceKind = target.seat === v.seat ? 'hand' : 'opponent-hand';
      let sourceEntry = target.seat === v.seat && target.hasCard
        ? [...cards.entries()].find(([sourceKey, object]) =>
          !desired.has(sourceKey)
          && object.userData.kind === 'hand'
          && object.userData.cardKey === cardKey(target.card))
        : null;
      if (!sourceEntry) {
        sourceEntry = [...cards.entries()].find(([sourceKey, object]) =>
          !desired.has(sourceKey)
          && object.userData.kind === sourceKind
          && (target.seat === v.seat || object.userData.seat === target.seat));
      }
      if (!sourceEntry) continue;

      const [sourceKey, object] = sourceEntry;
      cards.delete(sourceKey);
      cards.set(key, object);
      object.userData.key = key;
    }

    let order = 0;
    for (const [key, target] of desired) {
      let object = cards.get(key);
      const isNew = !object;
      if (!object) {
        object = addCard(key, target.card, target.back, target.seat, target.kind);
      }
      setCardBack(object, target.back);
      if (!target.back && target.hasCard) {
        const nextCardKey = cardKey(target.card);
        if (object.userData.cardKey !== nextCardKey) {
          const previous = object.userData.front.map;
          object.userData.card = target.card;
          object.userData.cardKey = nextCardKey;
          object.userData.front.map = createCanvasTexture(target.card, false);
          object.userData.front.needsUpdate = true;
          previous?.dispose();
        }
      }
      object.userData.handIndex = target.handIndex;
      object.userData.seat = target.seat ?? null;
      object.userData.kind = target.kind;
      const targetSignature = [
        target.position.x,
        target.position.y,
        target.position.z,
        target.quaternion.x,
        target.quaternion.y,
        target.quaternion.z,
        target.quaternion.w,
      ].join(':');
      if (object.userData.targetSignature === targetSignature) continue;
      object.userData.targetSignature = targetSignature;
      object.userData.basePosition.copy(target.position);
      object.userData.baseQuaternion.copy(target.quaternion);
      tween(
        object,
        target.position,
        target.quaternion,
        object.position.distanceTo(DECK_POSITION) > 0.2 ? 480 : 320,
        0.8,
        isNew ? order * 70 : 0,
      );
      order++;
    }

    for (const [key, target] of desired) {
      if (target.kind !== 'hand') continue;
      const shadowKey = `shadow:${key}`;
      let shadow = handShadows.get(shadowKey);
      if (!shadow) {
        shadow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.4, 2.1),
          new THREE.MeshBasicMaterial({
            map: createSoftShadowTexture(),
            transparent: true,
            depthWrite: false,
            opacity: 0.85,
            side: THREE.DoubleSide,
          }),
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.102;
        shadow.userData.basePosition = new THREE.Vector3();
        shadow.renderOrder = 1;
        scene.add(shadow);
        handShadows.set(shadowKey, shadow);
      }
      const projectedPosition = new THREE.Vector3(
        target.position.x + 0.12,
        0.102,
        target.position.z + 0.18,
      );
      shadow.userData.basePosition.copy(projectedPosition);
      const cardRight = new THREE.Vector3(1, 0, 0).applyQuaternion(target.quaternion);
      const shadowYaw = Math.atan2(-cardRight.z, cardRight.x);
      const shadowQuaternion = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), shadowYaw)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
      tween(shadow, projectedPosition, shadowQuaternion, 420, 0);
    }

    for (const [shadowKey, shadow] of handShadows) {
      const handKey = shadowKey.replace(/^shadow:/, '');
      if (desired.has(handKey)) continue;
      scene.remove(shadow);
      shadow.geometry.dispose();
      shadow.material.map?.dispose();
      shadow.material.dispose();
      handShadows.delete(shadowKey);
    }

    for (const [key, object] of cards) {
      if (desired.has(key)) continue;
      const position = DECK_POSITION.clone();
      position.y += 0.06;
      tween(object, position, new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), 360, 0.45);
      window.setTimeout(() => {
        if (cards.get(key) !== object) return;
        scene.remove(object);
        cards.delete(key);
        object.traverse((child) => {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
          else child.material?.dispose();
        });
      }, 380);
    }
  }, [v, dealPhase]);

  useEffect(() => {
    const context = sceneRef.current;
    if (!context) return;
    for (const object of context.cards.values()) {
      const previous = object.userData.back.map;
      object.userData.back.map = createCanvasTexture(object.userData.card, backSkin, backColor);
      object.userData.back.needsUpdate = true;
      previous?.dispose();
    }
  }, [backSkin, backColor]);

  useEffect(() => {
    const context = sceneRef.current;
    const tableContext = context?.scene.userData.tableContext;
    if (!tableContext) return;
    const previousMap = tableContext.feltMaterial.map;
    const previousBump = tableContext.feltMaterial.bumpMap;
    const nextTexture = createFeltTexture(tableColor);
    tableContext.feltMaterial.map = nextTexture;
    tableContext.feltMaterial.bumpMap = nextTexture;
    tableContext.feltMaterial.needsUpdate = true;
    tableContext.feltTexture = nextTexture;
    previousMap?.dispose();
    if (previousBump && previousBump !== previousMap) previousBump.dispose();
  }, [tableColor]);

  return (
    <div className="table-3d" ref={hostRef} aria-label="Mesa 3D do jogo">
      <div className="table-3d-names" aria-hidden="true">
        {names.map((name, seat) => seat !== v.seat && (
          <span key={seat} className={`table-name seat-${relativeSeat(seat, v.seat, v.n)}`}>{name}</span>
        ))}
      </div>
    </div>
  );
}
