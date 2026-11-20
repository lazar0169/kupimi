<script lang="ts">
  import Sheet from './Sheet.svelte';

  interface Props {
    open: boolean;
    title: string;
    message?: string;
    confirmLabel: string;
    disabled?: boolean;
    onconfirm: () => void;
  }
  let { open = $bindable(), title, message, confirmLabel, disabled = false, onconfirm }: Props = $props();
</script>

<Sheet bind:open {title}>
  <div class="px-gutter pb-2">
    {#if message}
      <p class="mx-auto mb-6 max-w-sm px-2 text-center text-[15px] leading-relaxed text-label-secondary">
        {message}
      </p>
    {/if}
    <button
      type="button"
      class="h-[52px] w-full rounded-full bg-danger text-[17px] font-semibold text-white active:scale-[0.98] disabled:opacity-40"
      {disabled}
      onclick={() => {
        open = false;
        onconfirm();
      }}
    >
      {confirmLabel}
    </button>
    <button
      type="button"
      class="mt-2.5 h-[52px] w-full rounded-full bg-fill-strong text-[17px] font-medium active:scale-[0.98]"
      onclick={() => (open = false)}
    >
      Otkaži
    </button>
  </div>
</Sheet>
