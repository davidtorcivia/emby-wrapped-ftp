export interface Tone {
    bg: string;
    inkRgb: string;
    accent: string;
}

/**
 * The poster's dominant vivid hue as a full-strength scene colour, with ink that reads on it.
 * Hue buckets are weighted by saturation x brightness so a red title on a grey
 * poster still wins over the grey. Needs a same-origin (proxied) image.
 */
export function posterTone(img: HTMLImageElement): Tone | null {
    try {
        const w = 24, h = 36;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        const buckets = Array.from({ length: 12 }, () => ({ weight: 0, h: 0, s: 0 }));
        for (let i = 0; i < data.length; i += 4) {
            const [hue, sat, light] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
            const weight = sat * (1 - Math.abs(light - 0.5) * 2);
            if (weight < 0.08) continue;
            const b = buckets[Math.floor(hue / 30) % 12];
            b.weight += weight;
            b.h += hue * weight;
            b.s += sat * weight;
        }
        const best = buckets.reduce((a, b) => (b.weight > a.weight ? b : a));
        if (best.weight < 1) return null; // greyscale poster: let the scene palette stand
        const hue = Math.round(best.h / best.weight);
        const sat = Math.round(Math.min(88, Math.max(60, (best.s / best.weight) * 100)));
        const light = 52;
        // Vivid scene in the poster's hue; ink flips to carbon on bright hues (yellow, lime, cyan).
        const dark = relativeLuminance(hslToRgb(hue, sat / 100, light / 100)) > 0.28;
        return {
            bg: `hsl(${hue} ${sat}% ${light}%)`,
            inkRgb: dark ? '12 11 15' : '243 236 224',
            accent: dark ? '#0c0b0f' : '#f3ece0'
        };
    } catch {
        return null; // tainted canvas or decode failure
    }
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    const k = (n: number) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0), f(8), f(4)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
    const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
