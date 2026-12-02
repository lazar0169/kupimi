<script lang="ts">
  import { Actions, ActionsButton, ActionsGroup, ActionsLabel } from 'konsta/svelte';

  interface Props {
    open: boolean;
    message: string;
    confirmLabel: string;
    disabled?: boolean;
    onconfirm: () => void;
  }
  let { open = $bindable(), message, confirmLabel, disabled = false, onconfirm }: Props = $props();
</script>

<!-- iOS action sheet: the standard way to confirm a destructive action. -->
<Actions opened={open} onBackdropClick={() => (open = false)}>
  <ActionsGroup>
    <ActionsLabel>{message}</ActionsLabel>
    <ActionsButton
      class="text-danger!"
      {disabled}
      onclick={() => {
        open = false;
        onconfirm();
      }}
    >
      {confirmLabel}
    </ActionsButton>
  </ActionsGroup>
  <ActionsGroup>
    <ActionsButton bold onclick={() => (open = false)}>Otkaži</ActionsButton>
  </ActionsGroup>
</Actions>
