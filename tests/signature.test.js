import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { GET, HEAD } from "../api/signature-image.js";
import { COUNTRIES, IMAGE_VERSION, PARTS, THEMES, THEMES_V2, countryLinks } from "../signature-config.js";

// Version 1 stays frozen: signatures installed before version 2 keep their URLs.
function request(parameters = {}) {
  const url = new URL("https://signature.test/api/signature-image");
  for (const [key, value] of Object.entries({ v: "1", theme: "original", i: "0", part: "header", ...parameters })) url.searchParams.set(key, value);
  return new Request(url);
}

function requestV2(parameters = {}) {
  return request({ v: "2", theme: "husk-greeny", ...parameters });
}

const rgb = hex => hex.slice(1).match(/../g).map(value => parseInt(value, 16));

async function renderCard(make, parameters) {
  const card = createCanvas(1188, 294);
  const context = card.getContext("2d");
  const contacts = ["phone", "website", "instagram", "linkedin"];
  for (const [part, geometry] of Object.entries(PARTS)) {
    const c = part.startsWith("contact") ? contacts[Number(part.slice(-1))] : "empty";
    const response = await GET(make({ part, c, n: "Ірина Коваль", p: "+33 6 12 34 56 78", r: JSON.stringify([{ text: "Sales / Ukraine", bold: true }]), ...parameters }));
    assert.equal(response.status, 200, part);
    assert.equal(response.headers.get("content-type"), "image/png");
    const image = await loadImage(Buffer.from(await response.arrayBuffer()));
    assert.equal(image.width, geometry.width * 2);
    assert.equal(image.height, geometry.height * 2);
    context.drawImage(image, geometry.x * 2, geometry.y * 2);
  }
  return context;
}

function countColor(context, color, x, y, width, height) {
  const pixels = context.getImageData(x, y, width, height).data;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) if (rgb(color).every((value, channel) => value === pixels[i + channel]) && pixels[i + 3] === 255) count++;
  return count;
}

test("all 14 palettes render exact background and text pixels, with seamless image slices", async () => {
  for (const [theme, palette] of Object.entries(THEMES)) for (const inverted of [false, true]) {
    const bg = inverted ? palette.foreground : palette.background;
    const fg = inverted ? palette.background : palette.foreground;
    const card = createCanvas(1188, 294);
    const context = card.getContext("2d");
    for (const [part, geometry] of Object.entries(PARTS)) {
      const response = await GET(request({ theme, i: inverted ? "1" : "0", part, n: "Ірина Коваль", r: JSON.stringify([{ text: "Sales / Ukraine", bold: true, italic: true, underline: true, strike: true }]), c: "website" }));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "image/png");
      const image = await loadImage(Buffer.from(await response.arrayBuffer()));
      assert.equal(image.width, geometry.width * 2);
      assert.equal(image.height, geometry.height * 2);
      context.drawImage(image, geometry.x * 2, geometry.y * 2);
    }
    assert.deepEqual([...context.getImageData(400, 20, 1, 1).data], [...rgb(bg), 255]);
    const namePixels = context.getImageData(296, 44, 856, 40).data;
    let exactForeground = 0;
    for (let i = 0; i < namePixels.length; i += 4) if (rgb(fg).every((value, channel) => value === namePixels[i + channel]) && namePixels[i + 3] === 255) exactForeground++;
    assert(exactForeground > 50, theme + " name must retain its foreground color");
    const pixels = context.getImageData(40, 40, 1108, 214).data;
    for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255, theme + " image slices must not leave gaps");
    assert.equal(context.getImageData(0, 0, 1, 1).data[3], 0, "outer corner remains transparent");
  }
});

test("malformed/oversized input is rejected without rendering or caching", async () => {
  for (const parameters of [
    { theme: "__proto__" }, { theme: "../fonts" }, { part: "constructor" },
    { i: "2" }, { v: "future" }, { n: "x".repeat(161) }, { p: "1".repeat(65) },
    { r: "null" }, { r: "{}" }, { r: "[null]" }, { r: '[{"text":123}]' },
    { r: JSON.stringify([{ text: "x".repeat(301) }]) }, { r: '[{"text":"role","bold":"yes"}]' },
    { c: "https://example.com/tracker.png" }
  ]) {
    const response = await GET(request(parameters));
    assert.equal(response.status, 400, JSON.stringify(parameters));
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});

test("image URLs are immutable, deterministic, conditional and HEAD requests work", async () => {
  const first = await GET(request({ n: '<script>alert("x")</script> & Ірина' }));
  const second = await GET(request({ n: '<script>alert("x")</script> & Ірина' }));
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), Buffer.from(await second.arrayBuffer()));
  assert.match(first.headers.get("cache-control"), /immutable/);
  const conditional = request({ n: '<script>alert("x")</script> & Ірина' });
  conditional.headers.set("if-none-match", first.headers.get("etag"));
  assert.equal((await GET(conditional)).status, 304);
  const head = await HEAD(request());
  assert.equal(head.status, 200);
  assert.equal((await head.arrayBuffer()).byteLength, 0);
});

test("version 2: Brand/Accent themes render exact colours, seamless slices and brand icons", async () => {
  assert.equal(IMAGE_VERSION, "2");
  for (const [theme, palette] of Object.entries(THEMES_V2)) for (const inverted of palette.transparent ? [false] : [false, true]) {
    const bg = inverted ? palette.foreground : palette.background;
    const fg = inverted ? palette.background : palette.foreground;
    const context = await renderCard(requestV2, { theme, i: inverted ? "1" : "0", t: "SPRAGA.FR" });
    assert(countColor(context, fg, 296, 44, 856, 40) > 50, theme + " name must use the foreground colour");
    assert(countColor(context, fg, 300, 150, 32, 32) > 100, theme + " phone icon must be drawn in the foreground colour");
    if (palette.transparent) {
      assert.equal(context.getImageData(800, 20, 1, 1).data[3], 0, "transparent theme has no background");
      assert(countColor(context, fg, 60, 60, 180, 180) > 5000, "transparent theme logo blob is Amber");
    } else {
      assert.deepEqual([...context.getImageData(400, 20, 1, 1).data], [...rgb(bg), 255]);
      const pixels = context.getImageData(40, 40, 1108, 214).data;
      for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255, theme + " image slices must not leave gaps");
    }
    assert.equal(context.getImageData(0, 0, 1, 1).data[3], 0, "outer corner remains transparent");
  }
});

test("version 2: only Brand/Accent themes, every pair at least 4.5:1", () => {
  const luminance = hex => {
    const [r, g, b] = rgb(hex).map(value => { value /= 255; return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [theme, palette] of Object.entries(THEMES_V2)) {
    assert(["Brand", "Accent"].includes(palette.palette), theme);
    if (palette.transparent) continue;
    const [a, b] = [luminance(palette.background), luminance(palette.foreground)].sort((x, y) => y - x);
    assert((a + 0.05) / (b + 0.05) >= 4.5, theme + " contrast");
  }
});

test("version 2: markets without a site have no website; Instagram falls back to France; labels are validated", async () => {
  for (const code of Object.keys(COUNTRIES)) {
    const links = countryLinks(code);
    assert.equal(Boolean(links.website), Boolean(COUNTRIES[code].website), code + " website");
    for (const kind of ["website", "instagram"]) {
      if (!links[kind]) continue;
      assert.match(links[kind].text, /^[A-Z0-9@._-]{1,40}$/, code + " " + kind);
      assert.match(links[kind].href, /^https:\/\//, code + " " + kind);
    }
  }
  assert.equal(countryLinks("fr").website.href, "https://spraga.fr");
  for (const code of ["de", "ua", "cz", "pt", "es"]) assert.equal(countryLinks(code).website, null, code);
  assert.deepEqual(countryLinks("unknown"), countryLinks("fr"));
  for (const parameters of [
    { c: "website", t: "<b>x</b>" }, { c: "instagram", t: "spraga.de" }, { c: "website", t: "X".repeat(41) },
    { theme: "amber-transparent", i: "1" }, { theme: "original" }, { theme: "__proto__" }
  ]) {
    const response = await GET(requestV2({ part: "contact1", ...parameters }));
    assert.equal(response.status, 400, JSON.stringify(parameters));
  }
  const response = await GET(requestV2({ part: "contact1", c: "instagram", t: "@SPRAGA.DE" }));
  assert.equal(response.status, 200);
  const version1 = await GET(request({ theme: "husk-greeny" }));
  assert.equal(version1.status, 400, "version 1 keeps its own theme list");
});

test("version 2: column layout parts render for v2 only and add up to the signature height", async () => {
  const { COLUMN_PARTS } = await import("../signature-config.js");
  assert.equal(COLUMN_PARTS.row0.y, PARTS.contact0.y);
  assert.equal(COLUMN_PARTS.footerShort.y + COLUMN_PARTS.footerShort.height, 147);
  assert.equal(COLUMN_PARTS.row1.y + COLUMN_PARTS.row1.height, PARTS.footer.y);
  for (const [part, extra] of [["row0", { c: "phone", p: "+380 67 123 45 67" }], ["row1", { c: "instagram", t: "@SPRAGA.FR" }], ["row2", { c: "linkedin" }], ["footerShort", {}]]) {
    const response = await GET(requestV2({ part, ...extra }));
    assert.equal(response.status, 200, part);
    const image = await loadImage(Buffer.from(await response.arrayBuffer()));
    assert.equal(image.width, COLUMN_PARTS[part].width * 2, part);
    assert.equal(image.height, COLUMN_PARTS[part].height * 2, part);
  }
  const v1 = await GET(request({ part: "row0" }));
  assert.equal((await GET(request({ part: "contact0" }))).status, 200);
  assert.equal(v1.status, 400);
});
