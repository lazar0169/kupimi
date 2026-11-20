<script lang="ts">
  import { CATEGORIES, type CategoryId } from '$lib/catalog';
  import { connection, store, type Item } from '$lib/data';
  import Field from './Field.svelte';
  import Group from './Group.svelte';
  import NavButton from './NavButton.svelte';
  import Row from './Row.svelte';
  import Sheet from './Sheet.svelte';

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

<Sheet bind:open title="Stavka">
  {#snippet cancel()}<NavButton onclick={() => (open = false)}>Otkaži</NavButton>{/snippet}
  {#snippet confirm()}
    <NavButton class="font-semibold" disabled={!name.trim() || !connection.online} onclick={save}>
      Sačuvaj
    </NavButton>
  {/snippet}

  <form
    onsubmit={(e) => {
      e.preventDefault();
      save();
    }}
  >
    <Group>
      <Field bind:value={name} label="Naziv" autocomplete="off" />
      <Field bind:value={quantity} label="Količina" placeholder="npr. 2 kg" autocomplete="off" />
      <Field bind:value={note} label="Napomena" placeholder="opciono" autocomplete="off" />
    </Group>
  </form>

  <Group header="Kategorija" footer="Ova stavka će ubuduće ići u izabranu kategoriju na ovoj listi.">
    <div class="grid grid-cols-3 gap-1.5 p-2" role="radiogroup" aria-label="Kategorija">
      {#each CATEGORIES as c (c.id)}
        <button
          type="button"
          role="radio"
          aria-checked={categoryId === c.id}
          class="flex flex-col items-center gap-1 rounded-control px-1 py-2 text-center text-[12px] leading-tight active:bg-fill"
          class:selected={categoryId === c.id}
          onclick={() => (categoryId = c.id)}
        >
          <span class="text-[24px] leading-none" aria-hidden="true">{c.icon}</span>
          {c.name}
        </button>
      {/each}
    </div>
  </Group>

  <Group>
    <Row tone="danger" disabled={!connection.online} onclick={remove}>Obriši stavku</Row>
  </Group>
</Sheet>

<style>
  .selected {
    background: color-mix(in srgb, var(--kp-tint) 14%, transparent);
    color: var(--kp-tint);
    font-weight: 600;
  }
</style>
