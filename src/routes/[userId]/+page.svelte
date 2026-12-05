<script lang="ts">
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
	import type { PageData } from "./$types";

	export let data: PageData;

	$: ({ stats, userImageUrl, serverName, profile } = data);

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
		cards.push({
			type: "finale",
			component: FinaleCard,
			props: { stats },
		});
	}
</script>

<svelte:head>
	<title>{stats.username}'s {stats.year} Wrapped — {serverName}</title>
	<meta
		name="description"
		content="{stats.username} watched {Math.round(
			stats.totalMinutes / 60,
		)} hours on {serverName} in {stats.year}."
	/>
</svelte:head>

<CardStack totalCards={cards.length} let:currentIndex let:cardIndex>
	<!-- Two slides either side stay mounted, so their art is decoded before they're shown. -->
	{#if Math.abs(cardIndex - currentIndex) <= 2}
		<svelte:component this={cards[cardIndex].component} {...cards[cardIndex].props} />
	{/if}
</CardStack>

<style>
	:global(body) {
		overflow: hidden;
	}
</style>
