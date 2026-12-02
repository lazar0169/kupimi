<script lang="ts">
  import { BlockTitle, Chip } from 'konsta/svelte';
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
  <BlockTitle class="mt-4!">Možda vam treba</BlockTitle>
  <div class="mt-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1">
    {#each chips as s (s.normalizedName)}
      <Chip class="shrink-0 cursor-pointer" onclick={() => store.addItem(listId, s.name)}>+ {s.name}</Chip>
    {/each}
  </div>
{/if}
