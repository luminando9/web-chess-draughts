import { chooseMove, type AiRequest } from './choose';

/** Asks for a move and returns a function that cancels the request. */
export type Thinker = (request: AiRequest, onMove: (index: number) => void) => () => void;

export const thinkInWorker: Thinker = (request, onMove) => {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<number>) => {
    worker.terminate();
    onMove(event.data);
  });
  worker.addEventListener('error', () => {
    // Without a worker the game can still go on, thinking briefly on the page itself.
    worker.terminate();
    onMove(chooseMove({ ...request, level: request.level === 'hard' ? 'medium' : request.level }));
  });
  worker.postMessage(request);
  return () => worker.terminate();
};
