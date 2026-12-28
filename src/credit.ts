import type { Translate } from './i18n';

export const AUTHOR_URL = 'https://www.linkedin.com/in/lucas-gaitan-9809a49b/';

/** A plain link to the author. Nothing is loaded from the other site until it is opened. */
export function createCredit() {
  const element = document.createElement('footer');
  element.className = 'credit';
  const link = document.createElement('a');
  link.href = AUTHOR_URL;
  link.target = '_blank';
  // The other site is not told which page the visit comes from.
  link.rel = 'noopener noreferrer';
  const text = document.createElement('span');
  const newTab = document.createElement('span');
  newTab.className = 'visually-hidden';
  link.append(text, ' ', newTab);
  element.append(link);
  return {
    element,
    translate(t: Translate): void {
      text.textContent = t('credit.author');
      newTab.textContent = t('credit.newTab');
    },
  };
}
