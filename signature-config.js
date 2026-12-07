// Shared by the generator and PNG renderer.

// Version 1 palettes (flavor colors). Kept unchanged so signatures installed
// before version 2 keep rendering exactly as they did. Not offered in the UI.
export const THEMES = {
  original: { label: "Original", background: "#CDAF32", foreground: "#6C3520" },
  lemon: { label: "Lemon", background: "#F0EA35", foreground: "#366132" },
  pomegranate: { label: "Granate", background: "#EA89A8", foreground: "#7C124C" },
  apple: { label: "Apple", background: "#69AC3E", foreground: "#042F20" },
  mint: { label: "Mint", background: "#D6F6B3", foreground: "#E20303" },
  mango: { label: "Mango", background: "#F0A80B", foreground: "#9E371A" },
  peach: { label: "Peach", background: "#FFF5AD", foreground: "#9E243D" }
};

// Version 2 themes: Brand and Accent palettes from the Spraga guidelines,
// only pairs with at least 4.5:1 text contrast (WCAG AA for small text).
// Names follow the guidelines' color names. "transparent" has no background:
// the logo, text and icons use Amber, which reads on light and dark mail.
export const THEMES_V2 = {
  "nectar-pit": { label: "Nectar / Pit", palette: "Accent", background: "#FFF5AD", foreground: "#9E243D", contrast: 6.8 },
  "husk-greeny": { label: "Husk / Greeny", palette: "Brand", background: "#FFF478", foreground: "#366132", contrast: 6.3 },
  "zest-greeny": { label: "Zest / Greeny", palette: "Brand", background: "#F8E006", foreground: "#366132", contrast: 5.4 },
  "husk-umber": { label: "Husk / Umber", palette: "Brand", background: "#FFF478", foreground: "#746901", contrast: 4.9 },
  "amber-transparent": { label: "Transparent / Amber", palette: "Accent", background: null, foreground: "#D66931", transparent: true }
};

export const DEFAULT_THEME_V2 = "husk-greeny";

// Website and Instagram per market; LinkedIn is shared.
// website: null = the market has no site yet, so the signature shows no website line
// (the other contacts move up and the logo is not linked). Add the market's site here
// when it exists. instagram: null falls back to the French Instagram for now.
export const COUNTRIES = {
  fr: { label: "France", website: { text: "SPRAGA.FR", href: "https://spraga.fr" }, instagram: { text: "@SPRAGA.FR", href: "https://www.instagram.com/spraga.fr/" } },
  de: { label: "Germany", website: null, instagram: { text: "@SPRAGA.DE", href: "https://www.instagram.com/spraga.de/" } },
  ua: { label: "Ukraine", website: null, instagram: null },
  cz: { label: "Czech Republic", website: null, instagram: null },
  pt: { label: "Portugal", website: null, instagram: null },
  es: { label: "Spain", website: null, instagram: null }
};
export const DEFAULT_COUNTRY = "fr";
export const LINKEDIN = { text: "LINKEDIN", href: "https://www.linkedin.com/company/spraga" };

export function countryLinks(code) {
  const country = COUNTRIES[code] || COUNTRIES[DEFAULT_COUNTRY];
  const fallback = COUNTRIES[DEFAULT_COUNTRY];
  return {
    website: country.website || null,
    instagram: country.instagram || fallback.instagram,
    linkedin: LINKEDIN
  };
}

// Increment the image version if the renderer changes. Old emails keep their URLs.
// "1" = flavor themes + Liberation Sans; "2" = Brand/Accent themes, Inter, brand icons.
export const IMAGE_VERSION = "2";
export const IMAGE_VERSIONS = ["1", "2"];
export const PARTS = {
  left: { x: 0, y: 0, width: 148, height: 147 },
  header: { x: 148, y: 0, width: 446, height: 73 },
  contact0: { x: 148, y: 73, width: 144, height: 20 },
  contact1: { x: 292, y: 73, width: 302, height: 20 },
  contact2: { x: 148, y: 93, width: 144, height: 20 },
  contact3: { x: 292, y: 93, width: 302, height: 20 },
  footer: { x: 148, y: 113, width: 446, height: 34 }
};
// Version 2 only: contacts in one column (used when the market has no website).
// Each contact gets a full-width row; with three rows the bottom padding shrinks to footerShort.
export const COLUMN_PARTS = {
  row0: { x: 148, y: 73, width: 446, height: 20 },
  row1: { x: 148, y: 93, width: 446, height: 20 },
  row2: { x: 148, y: 113, width: 446, height: 20 },
  footerShort: { x: 148, y: 133, width: 446, height: 14 }
};
