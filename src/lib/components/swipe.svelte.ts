/** Which item row has its swipe actions revealed; opening one closes the others. */
class SwipeState {
  openId = $state<string | null>(null);
}

export const swipe = new SwipeState();
