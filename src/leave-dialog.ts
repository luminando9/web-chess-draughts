import type { Translate } from './i18n';

export interface LeaveDialog {
  readonly element: HTMLElement;
  /** Asks before doing something that would lose the game. */
  readonly ask: (leave: () => void) => void;
  readonly close: () => void;
}

export function createLeaveDialog(t: Translate): LeaveDialog {
  const element = document.createElement('dialog');
  const heading = document.createElement('h2');
  heading.id = 'leave-title';
  heading.textContent = t('leave.title');
  element.setAttribute('aria-labelledby', heading.id);
  const text = document.createElement('p');
  text.id = 'leave-text';
  text.textContent = t('leave.text');
  element.setAttribute('aria-describedby', text.id);

  let leave = () => {};
  const button = (label: string, action: () => void) => {
    const child = document.createElement('button');
    child.type = 'button';
    child.className = 'new-game';
    child.textContent = label;
    child.addEventListener('click', () => {
      element.close();
      action();
    });
    return child;
  };
  const buttons = document.createElement('div');
  buttons.className = 'dialog-buttons';
  // The first button gets the focus, so that Enter keeps the game.
  buttons.append(
    button(t('leave.stay'), () => {}),
    button(t('leave.leave'), () => leave()),
  );
  element.append(heading, text, buttons);

  return {
    element,
    ask: (action) => {
      leave = action;
      element.showModal();
    },
    close: () => element.close(),
  };
}
