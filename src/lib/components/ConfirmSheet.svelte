<script lang="ts">
  import Sheet from './Sheet.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';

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
  {#if message}<p class="mx-gutter mb-4 px-4 text-center text-[15px] text-label-secondary">{message}</p>{/if}
  <Group>
    <Row
      tone="danger"
      class="justify-center font-semibold"
      {disabled}
      onclick={() => {
        open = false;
        onconfirm();
      }}
    >
      <span class="block text-center">{confirmLabel}</span>
    </Row>
  </Group>
  <Group>
    <Row tone="tint" onclick={() => (open = false)}>
      <span class="block text-center">Otkaži</span>
    </Row>
  </Group>
</Sheet>
