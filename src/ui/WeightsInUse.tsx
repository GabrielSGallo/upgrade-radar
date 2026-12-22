import { getMessages, type UiLanguage } from '../core/i18n';
import { ALL_STATS, STAT_NAMES, type FullWeights } from '../core/weights';
import { isCustomised, type WeightsState } from '../core/weights-state';

interface WeightsInUseProps {
  state: WeightsState;
  /** Weights the user saved that QE Live isn't using, if any. */
  saved: FullWeights | null;
  language: UiLanguage;
  onRestore: () => void;
  onKeepDefaults: () => void;
}

function WeightList({ weights, language }: { weights: FullWeights; language: UiLanguage }) {
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 3 });
  return (
    <ul class="ur-weights-preview">
      {ALL_STATS.map((stat) => (
        <li key={stat}>
          <span class="ur-muted">{STAT_NAMES[stat]}</span>{' '}
          <strong>{number.format(weights[stat])}</strong>
        </li>
      ))}
    </ul>
  );
}

/** Next to QE Live's Content selector: which weights the results will use. */
export function WeightsInUse({
  state,
  saved,
  language,
  onRestore,
  onKeepDefaults,
}: WeightsInUseProps) {
  const messages = getMessages(language);
  const text = messages.weightsInUse;
  const { content } = state;
  const customised = isCustomised(state);

  let notice: string | null = null;
  if (customised === false && state.otherCustomised) {
    notice = text.otherOnly(content === 'Raid' ? 'Dungeon' : 'Raid', content);
  } else if (state.simulated) notice = messages.weights.simulated(content);

  return (
    <section
      class="ur-weights ur-weights--compact"
      lang={language}
      aria-label={text.title(content)}
    >
      <header class="ur-weights-header">
        <strong class="ur-title">{text.title(content)}</strong>
        {customised !== null && (
          <span class={`ur-badge${customised ? ' ur-badge--custom' : ''}`}>
            {customised ? text.custom : text.defaults}
          </span>
        )}
      </header>
      <WeightList weights={state.weights} language={language} />
      {saved ? (
        <div class="ur-notice ur-weights-saved" role="note">
          <p>{text.dropped(content)}</p>
          <WeightList weights={saved} language={language} />
          <div class="ur-weights-actions">
            <button type="button" class="ur-button" onClick={onRestore}>
              {text.restore}
            </button>
            <button type="button" class="ur-weights-clear" onClick={onKeepDefaults}>
              {text.keepDefaults}
            </button>
          </div>
        </div>
      ) : (
        notice && (
          <p class="ur-notice" role="note">
            {notice}
          </p>
        )
      )}
      <p class="ur-muted ur-small">{text.howToChange}</p>
    </section>
  );
}
