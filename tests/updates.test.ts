import { describe, expect, it, vi } from 'vitest';
import { startUpdates } from '../src/updates';

/** Imitates the parts of the browser that manage versions. */
async function open({ controlled = true, waiting = false, busy = false } = {}) {
  const containerEvents = new EventTarget();
  const registrationEvents = new EventTarget();
  const worker = Object.assign(new EventTarget(), { state: 'installing', postMessage: vi.fn() });
  const registration = Object.assign(registrationEvents, {
    waiting: waiting ? worker : null,
    installing: null as typeof worker | null,
    update: vi.fn(() => Promise.reject(new Error('Offline'))),
  });
  const container = Object.assign(containerEvents, {
    controller: controlled ? {} : null,
    register: vi.fn(() => Promise.resolve(registration)),
  });
  const state = { busy };
  const reload = vi.fn();
  const updates = await startUpdates({
    container: container as unknown as ServiceWorkerContainer,
    url: 'sw.js',
    isBusy: () => state.busy,
    reload,
  });
  return {
    updates,
    state,
    reload,
    requested: worker.postMessage,
    publish: () => {
      registration.installing = worker;
      registration.dispatchEvent(new Event('updatefound'));
      worker.state = 'installed';
      registration.waiting = worker;
      worker.dispatchEvent(new Event('statechange'));
    },
    takeOver: () => container.dispatchEvent(new Event('controllerchange')),
  };
}

describe('updates', () => {
  it('do not reload the page on the first visit', async () => {
    const page = await open({ controlled: false });
    page.publish();
    page.takeOver();
    expect(page.requested).not.toHaveBeenCalled();
    expect(page.reload).not.toHaveBeenCalled();
  });

  it('are applied at once from the menu', async () => {
    const page = await open();
    page.publish();
    expect(page.requested).toHaveBeenCalledWith('update');
    page.takeOver();
    expect(page.reload).toHaveBeenCalledOnce();
  });

  it('are applied on opening the page if one was pending', async () => {
    expect((await open({ waiting: true })).requested).toHaveBeenCalledOnce();
  });

  it('wait for the game to end', async () => {
    const page = await open({ busy: true });
    page.publish();
    page.updates.apply();
    expect(page.requested).not.toHaveBeenCalled();
    page.state.busy = false;
    page.updates.apply();
    expect(page.requested).toHaveBeenCalledOnce();
  });

  it('do not reload if a game starts just before the new version takes over', async () => {
    const page = await open();
    page.publish();
    page.state.busy = true;
    page.takeOver();
    expect(page.reload).not.toHaveBeenCalled();
    page.state.busy = false;
    page.updates.apply();
    expect(page.reload).toHaveBeenCalledOnce();
  });

  it('ignore failed checks without a connection', async () => {
    const page = await open();
    expect(() => page.updates.check()).not.toThrow();
  });
});
