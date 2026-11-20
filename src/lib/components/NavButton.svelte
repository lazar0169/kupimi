<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  let { children, class: className = '', ...rest }: HTMLButtonAttributes & { children: Snippet } = $props();
</script>

<button
  type="button"
  class="flex h-tap min-w-tap items-center justify-center gap-0.5 px-2 text-[17px] text-tint active:opacity-40 disabled:opacity-30 {className}"
  {...rest}
>
  {@render children()}
</button>
