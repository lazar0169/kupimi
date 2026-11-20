<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import LastChange from '$lib/components/LastChange.svelte';
  import NavButton from '$lib/components/NavButton.svelte';
  import PromptSheet from '$lib/components/PromptSheet.svelte';
  import Screen from '$lib/components/Screen.svelte';
  import Spinner from '$lib/components/Spinner.svelte';
  import { connection, store } from '$lib/data';
  import { listColor } from '$lib/listColor';
  import { router } from '$lib/router.svelte';
  import { plural } from '$lib/time/plural';

  let creating = $state(false);
  let joining = $state(false);

  const counts = $derived.by(() => {
    const c: Record<string, { open: number; total: number }> = {};
    for (const i of store.items) {
      const x = (c[i.listId] ??= { open: 0, total: 0 });
      x.total++;
      if (!i.checked) x.open++;
    }
    return c;
  });

  const initial = $derived((store.profile?.displayName ?? '?').charAt(0).toUpperCase());
</script>

<Screen title="Liste">
  {#snippet trailing()}
    <NavButton aria-label="Podešavanja" onclick={() => router.go({ name: 'settings' })}>
      <span
        class="grid size-8 place-items-center rounded-full bg-surface text-[14px] font-semibold text-label shadow-card"
      >
        {initial}
      </span>
    </NavButton>
  {/snippet}

  {#if store.lists.length === 0}
    <div class="px-10 pt-16 text-center">
      <p class="text-[20px] font-semibold">Još nemate nijednu listu</p>
      <p class="mt-2 text-[15px] leading-relaxed text-label-secondary">
        Napravite novu listu ili se pridružite postojećoj pomoću koda koji vam je neko poslao.
      </p>
    </div>
  {:else}
    <div class="flex flex-col gap-2.5 px-gutter">
      {#each store.lists as list (list.id)}
        {@const c = counts[list.id] ?? { open: 0, total: 0 }}
        {@const accent = listColor(list.id)}
        <button
          type="button"
          class="flex w-full items-center gap-3.5 rounded-card bg-surface p-4 text-left shadow-card transition-transform active:scale-[0.985]"
          onclick={() => router.go({ name: 'list', id: list.id })}
        >
          <span
            class="grid size-11 shrink-0 place-items-center rounded-[13px] text-[18px] font-bold"
            style:background="color-mix(in srgb, {accent} 14%, transparent)"
            style:color={accent}
            aria-hidden="true"
          >
            {list.name.charAt(0).toUpperCase()}
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-baseline gap-2">
              <span class="truncate text-[17px] font-semibold">{list.name}</span>
              {#if list.members.length > 1}
                <span class="shrink-0 text-[13px] text-label-tertiary">
                  {list.members.length}
                  {plural(list.members.length, 'član', 'člana', 'članova')}
                </span>
              {/if}
            </span>
            <span class="mt-0.5 block truncate text-[13px] text-label-secondary"><LastChange {list} /></span>
            {#if c.total > 0}
              <span class="mt-2.5 block h-1 overflow-hidden rounded-full bg-fill">
                <span
                  class="block h-full rounded-full transition-[width] duration-500"
                  style:width="{((c.total - c.open) / c.total) * 100}%"
                  style:background={accent}
                ></span>
              </span>
            {/if}
          </span>
          <span class="flex shrink-0 flex-col items-end">
            {#if store.pending.has(list.id)}
              <Spinner class="size-4 text-label-secondary" />
            {:else}
              <span class="text-[22px] leading-none font-semibold tabular-nums">{c.open}</span>
              <span class="mt-1 text-[12px] text-label-tertiary">za kupovinu</span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {/if}

  {#snippet bottom()}
    <div class="flex items-center gap-2.5 px-gutter pt-1">
      <button
        type="button"
        class="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-tint text-[17px] font-semibold text-tint-contrast shadow-float active:scale-[0.98] disabled:opacity-40"
        disabled={!connection.online}
        onclick={() => (creating = true)}
      >
        <Icon name="plus" class="size-5" />Nova lista
      </button>
      <button
        type="button"
        class="h-[52px] rounded-full bg-surface px-5 text-[17px] font-medium shadow-float active:scale-[0.98] disabled:opacity-40"
        disabled={!connection.online}
        onclick={() => (joining = true)}
      >
        Pridruži se
      </button>
    </div>
  {/snippet}
</Screen>

<PromptSheet
  bind:open={creating}
  title="Nova lista"
  placeholder="Naziv, npr. Nedeljna"
  confirmLabel="Napravi"
  onsubmit={(name) => {
    const id = store.createList(name);
    if (id) router.go({ name: 'list', id });
    return null;
  }}
/>

<PromptSheet
  bind:open={joining}
  title="Pridruži se listi"
  placeholder="Kod, npr. ABCD-EFGH"
  confirmLabel="Pridruži se"
  autocapitalize="characters"
  footer="Kod vam šalje neko ko je već član liste."
  onsubmit={async (code) => {
    const result = await store.joinList(code);
    if ('error' in result) return result.error;
    router.go({ name: 'list', id: result.listId });
    return null;
  }}
/>
