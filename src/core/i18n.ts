import type { ContentType, DropType, Upgrade } from './types';

const en = {
  title: 'Upgrade Radar',
  bestUpgrade: 'Best upgrade',
  noUpgrades: 'No upgrades match your filters.',
  loading: 'Reading your report…',
  errorTitle: "Couldn't read this report.",
  retry: 'Try again',
  minimize: 'Minimize',
  expand: 'Show Upgrade Radar',
  language: 'Language',
  tabTop: 'Top',
  tabSources: 'By source',
  tabSlots: 'By slot',
  filters: 'Filters',
  upgradeCount: (n: number) => (n === 1 ? '1 upgrade' : `${n} upgrades`),
  itemLevel: (level: number) => `ilvl ${level}`,
  unknownSource: 'Unknown source',
  unofficial: 'Unofficial companion for QE Live',
  limitedData:
    "Item names couldn't be loaded, so items show their ids. Rankings are still correct.",
  content: {
    Raid: 'Raid',
    Dungeon: 'Mythic+',
    Crafted: 'Crafted',
    Delves: 'Delves',
    Other: 'Other',
  } satisfies Record<ContentType, string>,
  dropType: {
    drop: 'As it drops',
    max: 'Upgraded',
    bonus: 'Upgraded bonus roll',
    base: '',
  } satisfies Record<DropType, string>,
  raidDifficulty: ['LFR', 'Normal', 'Heroic', 'Mythic'],
  /** QE Live slot names → display names. Unknown slots are shown as-is. */
  slots: {
    '1H Weapon': 'One-hand',
    '2H Weapon': 'Two-hand',
    Offhand: 'Off-hand',
  } as Record<string, string>,
  weights: {
    title: 'Weights from a stat priority',
    help: 'Click the stats from most to least important. The weights above are handed out in that order, keeping their values.',
    scope: (content: string) =>
      `These count only while Content is set to ${content} in Upgrade Finder or Top Gear. If the page reloads, Upgrade Radar offers them back there.`,
    order: 'Stat priority',
    openGuide: (content: string) => `See the ${content} priority on Archon ↗`,
    simulated: (content: string) =>
      `QE Live simulates this spec in ${content}, so stat weights may have little effect there.`,
    clear: 'Clear',
    missing: 'Fill in all four weights above first.',
    preview: 'Weights before and after',
    fill: 'Fill in the fields',
    filled: (content: string) => `Filled in. Check the values and press Save (${content} only).`,
    unchanged: 'Your weights already follow this order.',
  },
  weightsInUse: {
    title: (content: string) => `Weights in use for ${content}`,
    custom: 'Your weights',
    defaults: 'QE Live defaults',
    dropped: (content: string) =>
      `QE Live went back to its defaults when the page loaded. The weights you saved for ${content}:`,
    restore: 'Use my weights',
    keepDefaults: 'Keep the defaults',
    otherOnly: (other: string, content: string) =>
      `You changed the weights for ${other} only. With Content on ${content}, QE Live uses its defaults.`,
    howToChange: "To change them, click the QE Live logo and open your character's settings.",
  },
};

export type Messages = typeof en;

const pt: Messages = {
  ...en,
  bestUpgrade: 'Melhor upgrade',
  noUpgrades: 'Nenhum upgrade com esses filtros.',
  loading: 'Lendo seu relatório…',
  errorTitle: 'Não consegui ler este relatório.',
  retry: 'Tentar de novo',
  minimize: 'Minimizar',
  expand: 'Mostrar Upgrade Radar',
  language: 'Idioma',
  tabTop: 'Top',
  tabSources: 'Por fonte',
  tabSlots: 'Por slot',
  filters: 'Filtros',
  upgradeCount: (n: number) => (n === 1 ? '1 upgrade' : `${n} upgrades`),
  unknownSource: 'Fonte desconhecida',
  unofficial: 'Companheiro não oficial do QE Live',
  limitedData:
    'Não consegui carregar os nomes dos itens, então eles aparecem pelo id. O ranking continua correto.',
  content: {
    Raid: 'Raide',
    Dungeon: 'Mítica+',
    Crafted: 'Criado',
    Delves: 'Imersões',
    Other: 'Outros',
  },
  dropType: {
    drop: 'Como dropa',
    max: 'Aprimorado',
    bonus: 'Rolagem bônus aprimorada',
    base: '',
  },
  raidDifficulty: ['LDR', 'Normal', 'Heroico', 'Mítico'],
  slots: {
    Head: 'Cabeça',
    Neck: 'Pescoço',
    Shoulder: 'Ombros',
    Back: 'Costas',
    Chest: 'Peito',
    Wrist: 'Pulsos',
    Hands: 'Mãos',
    Waist: 'Cintura',
    Legs: 'Pernas',
    Feet: 'Pés',
    Finger: 'Anel',
    Trinket: 'Berloque',
    '1H Weapon': 'Uma mão',
    '2H Weapon': 'Duas mãos',
    Offhand: 'Mão secundária',
    Shield: 'Escudo',
  },
  weights: {
    title: 'Pesos pela prioridade de status',
    help: 'Clique nos status do mais para o menos importante. Os pesos acima são distribuídos nessa ordem, mantendo os valores.',
    scope: (content: string) =>
      `Eles valem só com o Content em ${content} no Upgrade Finder ou no Top Gear. Se a página recarregar, o Upgrade Radar oferece seus pesos de volta ali.`,
    order: 'Prioridade de status',
    openGuide: (content: string) => `Ver a prioridade de ${content} no Archon ↗`,
    simulated: (content: string) =>
      `O QE Live simula esta spec em ${content}, então os pesos podem ter pouco efeito ali.`,
    clear: 'Limpar',
    missing: 'Preencha antes os quatro pesos acima.',
    preview: 'Pesos antes e depois',
    fill: 'Preencher os campos',
    filled: (content: string) =>
      `Preenchido. Confira os valores e clique em Save (vale só para ${content}).`,
    unchanged: 'Seus pesos já seguem essa ordem.',
  },
  weightsInUse: {
    title: (content: string) => `Pesos em uso para ${content}`,
    custom: 'Seus pesos',
    defaults: 'Padrão do QE Live',
    dropped: (content: string) =>
      `O QE Live voltou aos padrões quando a página carregou. Os pesos que você salvou para ${content}:`,
    restore: 'Usar meus pesos',
    keepDefaults: 'Ficar com os padrões',
    otherOnly: (other: string, content: string) =>
      `Você mudou os pesos só de ${other}. Com o Content em ${content}, o QE Live usa os padrões dele.`,
    howToChange: 'Para mudar, clique no logo do QE Live e abra a engrenagem do personagem.',
  },
};

/** Display name of a QE Live slot, e.g. `Legs` → `Pernas`. */
export function slotLabel(slot: string, messages: Messages): string {
  return messages.slots[slot] ?? slot;
}

export function getMessages(language: string): Messages {
  return language.toLowerCase().startsWith('pt') ? pt : en;
}

/** Languages the panel can be shown in, as BCP 47 tags. */
export const UI_LANGUAGES = ['en', 'pt-BR'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

/** Short labels for the language switch, always in their own language. */
export const UI_LANGUAGE_LABELS: Record<UiLanguage, { short: string; name: string }> = {
  en: { short: 'EN', name: 'English' },
  'pt-BR': { short: 'PT-BR', name: 'Português (Brasil)' },
};

/** The panel language to use when the user hasn't picked one. */
export function defaultUiLanguage(browserLanguage: string): UiLanguage {
  return browserLanguage.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en';
}

/** Mythic+ key levels in the order of QE Live's buttons (`dropDifficulty`). */
const KEY_LEVELS = ['M0', '+2/3', '+4', '+5', '+6', '+7', '+8/9', '+10'];

export function difficultyLabel(upgrade: Upgrade, messages: Messages): string | null {
  const d = upgrade.difficulty;
  if (d === null) return null;
  if (upgrade.content === 'Raid') return messages.raidDifficulty[d] ?? null;
  if (upgrade.content === 'Dungeon') return KEY_LEVELS[d] ?? null;
  return null;
}

/** Where the upgrade drops, e.g. "Ula'tek · Venomous Abyss". */
export function sourceLabel(upgrade: Upgrade, messages: Messages): string {
  if (upgrade.sourceName && upgrade.instanceName) {
    return `${upgrade.sourceName} · ${upgrade.instanceName}`;
  }
  if (upgrade.sourceName) return upgrade.sourceName;
  if (upgrade.content === 'Crafted' || upgrade.content === 'Delves') {
    return messages.content[upgrade.content];
  }
  return messages.unknownSource;
}

export function formatPercent(value: number, language: string): string {
  const formatted = new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${value > 0 ? '+' : ''}${formatted}%`;
}
