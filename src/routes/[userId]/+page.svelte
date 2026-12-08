<script lang="ts">
	import { onMount } from "svelte";
	import { invalidateAll } from "$app/navigation";
	import CardStack from "$lib/components/CardStack.svelte";
	import IntroCard from "$lib/components/cards/IntroCard.svelte";
	import TotalTimeCard from "$lib/components/cards/TotalTimeCard.svelte";
	import TopContentCard from "$lib/components/cards/TopContentCard.svelte";
	import GenreCard from "$lib/components/cards/GenreCard.svelte";
	import Top5Card from "$lib/components/cards/Top5Card.svelte";
	import AwardsCard from "$lib/components/cards/AwardsCard.svelte";
	import WatchingClockCard from "$lib/components/cards/WatchingClockCard.svelte";
	import DayOfWeekCard from "$lib/components/cards/DayOfWeekCard.svelte";
	import MonthlyJourneyCard from "$lib/components/cards/MonthlyJourneyCard.svelte";
	import BingeCard from "$lib/components/cards/BingeCard.svelte";
	import FirstLastWatchCard from "$lib/components/cards/FirstLastWatchCard.svelte";
	import FinaleCard from "$lib/components/cards/FinaleCard.svelte";
	import PersonalityCard from "$lib/components/cards/PersonalityCard.svelte";
	import TwinCard from "$lib/components/cards/TwinCard.svelte";
	import BlindSpotsCard from "$lib/components/cards/BlindSpotsCard.svelte";
	import type { PageData } from "./$types";

	export let data: PageData;

	$: ({ stats, userImageUrl, serverName, profile, blindSpots, hasExplicitTzParam } = data);

	// Sync the browser's exact IANA timezone (handles direct links before the cookie is set,
	// or a viewer travelling to a new timezone). Skips when the URL explicitly sets ?tz=.
	onMount(() => {
		if (hasExplicitTzParam) return;
		try {
			const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
			if (!browserTz) return;
			document.cookie = `wrapped_tz=${encodeURIComponent(browserTz)}; path=/; max-age=31536000; SameSite=Lax`;
			if (stats.timeZone && browserTz !== stats.timeZone) {
				invalidateAll();
			}
		} catch {
			// Browser lacks Intl timezone support
		}
	});

	interface Card {
		type: string;
		component: any;
		props: Record<string, any>;
	}

	let cards: Card[] = [];

	$: {
		cards = [
			{
				type: "intro",
				component: IntroCard,
				props: { stats, userImageUrl },
			},
			{
				type: "total_time",
				component: TotalTimeCard,
				props: { stats },
			},
		];

		if (stats.topShows.length > 0) {
			cards.push({
				type: "top_show",
				component: TopContentCard,
				props: { topItem: stats.topShows[0], type: "show", rank: 1, share: stats.totalMinutes > 0 ? Math.round((stats.topShows[0].minutes / stats.totalMinutes) * 100) : 0 },
			});
		}

		if (stats.topMovies.length > 0) {
			cards.push({
				type: "top_movie",
				component: TopContentCard,
				props: { topItem: stats.topMovies[0], type: "movie", rank: 1, share: stats.totalMinutes > 0 ? Math.round((stats.topMovies[0].minutes / stats.totalMinutes) * 100) : 0 },
			});
		}


		if (stats.topGenres.length > 0) {
			cards.push({
				type: "genres",
				component: GenreCard,
				props: { genres: stats.topGenres, totalGenres: stats.totalGenresExplored },
			});
		}

		if (stats.topShows.length >= 3) {
			cards.push({
				type: "top_shows",
				component: Top5Card,
				props: {
					items: stats.topShows,
					type: "shows",
				},
			});
		}

		if (stats.topMovies.length >= 3) {
			cards.push({
				type: "top_movies",
				component: Top5Card,
				props: {
					items: stats.topMovies,
					type: "movies",
				},
			});
		}

		if (stats.awards.length > 0) {
			cards.push({
				type: "awards",
				component: AwardsCard,
				props: { stats },
			});
		}

		if (stats.totalMinutes > 0) {
			cards.push({
				type: "clock",
				component: WatchingClockCard,
				props: { stats },
			});
		}

		if (stats.heatmap.days.some((day) => day > 0)) {
			cards.push({
				type: "day_of_week",
				component: DayOfWeekCard,
				props: { stats },
			});
		}

		if (stats.heatmap.months.some((month) => month > 0)) {
			cards.push({
				type: "monthly",
				component: MonthlyJourneyCard,
				props: { stats },
			});
		}

		if (stats.longestBinge) {
			cards.push({
				type: "binge",
				component: BingeCard,
				props: {
					binge: stats.longestBinge,
					totalBinges: stats.bingeCount,
					timeZone: stats.timeZone,
				},
			});
		}

		if (stats.firstWatch && stats.lastWatch) {
			cards.push({
				type: "first_last",
				component: FirstLastWatchCard,
				props: { stats },
			});
		}

		if (profile?.personality) {
			cards.push({ type: "personality", component: PersonalityCard, props: { personality: profile.personality, year: stats.year } });
		}
		if (profile?.twin) {
			cards.push({ type: "twin", component: TwinCard, props: { twin: profile.twin, username: stats.username, userImageUrl } });
		}
		if (blindSpots && blindSpots.length > 0) {
			cards.push({
				type: "blind_spots",
				component: BlindSpotsCard,
				props: { items: blindSpots, serverName },
			});
		}
		cards.push({
			type: "finale",
			component: FinaleCard,
			props: { stats },
		});

		// No background twice: each card takes its first backdrop that no other card has taken.
		const art = (xs: (string | undefined | null)[]) => xs.filter((x): x is string => !!x);
		const candidates: Record<string, (c: Card) => string[]> = {
			top_show: () => art([stats.topShows[0]?.backdropUrl]),
			top_movie: () => art([stats.topMovies[0]?.backdropUrl]),
			top_shows: () => art(stats.topShows.slice(0, 5).map((i) => i.backdropUrl)),
			top_movies: () => art(stats.topMovies.slice(0, 5).map((i) => i.backdropUrl)),
			clock: () => art(stats.peakHourArt ?? [stats.peakHourTitle?.backdropUrl]),
			day_of_week: () => art(stats.peakDayArt ?? [stats.peakDayTitle?.backdropUrl]),
			binge: () => art([stats.longestBinge?.backdropUrl]),
			first_last: () => art([stats.lastWatch?.backdropUrl, stats.firstWatch?.backdropUrl]),
			twin: () => art(profile?.twin?.shared.map((s) => s.backdropUrl) ?? []),
			blind_spots: () => art((blindSpots ?? []).map((b) => b.backdropUrl)),
		};
		// Cards with the fewest options choose first (a binge card has exactly one show's art;
		// the clock can fall back to the next title watched then). Ties go in story order.
		const used = new Set<string>();
		const order = cards
			.map((card) => ({ card, pick: candidates[card.type]?.(card) }))
			.filter((x): x is { card: Card; pick: string[] } => !!x.pick)
			.sort((a, b) => a.pick.length - b.pick.length);
		for (const { card, pick } of order) {
			const choice = pick.find((u) => !used.has(u)) ?? null;
			if (choice) used.add(choice);
			card.props = { ...card.props, backdrop: choice };
		}
		// The year-on-screen slideshow gets the art nobody else is using.
		const total = cards.find((c) => c.type === "total_time");
		if (total) total.props = { ...total.props, screen: (stats.backdrops ?? []).filter((u) => !used.has(u)).slice(0, 8) };
	}
</script>

<svelte:head>
	<title>{stats.username}'s {stats.year} Wrapped — {serverName}</title>
</svelte:head>

<CardStack totalCards={cards.length} let:cardIndex let:mounted>
	<!-- Two slides either side stay mounted, so their art is decoded before they're shown. -->
	{#if mounted}
		<svelte:component this={cards[cardIndex].component} {...cards[cardIndex].props} />
	{/if}
</CardStack>

<style>
	:global(body) {
		overflow: hidden;
	}
</style>
