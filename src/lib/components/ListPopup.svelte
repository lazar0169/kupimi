<script lang="ts">
  import {
    BlockFooter,
    BlockTitle,
    Link,
    List,
    ListButton,
    ListInput,
    ListItem,
    Navbar,
    Page,
    Popup,
  } from 'konsta/svelte';
  import { connection, store, type List as ListT, type Member } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import ConfirmActions from './ConfirmActions.svelte';

  let { open = $bindable(), list }: { open: boolean; list: ListT } = $props();

  let name = $state('');
  let copied = $state(false);
  let confirmDelete = $state(false);
  let confirmLeave = $state(false);
  let confirmRotate = $state(false);
  let removing = $state<Member | null>(null);
  let confirmRemove = $state(false);

  $effect(() => {
    if (open) name = list.name;
  });

  const others = $derived(list.members.filter((m) => m.userId !== store.userId));
  const isLast = $derived(list.members.length <= 1);
  const busy = $derived(!connection.online || store.pending.has(list.id));
  const code = $derived(list.inviteCode ? `${list.inviteCode.slice(0, 4)}-${list.inviteCode.slice(4)}` : '…');
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

  // Names stay in the nominative: Serbian name declension is not worth guessing.
  const joinNames = (names: string[]) =>
    names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} i ${names.at(-1)}`;

  function close() {
    const trimmed = name.trim();
    if (trimmed && trimmed !== list.name) void store.renameList(list, trimmed);
    open = false;
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(list.inviteCode);
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch {
      // Clipboard can be blocked; the code is visible on screen anyway.
    }
  }

  function shareCode() {
    const text = `Pridruži mi se na listi „${list.name}“ u aplikaciji Kupimi. Kod: ${code}`;
    void navigator.share?.({ title: 'Kupimi', text, url: location.origin }).catch(() => {});
  }

  const dim = (off: boolean) => (off ? 'pointer-events-none opacity-30' : '');
</script>

<Popup opened={open} onBackdropClick={close}>
  <Page>
    <Navbar title="Podešavanja liste">
      {#snippet right()}<Link class="font-semibold" onclick={close}>Gotovo</Link>{/snippet}
    </Navbar>

    <BlockTitle>Naziv</BlockTitle>
    <List strong inset>
      <ListInput type="text" bind:value={name} disabled={busy} placeholder="Naziv liste" />
    </List>

    <BlockTitle>Pozovi</BlockTitle>
    <List strong inset>
      <ListItem>
        {#snippet title()}<span class="font-mono text-[22px] font-semibold tracking-[0.14em]">
            {code}
          </span>{/snippet}
      </ListItem>
      <ListButton class={dim(!list.inviteCode)} onclick={copyCode}>
        {copied ? 'Kopirano ✓' : 'Kopiraj kod'}
      </ListButton>
      {#if canShare}
        <ListButton class={dim(!list.inviteCode)} onclick={shareCode}>Podeli kod</ListButton>
      {/if}
      <ListButton class={dim(busy || !list.inviteCode)} onclick={() => (confirmRotate = true)}>
        Napravi novi kod
      </ListButton>
    </List>
    <BlockFooter>
      Ko unese ovaj kod postaje član liste i može sve da menja. Novi kod poništava stari; postojeći članovi
      ostaju.
    </BlockFooter>

    <BlockTitle>Članovi</BlockTitle>
    <List strong inset>
      {#each list.members as m (m.userId)}
        <ListItem title={m.userId === store.userId ? `${m.displayName} (ti)` : m.displayName}>
          {#snippet media()}
            <span class="grid size-8 place-items-center rounded-full bg-fill text-[14px] font-semibold">
              {m.displayName.charAt(0).toUpperCase()}
            </span>
          {/snippet}
          {#snippet after()}
            {#if m.userId !== store.userId}
              <Link
                class="text-danger! {dim(busy)}"
                onclick={() => {
                  removing = m;
                  confirmRemove = true;
                }}
              >
                Ukloni
              </Link>
            {/if}
          {/snippet}
        </ListItem>
      {/each}
    </List>

    <List strong inset>
      <ListButton class="text-danger! {dim(busy || isLast)}" onclick={() => (confirmLeave = true)}>
        Napusti listu
      </ListButton>
      <ListButton class="text-danger! {dim(busy)}" onclick={() => (confirmDelete = true)}>
        Obriši listu
      </ListButton>
    </List>
    {#if isLast}
      <BlockFooter class="mb-10">
        Vi ste jedini član, pa listu ne možete napustiti. Možete je obrisati.
      </BlockFooter>
    {/if}
  </Page>
</Popup>

<ConfirmActions
  bind:open={confirmDelete}
  message={others.length === 0
    ? `Lista „${list.name}“ i sve stavke biće obrisane.`
    : `Lista „${list.name}“ biće obrisana za sve članove (${joinNames(others.map((m) => m.displayName))}).`}
  confirmLabel="Obriši listu"
  disabled={!connection.online}
  onconfirm={() => {
    open = false;
    router.go({ name: 'lists' });
    void store.deleteList(list);
  }}
/>
<ConfirmActions
  bind:open={confirmLeave}
  message="Lista ostaje ostalim članovima. Možete se vratiti ponovnim unosom koda."
  confirmLabel="Napusti listu"
  disabled={!connection.online}
  onconfirm={() => {
    open = false;
    router.go({ name: 'lists' });
    void store.removeMember(list, store.userId!);
  }}
/>
<ConfirmActions
  bind:open={confirmRemove}
  message="{removing?.displayName ??
    ''} više neće videti ovu listu. Može da se vrati ako ponovo unese kod; napravite novi kod da biste to sprečili."
  confirmLabel="Ukloni člana"
  disabled={!connection.online}
  onconfirm={() => removing && void store.removeMember(list, removing.userId)}
/>
<ConfirmActions
  bind:open={confirmRotate}
  message="Stari kod {code} odmah prestaje da važi. Ko je već član, ostaje član."
  confirmLabel="Napravi novi kod"
  disabled={!connection.online}
  onconfirm={() => void store.rotateInviteCode(list)}
/>
