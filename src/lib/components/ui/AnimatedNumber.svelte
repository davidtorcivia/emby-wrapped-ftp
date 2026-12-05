<script lang="ts">
	import { onMount } from "svelte";
	import { whenActive } from "$lib/utils/whenActive";

	export let value: number;
	export let duration: number = 2000;
	export let format: (n: number) => string = (n: number) => n.toLocaleString();

	let el: HTMLSpanElement;
	let displayValue = 0;

	// Slides are mounted ahead of time; count only once this one is on screen.
	onMount(() => {
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
			displayValue = value;
			return;
		}
		return whenActive(el, run);
	});

	function run() {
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

<!-- Digits are tabular (1ch each), so reserving the final length keeps the layout still while counting.
     One text node: html2canvas misplaces nested or overlapping spans. -->
<span class="animated-number" bind:this={el} style="min-width:{format(value).length}ch">{format(displayValue)}</span>

<style>
	.animated-number {
		display: inline-block;
		font-variant-numeric: tabular-nums;
	}
</style>
