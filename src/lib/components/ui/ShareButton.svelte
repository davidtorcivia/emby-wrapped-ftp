<script lang="ts">
    import html2canvas from "html2canvas";
    import { WRAPPED_YEAR } from "$lib/config";
    import { captureCardNative, EXPORT_WIDTH, EXPORT_HEIGHT } from "$lib/utils/captureCard";

    export let targetId: string;
    export let fileName: string = `emby-wrapped-${WRAPPED_YEAR}.png`;
    export let label: string = "Share";

    const EXPORT_W = EXPORT_WIDTH;
    const EXPORT_H = EXPORT_HEIGHT;

    let isGenerating = false;

    async function captureFallback(element: HTMLElement): Promise<string> {
        element.classList.add("capturing");
        try {
            if (document.fonts?.ready) {
                await document.fonts.ready;
            }
            const canvas = await html2canvas(element, {
                backgroundColor: "#0c0b0f",
                scale: 2,
                width: EXPORT_W,
                height: EXPORT_H,
                windowWidth: EXPORT_W,
                windowHeight: EXPORT_H,
                x: 0,
                y: 0,
                scrollX: 0,
                scrollY: 0,
                useCORS: true,
                allowTaint: false,
                logging: false,
                onclone: (clonedDoc) => {
                    // Lock the cloned viewport to exact 540x960 so mobile/story media queries,
                    // vw/dvh units, and container queries (cqw/cqh/cqmin) match the export frame.
                    clonedDoc.documentElement.style.cssText = `width:${EXPORT_W}px;height:${EXPORT_H}px;margin:0;padding:0;overflow:hidden;`;
                    clonedDoc.body.style.cssText = `width:${EXPORT_W}px;height:${EXPORT_H}px;margin:0;padding:0;overflow:hidden;`;

                    for (const chrome of clonedDoc.querySelectorAll<HTMLElement>(".nav-overlay, .audio-btn, .audio-prompt")) {
                        chrome.style.display = "none";
                    }

                    const clonedElement = clonedDoc.getElementById(targetId);
                    if (!clonedElement) return;

                    // Neutralize ancestor card-stack transforms/clipping so clonedElement sits at (0,0) 540x960.
                    const stack = clonedElement.closest<HTMLElement>(".card-stack");
                    if (stack) {
                        stack.style.cssText = `position:fixed;inset:0;width:${EXPORT_W}px;height:${EXPORT_H}px;overflow:hidden;`;
                    }
                    const cardsContainer = clonedElement.closest<HTMLElement>(".cards-container");
                    if (cardsContainer) {
                        cardsContainer.style.cssText = `position:relative;width:${EXPORT_W}px;height:${EXPORT_H}px;`;
                    }
                    const wrapper = clonedElement.closest<HTMLElement>(".card-wrapper");
                    if (wrapper) {
                        wrapper.style.cssText = `position:fixed;inset:0;width:${EXPORT_W}px;height:${EXPORT_H}px;transform:none;overflow:hidden;visibility:visible;z-index:10;`;
                    }

                    clonedElement.classList.add("snapshot-mode");
                    clonedElement.style.position = "fixed";
                    clonedElement.style.left = "0";
                    clonedElement.style.top = "0";
                    clonedElement.style.margin = "0";
                    clonedElement.style.opacity = "1";
                    clonedElement.style.transform = "none";
                    clonedElement.style.contain = "none";
                    clonedElement.style.width = `${EXPORT_W}px`;
                    clonedElement.style.height = `${EXPORT_H}px`;
                    clonedElement.style.minHeight = `${EXPORT_H}px`;
                    clonedElement.style.maxHeight = `${EXPORT_H}px`;

                    const caption = clonedDoc.createElement("div");
                    const userMatch = clonedDoc.title.match(/^(.+?)'s/);
                    caption.textContent = userMatch ? `${userMatch[1]} · Emby Wrapped ${WRAPPED_YEAR}` : `Emby Wrapped ${WRAPPED_YEAR}`;
                    caption.style.cssText = "position:absolute;left:0;right:0;bottom:26px;text-align:center;font-family:'Big Shoulders Text',sans-serif;font-weight:700;font-size:20px;letter-spacing:0.12em;text-transform:uppercase;color:var(--ink, #fff);opacity:0.6;z-index:80;";
                    clonedElement.appendChild(caption);

                    const view = clonedDoc.defaultView!;

                    // 1. Clear on-screen fit zoom so 540x960 lays out cleanly at full scale.
                    for (const el of clonedElement.querySelectorAll<HTMLElement>("*")) {
                        if (el.style.zoom) el.style.zoom = "";
                    }
                    for (const el of clonedElement.querySelectorAll<HTMLElement>(".animated-number[data-final]")) {
                        el.textContent = el.dataset.final ?? el.textContent;
                    }

                    // 2. Re-fit .card-content if it somehow overflows the 540x960 export frame.
                    const inner = clonedElement.querySelector<HTMLElement>(":scope > .card-content, :scope > .content");
                    if (inner) {
                        const pad = view.getComputedStyle(clonedElement);
                        const avail = EXPORT_H - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
                        let contentH = 0;
                        for (let i = 0; i < inner.children.length; i++) {
                            const k = inner.children[i] as HTMLElement;
                            contentH = Math.max(contentH, k.offsetTop + k.offsetHeight);
                        }
                        if (contentH > avail && avail > 0) {
                            const scale = Math.max(0.7, avail / contentH);
                            inner.style.transformOrigin = "center bottom";
                            inner.style.transform = `scale(${scale.toFixed(4)})`;
                        }
                    }

                    // 3. Fix CSS features html2canvas v1.4.1 doesn't implement natively:
                    //    - Lock explicit pre-transform px width/height (offsetWidth/offsetHeight) on aspect-ratio containers
                    //    - Convert object-fit: cover <img> elements to background-size: cover <div>s
                    //    - Strip 0px gradients and gradient text-clip
                    const coverImages: { img: HTMLImageElement; cs: CSSStyleDeclaration; w: number; h: number }[] = [];

                    for (const el of clonedElement.querySelectorAll<HTMLElement>("*")) {
                        const cs = view.getComputedStyle(el);

                        if ((el.offsetWidth < 1 || el.offsetHeight < 1) && cs.backgroundImage.includes("gradient")) {
                            el.style.backgroundImage = "none";
                        }

                        if (cs.backgroundClip === "text" || cs.getPropertyValue("-webkit-background-clip") === "text") {
                            el.style.backgroundImage = "none";
                            el.style.setProperty("-webkit-text-fill-color", "var(--ink, white)");
                            el.style.color = "var(--ink, white)";
                        }

                        // Lock pre-transform layout dimensions on aspect-ratio boxes (offsetWidth/Height ignore rotate/scale)
                        if (cs.aspectRatio && cs.aspectRatio !== "auto" && el.tagName !== "IMG") {
                            if (el.offsetWidth > 0 && el.offsetHeight > 0) {
                                el.style.width = `${el.offsetWidth}px`;
                                el.style.height = `${el.offsetHeight}px`;
                            }
                        }

                        if (el.tagName === "IMG") {
                            const img = el as HTMLImageElement;
                            if (cs.objectFit === "cover" && cs.display !== "none" && cs.visibility !== "hidden") {
                                const w = img.offsetWidth;
                                const h = img.offsetHeight;
                                if (w > 0 && h > 0) {
                                    coverImages.push({ img, cs, w, h });
                                }
                            }
                        }
                    }

                    // Replace object-fit: cover <img>s with background-size: cover <div>s so posters,
                    // backdrops, stills, and circular portraits are never stretched or mis-cropped.
                    for (const { img, cs, w, h } of coverImages) {
                        const src = img.currentSrc || img.src;
                        if (!src) continue;
                        // If aspect ratio already matches (e.g., 1:1 SVG avatar inside 1:1 circle), keep <img>.
                        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                            const natRatio = img.naturalWidth / img.naturalHeight;
                            const boxRatio = w / h;
                            if (Math.abs(natRatio - boxRatio) < 0.03) {
                                img.style.width = `${w}px`;
                                img.style.height = `${h}px`;
                                continue;
                            }
                        }

                        const div = clonedDoc.createElement("div");
                        div.className = img.className;
                        div.style.cssText = img.style.cssText;
                        div.style.display = "block";
                        div.style.position = cs.position;
                        if (cs.position === "absolute" || cs.position === "fixed") {
                            div.style.top = cs.top;
                            div.style.right = cs.right;
                            div.style.bottom = cs.bottom;
                            div.style.left = cs.left;
                        }
                        div.style.width = `${w}px`;
                        div.style.height = `${h}px`;
                        div.style.borderRadius = cs.borderRadius;
                        div.style.border = cs.border;
                        div.style.boxShadow = cs.boxShadow;
                        div.style.opacity = cs.opacity;
                        div.style.transform = cs.transform !== "none" ? cs.transform : "";
                        div.style.transformOrigin = cs.transformOrigin;
                        div.style.zIndex = cs.zIndex;
                        div.style.flexShrink = cs.flexShrink;
                        div.style.backgroundImage = `url("${src.replace(/"/g, '\\"')}")`;
                        div.style.backgroundSize = "cover";
                        div.style.backgroundPosition = cs.objectPosition || "50% 50%";
                        div.style.backgroundRepeat = "no-repeat";
                        img.replaceWith(div);
                    }
                },
            });
            return canvas.toDataURL("image/png");
        } finally {
            element.classList.remove("capturing");
        }
    }

    async function captureAndShare() {
        const element = document.getElementById(targetId);
        if (!element || isGenerating) return;

        isGenerating = true;
        let image: string | null = null;

        try {
            // Primary: browser-native SVG <foreignObject> capture (pixel-identical to live rendering).
            // Fallback: html2canvas if a browser blocks or fails SVG foreignObject rendering.
            try {
                image = await captureCardNative(element);
            } catch (nativeErr) {
                console.warn("Native share capture failed, falling back to html2canvas:", nativeErr);
                image = await captureFallback(element);
            }

            // Try native Web Share, otherwise download
            if (navigator.share) {
                const blob = await (await fetch(image)).blob();
                const file = new File([blob], fileName, { type: "image/png" });

                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: `My Emby Wrapped ${WRAPPED_YEAR}`,
                        text: `Emby Wrapped ${WRAPPED_YEAR}`,
                    });
                } else {
                    downloadImage(image);
                }
            } else {
                downloadImage(image);
            }
        } catch (err) {
            if ((err as { name?: string })?.name === "AbortError") {
                return;
            }
            console.error("Sharing failed:", err);
            if (image) {
                downloadImage(image);
            } else {
                alert("Could not generate image. Please try again.");
            }
        } finally {
            isGenerating = false;
        }
    }

    function downloadImage(dataUrl: string) {
        const link = document.createElement("a");
        link.download = fileName;
        link.href = dataUrl;
        link.click();
    }
</script>

<button
    class="share-btn"
    on:click|stopPropagation={captureAndShare}
    disabled={isGenerating}
    aria-label="Share this card"
>
    <span class="icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" />
            <path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3" />
        </svg>
    </span>
    <span class="label">{isGenerating ? "..." : label}</span>
</button>

<style>
    .share-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        background: transparent;
        border: 1.5px solid var(--line, rgba(255, 255, 255, 0.4));
        padding: 0.55rem 1rem;
        border-radius: 999px;
        color: var(--ink, #fff);
        font-family: 'Big Shoulders Text', sans-serif;
        font-weight: 700;
        font-size: 0.75rem;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 0.2s ease;
        z-index: 50;
    }

    /* Icon-only and subtle on mobile */
    @media (max-width: 600px) {
        .share-btn {
            width: 36px;
            height: 36px;
            padding: 0;
            border-radius: 50%;
        }

        .share-btn:active {
            opacity: 1;
        }

        .label {
            display: none;
        }
    }

    .share-btn:hover:not(:disabled) {
        background: var(--ink, #fff);
        color: var(--bg, #000);
    }

    .share-btn:active:not(:disabled) {
        transform: scale(0.98);
    }

    .share-btn:disabled {
        opacity: 0.7;
        cursor: wait;
    }

    .icon {
        display: flex;
        line-height: 1;
    }

    .icon svg { display: block; }

    .label {
        line-height: 1;
    }
</style>
