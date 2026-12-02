"use client";

import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();
const canvasCache = new Map<string, HTMLCanvasElement>();

function cachedCanvas(key: string, builder: () => HTMLCanvasElement): HTMLCanvasElement {
  const existing = canvasCache.get(key);
  if (existing) return existing;
  const c = builder();
  canvasCache.set(key, c);
  return c;
}

function cached(key: string, builder: () => HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const existing = cache.get(key);
  if (existing) return existing;
  const canvas = builder();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getStoneFloorTexture(repeatX = 12, repeatY = 12): THREE.CanvasTexture {
  return cached(
    `stone-${repeatX}-${repeatY}`,
    () =>
      cachedCanvas("stone-base", () => {
        const c = document.createElement("canvas");
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#6c5746";
        ctx.fillRect(0, 0, 512, 512);

        const cells = 4;
        const cell = 512 / cells;
        for (let y = 0; y < cells; y++) {
          for (let x = 0; x < cells; x++) {
            const shade = 92 + ((x * 7 + y * 13) % 24);
            ctx.fillStyle = `rgb(${shade + 14}, ${shade - 4}, ${shade - 18})`;
            ctx.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
          }
        }

        // Subtle stone grain
        for (let i = 0; i < 2400; i++) {
          const rx = (i * 73) % 512;
          const ry = (i * 137) % 512;
          ctx.fillStyle = i % 2 === 0 ? "rgba(255,240,220,0.04)" : "rgba(20,10,5,0.06)";
          ctx.fillRect(rx, ry, 2, 2);
        }
        return c;
      }),
    [repeatX, repeatY]
  );
}

export function getStripedWallTexture(repeatX = 16): THREE.CanvasTexture {
  return cached(
    `striped-wall-${repeatX}`,
    () =>
      cachedCanvas("striped-wall-base", () => {
        const c = document.createElement("canvas");
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#f2e6cf";
        ctx.fillRect(0, 0, 128, 256);
        ctx.fillStyle = "#9b221e";
        ctx.fillRect(128, 0, 128, 256);
        // Slight weathering
        ctx.fillStyle = "rgba(35, 18, 12, 0.08)";
        ctx.fillRect(0, 210, 256, 46);
        return c;
      }),
    [repeatX, 1]
  );
}

export function getGopuramTierTexture(): THREE.CanvasTexture {
  return cached(
    "gopuram-tier",
    () => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#b99c7b";
      ctx.fillRect(0, 0, 512, 512);

      const palette = ["#2a7b88", "#c85b48", "#d7a948", "#4d8a64", "#d9c2a3", "#7d4c7a"];
      const cols = 12;
      const rows = 4;
      const cw = 512 / cols;
      const ch = 512 / rows;

      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = "#5c4636";
        ctx.fillRect(0, r * ch, 512, 8);
        for (let col = 0; col < cols; col++) {
          const x = col * cw;
          const y = r * ch + 10;
          const color = palette[(r * 5 + col * 3) % palette.length];
          // Niche arch
          ctx.fillStyle = "#3a271e";
          ctx.fillRect(x + 4, y + 6, cw - 8, ch - 18);
          // Sculpted deity silhouette
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x + cw / 2, y + 26, cw * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(x + cw * 0.25, y + 36, cw * 0.5, ch - 52);
          // Gold highlight
          ctx.fillStyle = "rgba(235, 198, 118, 0.55)";
          ctx.fillRect(x + cw * 0.36, y + 14, cw * 0.28, 6);
        }
      }
      return c;
    },
    [2, 1]
  );
}

export function getOlaiTexture(): THREE.CanvasTexture {
  return cached("olai-leaf", () => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#b98f58");
    grad.addColorStop(0.5, "#d8b47b");
    grad.addColorStop(1, "#a87e49");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    // Horizontal palm fiber lines
    for (let y = 6; y < 256; y += 5) {
      ctx.fillStyle = y % 10 === 0 ? "rgba(70, 42, 16, 0.14)" : "rgba(255, 235, 195, 0.1)";
      ctx.fillRect(0, y, 1024, 1);
    }

    // Binding holes
    ctx.fillStyle = "#2b160b";
    ctx.beginPath();
    ctx.arc(96, 128, 11, 0, Math.PI * 2);
    ctx.arc(928, 128, 11, 0, Math.PI * 2);
    ctx.fill();

    // Etched dark ink text
    ctx.fillStyle = "#2b160b";
    ctx.textAlign = "center";
    ctx.font = "italic 36px Georgia, serif";
    ctx.fillText("Sreerasthu · Shubhamasthu · Kalyamasthu", 512, 114);
    ctx.fillText("We solicit your gracious presence", 512, 166);
    return c;
  });
}

export function getFamilyScrollTexture(side: "groom" | "bride"): THREE.CanvasTexture {
  return cached(`family-scroll-${side}`, () => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 1024;
    const ctx = c.getContext("2d")!;

    // Deep maroon silk backdrop
    const grad = ctx.createLinearGradient(0, 0, 768, 1024);
    grad.addColorStop(0, "#511821");
    grad.addColorStop(0.5, "#641f29");
    grad.addColorStop(1, "#441219");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 1024);

    // Double gold border
    ctx.strokeStyle = "#e2ba6d";
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 712, 968);
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 684, 940);

    // Lotus emblem
    ctx.fillStyle = "#e6c37a";
    ctx.beginPath();
    ctx.arc(384, 110, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = "#e6c37a";
    ctx.font = "600 22px Georgia, serif";
    ctx.fillText(side === "groom" ? "THE GROOM'S FAMILY" : "THE BRIDE'S FAMILY", 384, 210);

    ctx.font = "500 44px Georgia, serif";
    ctx.fillStyle = "#f7e3b5";
    ctx.fillText(side === "groom" ? "Chi. Shivashankar Chary" : "Chi. La. Sow. Tejashwini", 384, 300);

    ctx.font = "italic 30px Georgia, serif";
    ctx.fillStyle = "#e6c37a";
    ctx.fillText(side === "groom" ? "B.Tech. (Software)" : "MBA, Finance", 384, 355);

    ctx.fillRect(260, 400, 248, 2);

    ctx.font = "600 20px Georgia, serif";
    ctx.fillStyle = "#d4ad64";
    ctx.fillText(side === "groom" ? "ELDEST SON OF" : "ONLY DAUGHTER OF", 384, 465);

    ctx.font = "500 28px Georgia, serif";
    ctx.fillStyle = "#f7eed9";
    if (side === "groom") {
      ctx.fillText("Smt. & Sri Manthena Vijaya,", 384, 525);
      ctx.fillText("Bhoolaxmi - Ravinder Chary", 384, 570);
    } else {
      ctx.fillText("Sri Nampalli Damodhara Chary", 384, 525);
      ctx.fillText("& Smt. Vimala", 384, 570);
    }

    ctx.font = "600 20px Georgia, serif";
    ctx.fillStyle = "#d4ad64";
    ctx.fillText(side === "groom" ? "BLESSINGS & WITH BEST REGARDS" : "NAMPALLI FAMILY", 384, 655);

    ctx.font = "italic 23px Georgia, serif";
    ctx.fillStyle = "#f3e3c2";
    if (side === "groom") {
      ctx.fillText("Late Sri M. Kishayya & Varalaxmi", 384, 705);
      ctx.fillText("Poloju Varalaxmi-Charana Charyulu", 384, 745);
      ctx.fillText("Manthena Mallikharjun Chary", 384, 795);
      ctx.fillText("With best compliments from Near & Dear", 384, 835);
    } else {
      ctx.fillText("Warmly welcoming your gracious", 384, 710);
      ctx.fillText("presence & blessings", 384, 752);
    }

    return c;
  });
}

export function getBananaLeafTexture(): THREE.CanvasTexture {
  return cached("banana-leaf", () => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#4f8331");
    grad.addColorStop(0.5, "#679c3f");
    grad.addColorStop(1, "#3f6f25");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Midrib
    ctx.fillStyle = "#87b659";
    ctx.fillRect(0, 248, 1024, 14);

    // Parallel veins
    ctx.strokeStyle = "rgba(185, 224, 128, 0.24)";
    ctx.lineWidth = 3;
    for (let x = 10; x < 1024; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 250);
      ctx.lineTo(x + 28, 0);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, 260);
      ctx.lineTo(x + 28, 512);
      ctx.stroke();
    }
    return c;
  });
}

export function getWoodTableTexture(): THREE.CanvasTexture {
  return cached("wood-table", () => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#4d2312";
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? "rgba(25, 10, 4, 0.2)" : "rgba(140, 72, 32, 0.14)";
      ctx.fillRect(0, y, 512, 3);
    }
    return c;
  });
}
