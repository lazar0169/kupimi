<script lang="ts">
  import {
    Block,
    BlockFooter,
    BlockTitle,
    List,
    ListButton,
    ListInput,
    ListItem,
    Navbar,
    NavbarBackLink,
    Page,
  } from 'konsta/svelte';
  import { connection, store } from '$lib/data';
  import { router } from '$lib/router.svelte';

  let name = $state(store.profile?.displayName ?? '');

  function save() {
    const trimmed = name.trim();
    if (trimmed && trimmed !== store.profile?.displayName) void store.updateDisplayName(trimmed);
  }
</script>

<Page>
  <Navbar title="Podešavanja" large transparent centerTitle>
    {#snippet left()}
      <NavbarBackLink showText text="Liste" onclick={() => router.back()} />
    {/snippet}
  </Navbar>

  <List strong inset>
    <ListItem>
      {#snippet media()}
        <span
          class="grid size-12 place-items-center rounded-full bg-primary text-[20px] font-semibold text-white"
        >
          {(store.profile?.displayName ?? '?').charAt(0).toUpperCase()}
        </span>
      {/snippet}
      {#snippet title()}<span class="text-[19px] font-semibold">{store.profile?.displayName}</span>{/snippet}
      {#snippet subtitle()}{store.profile?.email}{/snippet}
    </ListItem>
  </List>

  <BlockTitle>Profil</BlockTitle>
  <List strong inset>
    <ListInput
      label="Ime"
      type="text"
      bind:value={name}
      disabled={!connection.online}
      autocomplete="name"
      onblur={save}
      onchange={save}
    />
  </List>
  <BlockFooter>Ostali članovi vaših lista vide ovo ime.</BlockFooter>

  <List strong inset>
    <ListButton class="text-danger!" onclick={() => store.signOut()}>Odjavi se</ListButton>
  </List>

  <Block class="flex flex-col items-center gap-2 text-center">
    <img src="{import.meta.env.BASE_URL}favicon.svg" alt="" class="size-10 rounded-[11px]" />
    <p class="text-[13px] text-label-tertiary">Kupimi · v{__APP_VERSION__}</p>
  </Block>
</Page>
