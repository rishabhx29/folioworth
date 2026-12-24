import {
  drawCursorEmblem,
  drawGuilloche,
  finishPalette,
  money,
  percentOfBenchmark,
  serialFor,
  tierInfo,
} from "./card.js";

const FONT = '"Instrument Sans", "Helvetica Neue", Arial, sans-serif';
const MONO = '"JetBrains Mono", "Consolas", monospace';

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitFontSize(ctx, text, maxWidth, startPx, weight = 600, family = FONT, minPx = 36) {
  let size = startPx;
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minPx;
}

function ellipsize(ctx, text, maxWidth) {
  const str = String(text || "");
  if (ctx.measureText(str).width <= maxWidth) return str;
  let out = str;
  while (out.length > 4 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawFinishSurface(ctx, W, H, pal, finishId, pad = 0) {
  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  if (finishId === "alloy") {
    const metal = ctx.createLinearGradient(0, 0, W, H * 0.7);
    metal.addColorStop(0, "#ECECE6");
    metal.addColorStop(0.38, "#D2D2CA");
    metal.addColorStop(0.62, "#E3E3DC");
    metal.addColorStop(1, "#C4C4BC");
    ctx.fillStyle = metal;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 0; y < H; y += 4) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (finishId === "cadmium") {
    const light = ctx.createRadialGradient(W * 0.22, H * 0.08, 20, W * 0.22, H * 0.08, W * 0.75);
    light.addColorStop(0, "rgba(255, 255, 255, 0.32)");
    light.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  } else if (finishId === "graphite") {
    const light = ctx.createRadialGradient(W * 0.78, H * 0.25, 30, W * 0.78, H * 0.25, W * 0.65);
    light.addColorStop(0, "rgba(255, 212, 0, 0.09)");
    light.addColorStop(1, "rgba(255, 212, 0, 0)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  }

  if (pad > 0) {
    rr(ctx, pad, pad, W - pad * 2, H - pad * 2, 26);
    ctx.strokeStyle = pal.hairline;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMiniMark(ctx, x, y, size) {
  ctx.save();
  rr(ctx, x, y, size, size, size * 0.25);
  ctx.fillStyle = "#111111";
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 120, 120, 0.38)";
  ctx.lineWidth = 1;
  ctx.stroke();
  const s = size / 32;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(9.5, 7.5);
  ctx.lineTo(23.5, 17.2);
  ctx.lineTo(17.3, 17.2);
  ctx.lineTo(20.4, 23.6);
  ctx.lineTo(17.5, 25);
  ctx.lineTo(14.4, 18.5);
  ctx.lineTo(9.5, 23.9);
  ctx.closePath();
  ctx.fillStyle = "#FFD400";
  ctx.fill();
  ctx.restore();
}

export function renderCardCanvas(data, finishId = "cadmium") {
  const pal = finishPalette(finishId);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const host = String(data?.host || "portfolio");
  const worth = Number(data?.worth) || 0;
  const tier = tierInfo(data?.tier || "Sketch").name;
  const percent = percentOfBenchmark(worth, data);

  drawFinishSurface(ctx, W, H, pal, pal.id, 26);

  // Etched serial top-right
  ctx.font = `500 15px ${MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(serialFor(host), W - 76, 98);
  ctx.textAlign = "left";

  // Left column: avatar + host
  rr(ctx, 76, 68, 58, 58, 16);
  ctx.fillStyle = pal.avaBg;
  ctx.fill();
  ctx.font = `700 28px ${FONT}`;
  ctx.fillStyle = pal.avaInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText((host.replace(/^www\./, "").charAt(0) || "F").toUpperCase(), 105, 98);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.font = `600 30px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(ellipsize(ctx, host, 430), 152, 106);

  // Value block
  ctx.font = `500 23px ${FONT}`;
  ctx.fillStyle = pal.muted;
  ctx.fillText("Portfolio worth", 76, 244);

  ctx.fillStyle = pal.priceColor;
  const priceStr = money(worth);
  const priceSize = fitFontSize(ctx, priceStr, 560, 112, 600, FONT, 64);
  ctx.font = `600 ${priceSize}px ${FONT}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = "-3px";
  ctx.fillText(priceStr, 73, 338);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

  ctx.font = `600 34px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(tier, 76, 400);

  ctx.font = `400 23px ${FONT}`;
  ctx.fillStyle = pal.muted;
  ctx.fillText(`${percent}% of Brittany Chiang`, 76, 438);

  // Footer divider + brand
  ctx.beginPath();
  ctx.moveTo(76, 496);
  ctx.lineTo(628, 496);
  ctx.strokeStyle = pal.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawMiniMark(ctx, 76, 514, 34);
  ctx.font = `700 23px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText("FolioWorth", 122, 538);

  ctx.font = `400 16px ${MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textAlign = "right";
  ctx.fillText("folioworth.pages.dev", 628, 536);
  ctx.textAlign = "left";

  // Right medallion engraving + cursor sculpture
  drawGuilloche(ctx, host, 928, 316, 222, pal.guilloche, 1.65);
  drawCursorEmblem(ctx, 884, 248, 0.94, pal);

  return canvas;
}

export function renderBattleCanvas(battle, finishId = "cadmium") {
  const pal = finishPalette(finishId);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  drawFinishSurface(ctx, W, H, pal, pal.id, 26);

  drawMiniMark(ctx, 72, 64, 34);
  ctx.font = `700 23px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("FolioWorth", 118, 88);
  ctx.font = `400 18px ${MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textAlign = "right";
  ctx.fillText("PORTFOLIO BATTLE", W - 72, 88);
  ctx.textAlign = "left";

  const a = battle?.a || { host: "site-a.com", worth: 0, tier: "Sketch" };
  const b = battle?.b || { host: "site-b.com", worth: 0, tier: "Sketch" };

  const drawSide = (item, x, isWinner) => {
    ctx.save();
    ctx.font = `600 32px ${FONT}`;
    ctx.fillStyle = pal.ink;
    ctx.fillText(ellipsize(ctx, item.host || "unknown", 420), x, 214);

    ctx.font = `500 19px ${FONT}`;
    ctx.fillStyle = pal.muted;
    ctx.fillText(isWinner ? "WINNER" : "VALUE", x, 256);

    ctx.fillStyle = isWinner ? pal.priceColor : pal.muted;
    const pStr = money(item.worth);
    const pSize = fitFontSize(ctx, pStr, 450, 86, 600, FONT, 48);
    ctx.font = `600 ${pSize}px ${FONT}`;
    ctx.fillText(pStr, x, 348);

    ctx.font = `600 26px ${FONT}`;
    ctx.fillStyle = pal.ink;
    ctx.fillText(`${tierInfo(item.tier).name} · ${percentOfBenchmark(item.worth, item)}%`, x, 398);

    if (isWinner) {
      rr(ctx, x, 426, 210, 6, 3);
      ctx.fillStyle = pal.cursorFront === "#111111" ? "#111111" : "#FFD400";
      ctx.fill();
    }
    ctx.restore();
  };

  const aWins = battle.winner === "a";
  const bWins = battle.winner === "b";
  drawSide(a, 76, aWins);
  drawSide(b, 668, bWins);

  // Center VS medallion
  ctx.beginPath();
  ctx.arc(600, 290, 48, 0, Math.PI * 2);
  ctx.fillStyle = pal.cursorFront === "#111111" ? "#111111" : "#FFD400";
  ctx.fill();
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = pal.cursorFront === "#111111" ? "#FFD400" : "#111111";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("VS", 600, 292);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.beginPath();
  ctx.moveTo(76, 506);
  ctx.lineTo(W - 76, 506);
  ctx.strokeStyle = pal.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = pal.ink;
  const footer = battle.winner === "draw" ? "A dead heat on the scale" : `Margin: ${money(battle.gap || Math.abs((a.worth || 0) - (b.worth || 0)))}`;
  ctx.fillText(footer, 76, 550);
  ctx.font = `400 16px ${MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textAlign = "right";
  ctx.fillText("folioworth.pages.dev", W - 76, 549);
  ctx.textAlign = "left";

  return canvas;
}

function downloadCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not render the image."));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve(blob.size);
    }, "image/png");
  });
}

function copyCanvas(canvas) {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    return Promise.reject(new Error("Image clipboard not supported"));
  }
  const blobPromise = new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Empty image"))), "image/png");
  });
  return navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromise })]);
}

export { downloadCanvas, copyCanvas };
