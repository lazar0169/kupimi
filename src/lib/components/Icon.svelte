<script lang="ts">
  // Thin-stroke UI glyphs (chevron, check, plus) that have no emoji equivalent.
  // Content icons (categories, items) are always native emoji.
  type Name = 'chevron-down' | 'plus' | 'check' | 'ellipsis' | 'pencil' | 'trash' | 'alert' | 'list';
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
