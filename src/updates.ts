export interface UpdateOptions {
  readonly container: Pick<ServiceWorkerContainer, 'controller' | 'addEventListener' | 'register'>;
  readonly url: string;
  /** While this is true, nothing changes on screen. */
  readonly isBusy: () => boolean;
  readonly reload: () => void;
}

export interface Updates {
  /** Applies a new version if there is one. To be called when a game ends. */
  readonly apply: () => void;
  /** Asks the server whether there is a new version. */
  readonly check: () => void;
}

/** Makes the game work offline, and moves to new versions only when no game would be interrupted. */
export async function startUpdates({ container, url, isBusy, reload }: UpdateOptions): Promise<Updates> {
  let isRequested = false;
  let needsReload = false;
  const registration = await container.register(url);

  function apply(): void {
    if (isBusy()) return;
    if (needsReload) {
      reload();
    } else if (registration.waiting && container.controller) {
      isRequested = true;
      registration.waiting.postMessage('update');
    }
  }

  container.addEventListener('controllerchange', () => {
    // On the first visit the page is already up to date.
    if (!isRequested) return;
    needsReload = true;
    // A game may have started in the meantime.
    apply();
  });
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') apply();
    });
  });
  apply();

  return {
    apply,
    // Without a connection there is nothing to find, which is not an error.
    check: () => void registration.update().catch(() => {}),
  };
}
