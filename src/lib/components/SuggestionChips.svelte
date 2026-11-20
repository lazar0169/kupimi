<script lang="ts">
  import { store } from '$lib/data';
  import { computeSuggestions } from '$lib/suggestions/suggestions';
  import { clock } from '$lib/time/clock.svelte';

  let { listId }: { listId: string } = $props();

  const MAX_CHIPS = 8;

  // One row: items that are "due" by their usual interval first, then frequent ones.
  const chips = $derived.by(() => {
    const s = computeSuggestions(
      store.purchases.filter((p) => p.listId === listId),
      new Set(store.items.filter((i) => i.listId === listId && !i.checked).map((i) => i.normalizedName)),
      clock.now,
    );
    return [...s.due, ...s.frequent].slice(0, MAX_CHIPS);
  });
</script>

{#if chips.length > 0}
  <div class="mb-4">
    <h2 class="mb-2 px-gutter text-[13px] font-semibold tracking-[0.04em] text-label-secondary uppercase">
      Možda vam treba
    </h2>
    <div class="no-scrollbar flex gap-2 overflow-x-auto px-gutter pt-0.5 pb-2">
      {#each chips as s (s.normalizedName)}
        <button
          type="button"
          class="flex shrink-0 items-center gap-1 rounded-full bg-surface py-2 pr-3.5 pl-2.5 text-[15px] shadow-card active:scale-95"
          onclick={() => store.addItem(listId, s.name)}
        >
          <span class="text-tint" aria-hidden="true">+</span>{s.name}
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .no-scrollbar {
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
