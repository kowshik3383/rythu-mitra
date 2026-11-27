import { enRemedies } from '../i18n/en.ts';
import { teRemedies } from '../i18n/te.ts';

export const remedies = {
  chilli_cercospora: { te: teRemedies.chilli_cercospora, en: enRemedies.chilli_cercospora },
  chilli_mildew: { te: teRemedies.chilli_mildew, en: enRemedies.chilli_mildew },
  cotton_alternaria: { te: teRemedies.cotton_alternaria, en: enRemedies.cotton_alternaria },
  cotton_blight: { te: teRemedies.cotton_blight, en: enRemedies.cotton_blight },
  cotton_fusarium: { te: teRemedies.cotton_fusarium, en: enRemedies.cotton_fusarium },
  cotton_verticillium: { te: teRemedies.cotton_verticillium, en: enRemedies.cotton_verticillium },
  chilli_healthy: { te: teRemedies.chilli_healthy, en: enRemedies.chilli_healthy },
  cotton_healthy: { te: teRemedies.cotton_healthy, en: enRemedies.cotton_healthy },
} as const;
export type LeafLabel = keyof typeof remedies;
export function isLeafLabel(label: string): label is LeafLabel {
  return Object.hasOwn(remedies, label);
}
