import { WRAPPED_YEAR } from "$lib/config";

export const EXPORT_WIDTH = 540;
export const EXPORT_HEIGHT = 960;
const EXPORT_SCALE = 2; // 1080x1920 HD story export

const GOOGLE_FONTS_MARKER = "fonts.googleapis.com";

// Cached across exports in the same session so repeat shares are near-instant.
let embeddedFontCssPromise: Promise<string> | null = null;
const imageDataUrlCache = new Map<string, Promise<string | null>>();

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

function fetchAsDataUrl(url: string): Promise<string | null> {
    if (!url) return Promise.resolve(null);
    if (url.startsWith("data:")) return Promise.resolve(url);

    let hit = imageDataUrlCache.get(url);
    if (!hit) {
        hit = fetch(url, { credentials: "same-origin" })
            .then((res) => (res.ok ? res.blob() : null))
            .then((blob) => (blob ? blobToDataUrl(blob) : null))
            .catch(() => null);
        if (imageDataUrlCache.size > 160) {
            const oldest = imageDataUrlCache.keys().next().value;
            if (oldest) imageDataUrlCache.delete(oldest);
        }
        imageDataUrlCache.set(url, hit);
    }
    return hit;
}

/**
 * Fetch the active Google Fonts CSS and inline its .woff2 files as base64 data URIs
 * so SVG <foreignObject> renders Big Shoulders Display/Text identically to the live page.
 */
function getEmbeddedFontCss(): Promise<string> {
    if (embeddedFontCssPromise) return embeddedFontCssPromise;

    embeddedFontCssPromise = (async () => {
        const link = document.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href*="${GOOGLE_FONTS_MARKER}"]`);
        const href =
            link?.href ||
            "https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;700;800;900&family=Big+Shoulders+Text:wght@600;700;800&display=swap";

        try {
            const res = await fetch(href);
            if (!res.ok) return "";
            const css = await res.text();
            const urls = [...new Set([...css.matchAll(/url\((https?:[^)]+)\)/g)].map((m) => m[1].replace(/['"]/g, "")))];
            const replacements = new Map<string, string>();

            await Promise.all(
                urls.map(async (fontUrl) => {
                    try {
                        const fr = await fetch(fontUrl);
                        if (!fr.ok) return;
                        const dataUrl = await blobToDataUrl(await fr.blob());
                        replacements.set(fontUrl, dataUrl);
                    } catch {
                        // Skip individual font subset on network error
                    }
                })
            );

            return css.replace(/url\((https?:[^)]+)\)/g, (full, rawUrl: string) => {
                const clean = rawUrl.replace(/['"]/g, "");
                const inlined = replacements.get(clean);
                return inlined ? `url("${inlined}")` : full;
            });
        } catch {
            return "";
        }
    })();

    return embeddedFontCssPromise;
}

const VIEWPORT_UNIT = /(-?\d*\.?\d+)(dvh|svh|lvh|vh|dvw|svw|lvw|vw|vmin|vmax)\b/g;

/**
 * Viewport units -> px for the 540x960 export frame. Engines disagree about the viewport of an
 * SVG image (Firefox uses its rasterised size, so 38vw comes out twice as large), so resolve them here.
 */
function resolveViewportUnits(css: string): string {
    return css.replace(VIEWPORT_UNIT, (_m, n: string, unit: string) => {
        const base = unit === "vmin" ? Math.min(EXPORT_WIDTH, EXPORT_HEIGHT)
            : unit === "vmax" ? Math.max(EXPORT_WIDTH, EXPORT_HEIGHT)
            : unit.endsWith("w") ? EXPORT_WIDTH : EXPORT_HEIGHT;
        return `${+((parseFloat(n) * base) / 100).toFixed(3)}px`;
    });
}

/**
 * Does a media query that only tests width/height match the 540x960 export frame?
 * null when it tests anything else (prefers-reduced-motion, hover...): the engine decides those.
 */
export function sizeQueryMatches(mediaText: string): boolean | null {
    const feature = /^\(\s*(min|max)-(width|height)\s*:\s*([\d.]+)(px|r?em)\s*\)$/;
    let matched = false;
    for (const query of mediaText.split(",")) {
        let ok = true;
        for (const raw of query.trim().split(/\s+and\s+/i)) {
            const part = raw.trim().toLowerCase();
            if (part === "all" || part === "screen") continue;
            const m = feature.exec(part);
            if (!m) return null;
            const px = parseFloat(m[3]) * (m[4] === "px" ? 1 : 16);
            const size = m[2] === "width" ? EXPORT_WIDTH : EXPORT_HEIGHT;
            if (m[1] === "min" ? size < px : size > px) ok = false;
        }
        if (ok) matched = true;
    }
    return matched;
}

function serializeRules(rules: CSSRuleList, out: string[]): void {
    for (const rule of Array.from(rules)) {
        if (rule instanceof CSSMediaRule) {
            const match = sizeQueryMatches(rule.media.mediaText);
            if (match === true) serializeRules(rule.cssRules, out);
            else if (match === null) {
                const inner: string[] = [];
                serializeRules(rule.cssRules, inner);
                out.push(`@media ${rule.media.mediaText}{${inner.join("\n")}}`);
            }
        } else if (rule instanceof CSSStyleRule) {
            // Units are resolved in declarations only, so selectors like .h-\[100vh\] keep matching.
            out.push(`${rule.selectorText}{${resolveViewportUnits(rule.style.cssText)}}`);
        } else {
            out.push(resolveViewportUnits(rule.cssText));
        }
    }
}

/**
 * Gather all same-origin / inline CSS rules active in the document (Tailwind, app.css, Svelte component styles),
 * with size media queries and viewport units already resolved for the export frame.
 */
function collectDocumentCss(): string {
    const chunks: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
        if (sheet.href && sheet.href.includes(GOOGLE_FONTS_MARKER)) continue;
        try {
            const rules = sheet.cssRules;
            if (!rules) continue;
            serializeRules(rules, chunks);
        } catch {
            // Cross-origin stylesheet without CORS
        }
    }
    return chunks.join("\n");
}

// Safari and every iOS browser (CriOS, FxiOS) render with WebKit.
const IS_WEBKIT =
    typeof navigator !== "undefined" &&
    /AppleWebKit/.test(navigator.userAgent) &&
    !/Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent);

/**
 * WebKit only: when it scales an SVG image onto the canvas it loses the rounded corners of box-shadows
 * (a seal's edge turns into a slab, avatars are cut square). Outlines and drop-shadow filters survive,
 * so a ring shadow becomes an outline and any other shadow a drop-shadow.
 */
function shadowToFilter(cs: CSSStyleDeclaration, copy: HTMLElement): void {
    const shadows = cs.boxShadow;
    if (!shadows || shadows === "none" || cs.borderTopLeftRadius === "0px") return;
    const drops: string[] = [];
    const insets: string[] = [];
    let outlined = cs.outlineStyle !== "none";
    for (const shadow of shadows.split(/,(?![^(]*\))/)) {
        if (/\binset\b/.test(shadow)) {
            insets.push(shadow.trim());
            continue;
        }
        const color = shadow.match(/rgba?\([^)]*\)|#[0-9a-f]+/i)?.[0] ?? "rgba(0, 0, 0, 0.5)";
        const [x = 0, y = 0, blur = 0, spread = 0] = (shadow.replace(color, "").match(/-?[\d.]+px/g) ?? []).map(parseFloat);
        if (!x && !y && !blur && spread > 0 && !outlined) {
            copy.style.outline = `${spread}px solid ${color}`;
            copy.style.outlineOffset = "0px";
            outlined = true;
        } else {
            drops.push(`drop-shadow(${x}px ${y}px ${Math.max(0, blur + Math.min(0, spread))}px ${color})`);
        }
    }
    copy.style.boxShadow = insets.length ? insets.join(", ") : "none";
    if (drops.length) copy.style.filter = `${cs.filter !== "none" ? `${cs.filter} ` : ""}${drops.join(" ")}`;
}

/** Selectors whose live running animation transform/opacity should be frozen into the exported frame. */
const FREEZE_LIVE_SELECTOR =
    ".col, .film, .orbit, .face, .rays, .burst, .seal-ring, .bulbs, .slide, .coins li, .coin, .tile, .tilt";

/**
 * Render `element` using the browser's own layout & paint engine via SVG <foreignObject>
 * inside a true 540x960 portrait viewport (output 1080x1920 PNG).
 * Every modern CSS feature (grid, gradients, masks, clip-path, 3D transforms, object-fit,
 * textPath, container queries, exact font baselines) matches the live page pixel-for-pixel.
 */
export async function captureCardNative(element: HTMLElement): Promise<string> {
    if (document.fonts?.ready) {
        await document.fonts.ready;
    }

    const [fontCss, docCss] = await Promise.all([getEmbeddedFontCss(), Promise.resolve(collectDocumentCss())]);

    // Clone the card and lockstep-copy live computed transforms on continuously moving ambient elements
    // (like staggered PosterWall columns, chasing MarqueeSign bulbs, spinning coins/seals).
    const clone = element.cloneNode(true) as HTMLElement;
    const origNodes = [element, ...Array.from(element.querySelectorAll<HTMLElement>("*"))];
    const cloneNodes = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];

    const liveImageSrcs = new Map<HTMLImageElement, string>();

    for (let i = 0; i < origNodes.length && i < cloneNodes.length; i++) {
        const orig = origNodes[i];
        const copy = cloneNodes[i];

        // Clear any short-screen fit zoom applied by CardStack on small viewports
        if (copy.style.zoom) copy.style.zoom = "";

        // A count-up caught mid-way would export the wrong number: always export the final value.
        if (orig.classList.contains("animated-number") && orig.dataset.final) {
            copy.textContent = orig.dataset.final;
        }

        // Freeze looping ambient motion where it is; a transform entrance still playing (marquee letters swinging in)
        // is left to `animation: none`, which shows its end state.
        const entering = orig.getAnimations?.().some(
            (a) =>
                a.playState === "running" &&
                a.effect?.getComputedTiming().iterations !== Infinity &&
                (a.effect as KeyframeEffect).getKeyframes?.().some((k) => "transform" in k)
        );
        if (!entering && orig.matches(FREEZE_LIVE_SELECTOR)) {
            const cs = getComputedStyle(orig);
            if (cs.transform && cs.transform !== "none") {
                copy.style.transform = cs.transform;
            }
            if (orig.classList.contains("bulbs") || orig.classList.contains("slide")) {
                copy.style.opacity = cs.opacity;
            }
        }

        if (IS_WEBKIT) shadowToFilter(getComputedStyle(orig), copy);

        if (orig.tagName === "IMG") {
            const origImg = orig as HTMLImageElement;
            const copyImg = copy as HTMLImageElement;
            const cs = getComputedStyle(origImg);
            if (cs.display === "none" || cs.visibility === "hidden") {
                copyImg.style.display = "none";
                continue;
            }
            const resolvedSrc = origImg.currentSrc || origImg.src;
            if (resolvedSrc) {
                liveImageSrcs.set(copyImg, resolvedSrc);
            }
        }
    }

    // Remove interactive chrome & swipe cues from the exported still image
    for (const el of clone.querySelectorAll<HTMLElement>(".share-container, .cue")) {
        el.remove();
    }

    // Inline all images as data URIs (required inside SVG <foreignObject>)
    const uniqueUrls = [...new Set(liveImageSrcs.values())];
    const resolvedMap = new Map<string, string | null>();
    await Promise.all(
        uniqueUrls.map(async (u) => {
            resolvedMap.set(u, await fetchAsDataUrl(u));
        })
    );

    for (const [img, url] of liveImageSrcs.entries()) {
        const dataUrl = resolvedMap.get(url);
        img.removeAttribute("srcset");
        img.removeAttribute("loading");
        img.removeAttribute("decoding");
        if (dataUrl) {
            img.setAttribute("src", dataUrl);
        } else {
            img.style.display = "none";
        }
    }

    // Style the cloned card cleanly inside the 540x960 export viewport
    clone.classList.add("export-mode");
    clone.style.position = "relative";
    clone.style.left = "0";
    clone.style.top = "0";
    clone.style.margin = "0";
    clone.style.width = `${EXPORT_WIDTH}px`;
    clone.style.height = `${EXPORT_HEIGHT}px`;
    clone.style.minHeight = `${EXPORT_HEIGHT}px`;
    clone.style.maxHeight = `${EXPORT_HEIGHT}px`;
    clone.style.opacity = "1";
    clone.style.transform = "none";
    clone.style.contain = "none";

    // Add subtle bottom watermark matching the card's ink color
    const caption = document.createElement("div");
    const userMatch = document.title.match(/^(.+?)'s/);
    caption.textContent = userMatch ? `${userMatch[1]} · Emby Wrapped ${WRAPPED_YEAR}` : `Emby Wrapped ${WRAPPED_YEAR}`;
    caption.style.cssText =
        "position:absolute;left:0;right:0;bottom:24px;text-align:center;font-family:'Big Shoulders Text',system-ui,sans-serif;font-weight:700;font-size:18px;letter-spacing:0.12em;text-transform:uppercase;color:var(--ink,#fff);opacity:0.62;z-index:80;pointer-events:none;";
    clone.appendChild(caption);

    // Serialize cloned DOM inside a proper XHTML <html><body> for SVG <foreignObject>
    const htmlRoot = document.createElement("html");
    htmlRoot.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    htmlRoot.style.cssText = `width:${EXPORT_WIDTH}px;height:${EXPORT_HEIGHT}px;margin:0;padding:0;overflow:hidden;font-size:16px;`;
    const bodyEl = document.createElement("body");
    bodyEl.style.cssText = `width:${EXPORT_WIDTH}px;height:${EXPORT_HEIGHT}px;margin:0;padding:0;overflow:hidden;background:#0c0b0f;`;
    bodyEl.appendChild(clone);
    htmlRoot.appendChild(bodyEl);
    const xhtml = new XMLSerializer().serializeToString(htmlRoot);

    // Export CSS freezes animations/transitions while preserving live frozen transforms & all native CSS effects.
    // Alias :root -> :root, html so CSS custom properties resolve inside SVG <foreignObject> in every engine.
    const normalizedDocCss = docCss.replace(/:root\b/g, ":root, html");
    const exportOverrides = `
        html, body { margin: 0; padding: 0; width: ${EXPORT_WIDTH}px; height: ${EXPORT_HEIGHT}px; overflow: hidden; }
        .export-mode, .export-mode *, .export-mode *::before, .export-mode *::after {
            animation: none !important;
            transition: none !important;
        }
        .export-mode.card-base.scene::before { display: none !important; }
        .export-mode .share-container, .export-mode .cue { display: none !important; }
    `;

    // Escape any closing CDATA sequences cleanly
    const safeStyle = `${fontCss}\n${normalizedDocCss}\n${exportOverrides}`.replace(/]]>/g, "]]]]><![CDATA[>");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${EXPORT_WIDTH}" height="${EXPORT_HEIGHT}" viewBox="0 0 ${EXPORT_WIDTH} ${EXPORT_HEIGHT}">
<defs><style type="text/css"><![CDATA[${safeStyle}]]></style></defs>
<foreignObject x="0" y="0" width="${EXPORT_WIDTH}" height="${EXPORT_HEIGHT}">${xhtml}</foreignObject>
</svg>`;

    const svgDataUrl = await blobToDataUrl(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const svgImg = await loadSvgImage(svgDataUrl);

    const canvas = document.createElement("canvas");
    canvas.width = EXPORT_WIDTH * EXPORT_SCALE;
    canvas.height = EXPORT_HEIGHT * EXPORT_SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");

    const paint = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = "#0c0b0f";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
        ctx.drawImage(svgImg, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
    };

    paint();

    // WebKit/Safari sometimes needs a warm-up tick to finish decoding nested data-URI images inside <foreignObject>.
    if (IS_WEBKIT) {
        await new Promise((r) => setTimeout(r, 80));
        paint();
    }

    // Sanity check: verify canvas actually painted non-uniform content (not blank/tainted)
    const sample = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    if (!hasVisualVariance(sample)) {
        throw new Error("SVG foreignObject canvas rendered blank");
    }

    return canvas.toDataURL("image/png");
}

function loadSvgImage(dataUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = "sync";
        img.onload = async () => {
            try {
                if (img.decode) await img.decode();
            } catch {
                // decode() can reject on SVG in some engines even when loaded
            }
            resolve(img);
        };
        img.onerror = () => reject(new Error("Failed to decode SVG foreignObject image"));
        img.src = dataUrl;
    });
}

function hasVisualVariance(rgba: Uint8ClampedArray): boolean {
    const r0 = rgba[0], g0 = rgba[1], b0 = rgba[2];
    const step = Math.max(4, Math.floor(rgba.length / 4 / 200) * 4);
    for (let i = step; i < rgba.length; i += step) {
        if (Math.abs(rgba[i] - r0) + Math.abs(rgba[i + 1] - g0) + Math.abs(rgba[i + 2] - b0) > 12) {
            return true;
        }
    }
    return false;
}
