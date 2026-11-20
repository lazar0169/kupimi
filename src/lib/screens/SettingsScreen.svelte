<script lang="ts">
  import Field from '$lib/components/Field.svelte';
  import Group from '$lib/components/Group.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import NavButton from '$lib/components/NavButton.svelte';
  import Row from '$lib/components/Row.svelte';
  import Screen from '$lib/components/Screen.svelte';
  import { connection, store } from '$lib/data';
  import { router } from '$lib/router.svelte';

  let name = $state(store.profile?.displayName ?? '');
  const dirty = $derived(name.trim() !== '' && name.trim() !== store.profile?.displayName);

  function save(e?: Event) {
    e?.preventDefault();
    if (dirty) void store.updateDisplayName(name);
  }
</script>

<Screen title="Podešavanja">
  {#snippet leading()}
    <NavButton class="-ml-1" onclick={() => router.back()}>
      <Icon name="chevron-left" class="size-6" />Liste
    </NavButton>
  {/snippet}
  {#snippet trailing()}
    {#if dirty}
      <NavButton class="font-semibold" disabled={!connection.online} onclick={save}>Sačuvaj</NavButton>
    {/if}
  {/snippet}

  <div class="mx-gutter mb-6 flex items-center gap-4 rounded-card bg-surface p-4 shadow-card">
    <span
      class="grid size-14 shrink-0 place-items-center rounded-full bg-tint-soft text-[22px] font-semibold text-tint"
      aria-hidden="true"
    >
      {(store.profile?.displayName ?? '?').charAt(0).toUpperCase()}
    </span>
    <span class="min-w-0">
      <span class="block truncate text-[19px] font-semibold">{store.profile?.displayName}</span>
      <span class="block truncate text-[14px] text-label-secondary">{store.profile?.email}</span>
    </span>
  </div>

  <form onsubmit={save}>
    <Group header="Profil" footer="Ostali članovi vaših lista vide ovo ime.">
      <Field
        bind:value={name}
        label="Ime"
        disabled={!connection.online}
        autocomplete="name"
        enterkeyhint="done"
        onblur={() => save()}
      />
    </Group>
  </form>

  <Group>
    <Row tone="danger" onclick={() => store.signOut()}>Odjavi se</Row>
  </Group>

  <div class="flex flex-col items-center gap-2 px-gutter pt-2 pb-6">
    <img src="/favicon.svg" alt="" class="size-9 rounded-[10px] opacity-90" />
    <p class="text-[13px] text-label-tertiary">Kupimi · v{__APP_VERSION__}</p>
  </div>
</Screen>
