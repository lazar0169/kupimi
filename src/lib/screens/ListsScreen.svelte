<script lang="ts">
  import {
    Actions,
    ActionsButton,
    ActionsGroup,
    Block,
    Link,
    List,
    ListItem,
    Navbar,
    Page,
    Preloader,
  } from 'konsta/svelte';
  import Icon from '$lib/components/Icon.svelte';
  import LastChange from '$lib/components/LastChange.svelte';
  import PromptDialog from '$lib/components/PromptDialog.svelte';
  import { connection, store } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import { plural } from '$lib/time/plural';

  let addMenu = $state(false);
  let creating = $state(false);
  let joining = $state(false);

  const openCounts = $derived.by(() => {
    const c: Record<string, number> = {};
    for (const i of store.items) if (!i.checked) c[i.listId] = (c[i.listId] ?? 0) + 1;
    return c;
  });

  const initial = $derived((store.profile?.displayName ?? '?').charAt(0).toUpperCase());
</script>

<Page>
  <Navbar title="Liste" large transparent centerTitle>
    {#snippet left()}
      <Link iconOnly aria-label="Podešavanja" onclick={() => router.go({ name: 'settings' })}>
        <span
          class="grid size-8 place-items-center rounded-full bg-fill text-[14px] font-semibold text-black dark:text-white"
        >
          {initial}
        </span>
      </Link>
    {/snippet}
    {#snippet right()}
      <Link
        iconOnly
        aria-label="Nova lista ili pridruživanje"
        class={connection.online ? '' : 'pointer-events-none opacity-30'}
        onclick={() => (addMenu = true)}
      >
        <Icon name="plus" class="size-6" />
      </Link>
    {/snippet}
  </Navbar>

  {#if store.lists.length === 0}
    <Block class="text-center">
      <p class="text-[17px] font-semibold">Još nemate nijednu listu</p>
      <p class="mt-1 text-[15px] text-label-secondary">
        Dodirnite + da napravite listu ili da se pridružite postojećoj pomoću koda.
      </p>
    </Block>
  {:else}
    <List strong inset>
      {#each store.lists as list (list.id)}
        <ListItem link chevron onclick={() => router.go({ name: 'list', id: list.id })}>
          {#snippet media()}
            <span class="grid size-[30px] place-items-center rounded-full bg-primary text-white">
              <Icon name="list" class="size-[17px]" />
            </span>
          {/snippet}
          {#snippet title()}{list.name}{/snippet}
          {#snippet after()}
            {#if store.pending.has(list.id)}
              <Preloader class="size-4" />
            {:else}
              {openCounts[list.id] ?? 0}
            {/if}
          {/snippet}
          {#snippet footer()}
            <LastChange {list} />{#if list.members.length > 1}&nbsp;· {list.members.length}
              {plural(list.members.length, 'član', 'člana', 'članova')}{/if}
          {/snippet}
        </ListItem>
      {/each}
    </List>
  {/if}
</Page>

<Actions opened={addMenu} onBackdropClick={() => (addMenu = false)}>
  <ActionsGroup>
    <ActionsButton
      onclick={() => {
        addMenu = false;
        creating = true;
      }}
    >
      Nova lista
    </ActionsButton>
    <ActionsButton
      onclick={() => {
        addMenu = false;
        joining = true;
      }}
    >
      Pridruži se kodom
    </ActionsButton>
  </ActionsGroup>
  <ActionsGroup>
    <ActionsButton bold onclick={() => (addMenu = false)}>Otkaži</ActionsButton>
  </ActionsGroup>
</Actions>

<PromptDialog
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

<PromptDialog
  bind:open={joining}
  title="Pridruži se listi"
  message="Unesite kod koji vam je poslao neko ko je već član liste."
  placeholder="ABCD-EFGH"
  confirmLabel="Pridruži se"
  autocapitalize="characters"
  onsubmit={async (code) => {
    const result = await store.joinList(code);
    if ('error' in result) return result.error;
    router.go({ name: 'list', id: result.listId });
    return null;
  }}
/>
