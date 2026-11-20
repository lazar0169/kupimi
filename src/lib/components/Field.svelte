<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  /** Borderless text field living inside a Group, iOS settings style. */
  let {
    value = $bindable(''),
    label,
    class: className = '',
    ...rest
  }: HTMLInputAttributes & { label?: string } = $props();
</script>

<label class="flex items-center pl-4">
  {#if label}<span class="w-24 shrink-0 text-label">{label}</span>{/if}
  <input
    bind:value
    class="sep block min-h-row w-full min-w-0 border-b-[0.5px] border-separator bg-transparent py-2.5 pr-4 text-[17px] outline-none placeholder:text-label-tertiary disabled:opacity-50 {className}"
    {...rest}
  />
</label>
