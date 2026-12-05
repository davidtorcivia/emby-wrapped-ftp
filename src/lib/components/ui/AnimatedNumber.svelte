<script lang="ts">
	import { onMount } from "svelte";
	import { whenActive } from "$lib/utils/whenActive";

	export let value: number;
	export let duration: number = 2000;
	export let format: (n: number) => string = (n: number) => n.toLocaleString();

	let el: HTMLSpanElement;
	// Starts at the final value so it can be measured; counting restarts from 0 when shown.
	let displayValue = value;
	let minWidth = "";

	// Slides are mounted ahead of time; count only once this one is on screen.
	onMount(() => {
		// Reserve the final width so the layout holds still while counting.
		// offsetWidth is layout width: unaffected by the card's fit zoom or entrance transforms.
		const measure = () => (minWidth = `${el.offsetWidth}px`);
		measure();
		document.fonts?.ready.then(() => {
			const shown = displayValue;
			displayValue = value;
			minWidth = "";
			requestAnimationFrame(() => {
				measure();
				displayValue = shown;
			});
		});
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		return whenActive(el, run);
	});

	function run() {
		displayValue = 0;
		const start = performance.now();
		const end = value;
		const step = (now: number) => {
			const t = Math.min((now - start) / duration, 1);
			displayValue = Math.round(end * (1 - Math.pow(1 - t, 3)));
			if (t < 1) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}
</script>

<!-- One text node: html2canvas misplaces nested or overlapping spans. -->
<span class="animated-number" bind:this={el} style:min-width={minWidth}>{format(displayValue)}</span>

<style>
	.animated-number {
		display: inline-block;
		font-variant-numeric: tabular-nums;
	}
</style>
