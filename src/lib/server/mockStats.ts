import type { UserStats, TopItem } from './stats';

function item(id: string, name: string, minutes: number, count: number, seed: string, extra: Partial<TopItem> = {}): TopItem {
    const imageUrl = `https://picsum.photos/seed/${seed}/400/600`;
    return { id, name, imageUrl, tmdbImageUrl: imageUrl, minutes, count, ...extra };
}

export function createMockStats(): UserStats {
    const topShows = [
        item('s1', 'Severance', 1840, 18, 'severance', { episodes: 18, rating: 8.7, year: 2022 }),
        item('s2', 'The Bear', 1120, 14, 'the-bear', { episodes: 14, rating: 8.5, year: 2022 }),
        item('s3', 'Andor', 940, 12, 'andor', { episodes: 12, rating: 8.6, year: 2022 }),
        item('s4', 'Shogun', 810, 10, 'shogun', { episodes: 10, rating: 8.4, year: 2024 }),
        item('s5', 'The Expanse', 690, 9, 'expanse', { episodes: 9, rating: 8.5, year: 2015 })
    ];
    const topMovies = [
        item('m1', 'Dune: Part Two', 510, 3, 'dune', { rating: 8.2, year: 2024 }),
        item('m2', 'Everything Everywhere All at Once', 420, 2, 'eeaao', { rating: 7.9, year: 2022 }),
        item('m3', 'The Batman', 360, 2, 'batman', { rating: 7.7, year: 2022 }),
        item('m4', 'Past Lives', 250, 2, 'past-lives', { rating: 8.1, year: 2023 }),
        item('m5', 'Blade Runner 2049', 240, 1, 'br2049', { rating: 8.0, year: 2017 })
    ];

    return {
        userId: 'demo',
        username: 'demo',
        year: 2026,
        timeZone: 'America/New_York',
        generatedAt: new Date().toISOString(),
        totalMinutes: 12640,
        totalDays: 8.78,
        liveTvMinutes: 0,
        totalPlays: 486,
        uniqueItems: 143,
        rewatchedItems: 21,
        moviesWatched: 47,
        episodesWatched: 398,
        uniqueShows: 31,
        uniqueMovies: 47,
        topMovies,
        topShows,
        topGenres: [
            { name: 'Drama', minutes: 4210, percentage: 34 },
            { name: 'Sci-Fi', minutes: 3190, percentage: 26 },
            { name: 'Thriller', minutes: 1890, percentage: 15 },
            { name: 'Comedy', minutes: 1420, percentage: 12 },
            { name: 'Documentary', minutes: 980, percentage: 8 },
            { name: 'Animation', minutes: 610, percentage: 5 }
        ],
        totalGenresExplored: 18,
        monthTitles: Array(12).fill(null),
        posters: [],
        backdrops: [],
        peakHourArt: [],
        peakDayArt: [],
        peakHourTitle: null,
        peakDayTitle: null,
        heatmap: {
            hours: [80, 45, 20, 5, 0, 0, 4, 20, 50, 80, 90, 120, 160, 180, 150, 130, 150, 210, 310, 520, 780, 940, 720, 310],
            days: [1320, 980, 1120, 1060, 1180, 2240, 2460],
            months: [820, 910, 1120, 980, 860, 940, 1040, 1180, 1320, 1490, 1210, 1770]
        },
        peakHour: 21,
        peakDay: 6,
        peakMonth: 11,
        peakHourMinutes: 940,
        peakDayMinutes: 2460,
        peakMonthMinutes: 1770,
        activeDays: 184,
        longestStreak: 17,
        averageMinutesPerActiveDay: 69,
        biggestDay: { date: '2026-11-28', minutes: 512 },
        weekendPercentage: 45,
        lateNightPercentage: 31,
        isNightOwl: true,
        isEarlyBird: false,
        isWeekendWarrior: true,
        longestBinge: {
            showName: 'Severance',
            showId: 'severance',
            stills: [],
            episodeCount: 7,
            startTime: '2026-03-15T00:12:00.000Z',
            endTime: '2026-03-15T05:38:00.000Z',
            totalMinutes: 326
        },
        bingeCount: 12,
        firstWatch: { id: 'm3', name: 'The Batman', date: '2026-01-03', type: 'movie' },
        lastWatch: { id: 's1e8', name: 'Severance - s02e08 - Sweet Vitriol', date: '2026-12-01', type: 'episode' },
        primaryGenre: 'Drama',
        primaryGenrePercentage: 34,
        secondaryGenre: 'Sci-Fi',
        genreDiversity: 0.78,
        movieToTvRatio: 0.38,
        decades: [
            { label: '2020s', minutes: 6820, percentage: 55 },
            { label: '2010s', minutes: 3010, percentage: 24 },
            { label: '2000s', minutes: 1420, percentage: 11 },
            { label: '1990s', minutes: 790, percentage: 6 },
            { label: '1980s', minutes: 420, percentage: 4 }
        ],
        topActors: [
            { name: 'Adam Scott', minutes: 1310, titles: 9 },
            { name: 'Jeremy Allen White', minutes: 940, titles: 5 },
            { name: 'Rebecca Ferguson', minutes: 880, titles: 6 }
        ],
        topDirectors: [
            { name: 'Denis Villeneuve', minutes: 920, titles: 4 },
            { name: 'Christopher Nolan', minutes: 780, titles: 4 },
            { name: 'Ben Stiller', minutes: 640, titles: 3 }
        ],
        averageCommunityRating: 7.9,
        highlyRatedCount: 13,
        hiddenGem: { name: 'Past Lives', imageUrl: topMovies[3].imageUrl, minutes: 250, count: 2, rating: 8.1 },
        crowdPleaser: { name: 'Dune: Part Two', imageUrl: topMovies[0].imageUrl, minutes: 510, count: 3, rating: 8.2 },
        mostRewatched: { name: 'Dune: Part Two', imageUrl: topMovies[0].imageUrl, minutes: 510, count: 3 },
        awards: [
            { key: 'rewatch', category: 'Most rewatched', title: 'Dune: Part Two', value: '3×', subtitle: '8h 30m total', imageUrl: topMovies[0].imageUrl, accent: 'rose' },
            { key: 'hidden-gem', category: 'Highest-rated title', title: 'Past Lives', value: '8.1★', subtitle: '2 plays · 4h 10m', imageUrl: topMovies[3].imageUrl, accent: 'gold' },
            { key: 'actor', category: 'Most-watched actor', title: 'Adam Scott', value: '22h', subtitle: 'in 9 titles', accent: 'cyan' },
            { key: 'director', category: 'Most-watched director', title: 'Denis Villeneuve', value: '4', subtitle: 'across 4 titles', accent: 'violet' },
            { key: 'decade', category: 'Most-watched decade', title: '2020s', value: '55%', subtitle: 'of total viewing', accent: 'gold' }
        ],
        obsessionIndex: 15
    };
}
