import type { RepoRecord } from "./repositories.ts";

const SYNTHETIC_LANGUAGES = [
  "Python",
  "JavaScript",
  "C#",
  "Java",
  "TypeScript",
  "Rust",
  null,
] as const;

export function makeSyntheticRecords(count: number): RepoRecord[] {
  const records: RepoRecord[] = [];
  for (let index = 0; index < count; index += 1) {
    const language = SYNTHETIC_LANGUAGES[index % SYNTHETIC_LANGUAGES.length];
    records.push({
      id: `synthetic-${String(index).padStart(3, "0")}`,
      name: `Capacity record ${index + 1}`,
      description: index % 4 === 0 ? null : "Synthetic record used only by the capacity test.",
      language,
      languages: language ? { [language]: 1200 + index } : {},
      fork: index % 7 === 0,
      archived: index % 11 === 0,
      stars: 0,
      forks: 0,
      createdAt: "2026-01-01",
      pushedAt: "2026-01-02",
      homepage: null,
      url: null,
      private: false,
    });
  }
  return records;
}
