<script lang="ts">
  // Thin-stroke UI glyphs (chevron, check, plus) that have no emoji equivalent.
  // Content icons (categories, items) are always native emoji.
  type Name =
    | 'chevron-down'
    | 'plus'
    | 'check'
    | 'ellipsis'
    | 'pencil'
    | 'trash'
    | 'alert'
    | 'list'
    | 'eye'
    | 'eye-off';
  let { name, class: className = 'size-5' }: { name: Name; class?: string } = $props();
</script>

<svg
  class={className}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.25"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#if name === 'chevron-down'}
    <path d="M6 9l6 6 6-6" />
  {:else if name === 'pencil'}
    <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" stroke-width="1.9" />
  {:else if name === 'trash'}
    <path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" stroke-width="1.9" />
  {:else if name === 'alert'}
    <path d="M12 7.5v5.5" /><circle cx="12" cy="16.6" r="0.6" fill="currentColor" />
  {:else if name === 'list'}
    <path d="M9 6.5h11M9 12h11M9 17.5h11" /><circle
      cx="4.5"
      cy="6.5"
      r="1"
      fill="currentColor"
      stroke="none"
    /><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" /><circle
      cx="4.5"
      cy="17.5"
      r="1"
      fill="currentColor"
      stroke="none"
    />
  {:else if name === 'eye'}
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" stroke-width="1.9" /><circle
      cx="12"
      cy="12"
      r="3"
      stroke-width="1.9"
    />
  {:else if name === 'eye-off'}
    <path
      d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.3 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"
      stroke-width="1.9"
    />
  {:else if name === 'plus'}
    <path d="M12 5v14M5 12h14" />
  {:else if name === 'check'}
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  {:else if name === 'ellipsis'}
    <circle cx="5.5" cy="12" r="1.2" fill="currentColor" /><circle
      cx="12"
      cy="12"
      r="1.2"
      fill="currentColor"
    /><circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
  {/if}
</svg>
