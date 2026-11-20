<script lang="ts">
  import Group from '$lib/components/Group.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import LastChange from '$lib/components/LastChange.svelte';
  import NavButton from '$lib/components/NavButton.svelte';
  import PromptSheet from '$lib/components/PromptSheet.svelte';
  import Row from '$lib/components/Row.svelte';
  import Screen from '$lib/components/Screen.svelte';
  import Spinner from '$lib/components/Spinner.svelte';
  import { connection, store } from '$lib/data';
  import { router } from '$lib/router.svelte';

  let creating = $state(false);
  let joining = $state(false);

  const openCounts = $derived.by(() => {
    const counts: Record<string, number> = {};
    for (const i of store.items) if (!i.checked) counts[i.listId] = (counts[i.listId] ?? 0) + 1;
    return counts;
  });

  const COLORS = ['#007aff', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5ac8fa', '#a2845e'];
  function color(id: string): string {
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return COLORS[h % COLORS.length]!;
  }
</script>

<Screen title="Liste">
  {#snippet trailing()}
    <NavButton aria-label="Podešavanja" onclick={() => router.go({ name: 'settings' })}>
      <span class="text-[22px]">⚙️</span>
    </NavButton>
  {/snippet}

  {#if store.lists.length === 0}
    <div class="px-8 pt-16 text-center">
      <div class="mb-3 text-[56px]">🛒</div>
      <p class="text-[20px] font-semibold">Još nemate nijednu listu</p>
      <p class="mt-2 text-[15px] text-label-secondary">
        Napravite novu listu ili se pridružite postojećoj pomoću koda koji vam je neko poslao.
      </p>
    </div>
  {:else}
    <Group>
      {#each store.lists as list (list.id)}
        <Row onclick={() => router.go({ name: 'list', id: list.id })}>
          {#snippet leading()}
            <span
              class="grid size-9 shrink-0 place-items-center rounded-full text-[17px] font-semibold text-white"
              style:background={color(list.id)}
              aria-hidden="true"
            >
              {list.name.charAt(0).toUpperCase()}
            </span>
          {/snippet}
          <span class="block truncate">
            {list.name}
            {#if list.members.length > 1}<span class="text-[14px]" aria-label="deljena lista"> 👥</span>{/if}
          </span>
          <span class="block truncate text-[14px] text-label-secondary"><LastChange {list} /></span>
          {#snippet trailing()}
            {#if store.pending.has(list.id)}
              <Spinner class="size-4 text-label-secondary" />
            {:else}
              <span class="text-[17px] text-label-secondary tabular-nums">
                {openCounts[list.id] ?? 0}
              </span>
            {/if}
            <Icon name="chevron-right" class="size-4 text-label-tertiary" />
          {/snippet}
        </Row>
      {/each}
    </Group>
  {/if}

  {#snippet bottom()}
    <div class="flex items-center justify-between px-2 pt-1">
      <NavButton class="font-semibold" disabled={!connection.online} onclick={() => (creating = true)}>
        <span
          class="mr-1.5 grid size-6 place-items-center rounded-full bg-tint text-tint-contrast"
          aria-hidden="true"
        >
          <Icon name="plus" class="size-4" />
        </span>
        Nova lista
      </NavButton>
      <NavButton disabled={!connection.online} onclick={() => (joining = true)}>Pridruži se</NavButton>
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
