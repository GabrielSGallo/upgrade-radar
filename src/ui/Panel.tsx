import { useMemo } from 'preact/hooks';
import { formatPercent, sourceLabel, type Messages } from '../core/i18n';
import { bestPerSlot, groupBySource, rankUpgrades, type RankOptions } from '../core/ranking';
import type { ContentType, Upgrade, UpgradeReport } from '../core/types';
import { Filters } from './Filters';
import { ItemIcon, ItemLink, UpgradeRow, upgradeDetails } from './UpgradeRow';

import type { PanelTab } from './preferences';

export const TOP_LIMIT = 15;

interface PanelProps {
  report: UpgradeReport;
  upgrades: readonly Upgrade[];
  options: RankOptions;
  tab: PanelTab;
  messages: Messages;
  language: string;
  limitedData: boolean;
  onOptionsChange: (options: RankOptions) => void;
  onTabChange: (tab: PanelTab) => void;
}

const CONTENT_ORDER: readonly ContentType[] = ['Raid', 'Dungeon', 'Crafted', 'Delves', 'Other'];

function BestCard({
  best,
  messages,
  language,
}: {
  best: Upgrade;
  messages: Messages;
  language: string;
}) {
  return (
    <section class="ur-best" aria-label={messages.bestUpgrade} data-testid="best-upgrade">
      <ItemIcon upgrade={best} size="large" />
      <div class="ur-best-body">
        <span class="ur-eyebrow">{messages.bestUpgrade}</span>
        <ItemLink upgrade={best} language={language} />
        <span class="ur-muted">{upgradeDetails(best, messages)}</span>
        <span class="ur-muted">{sourceLabel(best, messages)}</span>
      </div>
      <span class="ur-percent ur-percent--large">{formatPercent(best.percent, language)}</span>
    </section>
  );
}

export function Panel({
  report,
  upgrades,
  options,
  tab,
  messages,
  language,
  limitedData,
  onOptionsChange,
  onTabChange,
}: PanelProps) {
  const available = useMemo(
    () => CONTENT_ORDER.filter((c) => upgrades.some((u) => u.content === c)),
    [upgrades],
  );
  const ranked = useMemo(() => rankUpgrades(upgrades, options), [upgrades, options]);
  const best = ranked[0];

  const tabs: { id: PanelTab; label: string }[] = [
    { id: 'top', label: messages.tabTop },
    { id: 'sources', label: messages.tabSources },
    { id: 'slots', label: messages.tabSlots },
  ];

  return (
    <div class="ur-panel-body">
      {report.playerName && (
        <p class="ur-muted ur-player">
          {report.playerName} · {report.spec}
        </p>
      )}
      {limitedData && (
        <p class="ur-notice" role="note">
          {messages.limitedData}
        </p>
      )}

      <Filters
        options={options}
        available={available}
        messages={messages}
        onChange={onOptionsChange}
      />

      {best ? (
        <>
          <BestCard best={best} messages={messages} language={language} />

          <div class="ur-tabs" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`ur-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="ur-tabpanel"
                class="ur-tab"
                onClick={() => {
                  onTabChange(t.id);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div
            id="ur-tabpanel"
            role="tabpanel"
            aria-labelledby={`ur-tab-${tab}`}
            class="ur-tabpanel"
          >
            {tab === 'top' && (
              <ol class="ur-list">
                {ranked.slice(0, TOP_LIMIT).map((u, i) => (
                  <UpgradeRow
                    key={u.key}
                    upgrade={u}
                    rank={i + 1}
                    messages={messages}
                    language={language}
                  />
                ))}
              </ol>
            )}

            {tab === 'slots' && (
              <ol class="ur-list">
                {bestPerSlot(ranked).map((u, i) => (
                  <UpgradeRow
                    key={u.key}
                    upgrade={u}
                    rank={i + 1}
                    messages={messages}
                    language={language}
                  />
                ))}
              </ol>
            )}

            {tab === 'sources' && (
              <ol class="ur-list">
                {groupBySource(ranked).map((group, i) => (
                  <li key={group.sourceKey} class="ur-source" data-testid="source-row">
                    <details>
                      <summary class="ur-source-summary">
                        <span class="ur-rank" aria-hidden="true">
                          {i + 1}
                        </span>
                        <span class="ur-row-body">
                          <strong>{sourceLabel(group.best, messages)}</strong>
                          <span class="ur-muted">
                            {messages.content[group.content]} · {messages.upgradeCount(group.count)}
                          </span>
                        </span>
                        <span class="ur-percent">
                          {formatPercent(group.best.percent, language)}
                        </span>
                      </summary>
                      <ol class="ur-list ur-list--nested">
                        {group.upgrades.map((u, j) => (
                          <UpgradeRow
                            key={u.key}
                            upgrade={u}
                            rank={j + 1}
                            messages={messages}
                            language={language}
                            showSource={false}
                          />
                        ))}
                      </ol>
                    </details>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      ) : (
        <p class="ur-empty">{messages.noUpgrades}</p>
      )}
    </div>
  );
}
