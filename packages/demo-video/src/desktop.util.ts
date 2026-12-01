import {
  CONTENT_HEIGHT,
  CONTENT_WIDTH,
  DESKTOP_HEIGHT,
  DESKTOP_WIDTH,
  MENU_BAR_HEIGHT,
  OUTPUT_HEIGHT,
  OUTPUT_WIDTH,
  TITLE_BAR_HEIGHT,
  WINDOW_RADIUS,
  WINDOW_X,
  WINDOW_Y,
} from "./demo.constant.ts";

/** Escapes text for SVG content and attribute values. */
export const escapeXml = ({ text }: { readonly text: string }) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

/**
 * An original wallpaper: soft colour fields in Cave's warm and teal tones,
 * blurred together. `width` and `height` set its size.
 */
export const wallpaperSvg = ({
  height,
  width,
}: {
  readonly height: number;
  readonly width: number;
}) => {
  const fields = [
    { color: "#d6782c", r: 0.55, x: 0.15, y: 0.95 },
    { color: "#245860", r: 0.6, x: 0.85, y: 0.15 },
    { color: "#7a4028", r: 0.45, x: 0.55, y: 0.65 },
    { color: "#e6aa5a", r: 0.5, x: 0.95, y: 0.9 },
    { color: "#3c466e", r: 0.4, x: 0.25, y: 0.1 },
  ];
  const gradients = fields
    .map(
      ({ color }, index) =>
        `<radialGradient id="field${index}"><stop offset="0" stop-color="${color}" stop-opacity="0.85"/><stop offset="0.55" stop-color="${color}" stop-opacity="0.45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
    )
    .join("");
  const ellipses = fields
    .map(
      ({ r, x, y }, index) =>
        `<ellipse cx="${x * width}" cy="${y * height}" rx="${r * width * 1.6}" ry="${r * height * 1.6}" fill="url(#field${index})"/>`
    )
    .join("");
  const blur = Math.round(width / 128);
  return {
    body: `<rect width="${width}" height="${height}" fill="#12161a"/><g filter="url(#wallBlur)">${ellipses}</g>`,
    defs: `${gradients}<filter id="wallBlur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${blur}"/></filter>`,
  };
};

/** Wi-Fi and battery, drawn to the left of `right`, on a menu bar of the given height. */
export const statusIconsSvg = ({ right }: { readonly right: number }) => {
  const batteryX = right - 64;
  const wifiX = batteryX - 44;
  const arcs = [22, 15, 8]
    .map(
      (r) =>
        `<path d="M ${wifiX - r * Math.SQRT1_2} ${34 - r * Math.SQRT1_2} A ${r} ${r} 0 0 1 ${wifiX + r * Math.SQRT1_2} ${34 - r * Math.SQRT1_2}" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>`
    )
    .join("");
  return `${arcs}<circle cx="${wifiX}" cy="34" r="3" fill="#ffffff"/><rect x="${batteryX}" y="15" width="50" height="18" rx="5" fill="none" stroke="#ffffff" stroke-width="2"/><rect x="${batteryX + 4}" y="19" width="34" height="10" rx="2" fill="#ffffff"/><rect x="${batteryX + 52}" y="21" width="3" height="6" fill="#ffffff"/>`;
};

/**
 * The desktop behind one take: wallpaper, a menu bar showing the active app,
 * and the app's window (shadow, title bar, traffic lights, title). The take's
 * content is laid over the window's content area afterwards.
 */
export const desktopSvg = ({
  app,
  barColor,
  clock,
  title,
}: {
  readonly app: string;
  readonly barColor: string;
  readonly clock: string;
  readonly title: string;
}) => {
  const wallpaper = wallpaperSvg({ height: DESKTOP_HEIGHT, width: DESKTOP_WIDTH });
  const windowHeight = TITLE_BAR_HEIGHT + CONTENT_HEIGHT;
  const menus = ["File", "Edit", "View", "Window", "Help"]
    .map((menu, index) => `<tspan dx="${index === 0 ? 46 : 42}">${menu}</tspan>`)
    .join("");
  const clockWidth = clock.length * 15.5;
  const lights = ["#ff5f57", "#febc2e", "#28c840"]
    .map(
      (color, index) =>
        `<circle cx="${WINDOW_X + 40 + index * 40}" cy="${WINDOW_Y + TITLE_BAR_HEIGHT / 2}" r="12" fill="${color}"/>`
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${DESKTOP_WIDTH}" height="${DESKTOP_HEIGHT}" viewBox="0 0 ${DESKTOP_WIDTH} ${DESKTOP_HEIGHT}">
<defs>${wallpaper.defs}<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="60"/></filter></defs>
${wallpaper.body}
<rect width="${DESKTOP_WIDTH}" height="${MENU_BAR_HEIGHT}" fill="#1e1e22" fill-opacity="0.55"/>
<text x="44" y="${MENU_BAR_HEIGHT / 2 + 9}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="27" font-weight="500" fill="#f0f0f0"><tspan font-weight="700" fill="#ffffff">${escapeXml({ text: app })}</tspan>${menus}</text>
<text x="${DESKTOP_WIDTH - 44}" y="${MENU_BAR_HEIGHT / 2 + 9}" text-anchor="end" font-family="Inter, Helvetica, Arial, sans-serif" font-size="27" font-weight="500" fill="#ffffff">${escapeXml({ text: clock })}</text>
${statusIconsSvg({ right: DESKTOP_WIDTH - 44 - clockWidth - 26 })}
<rect x="${WINDOW_X - 6}" y="${WINDOW_Y + 30}" width="${CONTENT_WIDTH + 12}" height="${windowHeight + 30}" rx="${WINDOW_RADIUS + 10}" fill="#000000" fill-opacity="0.75" filter="url(#shadow)"/>
<rect x="${WINDOW_X}" y="${WINDOW_Y}" width="${CONTENT_WIDTH}" height="${windowHeight}" rx="${WINDOW_RADIUS}" fill="${barColor}"/>
<rect x="${WINDOW_X}" y="${WINDOW_Y + TITLE_BAR_HEIGHT - 1}" width="${CONTENT_WIDTH}" height="1" fill="#000000" fill-opacity="0.3"/>
${lights}
<text x="${WINDOW_X + CONTENT_WIDTH / 2}" y="${WINDOW_Y + TITLE_BAR_HEIGHT / 2 + 9}" text-anchor="middle" font-family="Inter, Helvetica, Arial, sans-serif" font-size="26" font-weight="600" fill="#c8c8c4">${escapeXml({ text: title })}</text>
<rect x="${WINDOW_X - 1}" y="${WINDOW_Y - 1}" width="${CONTENT_WIDTH + 2}" height="${windowHeight + 2}" rx="${WINDOW_RADIUS + 1}" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2"/>
</svg>`;
};

/** White where the take's content shows: the content area with its bottom corners rounded. */
export const contentMaskSvg = () => {
  const w = CONTENT_WIDTH;
  const h = CONTENT_HEIGHT;
  const r = WINDOW_RADIUS;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#000000"/><path d="M0 0 H${w} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} Z" fill="#ffffff"/></svg>`;
};

/** The end card: the wallpaper dimmed, the product's icon, the feature name and a line under it. */
export const endCardSvg = ({
  iconDataUri,
  subtitle,
  title,
}: {
  readonly iconDataUri?: string;
  readonly subtitle: string;
  readonly title: string;
}) => {
  const wallpaper = wallpaperSvg({ height: OUTPUT_HEIGHT, width: OUTPUT_WIDTH });
  const icon =
    iconDataUri === undefined
      ? ""
      : `<image href="${iconDataUri}" x="${(OUTPUT_WIDTH - 148) / 2}" y="330" width="148" height="148" style="image-rendering:pixelated"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OUTPUT_WIDTH}" height="${OUTPUT_HEIGHT}" viewBox="0 0 ${OUTPUT_WIDTH} ${OUTPUT_HEIGHT}">
<defs>${wallpaper.defs}</defs>
${wallpaper.body}
<rect width="${OUTPUT_WIDTH}" height="${OUTPUT_HEIGHT}" fill="#0a0c0b" fill-opacity="0.45"/>
${icon}
<text x="${OUTPUT_WIDTH / 2}" y="590" text-anchor="middle" font-family="Pxlvetica, 'Geist Pixel Square', monospace" font-size="92" fill="#f3e4bd">${escapeXml({ text: title })}</text>
<text x="${OUTPUT_WIDTH / 2}" y="660" text-anchor="middle" font-family="'Geist Pixel Square', monospace" font-size="30" fill="#c8bea0">${escapeXml({ text: subtitle })}</text>
</svg>`;
};
