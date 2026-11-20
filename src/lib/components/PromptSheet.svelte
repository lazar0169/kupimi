<script lang="ts">
  import { connection } from '$lib/data';
  import Field from './Field.svelte';
  import Group from './Group.svelte';
  import NavButton from './NavButton.svelte';
  import Sheet from './Sheet.svelte';

  interface Props {
    open: boolean;
    title: string;
    placeholder: string;
    confirmLabel: string;
    footer?: string;
    initial?: string;
    autocapitalize?: 'off' | 'characters' | 'sentences';
    /** Returns an error to show inline, or null to close. */
    onsubmit: (value: string) => Promise<string | null> | string | null;
  }
  let {
    open = $bindable(),
    title,
    placeholder,
    confirmLabel,
    footer,
    initial = '',
    autocapitalize = 'sentences',
    onsubmit,
  }: Props = $props();

  let value = $state('');
  let error = $state<string | null>(null);
  let busy = $state(false);

  $effect(() => {
    if (open) {
      value = initial;
      error = null;
    }
  });

  async function submit(e?: Event) {
    e?.preventDefault();
    if (!value.trim() || busy) return;
    busy = true;
    error = await onsubmit(value);
    busy = false;
    if (!error) open = false;
  }
</script>

<Sheet bind:open {title}>
  {#snippet cancel()}<NavButton onclick={() => (open = false)}>Otkaži</NavButton>{/snippet}
  {#snippet confirm()}
    <NavButton class="font-semibold" disabled={!value.trim() || busy || !connection.online} onclick={submit}>
      {confirmLabel}
    </NavButton>
  {/snippet}
  <form onsubmit={submit}>
    <Group footer={error ?? footer} danger={!!error}>
      <Field bind:value {placeholder} {autocapitalize} autocomplete="off" enterkeyhint="done" autofocus />
    </Group>
  </form>
</Sheet>
