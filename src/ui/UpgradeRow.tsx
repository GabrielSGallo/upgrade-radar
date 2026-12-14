import {
  difficultyLabel,
  formatPercent,
  slotLabel,
  sourceLabel,
  type Messages,
} from '../core/i18n';
import type { Upgrade } from '../core/types';

const ICON_BASE = 'https://wow.zamimg.com/images/wow/icons/medium/';

export function wowheadUrl(upgrade: Upgrade, language: string): string {
  const prefix = language.toLowerCase().startsWith('pt') ? '/pt' : '';
  return `https://www.wowhead.com${prefix}/item=${upgrade.itemId}`;
}

interface ItemIconProps {
  upgrade: Upgrade;
  size: 'small' | 'large';
}

export function ItemIcon({ upgrade, size }: ItemIconProps) {
  const className = `ur-icon ur-icon--${size} ur-quality-${upgrade.quality}`;
  if (!upgrade.icon) return <span class={className} aria-hidden="true" />;
  return <img class={className} src={`${ICON_BASE}${upgrade.icon}.jpg`} alt="" loading="lazy" />;
}

interface ItemLinkProps {
  upgrade: Upgrade;
  language: string;
}

/** Links to Wowhead; QE Live's own Wowhead script adds the hover tooltip. */
export function ItemLink({ upgrade, language }: ItemLinkProps) {
  return (
    <a
      class={`ur-item-name ur-quality-${upgrade.quality}`}
      href={wowheadUrl(upgrade, language)}
      data-wowhead={`item=${upgrade.itemId}&ilvl=${upgrade.level}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {upgrade.name}
    </a>
  );
}

export function upgradeDetails(upgrade: Upgrade, messages: Messages): string {
  const parts = [
    upgrade.slot ? slotLabel(upgrade.slot, messages) : null,
    messages.itemLevel(upgrade.level),
    difficultyLabel(upgrade, messages),
    upgrade.dropType === 'drop' || upgrade.dropType === 'base'
      ? null
      : messages.dropType[upgrade.dropType],
  ];
  return parts.filter(Boolean).join(' · ');
}

interface UpgradeRowProps {
  upgrade: Upgrade;
  rank: number;
  messages: Messages;
  language: string;
  showSource?: boolean;
}

export function UpgradeRow({
  upgrade,
  rank,
  messages,
  language,
  showSource = true,
}: UpgradeRowProps) {
  return (
    <li class="ur-row" data-testid="upgrade-row">
      <span class="ur-rank" aria-hidden="true">
        {rank}
      </span>
      <ItemIcon upgrade={upgrade} size="small" />
      <div class="ur-row-body">
        <ItemLink upgrade={upgrade} language={language} />
        <span class="ur-muted">{upgradeDetails(upgrade, messages)}</span>
        {showSource && <span class="ur-muted">{sourceLabel(upgrade, messages)}</span>}
      </div>
      <span class="ur-percent">{formatPercent(upgrade.percent, language)}</span>
    </li>
  );
}
