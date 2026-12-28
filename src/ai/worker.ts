import { chooseMove, type AiRequest } from './choose';

// Runs in its own thread, so the page stays responsive while the computer thinks.
self.addEventListener('message', (event: MessageEvent<AiRequest>) => {
  self.postMessage(chooseMove(event.data));
});
