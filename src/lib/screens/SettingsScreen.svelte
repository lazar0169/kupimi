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

  <form onsubmit={save}>
    <Group header="Ime" footer="Ostali članovi lista vide ovo ime.">
      <Field
        bind:value={name}
        disabled={!connection.online}
        autocomplete="name"
        enterkeyhint="done"
        aria-label="Ime"
        onblur={() => save()}
      />
    </Group>
  </form>

  <Group header="Nalog">
    <div class="flex min-h-row items-center px-4 text-label-secondary">{store.profile?.email}</div>
  </Group>

  <Group>
    <Row tone="danger" onclick={() => store.signOut()}>Odjavi se</Row>
  </Group>

  <p class="px-gutter pb-6 text-center text-[13px] text-label-tertiary">Kupimi · v{__APP_VERSION__}</p>
</Screen>
