import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { fileURLToPath } from "node:url";
import { COLUMN_PARTS, COUNTRIES, DEFAULT_COUNTRY, IMAGE_VERSIONS, PARTS, THEMES, THEMES_V2 } from "../signature-config.js";

for (const face of ["Regular", "Bold", "Italic", "BoldItalic"]) {
  const registered = GlobalFonts.registerFromPath(fileURLToPath(new URL("../fonts/LiberationSans-" + face + ".ttf", import.meta.url)));
  if (!registered) throw new Error("Signature font could not be loaded");
}
// Version 2 uses Inter (brand typeface for information), registered under one alias.
for (const face of ["Medium", "MediumItalic", "SemiBold", "SemiBoldItalic"]) {
  const registered = GlobalFonts.registerFromPath(fileURLToPath(new URL("../fonts/Inter-" + face + ".ttf", import.meta.url)), "Spraga Inter");
  if (!registered) throw new Error("Signature font could not be loaded");
}

const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const clean = text => text.replace(/[\r\n\t\u0000-\u001f]/g, " ");

export function parseImageRequest(url) {
  const query = url.searchParams;
  const theme = query.get("theme");
  const part = query.get("part");
  const inversion = query.get("i");
  const version = query.get("v");
  const themes = version === "1" ? THEMES : THEMES_V2;
  if (url.search.length > 7000 || !IMAGE_VERSIONS.includes(version) || !owns(themes, theme) || !(owns(PARTS, part) || (version === "2" && owns(COLUMN_PARTS, part))) || !["0", "1"].includes(inversion)
    || (version === "2" && themes[theme].transparent && inversion === "1")) {
    throw new TypeError("Invalid image parameters");
  }
  const name = query.get("n") || "YOUR NAME";
  const phone = query.get("p") || "";
  if (name.length > 160 || phone.length > 64) throw new TypeError("Signature text is too long");
  let runs;
  try { runs = JSON.parse(query.get("r") || '[{"text":"POSITION / DIRECTION / COUNTRY"}]'); }
  catch { throw new TypeError("Invalid role formatting"); }
  if (!Array.isArray(runs) || runs.length > 64 || runs.some(run => !run || typeof run !== "object" || typeof run.text !== "string" || ["bold", "italic", "underline", "strike"].some(key => key in run && typeof run[key] !== "boolean")) || runs.reduce((sum, run) => sum + run.text.length, 0) > 300) {
    throw new TypeError("Invalid role formatting");
  }
  const contact = query.get("c") || "empty";
  if (!["phone", "website", "instagram", "linkedin", "empty"].includes(contact)) throw new TypeError("Invalid contact");
  // Version 2: website and Instagram labels depend on the market; only short handle-like text.
  let label = null;
  if (version === "2" && ["website", "instagram"].includes(contact)) {
    label = query.get("t") || COUNTRIES[DEFAULT_COUNTRY][contact].text;
    if (!/^[A-Z0-9@._-]{1,40}$/.test(label)) throw new TypeError("Invalid contact label");
  }
  return { version, theme, part, inverted: inversion === "1", name: clean(name), phone: clean(phone), runs: runs.map(run => ({ ...run, text: clean(run.text) })), contact, label };
}

function font(run, size) {
  return (run.italic ? "italic " : "") + (run.bold ? "bold " : "") + size + 'px "Liberation Sans"';
}

// Inter: Medium for information, SemiBold for the name and bold role runs (two weights per layout).
function fontV2(run, size) {
  return (run.italic ? "italic " : "") + (run.bold ? "600 " : "500 ") + size + 'px "Spraga Inter"';
}

function drawText(context, runs, x, baseline, baseSize, minimumSize, maxWidth, color, fontFor = font) {
  const font = fontFor;
  const measure = size => runs.reduce((width, run) => {
    context.font = font(run, size);
    return width + context.measureText(run.text).width;
  }, 0);
  let size = baseSize;
  while (size > minimumSize && measure(size) > maxWidth) size -= 0.5;
  context.save();
  context.beginPath();
  context.rect(x, baseline - baseSize - 2, maxWidth, baseSize + 7);
  context.clip();
  context.fillStyle = color;
  context.strokeStyle = color;
  context.textBaseline = "alphabetic";
  context.lineWidth = Math.max(0.7, size / 16);
  for (const run of runs) {
    context.font = font(run, size);
    const width = context.measureText(run.text).width;
    context.fillText(run.text, x, baseline);
    for (const y of [run.underline && baseline + 1.5, run.strike && baseline - size * 0.3].filter(value => value !== false)) {
      context.beginPath(); context.moveTo(x, y); context.lineTo(x + width, y); context.stroke();
    }
    x += width;
  }
  context.restore();
}

export async function renderSignaturePart(model) {
  if (model.version === "2") return renderSignaturePartV2(model);
  const part = PARTS[model.part];
  const palette = THEMES[model.theme];
  const background = model.inverted ? palette.foreground : palette.background;
  const foreground = model.inverted ? palette.background : palette.foreground;
  const variant = model.inverted ? "inverted" : "normal";
  const canvas = createCanvas(part.width * 2, part.height * 2);
  const context = canvas.getContext("2d");
  context.scale(2, 2);
  context.translate(-part.x, -part.y);
  context.beginPath();
  context.roundRect(0, 0, 594, 147, 20);
  context.clip();
  context.fillStyle = background;
  context.fillRect(0, 0, 594, 147);

  if (model.part === "left") {
    const highResolution = ["original", "lemon", "pomegranate", "apple"].includes(model.theme) ? "-448" : "";
    const logo = await loadImage(fileURLToPath(new URL("../assets/" + model.theme + "-" + variant + "-logo" + highResolution + ".png", import.meta.url)));
    context.drawImage(logo, 18, 18, 112, 112);
  } else if (model.part === "header") {
    drawText(context, [{ text: model.name, bold: true }], 148, 38, 16, 10, 428, foreground);
    drawText(context, model.runs, 148, 58, 12, 10, 428, foreground);
  } else if (model.part.startsWith("contact") && model.contact !== "empty") {
    const icon = await loadImage(fileURLToPath(new URL("../assets/" + model.theme + "-" + variant + "-" + model.contact + ".png", import.meta.url)));
    const x = part.x + (part.x === 148 ? 4 : 0);
    context.drawImage(icon, x, part.y + 2.5, 15, 15);
    const text = { phone: model.phone, website: "SPRAGA.FR", instagram: "@SPRAGA.FR", linkedin: "LINKEDIN" }[model.contact];
    drawText(context, [{ text }], x + 19, part.y + 14, 12, 9, part.width - (x - part.x) - 22, foreground);
  }
  return canvas.toBuffer("image/png");
}

// Contact icons for version 2: Magnific brand-style masks (tools/make-v2-icons.py), tinted
// with the theme colour so one file serves every theme and the transparent variant.
async function drawContactIcon(context, kind, x, y, size, color) {
  const mask = await loadImage(fileURLToPath(new URL("../assets/v2-contact-" + kind + ".png", import.meta.url)));
  const pixels = size * 4;
  const scratch = createCanvas(pixels, pixels);
  const c = scratch.getContext("2d");
  c.drawImage(mask, 0, 0, pixels, pixels);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, pixels, pixels);
  context.drawImage(scratch, x, y, size, size);
}

// Version 2: Brand/Accent themes, Inter, brand contact icons, market links, transparent theme.
async function renderSignaturePartV2(model) {
  const part = PARTS[model.part] || COLUMN_PARTS[model.part];
  const palette = THEMES_V2[model.theme];
  const background = palette.transparent ? null : (model.inverted ? palette.foreground : palette.background);
  const foreground = palette.transparent ? palette.foreground : (model.inverted ? palette.background : palette.foreground);
  const canvas = createCanvas(part.width * 2, part.height * 2);
  const context = canvas.getContext("2d");
  context.scale(2, 2);
  context.translate(-part.x, -part.y);
  context.beginPath();
  context.roundRect(0, 0, 594, 147, 20);
  context.clip();
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, 594, 147);
  }

  if (model.part === "left") {
    const file = palette.transparent ? model.theme + "-logo.png" : model.theme + "-" + (model.inverted ? "inverted" : "normal") + "-logo.png";
    const logo = await loadImage(fileURLToPath(new URL("../assets/" + file, import.meta.url)));
    context.drawImage(logo, 18, 18, 112, 112);
  } else if (model.part === "header") {
    drawText(context, [{ text: model.name, bold: true }], 148, 39, 17, 10, 428, foreground, fontV2);
    drawText(context, model.runs, 148, 59, 12.5, 9.5, 428, foreground, fontV2);
  } else if ((model.part.startsWith("contact") || model.part.startsWith("row")) && model.contact !== "empty") {
    const x = part.x + (part.x === 148 ? 2 : 0);
    await drawContactIcon(context, model.contact, x, part.y + 2, 16, foreground);
    const text = { phone: model.phone, website: model.label, instagram: model.label, linkedin: "LINKEDIN" }[model.contact];
    drawText(context, [{ text }], x + 22, part.y + 14, 11.5, 9, part.width - (x - part.x) - 26, foreground, fontV2);
  }
  return canvas.toBuffer("image/png");
}
