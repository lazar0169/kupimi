<script lang="ts">
  import type { Snippet } from 'svelte';
  import * as Drawer from '$lib/components/ui/drawer';

  interface Props {
    open: boolean;
    title: string;
    /** Left / right header actions, like "Otkaži" and "Sačuvaj" on iOS sheets. */
    cancel?: Snippet;
    confirm?: Snippet;
    children: Snippet;
    onclose?: () => void;
  }
  let { open = $bindable(), title, cancel, confirm, children, onclose }: Props = $props();
</script>

<Drawer.Root
  bind:open
  onOpenChange={(o) => {
    if (!o) onclose?.();
  }}
>
  <Drawer.Content class="max-h-[92dvh] rounded-t-sheet border-0 bg-bg text-label">
    <div class="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-2 pt-2 pb-1">
      <div class="justify-self-start">{@render cancel?.()}</div>
      <Drawer.Title class="truncate text-[17px] font-semibold">{title}</Drawer.Title>
      <div class="justify-self-end">{@render confirm?.()}</div>
    </div>
    <div class="min-h-0 overflow-y-auto pt-3" style:padding-bottom="max(16px, var(--kp-safe-bottom))">
      {@render children()}
    </div>
  </Drawer.Content>
</Drawer.Root>
