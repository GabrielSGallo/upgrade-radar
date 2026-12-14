import type { Messages } from '../core/i18n';
import type { RankOptions } from '../core/ranking';
import type { ContentType, DropType } from '../core/types';

interface FiltersProps {
  options: RankOptions;
  /** Content types present in the report; others are not offered. */
  available: readonly ContentType[];
  messages: Messages;
  onChange: (options: RankOptions) => void;
}

const DROP_TYPES: readonly DropType[] = ['drop', 'max', 'bonus'];

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function Filters({ options, available, messages, onChange }: FiltersProps) {
  return (
    <fieldset class="ur-filters">
      <legend class="ur-sr-only">{messages.filters}</legend>
      <div class="ur-chips">
        {available.map((content) => (
          <button
            key={content}
            type="button"
            class="ur-chip"
            aria-pressed={options.contents.includes(content)}
            onClick={() => {
              onChange({ ...options, contents: toggle(options.contents, content) });
            }}
          >
            {messages.content[content]}
          </button>
        ))}
      </div>
      <div class="ur-chips">
        {DROP_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            class="ur-chip ur-chip--secondary"
            aria-pressed={options.dropTypes.includes(type)}
            onClick={() => {
              onChange({ ...options, dropTypes: toggle(options.dropTypes, type) });
            }}
          >
            {messages.dropType[type]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
