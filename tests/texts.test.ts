import { describe, expect, it } from 'vitest';
import { LANGUAGES, translator } from '../src/i18n';

describe('texts', () => {
  it.each(LANGUAGES)('of the short way back are part of the full one: $name', ({ code }) => {
    const t = translator(code);
    // Voice control needs the visible words to be in the button's full name.
    expect(t('game.back').toLowerCase()).toContain(t('game.backShort').toLowerCase());
  });

  it.each([
    ['fr', 'Quitter cette partie\u00a0?', 'Continuer la partie', 'Quitter la partie'],
    ['en', 'Leave this game?', 'Keep playing', 'Leave the game'],
    ['es', '¿Dejar esta partida?', 'Seguir jugando', 'Dejar la partida'],
  ] as const)('ask before leaving a game: %s', (code, title, stay, leave) => {
    const t = translator(code);
    expect([t('leave.title'), t('leave.stay'), t('leave.leave')]).toEqual([title, stay, leave]);
  });
});
