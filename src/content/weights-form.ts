import {
  isRetailSpec,
  savedContent,
  usesSimulation,
  type WeightContent,
} from '../core/qe-character';
import type { WeightsState } from '../core/weights-state';
import type { WeightsPage } from '../page/bridge';
import { WEIGHT_STATS, type StatWeights, type WeightStat } from '../core/weights';

/** Ids of the weight fields in QE Live's character dialog. */
const FIELD_IDS: Record<WeightStat, string> = {
  crit: 'CriticalInput',
  haste: 'HasteInput',
  mastery: 'MasteryInput',
  versatility: 'VersatilityInput',
};

/** QE Live's open "Stat Weights" form. */
export interface WeightsForm {
  spec: string;
  /** Save stores the weights for this content only. */
  content: WeightContent;
  /** QE Live simulates this spec here, so weights matter little. */
  simulated: boolean;
  /** What QE Live is using, which changes only when the user saves. */
  inUse(): WeightsState | null;
  /** Current values, or null while a field is empty. */
  read(): StatWeights | null;
  /** Fills the fields as if typed. Saving is left to the user. */
  write(weights: StatWeights): void;
  /** Calls back when the values may have changed; returns the unsubscribe. */
  subscribe(onChange: () => void): () => void;
}

export interface WeightsFormMatch {
  form: WeightsForm;
  /** The grid holding the fields, where the helper is added. */
  container: HTMLElement;
}

/**
 * Sets a React-controlled input. React shadows `value` on the element to
 * spot changes, so the native setter must be used for it to see this one.
 */
function setInputValue(input: HTMLInputElement, value: string) {
  Reflect.set(HTMLInputElement.prototype, 'value', value, input);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function findSpec(dialog: HTMLElement): string | null {
  // The hidden inputs belong to the selects (region, class, race). The name
  // field is visible and defaults to a spec name, so it must not count.
  const inputs = dialog.querySelectorAll<HTMLInputElement>('input[aria-hidden="true"]');
  return Array.from(inputs, (i) => i.value).find(isRetailSpec) ?? null;
}

type SavedState = Pick<Storage, 'getItem'>;

/** Finds the retail stat weight form in an open character dialog. */
export function findWeightsForm(
  doc: Document,
  saved: SavedState,
  page: WeightsPage,
): WeightsFormMatch | null {
  const dialog = doc.getElementById(FIELD_IDS.crit)?.closest<HTMLElement>('[role="dialog"]');
  if (!dialog) return null;

  const fields = {} as Record<WeightStat, HTMLInputElement>;
  for (const stat of WEIGHT_STATS) {
    const field = dialog.querySelector<HTMLInputElement>(`input#${FIELD_IDS[stat]}`);
    if (!field) return null;
    fields[stat] = field;
  }

  let container = fields.crit.parentElement;
  while (container && !WEIGHT_STATS.every((stat) => container?.contains(fields[stat]))) {
    container = container.parentElement;
  }
  const spec = findSpec(dialog);
  if (!container || !spec) return null;

  // The saved content is a fallback: another tab may have changed it.
  const state = page.ask(fields.crit);
  const content = state?.content ?? savedContent(saved.getItem('contentType'));
  const form: WeightsForm = {
    spec,
    content,
    simulated: state?.simulated ?? usesSimulation(saved.getItem('allChar'), spec, content),
    inUse: () => page.ask(fields.crit),
    read() {
      const weights = {} as StatWeights;
      for (const stat of WEIGHT_STATS) {
        const { value } = fields[stat];
        if (value.trim() === '' || !Number.isFinite(Number(value))) return null;
        weights[stat] = Number(value);
      }
      return weights;
    },
    write(weights) {
      for (const stat of WEIGHT_STATS) setInputValue(fields[stat], String(weights[stat]));
    },
    subscribe(onChange) {
      // "Reset to defaults" changes the fields without an input event, so
      // clicks count too. React applies its update after our listener runs.
      const later = () => setTimeout(onChange);
      dialog.addEventListener('input', later);
      dialog.addEventListener('click', later);
      return () => {
        dialog.removeEventListener('input', later);
        dialog.removeEventListener('click', later);
      };
    },
  };
  return { form, container };
}
