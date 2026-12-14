import { UI_LANGUAGE_LABELS, UI_LANGUAGES, type Messages, type UiLanguage } from '../core/i18n';

interface LanguageSwitchProps {
  value: UiLanguage;
  messages: Messages;
  onChange: (language: UiLanguage) => void;
}

/** EN / PT-BR toggle. Each option is named in its own language. */
export function LanguageSwitch({ value, messages, onChange }: LanguageSwitchProps) {
  return (
    <div class="ur-lang" role="group" aria-label={messages.language}>
      {UI_LANGUAGES.map((language) => {
        const label = UI_LANGUAGE_LABELS[language];
        return (
          <button
            key={language}
            type="button"
            class="ur-lang-option"
            lang={language}
            title={label.name}
            aria-pressed={language === value}
            onClick={() => {
              onChange(language);
            }}
          >
            {/* The visible text stays part of the accessible name (WCAG 2.5.3),
                so "click EN" works with voice control. */}
            {label.short}
            <span class="ur-sr-only"> {label.name}</span>
          </button>
        );
      })}
    </div>
  );
}
