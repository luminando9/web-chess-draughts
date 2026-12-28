import { en } from './en';
import { es } from './es';
import { fr, type MessageKey, type Messages } from './fr';

export type { MessageKey };
export type Language = 'fr' | 'en' | 'es';
export type Translate = (key: MessageKey) => string;

export const DEFAULT_LANGUAGE: Language = 'fr';

export const LANGUAGES: readonly { readonly code: Language; readonly name: string }[] = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
];

const MESSAGES: Record<Language, Messages> = { fr, en, es };

export function translator(language: Language): Translate {
  return (key) => MESSAGES[language][key];
}
