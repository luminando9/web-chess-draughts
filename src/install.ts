import type { Translate } from './i18n';

/** Not in the standard DOM types: only some browsers offer it. */
interface InstallPromptEvent extends Event {
  readonly prompt: () => Promise<unknown>;
}

export interface Device {
  readonly userAgent: string;
  readonly platform: string;
  readonly maxTouchPoints: number;
}

/** iPads introduce themselves as Macs, but Macs have no touch screen. */
export function isAppleMobile({ userAgent, platform, maxTouchPoints }: Device): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    (navigator as Navigator & { readonly standalone?: boolean }).standalone === true
  );
}

const SHARE_ICON =
  '<svg class="share-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3"/></svg>';

export interface InstallButton {
  readonly element: HTMLElement;
  readonly translate: (t: Translate) => void;
}

/** A button that appears only where the game can be installed. On iPhone it explains how. */
export function createInstallButton(): InstallButton {
  const element = document.createElement('footer');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'install';

  const dialog = document.createElement('dialog');
  const heading = document.createElement('h2');
  heading.id = 'install-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const steps = document.createElement('ol');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'new-game';
  close.addEventListener('click', () => dialog.close());
  dialog.append(heading, steps, close);
  element.append(button, dialog);

  let promptEvent: InstallPromptEvent | null = null;
  const needsSteps = isAppleMobile(navigator);
  const refresh = () => {
    button.hidden = isInstalled() || !(needsSteps || promptEvent);
  };

  window.addEventListener('beforeinstallprompt', (event) => {
    // Replaces the browser's own banner with the button.
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    refresh();
  });
  button.addEventListener('click', () => {
    if (promptEvent) {
      // The browser allows each event to be used once, and sends another if it is dismissed.
      promptEvent.prompt().catch(() => {});
      promptEvent = null;
      refresh();
    } else {
      dialog.showModal();
    }
  });
  refresh();

  return {
    element,
    translate: (t) => {
      button.textContent = t('install.button');
      heading.textContent = t('install.title');
      close.textContent = t('install.close');
      steps.replaceChildren(
        ...(['install.step1', 'install.step2', 'install.step3'] as const).map((key) => {
          const step = document.createElement('li');
          step.textContent = t(key);
          return step;
        }),
      );
      steps.firstElementChild?.insertAdjacentHTML('beforeend', ` ${SHARE_ICON}`);
    },
  };
}
