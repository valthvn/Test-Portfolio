import type { RepoRecord } from "./repositories.ts";

export type FragmentForm = "fins" | "frame" | "strata" | "neutral" | "profile";

// Only explicit descriptions determine a form; missing descriptions stay neutral.
export function fragmentForm(record: RepoRecord): FragmentForm {
  switch (record.id) {
    case "Mint":
    case "ValthvnQuota":
    case "antigravity-discord-rpc": return "fins";
    case "SkyHands":
      return "frame";
    case "trouve-ton-theatre-nantes":
    case "private-valent1": return "strata";
    case "valthvn": return "profile";
    default: return "neutral";
  }
}
