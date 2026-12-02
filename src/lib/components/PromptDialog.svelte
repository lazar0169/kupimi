<script lang="ts">
  import { Dialog, DialogButton } from 'konsta/svelte';
  import { connection } from '$lib/data';

  interface Props {
    open: boolean;
    title: string;
    message?: string;
    placeholder: string;
    confirmLabel: string;
    autocapitalize?: 'off' | 'characters' | 'sentences';
    /** Returns an error to show inline, or null to close. */
    onsubmit: (value: string) => Promise<string | null> | string | null;
  }
  let {
    open = $bindable(),
    title: heading,
    message,
    placeholder,
    confirmLabel,
    autocapitalize = 'sentences',
    onsubmit,
  }: Props = $props();

  let value = $state('');
  let error = $state<string | null>(null);
  let busy = $state(false);
  let input = $state<HTMLInputElement>();

  $effect(() => {
    if (!open) return;
    value = '';
    error = null;
    setTimeout(() => input?.focus(), 250);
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

<!-- Title as a snippet: Konsta 5.5.0 Dialog calls an unimported printText() for string titles. -->
<Dialog opened={open} onBackdropClick={() => (open = false)}>
  {#snippet title()}{heading}{/snippet}
  {#if message}<p class="mb-3">{message}</p>{/if}
  <form onsubmit={submit}>
    <input
      bind:this={input}
      bind:value
      class="w-full rounded-lg bg-white px-3 py-2 text-[16px] text-black outline-none dark:bg-black/40 dark:text-white"
      {placeholder}
      {autocapitalize}
      autocomplete="off"
      enterkeyhint="done"
    />
  </form>
  {#if error}<p class="mt-2 text-[13px] text-danger">{error}</p>{/if}
  {#snippet buttons()}
    <DialogButton onclick={() => (open = false)}>Otkaži</DialogButton>
    <DialogButton strong disabled={!value.trim() || busy || !connection.online} onclick={submit}>
      {confirmLabel}
    </DialogButton>
  {/snippet}
</Dialog>
