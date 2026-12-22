import { getMessages, type UiLanguage } from '../core/i18n';
import { sameWeights, STAT_NAMES, WEIGHT_STATS } from '../core/weights';
import type { WeightsState } from '../core/weights-state';

interface WeightsInUseProps {
  state: WeightsState;
  /** Weights saved earlier are not in use: QE Live dropped them on load. */
  dropped: boolean;
  language: UiLanguage;
}

/** Next to QE Live's Content selector: which weights the results will use. */
export function WeightsInUse({ state, dropped, language }: WeightsInUseProps) {
  const text = getMessages(language).weightsInUse;
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 3 });
  const { content, weights, defaults } = state;
  const customised = defaults && !sameWeights(weights, defaults);

  let notice: string | null = null;
  if (!customised && dropped) notice = text.dropped;
  else if (defaults && !customised && state.otherCustomised) {
    notice = text.otherOnly(content === 'Raid' ? 'Dungeon' : 'Raid', content);
  } else if (state.simulated) notice = getMessages(language).weights.simulated(content);

  return (
    <section
      class="ur-weights ur-weights--compact"
      lang={language}
      aria-label={text.title(content)}
    >
      <header class="ur-weights-header">
        <strong class="ur-title">{text.title(content)}</strong>
        {defaults && (
          <span class={`ur-badge${customised ? ' ur-badge--custom' : ''}`}>
            {customised ? text.custom : text.defaults}
          </span>
        )}
      </header>
      <ul class="ur-weights-preview">
        {WEIGHT_STATS.map((stat) => (
          <li key={stat}>
            <span class="ur-muted">{STAT_NAMES[stat]}</span>{' '}
            <strong>{number.format(weights[stat])}</strong>
          </li>
        ))}
      </ul>
      {notice && (
        <p class="ur-notice" role="note">
          {notice}
        </p>
      )}
      <p class="ur-muted ur-small">{text.howToChange}</p>
    </section>
  );
}
