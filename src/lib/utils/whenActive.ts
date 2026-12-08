/**
 * Run `fn` once the story slide containing `el` becomes the active one (immediately if it
 * already is, or if `el` isn't inside a slide). Returns a cleanup for onMount.
 */
export function whenActive(el: HTMLElement, fn: () => void): () => void {
    const wrapper = el.closest('.card-wrapper');
    if (!wrapper || wrapper.classList.contains('active')) {
        fn();
        return () => {};
    }
    const observer = new MutationObserver(() => {
        if (wrapper.classList.contains('active')) {
            observer.disconnect();
            fn();
        }
    });
    observer.observe(wrapper, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
}

/**
 * Observe whenever the slide containing `el` enters or leaves the `.active` state.
 * Lets components pause timers/intervals while off-screen and resume when revisited.
 */
export function observeActive(el: HTMLElement, onChange: (active: boolean) => void): () => void {
    const wrapper = el.closest('.card-wrapper');
    if (!wrapper) {
        onChange(true);
        return () => {};
    }
    let last = wrapper.classList.contains('active');
    onChange(last);
    const observer = new MutationObserver(() => {
        const now = wrapper.classList.contains('active');
        if (now !== last) {
            last = now;
            onChange(now);
        }
    });
    observer.observe(wrapper, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
}
