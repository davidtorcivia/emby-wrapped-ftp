import type { RequestHandler } from './$types';

interface Palette {
    bg0: string;
    bg1: string;
    accent: string;
    accent2: string;
    ink: string;
}

const PALETTES: Palette[] = [
    { bg0: '#0e1326', bg1: '#1e3570', accent: '#ff4b1f', accent2: '#ffc93c', ink: '#f3ece0' },
    { bg0: '#130f1a', bg1: '#311d47', accent: '#ffc93c', accent2: '#ff8a1f', ink: '#f3ece0' },
    { bg0: '#091432', bg1: '#1d39b8', accent: '#d4ff3a', accent2: '#38e8ff', ink: '#f3ece0' },
    { bg0: '#1c0a1f', bg1: '#591b5c', accent: '#ff3d8b', accent2: '#ffc93c', ink: '#f3ece0' },
    { bg0: '#081b18', bg1: '#134e44', accent: '#ff8a1f', accent2: '#d4ff3a', ink: '#f3ece0' },
    { bg0: '#21080e', bg1: '#781426', accent: '#ffc93c', accent2: '#ff4b1f', ink: '#f3ece0' },
    { bg0: '#0a0d26', bg1: '#2e2582', accent: '#38e8ff', accent2: '#a855f7', ink: '#f3ece0' },
    { bg0: '#1b100c', bg1: '#5b2b1c', accent: '#ff6b4a', accent2: '#ffd166', ink: '#f3ece0' },
    { bg0: '#0a1e1c', bg1: '#14534a', accent: '#ff4d8d', accent2: '#ffd166', ink: '#f3ece0' },
    { bg0: '#150a2c', bg1: '#4c1d95', accent: '#ffb703', accent2: '#ff3d8b', ink: '#f3ece0' },
    { bg0: '#11151e', bg1: '#2b364a', accent: '#ff4b1f', accent2: '#d4ff3a', ink: '#f3ece0' },
    { bg0: '#190e1e', bg1: '#4a1f52', accent: '#4ade80', accent2: '#ffc93c', ink: '#f3ece0' }
];

type Motif = 'night' | 'early' | 'film' | 'binge' | 'weekend' | 'variety' | 'devotion' | 'reel';
const MOTIFS: Motif[] = ['night', 'early', 'film', 'binge', 'weekend', 'variety', 'devotion', 'reel'];

/** Deterministic 32-bit FNV-1a hash + mix for stable per-user visuals. */
function hashStr(input: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    return h >>> 0;
}

/** Deterministic PRNG in [0, 1) seeded from a 32-bit integer. */
function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function escapeXml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Extract 1–2 crisp initials from a username (handles spaces, underscores, dots, hyphens, camelCase). */
function extractInitials(rawName: string): string {
    const cleaned = rawName.trim().replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    if (!cleaned) return '★';

    const parts = cleaned
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .split(/[\s._\-+]+/)
        .filter(Boolean);

    if (parts.length >= 2) {
        const a = parts[0].charAt(0);
        const b = parts[1].charAt(0);
        if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9]/.test(b)) {
            return (a + b).toUpperCase();
        }
    }

    const first = cleaned.slice(0, 1).toUpperCase();
    return first || '★';
}

function pickMotif(trait: string | null, genre: string | null, hash: number): Motif {
    const t = (trait || '').toLowerCase();
    if (MOTIFS.includes(t as Motif)) return t as Motif;

    const g = (genre || '').toLowerCase();
    if (g.includes('sci-fi') || g.includes('horror') || g.includes('mystery') || g.includes('thriller')) return 'night';
    if (g.includes('comedy') || g.includes('family') || g.includes('animation')) return 'weekend';
    if (g.includes('drama') || g.includes('history') || g.includes('romance')) return 'film';
    if (g.includes('action') || g.includes('adventure')) return 'variety';
    if (g.includes('documentary') || g.includes('fantasy')) return 'early';

    return MOTIFS[(hash >>> 4) % MOTIFS.length];
}

function renderMotif(motif: Motif, p: Palette, rand: () => number, rot: number): string {
    const stars = Array.from({ length: 7 }, () => {
        const angle = rand() * Math.PI * 2;
        const radius = 78 + rand() * 38;
        const cx = (128 + Math.cos(angle) * radius).toFixed(1);
        const cy = (128 + Math.sin(angle) * radius).toFixed(1);
        const r = (1.4 + rand() * 2.1).toFixed(1);
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.ink}" opacity="${(0.35 + rand() * 0.5).toFixed(2)}" />`;
    }).join('');

    switch (motif) {
        case 'night':
            return `
                <g opacity="0.9">
                    <path d="M128,128 L20,-10 L236,-10 Z" fill="url(#beam)" opacity="0.32" transform="rotate(${rot},128,128)" />
                    <circle cx="128" cy="128" r="96" fill="none" stroke="${p.accent2}" stroke-width="1.5" stroke-dasharray="4 8" opacity="0.55" />
                    <path d="M188,68 A52,52 0 1,1 116,14 A42,42 0 1,0 188,68 Z" fill="${p.accent2}" opacity="0.85" transform="translate(8, 12)" />
                    <circle cx="64" cy="186" r="24" fill="${p.accent}" opacity="0.3" />
                    ${stars}
                </g>
            `;
        case 'early': {
            const rays = Array.from({ length: 12 }, (_, i) => {
                const a = i * 30;
                return `<line x1="128" y1="22" x2="128" y2="54" stroke="${p.accent2}" stroke-width="3.5" stroke-linecap="round" opacity="0.55" transform="rotate(${a},128,128)" />`;
            }).join('');
            return `
                <g>
                    <circle cx="128" cy="182" r="94" fill="${p.accent}" opacity="0.32" />
                    <circle cx="128" cy="212" r="90" fill="${p.bg0}" opacity="0.55" />
                    <circle cx="128" cy="128" r="88" fill="none" stroke="${p.accent}" stroke-width="2" opacity="0.5" />
                    ${rays}
                    ${stars}
                </g>
            `;
        }
        case 'film': {
            const blades = Array.from({ length: 6 }, (_, i) => {
                const a = i * 60 + (rot % 30);
                return `<path d="M128,36 L192,82 L152,128 Z" fill="${i % 2 === 0 ? p.accent : p.accent2}" opacity="${i % 2 === 0 ? '0.28' : '0.18'}" transform="rotate(${a},128,128)" />`;
            }).join('');
            return `
                <g>
                    ${blades}
                    <circle cx="128" cy="128" r="98" fill="none" stroke="${p.ink}" stroke-width="2" stroke-dasharray="8 6" opacity="0.35" />
                    <circle cx="128" cy="128" r="76" fill="none" stroke="${p.accent}" stroke-width="2.5" opacity="0.65" />
                    ${stars}
                </g>
            `;
        }
        case 'binge':
            return `
                <g>
                    <path d="M-12,86 Q64,44 128,86 T268,86" fill="none" stroke="${p.accent}" stroke-width="18" opacity="0.35" />
                    <path d="M-12,128 Q64,86 128,128 T268,128" fill="none" stroke="${p.accent2}" stroke-width="14" opacity="0.35" />
                    <path d="M-12,170 Q64,128 128,170 T268,170" fill="none" stroke="${p.accent}" stroke-width="18" opacity="0.28" />
                    <circle cx="128" cy="128" r="96" fill="none" stroke="${p.accent2}" stroke-width="2" opacity="0.45" />
                    ${stars}
                </g>
            `;
        case 'weekend': {
            const spikes = Array.from({ length: 8 }, (_, i) => {
                const a = i * 45 + 22.5;
                return `<polygon points="128,18 140,128 116,128" fill="${i % 2 === 0 ? p.accent : p.accent2}" opacity="0.32" transform="rotate(${a},128,128)" />`;
            }).join('');
            const bulbs = Array.from({ length: 16 }, (_, i) => {
                const rad = (i * 22.5 * Math.PI) / 180;
                const x = (128 + Math.cos(rad) * 102).toFixed(1);
                const y = (128 + Math.sin(rad) * 102).toFixed(1);
                return `<circle cx="${x}" cy="${y}" r="3.4" fill="${i % 2 === 0 ? p.accent2 : p.ink}" opacity="0.7" />`;
            }).join('');
            return `<g>${spikes}${bulbs}</g>`;
        }
        case 'variety':
            return `
                <g transform="rotate(${rot},128,128)">
                    <circle cx="96" cy="100" r="64" fill="${p.accent}" opacity="0.34" />
                    <circle cx="164" cy="104" r="60" fill="${p.accent2}" opacity="0.32" />
                    <circle cx="128" cy="164" r="62" fill="${p.ink}" opacity="0.16" />
                    <circle cx="128" cy="128" r="98" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-dasharray="2 9" opacity="0.5" />
                    ${stars}
                </g>
            `;
        case 'devotion':
            return `
                <g>
                    <polygon points="128,128 10,-20 120,-20" fill="url(#beam)" opacity="0.45" />
                    <polygon points="128,128 136,-20 246,-20" fill="url(#beam2)" opacity="0.45" />
                    <polygon points="128,24 232,128 128,232 24,128" fill="none" stroke="${p.accent2}" stroke-width="2.5" opacity="0.55" />
                    <circle cx="128" cy="128" r="88" fill="none" stroke="${p.accent}" stroke-width="2" opacity="0.55" />
                    ${stars}
                </g>
            `;
        case 'reel':
        default: {
            const holes = Array.from({ length: 5 }, (_, i) => {
                const rad = ((i * 72 + rot) * Math.PI) / 180;
                const x = (128 + Math.cos(rad) * 78).toFixed(1);
                const y = (128 + Math.sin(rad) * 78).toFixed(1);
                return `<circle cx="${x}" cy="${y}" r="22" fill="${p.bg0}" opacity="0.48" stroke="${p.accent2}" stroke-width="2" stroke-opacity="0.55" />`;
            }).join('');
            return `
                <g>
                    <circle cx="128" cy="128" r="106" fill="none" stroke="${p.accent}" stroke-width="6" opacity="0.3" />
                    <circle cx="128" cy="128" r="100" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-dasharray="6 8" opacity="0.45" />
                    ${holes}
                    ${stars}
                </g>
            `;
        }
    }
}

export const GET: RequestHandler = async ({ url }) => {
    const rawName = (url.searchParams.get('name') || 'Viewer').slice(0, 64);
    const seed = (url.searchParams.get('seed') || rawName).slice(0, 64);
    const trait = url.searchParams.get('trait');
    const genre = url.searchParams.get('genre');

    const h = hashStr(`${seed.toLowerCase()}::emby-wrapped-2026`);
    const rand = mulberry32(h);
    const palette = PALETTES[h % PALETTES.length];
    const motif = pickMotif(trait, genre, h);
    const rot = Math.round(rand() * 360);
    const initials = escapeXml(extractInitials(rawName));
    const fontSize = initials.length > 1 ? 48 : 58;
    const gradAngle = Math.round(rand() * 140) + 20;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform="rotate(${gradAngle},0.5,0.5)">
      <stop offset="0%" stop-color="${palette.bg1}" />
      <stop offset="100%" stop-color="${palette.bg0}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="58%">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.48" />
      <stop offset="60%" stop-color="${palette.accent2}" stop-opacity="0.14" />
      <stop offset="100%" stop-color="${palette.bg0}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="beam" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${palette.accent2}" stop-opacity="0.9" />
      <stop offset="100%" stop-color="${palette.accent2}" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="beam2" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.9" />
      <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0" />
    </linearGradient>
    <radialGradient id="medallion" cx="35%" cy="30%" r="75%">
      <stop offset="0%" stop-color="${palette.bg1}" stop-opacity="0.96" />
      <stop offset="100%" stop-color="${palette.bg0}" stop-opacity="0.98" />
    </radialGradient>
  </defs>
  <rect width="256" height="256" fill="url(#bg)" />
  <rect width="256" height="256" fill="url(#glow)" />
  ${renderMotif(motif, palette, rand, rot)}
  <circle cx="128" cy="128" r="56" fill="none" stroke="${palette.accent}" stroke-width="2" opacity="0.65" />
  <circle cx="128" cy="128" r="50" fill="url(#medallion)" stroke="${palette.ink}" stroke-opacity="0.28" stroke-width="2" />
  <text x="128" y="131" text-anchor="middle" dominant-baseline="central" fill="${palette.ink}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="2">${initials}</text>
  <circle cx="128" cy="128" r="122" fill="none" stroke="${palette.ink}" stroke-opacity="0.18" stroke-width="2" />
</svg>`;

    return new Response(svg, {
        status: 200,
        headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'public, max-age=86400, immutable',
            'Access-Control-Allow-Origin': '*'
        }
    });
};
