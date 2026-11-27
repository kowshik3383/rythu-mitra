import { en } from './en';
import { te } from './te';
export const languages = { te, en };
export type Language = keyof typeof languages;
