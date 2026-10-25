export type LanguageFamily =
  | "python"
  | "javascript"
  | "typescript"
  | "csharp"
  | "java"
  | "rust"
  | "unknown";

export interface RepoRecord {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly language: string | null;
  readonly languages: Readonly<Record<string, number>>;
  readonly fork: boolean;
  readonly archived: boolean;
  readonly stars: number;
  readonly forks: number;
  readonly createdAt: string;
  readonly pushedAt: string;
  readonly homepage: string | null;
  readonly url: string | null;
  readonly private: boolean;
}

export const SNAPSHOT = Object.freeze({
  fetchedAt: "2026-10-24",
  source: "api.github.com/users/valthvn/repos",
  publicCount: 15,
  privateApprovedCount: 1,
});

const rawRecords: RepoRecord[] = [
  {
    id: "valthvn",
    name: "valthvn",
    description: "Special repository for GitHub profile README",
    language: "Python",
    languages: { Python: 27274 },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-09-25",
    pushedAt: "2026-10-24",
    homepage: null,
    url: "https://github.com/valthvn/valthvn",
    private: false,
  },
  {
    id: "GoodByeFirewall",
    name: "GoodByeFirewall",
    description: "Fork of GoodByeDPI",
    language: "JavaScript",
    languages: {
      JavaScript: 162943,
      Rust: 75959,
      CSS: 40425,
      HTML: 21912,
      PowerShell: 4623,
    },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-09-16",
    pushedAt: "2026-10-07",
    homepage: null,
    url: "https://github.com/valthvn/GoodByeFirewall",
    private: false,
  },
  {
    id: "ValthvnQuota",
    name: "ValthvnQuota",
    description:
      "Windows taskbar widget for monitoring OpenAI Codex and Antigravity quotas.",
    language: "C#",
    languages: { "C#": 776377, PowerShell: 6003, "Inno Setup": 2680 },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-10-07",
    pushedAt: "2026-10-07",
    homepage: null,
    url: "https://github.com/valthvn/ValthvnQuota",
    private: false,
  },
  {
    id: "voltmapsv1.1",
    name: "voltmapsv1.1",
    description: null,
    language: "JavaScript",
    languages: {
      JavaScript: 4742614,
      PLpgSQL: 607703,
      HTML: 445896,
      CSS: 145222,
      Shell: 23608,
      TypeScript: 13000,
      Python: 10547,
    },
    fork: false,
    archived: true,
    stars: 0,
    forks: 0,
    createdAt: "2026-09-17",
    pushedAt: "2026-09-17",
    homepage: null,
    url: "https://github.com/valthvn/voltmapsv1.1",
    private: false,
  },
  {
    id: "Mint",
    name: "Mint",
    description:
      "A lightweight Windows tray app for CPU monitoring and one-click cooling through power plan control.",
    language: "C#",
    languages: { "C#": 54341, "Inno Setup": 3189, PowerShell: 2706 },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-10-06",
    pushedAt: "2026-10-07",
    homepage: null,
    url: "https://github.com/valthvn/Mint",
    private: false,
  },
  {
    id: "trouve-ton-theatre-nantes",
    name: "trouve-ton-theatre-nantes",
    description:
      "Pièces de théâtre à Nantes et autour : programme, carte des lieux et affiches avec crédits.",
    language: "JavaScript",
    languages: { JavaScript: 59470 },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-10-07",
    pushedAt: "2026-10-07",
    homepage: "https://trouve-ton-theatre-nantes.vercel.app/",
    url: "https://github.com/valthvn/trouve-ton-theatre-nantes",
    private: false,
  },
  {
    id: "Goofyaddons",
    name: "Goofyaddons",
    description: null,
    language: "Java",
    languages: { Java: 112729, Python: 16818 },
    fork: true,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-07-13",
    pushedAt: "2026-10-07",
    homepage: null,
    url: "https://github.com/valthvn/Goofyaddons",
    private: false,
  },
  {
    id: "SkyHands",
    name: "SkyHands",
    description:
      "A Hypixel Skyblock mod to fully customize your first-person hands and combat animations, inspired by DulkirMod.",
    language: "Java",
    languages: { Java: 44900 },
    fork: false,
    archived: true,
    stars: 0,
    forks: 1,
    createdAt: "2026-06-24",
    pushedAt: "2026-06-25",
    homepage: null,
    url: "https://github.com/valthvn/SkyHands",
    private: false,
  },
  {
    id: "Tribuneo",
    name: "Tribuneo",
    description: null,
    language: "JavaScript",
    languages: {
      JavaScript: 283076,
      CSS: 12629,
      Dockerfile: 403,
      HTML: 369,
    },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-09-18",
    pushedAt: "2026-09-18",
    homepage: null,
    url: "https://github.com/valthvn/Tribuneo",
    private: false,
  },
  {
    id: "purstream-redirect",
    name: "purstream-redirect",
    description: null,
    language: "JavaScript",
    languages: { JavaScript: 8602 },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-09-17",
    pushedAt: "2026-09-18",
    homepage: "https://purstream-redirect.vercel.app",
    url: "https://github.com/valthvn/purstream-redirect",
    private: false,
  },
  {
    id: "antigravity-discord-rpc",
    name: "antigravity-discord-rpc",
    description: "Discord Rich Presence for Google Antigravity 2.0",
    language: "Python",
    languages: { Python: 11967, Batchfile: 552 },
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "2026-09-25",
    pushedAt: "2026-09-25",
    homepage: null,
    url: "https://github.com/valthvn/antigravity-discord-rpc",
    private: false,
  },
  {
    id: "private-valent1",
    name: "valent1",
    description: "Streaming",
    language: null,
    languages: {},
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    createdAt: "",
    pushedAt: "",
    homepage: null,
    url: null,
    private: true,
  },
];

export const RECORDS: readonly RepoRecord[] = Object.freeze(
  rawRecords.map((record) =>
    Object.freeze({ ...record, languages: Object.freeze({ ...record.languages }) }),
  ),
);

export const PUBLIC_RECORDS = Object.freeze(RECORDS.filter((record) => !record.private));

const FAMILY_BY_PRIMARY: Readonly<Record<string, LanguageFamily>> = Object.freeze({
  Python: "python",
  JavaScript: "javascript",
  TypeScript: "typescript",
  "C#": "csharp",
  Java: "java",
  Rust: "rust",
});

const FAMILY_YAW: Readonly<Record<LanguageFamily, number>> = Object.freeze({
  python: 0,
  javascript: 0.42,
  csharp: -0.35,
  java: 0.78,
  typescript: -0.62,
  rust: 1.05,
  unknown: 0.18,
});

const FAMILY_STRATA: Readonly<Record<LanguageFamily, number>> = Object.freeze({
  python: 5,
  javascript: 4,
  csharp: 3,
  java: 4,
  typescript: 5,
  rust: 6,
  unknown: 2,
});

export function familyOf(record: RepoRecord): LanguageFamily {
  if (record.private || record.language === null) return "unknown";
  return FAMILY_BY_PRIMARY[record.language] ?? "unknown";
}

export function strataCount(record: RepoRecord): number {
  return FAMILY_STRATA[familyOf(record)];
}

export function stratumYaw(record: RepoRecord, index: number): number {
  const count = strataCount(record);
  const spread = (index - (count - 1) / 2) * 0.16;
  return FAMILY_YAW[familyOf(record)] + spread;
}

export function stratumOffset(
  record: RepoRecord,
  index: number,
): { x: number; z: number; yaw: number; y: number } {
  if (record.archived) return { x: 0, z: 0, yaw: 0, y: 0 };
  if (!record.fork) return { x: 0, z: 0, yaw: 0, y: 0 };
  const shifted = index === strataCount(record) - 1;
  return shifted
    ? { x: 0.42, z: -0.3, yaw: 0.55, y: 0.06 }
    : { x: 0, z: 0, yaw: 0, y: 0 };
}

export function isClosed(record: RepoRecord): boolean {
  return record.archived;
}

export function languageLabel(record: RepoRecord): string {
  if (record.private) return "Language withheld";
  if (record.language === null) return "No primary language";
  return record.language;
}

export function topLanguages(record: RepoRecord): string[] {
  return Object.entries(record.languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name]) => name);
}

export function safeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
