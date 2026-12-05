import { emby, type EmbyItem, type PlaybackActivity } from './emby';
import { backdropFor, parseDateTime } from './stats';

/**
 * Server-wide viewer profiles: a "watching personality" (the trait where each viewer stands out
 * most against everyone else on the server, so the groups spread out) and a viewing twin (the
 * other viewer whose per-title watch time is most alike).
 */

export type Trait = 'night' | 'early' | 'weekend' | 'film' | 'binge' | 'variety' | 'devotion';

interface Title { name: string; minutes: number; posterUrl?: string; backdropUrl?: string }

export interface ViewerInput {
    userId: string;
    name: string;
    imageUrl: string | null;
    minutes: number;
    titles: Map<string, Title>;
    traits: Record<Trait, number>;
}

export interface Personality {
    trait: Trait;
    name: string;
    line: string;
    /** The factual stat behind it. */
    stat: string;
    /** Share of the server's viewers this one is above on that trait, 0–100. */
    percentile: number;
    /** Viewers (including this one) who share the personality. */
    groupSize: number;
    viewers: number;
    /** Every trait as a percentile, for the bars. */
    scores: { label: string; percentile: number }[];
}

export interface Twin {
    name: string;
    imageUrl: string | null;
    /** Cosine similarity of watch time, 0–100. */
    match: number;
    shared: { name: string; posterUrl?: string; backdropUrl?: string; hours: number }[];
}

export interface ViewerProfile { personality: Personality | null; twin: Twin | null }

const ORDER: Trait[] = ['binge', 'night', 'film', 'devotion', 'variety', 'weekend', 'early'];

const COPY: Record<Trait, { name: string; line: string; label: string }> = {
    night: { name: 'The Night Owl', line: 'The screen stays on long after the house goes dark.', label: 'Late nights' },
    early: { name: 'The Early Bird', line: 'Watching before most people have had coffee.', label: 'Mornings' },
    weekend: { name: 'The Weekend Warrior', line: 'Weekdays are for living. Weekends are for watching.', label: 'Weekends' },
    film: { name: 'The Cinephile', line: 'Feature-length or nothing.', label: 'Films' },
    binge: { name: 'The Binger', line: '"Next episode" was never really a question.', label: 'Bingeing' },
    variety: { name: 'The Explorer', line: 'Always onto the next new thing.', label: 'Variety' },
    devotion: { name: 'The Devotee', line: 'You found your show and you stayed.', label: 'Devotion' },
};

/** Too little watching makes a personality noise. */
const MIN_MINUTES = 180;

export function viewerInput(
    user: { Id: string; Name: string; PrimaryImageTag?: string },
    activity: PlaybackActivity[],
    items: Map<string, EmbyItem>
): ViewerInput {
    let minutes = 0, night = 0, early = 0, weekend = 0, film = 0;
    const titles = new Map<string, Title>();
    const seriesDays = new Map<string, number>();

    for (const a of activity) {
        const m = (parseInt(a.duration || '0', 10) || 0) / 60;
        if (m <= 0) continue;
        const item = items.get(String(a.item_id));
        const when = parseDateTime(a.date, a.time);
        const h = when.getHours();
        minutes += m;
        if (h >= 22 || h < 4) night += m;
        if (h >= 5 && h < 12) early += m;
        if (when.getDay() === 0 || when.getDay() === 6) weekend += m;
        const isMovie = a.item_type.toLowerCase() === 'movie';
        if (isMovie) film += m;
        else if (item?.SeriesId) seriesDays.set(`${item.SeriesId}|${a.date}`, (seriesDays.get(`${item.SeriesId}|${a.date}`) || 0) + 1);

        const id = item?.SeriesId || String(a.item_id);
        const hasArt = item?.SeriesId ? !!item.SeriesPrimaryImageTag : !!item?.ImageTags?.Primary;
        const title = titles.get(id) || {
            name: item?.SeriesName || item?.Name || a.item_name,
            minutes: 0,
            posterUrl: hasArt ? emby.getImageUrl(id, 'Primary', 300) : undefined,
            backdropUrl: backdropFor(item),
        };
        title.minutes += m;
        titles.set(id, title);
    }

    const share = (x: number) => (minutes ? x / minutes : 0);
    const days = [...seriesDays.values()];
    const top = Math.max(0, ...[...titles.values()].map(t => t.minutes));
    return {
        userId: user.Id,
        name: user.Name,
        imageUrl: user.PrimaryImageTag ? `/api/proxy-image?url=${encodeURIComponent(emby.getUserImageUrl(user.Id))}` : null,
        minutes,
        titles,
        traits: {
            night: share(night),
            early: share(early),
            weekend: share(weekend),
            film: share(film),
            binge: days.length ? days.reduce((s, n) => s + n, 0) / days.length : 0,
            variety: titles.size,
            devotion: share(top),
        },
    };
}

function statLine(trait: Trait, v: ViewerInput): string {
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    const t = v.traits;
    switch (trait) {
        case 'night': return `${pct(t.night)} of your watching was after 10 PM`;
        case 'early': return `${pct(t.early)} of your watching was before noon`;
        case 'weekend': return `${pct(t.weekend)} of your watching was on weekends`;
        case 'film': return `${pct(t.film)} of your time went to films`;
        case 'binge': return `${t.binge.toFixed(1)} episodes of a show, on an average series day`;
        case 'variety': return `${t.variety} different titles this year`;
        case 'devotion': {
            const top = [...v.titles.values()].sort((a, b) => b.minutes - a.minutes)[0];
            return `${pct(t.devotion)} of your time went to ${top?.name ?? 'one title'}`;
        }
    }
}

/** Share of `values` strictly below `x`, ties counted half. */
function percentile(values: number[], x: number): number {
    if (values.length < 2) return 0;
    let below = 0, same = 0;
    for (const v of values) (v < x ? below++ : v === x && same++);
    return (below + (same - 1) / 2) / (values.length - 1);
}

export function buildProfiles(inputs: ViewerInput[]): Map<string, ViewerProfile> {
    const out = new Map<string, ViewerProfile>();
    const eligible = inputs.filter(v => v.minutes >= MIN_MINUTES);
    const columns = Object.fromEntries(ORDER.map(t => [t, eligible.map(v => v.traits[t])])) as Record<Trait, number[]>;

    // Personality: the trait with the highest percentile (ORDER breaks ties).
    const picks = new Map<string, { trait: Trait; scores: Record<Trait, number> }>();
    if (eligible.length >= 5) {
        for (const v of eligible) {
            const scores = Object.fromEntries(ORDER.map(t => [t, percentile(columns[t], v.traits[t])])) as Record<Trait, number>;
            const trait = ORDER.reduce((best, t) => (scores[t] > scores[best] ? t : best), ORDER[0]);
            picks.set(v.userId, { trait, scores });
        }
    }
    const groupSizes = new Map<Trait, number>();
    for (const p of picks.values()) groupSizes.set(p.trait, (groupSizes.get(p.trait) || 0) + 1);

    // Twin: cosine similarity of sqrt(minutes) per title, so one huge show doesn't decide everything.
    const vectors = eligible.map(v => {
        const vec = new Map([...v.titles].map(([id, t]) => [id, Math.sqrt(t.minutes)]));
        const norm = Math.sqrt([...vec.values()].reduce((s, x) => s + x * x, 0)) || 1;
        return { v, vec, norm };
    });

    for (const { v, vec, norm } of vectors) {
        let best: { other: ViewerInput; sim: number } | null = null;
        for (const o of vectors) {
            if (o.v.userId === v.userId) continue;
            let dot = 0;
            for (const [id, x] of vec) dot += x * (o.vec.get(id) || 0);
            const sim = dot / (norm * o.norm);
            if (!best || sim > best.sim) best = { other: o.v, sim };
        }
        const twin: Twin | null = best && best.sim >= 0.08 ? {
            name: best.other.name,
            imageUrl: best.other.imageUrl,
            match: Math.round(best.sim * 100),
            shared: [...v.titles].filter(([id]) => best!.other.titles.has(id))
                .map(([id, t]) => ({ t, both: Math.min(t.minutes, best!.other.titles.get(id)!.minutes) }))
                .sort((a, b) => b.both - a.both)
                .slice(0, 5)
                .map(({ t }) => ({ name: t.name, posterUrl: t.posterUrl, backdropUrl: t.backdropUrl, hours: Math.round(t.minutes / 60) })),
        } : null;

        const pick = picks.get(v.userId);
        const personality: Personality | null = pick ? {
            trait: pick.trait,
            name: COPY[pick.trait].name,
            line: COPY[pick.trait].line,
            stat: statLine(pick.trait, v),
            percentile: Math.round(pick.scores[pick.trait] * 100),
            groupSize: groupSizes.get(pick.trait) || 1,
            viewers: eligible.length,
            scores: ORDER.map(t => ({ label: COPY[t].label, percentile: Math.round(pick.scores[t] * 100) }))
                .sort((a, b) => b.percentile - a.percentile),
        } : null;

        out.set(v.userId, { personality, twin });
    }

    const spread = [...groupSizes].map(([t, n]) => `${t}:${n}`).join(' ');
    console.log(`Profiles: ${eligible.length} viewers, personalities ${spread}`);
    return out;
}
