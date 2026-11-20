<script lang="ts">
  import { connection, store, type List, type Member } from '$lib/data';
  import { listColor } from '$lib/listColor';
  import { router } from '$lib/router.svelte';
  import ConfirmSheet from './ConfirmSheet.svelte';
  import Field from './Field.svelte';
  import Group from './Group.svelte';
  import NavButton from './NavButton.svelte';
  import Row from './Row.svelte';
  import Sheet from './Sheet.svelte';

  let { open = $bindable(), list }: { open: boolean; list: List } = $props();

  let name = $state('');
  let copied = $state(false);
  let confirmDelete = $state(false);
  let confirmLeave = $state(false);
  let removing = $state<Member | null>(null);
  let confirmRemove = $state(false);
  let confirmRotate = $state(false);

  $effect(() => {
    if (open) name = list.name;
  });

  const others = $derived(list.members.filter((m) => m.userId !== store.userId));
  const isLast = $derived(list.members.length <= 1);
  const pending = $derived(store.pending.has(list.id));
  const formattedCode = $derived(
    list.inviteCode ? `${list.inviteCode.slice(0, 4)}-${list.inviteCode.slice(4)}` : '…',
  );
  const deleteMessage = $derived(
    others.length === 0
      ? 'Lista i sve stavke biće obrisane.'
      : `Lista i sve stavke biće obrisane za sve članove (${joinNames(others.map((m) => m.displayName))}).`,
  );

  // Names stay in the nominative: Serbian name declension is not worth guessing.
  function joinNames(names: string[]): string {
    return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} i ${names.at(-1)}`;
  }

  function saveName() {
    if (name.trim() && name.trim() !== list.name) void store.renameList(list, name);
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
    const text = `Pridruži mi se na listi „${list.name}“ u aplikaciji Kupimi. Kod: ${formattedCode}`;
    void navigator.share?.({ title: 'Kupimi', text, url: location.origin }).catch(() => {});
  }

  function leaveOrDelete(action: 'leave' | 'delete') {
    router.go({ name: 'lists' });
    if (action === 'delete') void store.deleteList(list);
    else void store.removeMember(list, store.userId!);
  }
</script>

<Sheet bind:open title="Podešavanja liste" onclose={saveName}>
  {#snippet confirm()}
    <NavButton
      class="font-semibold"
      onclick={() => {
        saveName();
        open = false;
      }}
    >
      Gotovo
    </NavButton>
  {/snippet}

  <form
    onsubmit={(e) => {
      e.preventDefault();
      saveName();
    }}
  >
    <Group header="Naziv">
      <Field bind:value={name} disabled={!connection.online || pending} aria-label="Naziv liste" />
    </Group>
  </form>

  <Group
    header="Pozovi"
    footer="Ko unese ovaj kod postaje član liste i može sve da menja. Novi kod poništava stari; postojeći članovi ostaju."
  >
    <div class="sep flex items-center gap-3 border-b-[0.5px] border-separator px-4 py-3">
      <span class="flex-1 font-mono text-[22px] font-semibold tracking-[0.12em]">{formattedCode}</span>
      <button
        type="button"
        class="rounded-full bg-fill px-3 py-1.5 text-[15px] text-tint active:opacity-60 disabled:opacity-40"
        disabled={!list.inviteCode}
        onclick={copyCode}
      >
        {copied ? 'Kopirano ✓' : 'Kopiraj'}
      </button>
      {#if typeof navigator !== 'undefined' && 'share' in navigator}
        <button
          type="button"
          class="rounded-full bg-fill px-3 py-1.5 text-[15px] text-tint active:opacity-60 disabled:opacity-40"
          disabled={!list.inviteCode}
          onclick={shareCode}
        >
          Podeli
        </button>
      {/if}
    </div>
    <Row
      tone="tint"
      disabled={!connection.online || pending || !list.inviteCode}
      onclick={() => {
        open = false;
        confirmRotate = true;
      }}
    >
      Napravi novi kod
    </Row>
  </Group>

  <Group header="Članovi">
    {#each list.members as m (m.userId)}
      <div class="flex items-center gap-3 pl-4">
        <span
          class="grid size-8 place-items-center rounded-full text-[14px] font-semibold"
          style:background="color-mix(in srgb, {listColor(m.userId)} 16%, transparent)"
          style:color={listColor(m.userId)}
        >
          {m.displayName.charAt(0).toUpperCase()}
        </span>
        <span class="sep flex min-h-row flex-1 items-center border-b-[0.5px] border-separator pr-2">
          <span class="flex-1">
            {m.displayName}
            {#if m.userId === store.userId}<span class="text-label-secondary"> (ti)</span>{/if}
          </span>
          {#if m.userId !== store.userId}
            <NavButton
              class="text-danger"
              disabled={!connection.online || pending}
              onclick={() => {
                removing = m;
                open = false;
                confirmRemove = true;
              }}
            >
              Ukloni
            </NavButton>
          {/if}
        </span>
      </div>
    {/each}
  </Group>

  <Group
    footer={isLast ? 'Vi ste jedini član, pa listu ne možete napustiti. Možete je obrisati.' : undefined}
  >
    <Row
      tone="danger"
      disabled={!connection.online || isLast || pending}
      onclick={() => {
        open = false;
        confirmLeave = true;
      }}
    >
      Napusti listu
    </Row>
    <Row
      tone="danger"
      disabled={!connection.online || pending}
      onclick={() => {
        open = false;
        confirmDelete = true;
      }}
    >
      Obriši listu
    </Row>
  </Group>
</Sheet>

<ConfirmSheet
  bind:open={confirmDelete}
  title="Obrisati „{list.name}“?"
  message={deleteMessage}
  confirmLabel="Obriši listu"
  disabled={!connection.online}
  onconfirm={() => leaveOrDelete('delete')}
/>
<ConfirmSheet
  bind:open={confirmLeave}
  title="Napustiti „{list.name}“?"
  message="Lista ostaje ostalim članovima. Možete se vratiti ponovnim unosom koda."
  confirmLabel="Napusti listu"
  disabled={!connection.online}
  onconfirm={() => leaveOrDelete('leave')}
/>
<ConfirmSheet
  bind:open={confirmRemove}
  title="Ukloniti člana?"
  message="{removing?.displayName ??
    ''} više neće videti ovu listu. Može da se vrati ako ponovo unese kod; napravite novi kod da biste to sprečili."
  confirmLabel="Ukloni"
  disabled={!connection.online}
  onconfirm={() => removing && void store.removeMember(list, removing.userId)}
/>
<ConfirmSheet
  bind:open={confirmRotate}
  title="Napraviti novi kod?"
  message="Stari kod {formattedCode} odmah prestaje da važi. Ko je već član, ostaje član."
  confirmLabel="Napravi novi kod"
  disabled={!connection.online}
  onconfirm={async () => {
    if (await store.rotateInviteCode(list)) open = true;
  }}
/>
