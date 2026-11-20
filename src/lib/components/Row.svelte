<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  /** A tappable grouped-table row. `danger` / `tint` color the label like iOS action rows. */
  interface Props extends HTMLButtonAttributes {
    children: Snippet;
    leading?: Snippet;
    trailing?: Snippet;
    tone?: 'default' | 'tint' | 'danger';
  }
  let { children, leading, trailing, tone = 'default', class: className = '', ...rest }: Props = $props();
</script>

<button
  type="button"
  class="flex w-full items-center gap-3 pl-4 text-left active:bg-fill disabled:opacity-40 disabled:active:bg-transparent {className}"
  class:text-tint={tone === 'tint'}
  class:text-danger={tone === 'danger'}
  {...rest}
>
  {@render leading?.()}
  <span
    class="sep flex min-h-row min-w-0 flex-1 items-center gap-2 border-b-[0.5px] border-separator py-2.5 pr-4"
  >
    <span class="min-w-0 flex-1">{@render children()}</span>
    {@render trailing?.()}
  </span>
</button>
