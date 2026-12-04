<script lang="ts">
	import CardStack from "$lib/components/CardStack.svelte";
	import IntroCard from "$lib/components/cards/IntroCard.svelte";
	import TotalTimeCard from "$lib/components/cards/TotalTimeCard.svelte";
	import UniverseCard from "$lib/components/cards/UniverseCard.svelte";
	import AwardsCard from "$lib/components/cards/AwardsCard.svelte";
	import GenreCard from "$lib/components/cards/GenreCard.svelte";
	import TopShelfCard from "$lib/components/cards/TopShelfCard.svelte";
	import PersonalityCard from "$lib/components/cards/PersonalityCard.svelte";
	import RhythmCard from "$lib/components/cards/RhythmCard.svelte";
	import BingeCard from "$lib/components/cards/BingeCard.svelte";
	import TimeCapsuleCard from "$lib/components/cards/TimeCapsuleCard.svelte";
	import FinaleCard from "$lib/components/cards/FinaleCard.svelte";
	import type { PageData } from "./$types";

	export let data: PageData;

	$: ({ stats, userImageUrl, serverName } = data);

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
				props: { stats, serverName, userImageUrl },
			},
			{
				type: "total_time",
				component: TotalTimeCard,
				props: { stats },
			},
		];

		if (stats.topShows.length > 0 || stats.topMovies.length > 0) {
			cards.push({
				type: "universe",
				component: UniverseCard,
				props: { stats },
			});
		}

		if (stats.topShows.length > 0 || stats.topMovies.length > 0) {
			cards.push({
				type: "top_shelf",
				component: TopShelfCard,
				props: { stats },
			});
		}

		if (stats.awards.length > 0) {
			cards.push({
				type: "awards",
				component: AwardsCard,
				props: { stats },
			});
		}

		if (stats.topGenres.length > 0) {
			cards.push({
				type: "genres",
				component: GenreCard,
				props: { genres: stats.topGenres },
			});
		}

		cards.push({
			type: "personality",
			component: PersonalityCard,
			props: { stats },
		});

		if (stats.totalMinutes > 0) {
			cards.push({
				type: "rhythm",
				component: RhythmCard,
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

		if (stats.activeDays > 0) {
			cards.push({
				type: "time_capsule",
				component: TimeCapsuleCard,
				props: { stats },
			});
		}

		cards.push({
			type: "finale",
			component: FinaleCard,
			props: { stats },
		});
	}
</script>

<svelte:head>
	<title>{stats.username}'s {stats.year} Wrapped ◈ {serverName}</title>
	<meta
		name="description"
		content="{stats.username} watched {Math.round(
			stats.totalMinutes / 60,
		)} hours on {serverName} in {stats.year}."
	/>
</svelte:head>

<CardStack totalCards={cards.length} let:currentIndex let:cardIndex let:isActive>
	{#if isActive || cardIndex === currentIndex - 1}
		<svelte:component
			this={cards[cardIndex].component}
			{...cards[cardIndex].props}
		/>
	{/if}
</CardStack>

<style>
	:global(body) {
		overflow: hidden;
	}
</style>
