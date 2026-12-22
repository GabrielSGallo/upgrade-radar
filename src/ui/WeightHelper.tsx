import { useEffect, useState } from 'preact/hooks';
import type { WeightsForm } from '../content/weights-form';
import { getMessages, type UiLanguage } from '../core/i18n';
import { archonUrl } from '../core/qe-character';
import {
  sameWeights,
  toggleInOrder,
  WEIGHT_STATS,
  weightsFromOrder,
  type WeightStat,
} from '../core/weights';

/** English in every language: the names QE Live and Archon both show. */
const STAT_NAMES: Record<WeightStat, string> = {
  crit: 'Crit',
  haste: 'Haste',
  mastery: 'Mastery',
  versatility: 'Versatility',
};

interface WeightHelperProps {
  form: WeightsForm;
  language: UiLanguage;
}

/** Turns a stat priority the user enters into weights in QE Live's form. */
export function WeightHelper({ form, language }: WeightHelperProps) {
  const messages = getMessages(language);
  const text = messages.weights;
  const [current, setCurrent] = useState(() => form.read());
  const [order, setOrder] = useState<WeightStat[]>([]);
  const [filled, setFilled] = useState(false);

  useEffect(
    () =>
      form.subscribe(() => {
        setCurrent(form.read());
      }),
    [form],
  );

  const next = current && weightsFromOrder(current, order);
  const unchanged = current !== null && next !== null && sameWeights(current, next);
  // Resetting or editing the fields afterwards brings the preview back.
  const done = filled && unchanged;
  const content = messages.content[form.content];
  const guide = archonUrl(form.spec, form.content);
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 3 });

  const changeOrder = (updated: WeightStat[]) => {
    setOrder(updated);
    setFilled(false);
  };

  return (
    <section class="ur-weights" lang={language} aria-label={text.title}>
      <header class="ur-weights-header">
        <strong class="ur-title">{text.title}</strong>
        <span class="ur-muted">Upgrade Radar · {content}</span>
      </header>
      <p class="ur-muted">{text.help}</p>
      {form.simulated && (
        <p class="ur-notice" role="note">
          {text.simulated(content)}
        </p>
      )}
      {guide && (
        <a class="ur-weights-link" href={guide} target="_blank" rel="noopener noreferrer">
          {text.openGuide(content)}
        </a>
      )}

      <div class="ur-chips" role="group" aria-label={text.order}>
        {WEIGHT_STATS.map((stat) => {
          const rank = order.indexOf(stat) + 1;
          return (
            <button
              key={stat}
              type="button"
              class="ur-chip"
              aria-pressed={rank > 0}
              onClick={() => {
                changeOrder(toggleInOrder(order, stat));
              }}
            >
              {rank > 0 && `${rank}. `}
              {STAT_NAMES[stat]}
            </button>
          );
        })}
        {order.length > 0 && (
          <button
            type="button"
            class="ur-weights-clear"
            onClick={() => {
              changeOrder([]);
            }}
          >
            {text.clear}
          </button>
        )}
      </div>

      {current === null && <p class="ur-muted">{text.missing}</p>}

      {current && next && !done && (
        <>
          <ul class="ur-weights-preview" aria-label={text.preview}>
            {order.map((stat) => (
              <li key={stat}>
                <span>{STAT_NAMES[stat]}</span>{' '}
                <span class="ur-muted">{number.format(current[stat])} →</span>{' '}
                <strong>{number.format(next[stat])}</strong>
              </li>
            ))}
          </ul>
          {!unchanged && (
            <button
              type="button"
              class="ur-button"
              onClick={() => {
                form.write(next);
                setCurrent(next);
                setFilled(true);
              }}
            >
              {text.fill}
            </button>
          )}
        </>
      )}

      <p class="ur-weights-status" role="status">
        {done ? text.filled(content) : unchanged ? text.unchanged : ''}
      </p>
    </section>
  );
}
