import { Resvg } from '@resvg/resvg-js';
import { existsSync } from 'fs';
import { join } from 'path';
import { env } from '$env/dynamic/private';
import { WRAPPED_YEAR } from '$lib/config';
import { hoursOrMinutes, plural } from '$lib/utils/format';
import type { UserStats } from './stats';
import type { ServerStats } from './serverStats';
import type { ViewerProfile } from './profiles';

const W = 1200;
const H = 630;
const OG_TTL_MS = 60 * 60 * 1000;

const ogCache = new Map<string, { png: Buffer; at: number }>();

function resolveFontFiles(): string[] {
    const base = existsSync('build/client/fonts/BigShouldersDisplay-900.ttf')
        ? 'build/client/fonts'
        : 'static/fonts';
    const names = [
        'BigShouldersDisplay-900.ttf',
        'BigShouldersDisplay-700.ttf',
        'BigShouldersText-700.ttf'
    ];
    return names.map(n => join(base, n)).filter(p => existsSync(p));
}

const FONT_FILES = resolveFontFiles();

function esc(s: string): string {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function truncate(s: string, max: number): string {
    return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** Fetch an Emby or TMDB image URL and return a base64 data URI for embedding inside SVG->PNG. */
async function fetchImageDataUri(rawUrl: string | undefined | null): Promise<string | null> {
    if (!rawUrl) return null;
    try {
        let fetchUrl = rawUrl;
        const embyUrl = env.EMBY_URL || env.EMBY_SERVER_URL;
        if (embyUrl && env.EMBY_API_KEY) {
            const target = new URL(fetchUrl);
            const embyHost = new URL(embyUrl).hostname.toLowerCase();
            if (target.hostname.toLowerCase() === embyHost && !target.searchParams.get('api_key')) {
                target.searchParams.set('api_key', env.EMBY_API_KEY);
                fetchUrl = target.toString();
            }
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(fetchUrl, { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') || 'image/jpeg';
        if (!ct.startsWith('image/')) return null;
        const buf = Buffer.from(await res.arrayBuffer());
        return `data:${ct.split(';')[0]};base64,${buf.toString('base64')}`;
    } catch {
        return null;
    }
}

function renderSvgToPng(svg: string): Buffer {
    const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: W },
        font: {
            fontFiles: FONT_FILES,
            loadSystemFonts: true,
            defaultFontFamily: 'Big Shoulders Display'
        }
    });
    return Buffer.from(resvg.render().asPng());
}

/** Render a 1200x630 OpenGraph PNG for the community landing page. */
export async function renderServerOgPng(serverName: string, stats: ServerStats | null): Promise<Buffer> {
    const cacheKey = `server:${serverName}:${stats?.totalMinutes ?? 0}`;
    const hit = ogCache.get(cacheKey);
    if (hit && Date.now() - hit.at < OG_TTL_MS) return hit.png;

    const topCandidates = stats
        ? [...stats.topShows.slice(0, 2), ...stats.topMovies.slice(0, 2)].map(i => i.tmdbImageUrl || i.imageUrl)
        : [];
    const posters = (await Promise.all(topCandidates.slice(0, 3).map(fetchImageDataUri))).filter((u): u is string => !!u);

    const totalDays = stats ? Math.round(stats.totalMinutes / 1440) : 0;
    const totalPlays = stats ? stats.totalMovies + stats.totalEpisodes : 0;
    const viewers = stats?.totalUsers ?? 0;

    // 3 fanned posters on the right side
    const posterSlots = [
        { x: 750, y: 120, rot: -10, scale: 0.92 },
        { x: 930, y: 135, rot: 11, scale: 0.92 },
        { x: 830, y: 78, rot: -2, scale: 1.04 }
    ];
    const posterSvg = posters
        .map((uri, idx) => {
            // Put #1 poster on top (slot 2)
            const slotIdx = posters.length === 3 ? (idx === 0 ? 2 : idx === 1 ? 0 : 1) : idx;
            const slot = posterSlots[slotIdx];
            const pw = Math.round(230 * slot.scale);
            const ph = Math.round(345 * slot.scale);
            const cx = slot.x + pw / 2;
            const cy = slot.y + ph / 2;
            const clipId = `pclip-${idx}`;
            return `
              <g transform="rotate(${slot.rot} ${cx} ${cy})">
                <defs><clipPath id="${clipId}"><rect x="${slot.x}" y="${slot.y}" width="${pw}" height="${ph}" rx="12" /></clipPath></defs>
                <rect x="${slot.x + 8}" y="${slot.y + 12}" width="${pw}" height="${ph}" rx="12" fill="#000" opacity="0.55" />
                <image href="${uri}" x="${slot.x}" y="${slot.y}" width="${pw}" height="${ph}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />
                <rect x="${slot.x}" y="${slot.y}" width="${pw}" height="${ph}" rx="12" fill="none" stroke="#f3ece0" stroke-opacity="0.28" stroke-width="2" />
              </g>
            `;
        })
        // Draw back posters first, #1 last so it sits on top
        .sort((a, b) => (a.includes('pclip-0') ? 1 : b.includes('pclip-0') ? -1 : 0))
        .join('');

    const statLine = stats
        ? `${totalDays.toLocaleString()} DAYS  ·  ${viewers.toLocaleString()} VIEWERS  ·  ${totalPlays.toLocaleString()} PLAYS`
        : `${WRAPPED_YEAR} PLAYBACK YEAR IN REVIEW`;

    const serverBadgeText = `${truncate(serverName.toUpperCase(), 30)} PRESENTS`;
    const serverBadgeW = Math.min(580, Math.max(220, Math.round(serverBadgeText.length * 14.6 + 44)));

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#14111b" />
      <stop offset="55%" stop-color="#0c0b0f" />
      <stop offset="100%" stop-color="#1d0d0a" />
    </linearGradient>
    <radialGradient id="glow1" cx="78%" cy="46%" r="48%">
      <stop offset="0%" stop-color="#ff4b1f" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#ff4b1f" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glow2" cx="18%" cy="15%" r="45%">
      <stop offset="0%" stop-color="#d4ff3a" stop-opacity="0.12" />
      <stop offset="100%" stop-color="#d4ff3a" stop-opacity="0" />
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)" />
  <rect width="${W}" height="${H}" fill="url(#glow1)" />
  <rect width="${W}" height="${H}" fill="url(#glow2)" />

  <!-- Subtle cinema frame border -->
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="18" fill="none" stroke="#f3ece0" stroke-opacity="0.12" stroke-width="2" />

  ${posterSvg}

  <!-- Server marquee pill -->
  <g transform="translate(72, 74)">
    <rect x="4" y="4" width="${serverBadgeW}" height="46" rx="4" fill="#ff4b1f" />
    <rect x="0" y="0" width="${serverBadgeW}" height="46" rx="4" fill="#f3ece0" />
    <text x="${Math.round(serverBadgeW / 2)}" y="33" text-anchor="middle" fill="#0c0b0f" font-family="Big Shoulders Display" font-weight="900" font-size="28" letter-spacing="1.5">${esc(serverBadgeText)}</text>
  </g>

  <!-- Stacked 2026 with lime + paper echo -->
  <text x="86" y="366" fill="#d4ff3a" font-family="Big Shoulders Display" font-weight="900" font-size="235" letter-spacing="-4">${WRAPPED_YEAR}</text>
  <text x="79" y="359" fill="#f3ece0" font-family="Big Shoulders Display" font-weight="900" font-size="235" letter-spacing="-4">${WRAPPED_YEAR}</text>
  <text x="72" y="352" fill="#ff4b1f" font-family="Big Shoulders Display" font-weight="900" font-size="235" letter-spacing="-4">${WRAPPED_YEAR}</text>

  <!-- WRAPPED -->
  <text x="72" y="486" fill="#f3ece0" font-family="Big Shoulders Display" font-weight="900" font-size="148" letter-spacing="-1">WRAPPED</text>

  <!-- Bottom stat bar -->
  <line x1="72" y1="518" x2="640" y2="518" stroke="#f3ece0" stroke-opacity="0.24" stroke-width="2" />
  <text x="72" y="562" fill="#f3ece0" fill-opacity="0.78" font-family="Big Shoulders Text" font-weight="700" font-size="28" letter-spacing="2.5">${esc(statLine)}</text>
</svg>`;

    const png = renderSvgToPng(svg);
    ogCache.set(cacheKey, { png, at: Date.now() });
    return png;
}

/** Render a personalized 1200x630 OpenGraph PNG for a specific user's Wrapped link. */
export async function renderUserOgPng(opts: {
    stats: UserStats;
    serverName: string;
    profile: ViewerProfile | null;
    rawUserImageUrl: string | null;
    fallbackAvatarSvg: string;
}): Promise<Buffer> {
    const { stats, serverName, profile, rawUserImageUrl, fallbackAvatarSvg } = opts;
    const cacheKey = `user:${stats.userId}:${stats.totalMinutes}:${profile?.personality?.trait ?? ''}`;
    const hit = ogCache.get(cacheKey);
    if (hit && Date.now() - hit.at < OG_TTL_MS) return hit.png;

    const topShow = stats.topShows[0];
    const topMovie = stats.topMovies[0];
    const heroItem = (topShow && (!topMovie || topShow.minutes >= topMovie.minutes)) ? topShow : topMovie;
    const heroPosterUrl = heroItem ? (heroItem.tmdbImageUrl || heroItem.imageUrl) : undefined;
    const heroBackdropUrl = heroItem?.backdropUrl || stats.backdrops[0];

    const [posterUri, backdropUri, userPhotoUri] = await Promise.all([
        fetchImageDataUri(heroPosterUrl),
        fetchImageDataUri(heroBackdropUrl),
        fetchImageDataUri(rawUserImageUrl)
    ]);

    // When using the generated SVG avatar, inline it directly inside the parent SVG so resvg uses the bundled display font.
    const avatarInnerSvg = fallbackAvatarSvg
        .replace(/^<svg[^>]*>/, '')
        .replace(/<\/svg>\s*$/, '')
        .replace(/id="(bg|glow|beam|beam2|medallion)"/g, 'id="av-$1"')
        .replace(/url\(#(bg|glow|beam|beam2|medallion)\)/g, 'url(#av-$1)')
        .replace(/font-weight="800"/g, 'font-weight="900"');

    const watched = hoursOrMinutes(stats.totalMinutes);
    const displayName = truncate(stats.username.toUpperCase(), 20);
    const nameSize = displayName.length <= 8 ? 142 : displayName.length <= 13 ? 112 : 84;
    const personalityName = profile?.personality?.name?.toUpperCase() || null;
    const badgeW = personalityName ? Math.min(460, Math.max(170, Math.round(personalityName.length * 14.5 + 48))) : 0;
    const topLabel = heroItem ? truncate(heroItem.name.toUpperCase(), 26) : (stats.primaryGenre?.toUpperCase() || 'CINEMA');

    const statCols = [
        { val: `${watched.value.toLocaleString()}`, label: `${watched.unit.toUpperCase()} WATCHED`, accent: '#ff4b1f' },
        { val: `${stats.totalPlays.toLocaleString()}`, label: plural(stats.totalPlays, 'PLAY').toUpperCase(), accent: '#f3ece0' },
        { val: `${stats.activeDays.toLocaleString()}`, label: `ACTIVE ${plural(stats.activeDays, 'DAY').toUpperCase()}`, accent: '#d4ff3a' }
    ];

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="scrim" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0c0b0f" stop-opacity="0.96" />
      <stop offset="56%" stop-color="#0c0b0f" stop-opacity="0.86" />
      <stop offset="100%" stop-color="#0c0b0f" stop-opacity="0.58" />
    </linearGradient>
    <linearGradient id="vscrim" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0c0b0f" stop-opacity="0.4" />
      <stop offset="100%" stop-color="#0c0b0f" stop-opacity="0.92" />
    </linearGradient>
    <clipPath id="avatarClip"><circle cx="106" cy="112" r="34" /></clipPath>
    <clipPath id="posterClip"><rect x="826" y="74" width="304" height="456" rx="14" /></clipPath>
  </defs>

  <rect width="${W}" height="${H}" fill="#0c0b0f" />
  ${backdropUri ? `<image href="${backdropUri}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" opacity="0.55" />` : ''}
  <rect width="${W}" height="${H}" fill="url(#scrim)" />
  <rect width="${W}" height="${H}" fill="url(#vscrim)" />

  <!-- Subtle outer frame -->
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="18" fill="none" stroke="#f3ece0" stroke-opacity="0.14" stroke-width="2" />

  <!-- Right hero poster with bold vermilion offset plate -->
  ${posterUri ? `
    <g>
      <rect x="840" y="88" width="304" height="456" rx="14" fill="#ff4b1f" />
      <image href="${posterUri}" x="826" y="74" width="304" height="456" preserveAspectRatio="xMidYMid slice" clip-path="url(#posterClip)" />
      <rect x="826" y="74" width="304" height="456" rx="14" fill="none" stroke="#f3ece0" stroke-opacity="0.35" stroke-width="2" />
      <text x="978" y="576" text-anchor="middle" fill="#f3ece0" fill-opacity="0.65" font-family="Big Shoulders Text" font-weight="700" font-size="22" letter-spacing="2">#1 · ${esc(topLabel)}</text>
    </g>
  ` : ''}

  <!-- Top left: Avatar + STARRING + Server badge -->
  ${userPhotoUri
        ? `<image href="${userPhotoUri}" x="72" y="78" width="68" height="68" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)" />`
        : `<g clip-path="url(#avatarClip)"><g transform="translate(72, 78) scale(0.265625)">${avatarInnerSvg}</g></g>`}
  <circle cx="106" cy="112" r="35" fill="none" stroke="#ff4b1f" stroke-width="3" />
  <text x="158" y="106" fill="#ff4b1f" font-family="Big Shoulders Text" font-weight="700" font-size="24" letter-spacing="3">STARRING</text>
  <text x="158" y="135" fill="#f3ece0" fill-opacity="0.68" font-family="Big Shoulders Text" font-weight="700" font-size="22" letter-spacing="2">${esc(truncate(serverName.toUpperCase(), 28))} · ${WRAPPED_YEAR} WRAPPED</text>

  <!-- Username hero headline -->
  <text x="72" y="${nameSize > 115 ? 298 : 284}" fill="#f3ece0" font-family="Big Shoulders Display" font-weight="900" font-size="${nameSize}" letter-spacing="-2">${esc(displayName)}</text>

  <!-- Personality / top genre tag -->
  ${personalityName ? `
    <g transform="translate(72, 330)">
      <rect x="4" y="4" width="${badgeW}" height="46" rx="4" fill="#ff4b1f" />
      <rect x="0" y="0" width="${badgeW}" height="46" rx="4" fill="#d4ff3a" />
      <text x="${Math.round(badgeW / 2)}" y="34" text-anchor="middle" fill="#0c0b0f" font-family="Big Shoulders Display" font-weight="900" font-size="30" letter-spacing="1.5">${esc(personalityName)}</text>
    </g>
  ` : stats.primaryGenre ? `
    <g transform="translate(72, 330)">
      <rect x="0" y="0" width="${Math.min(420, Math.max(180, Math.round((stats.primaryGenre.length + 12) * 14 + 44)))}" height="44" rx="4" fill="#ff4b1f" />
      <text x="18" y="32" fill="#f3ece0" font-family="Big Shoulders Display" font-weight="900" font-size="28" letter-spacing="1.5">TOP GENRE · ${esc(stats.primaryGenre.toUpperCase())}</text>
    </g>
  ` : ''}

  <!-- Bottom stats row -->
  <line x1="72" y1="428" x2="760" y2="428" stroke="#f3ece0" stroke-opacity="0.22" stroke-width="2" />
  ${statCols.map((col, i) => `
    <g transform="translate(${72 + i * 235}, 516)">
      <text x="0" y="0" fill="${col.accent}" font-family="Big Shoulders Display" font-weight="900" font-size="82" letter-spacing="-1">${esc(col.val)}</text>
      <text x="0" y="34" fill="#f3ece0" fill-opacity="0.65" font-family="Big Shoulders Text" font-weight="700" font-size="22" letter-spacing="2">${esc(col.label)}</text>
    </g>
  `).join('')}
</svg>`;

    const png = renderSvgToPng(svg);
    ogCache.set(cacheKey, { png, at: Date.now() });
    return png;
}
