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
  import { CATEGORIES, type CategoryId } from '$lib/catalog';
  import { connection, store, type Item } from '$lib/data';
  import Icon from './Icon.svelte';

  let { open = $bindable(), item }: { open: boolean; item: Item | null } = $props();

  let name = $state('');
  let quantity = $state('');
  let note = $state('');
  let categoryId = $state<CategoryId>('ostalo');

  $effect(() => {
    if (open && item) {
      name = item.name;
      quantity = item.quantity ?? '';
      note = item.note ?? '';
      categoryId = item.categoryId;
    }
  });

  const blank = (s: string) => (s.trim() ? s.trim() : null);

  function save() {
    if (!item || !name.trim()) return;
    void store.editItem(item, { name, categoryId, quantity: blank(quantity), note: blank(note) });
    open = false;
  }

  function remove() {
    if (!item) return;
    void store.deleteItem(item);
    open = false;
  }
</script>

<Popup opened={open} onBackdropClick={() => (open = false)}>
  <Page>
    <Navbar title="Stavka">
      {#snippet left()}<Link onclick={() => (open = false)}>Otkaži</Link>{/snippet}
      {#snippet right()}
        <Link
          class="font-semibold {!name.trim() || !connection.online ? 'pointer-events-none opacity-30' : ''}"
          onclick={save}
        >
          Sačuvaj
        </Link>
      {/snippet}
    </Navbar>

    <List strong inset>
      <ListInput label="Naziv" type="text" bind:value={name} autocomplete="off" />
      <ListInput
        label="Količina"
        type="text"
        placeholder="npr. 2 kg"
        bind:value={quantity}
        autocomplete="off"
      />
      <ListInput label="Napomena" type="text" placeholder="opciono" bind:value={note} autocomplete="off" />
    </List>

    <BlockTitle>Kategorija</BlockTitle>
    <List strong inset>
      {#each CATEGORIES as c (c.id)}
        <ListItem link chevron={false} title={c.name} onclick={() => (categoryId = c.id)}>
          {#snippet media()}<span class="text-[20px] leading-none">{c.icon}</span>{/snippet}
          {#snippet after()}
            {#if categoryId === c.id}<Icon name="check" class="size-5 text-primary" />{/if}
          {/snippet}
        </ListItem>
      {/each}
    </List>
    <BlockFooter>Ova stavka će ubuduće ići u izabranu kategoriju na ovoj listi.</BlockFooter>

    <List strong inset class="mb-10">
      <ListButton
        class="text-danger! {connection.online ? '' : 'pointer-events-none opacity-30'}"
        onclick={remove}
      >
        Obriši stavku
      </ListButton>
    </List>
  </Page>
</Popup>
