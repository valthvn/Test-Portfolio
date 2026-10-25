import type { RepoRecord } from "../data/repositories.ts";
import { safeExternalUrl, topLanguages } from "../data/repositories.ts";

export class FragmentLabel {
  private readonly root: HTMLElement;
  private currentId: string | null = null;

  onClose: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  show(record: RepoRecord, position: number, total: number): void {
    this.root.replaceChildren();

    const index = document.createElement("p");
    index.className = "frag-index";
    index.textContent = `${String(position).padStart(2, "0")} / ${String(total).padStart(2, "0")} · ${record.private ? "PRIVÉ" : record.fork ? "FORK" : record.archived ? "ARCHIVE" : "REPOSITORY"}`;
    this.root.append(index);

    const name = document.createElement("p");
    name.className = "frag-name";
    name.textContent = record.name;
    this.root.append(name);

    const description = document.createElement("p");
    description.className = "frag-desc";
    description.textContent =
      record.description ?? "Aucune description fournie dans les métadonnées publiques.";
    this.root.append(description);

    const technologies = document.createElement("div");
    technologies.className = "frag-technologies";
    technologies.setAttribute("aria-label", "Technologies renseignées");
    for (const technology of topLanguages(record).slice(0, 3)) {
      const tag = document.createElement("span");
      tag.textContent = technology;
      technologies.append(tag);
    }
    if (technologies.childElementCount) this.root.append(technologies);

    const actions = document.createElement("div");
    actions.className = "frag-actions";

    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Fermer";
    close.addEventListener("click", () => this.onClose?.());
    actions.append(close);

    const url = safeExternalUrl(record.homepage) ?? safeExternalUrl(record.url);
    if (url) {
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Voir le projet ↗";
      actions.append(link);
    }
    const github = safeExternalUrl(record.url);
    if (github && github !== url) {
      const link = document.createElement("a");
      link.href = github;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "GitHub";
      actions.append(link);
    }

    this.root.append(actions);
    this.root.hidden = false;
    this.currentId = record.id;
  }

  hide(): void {
    this.root.hidden = true;
    this.currentId = null;
  }

  get openId(): string | null {
    return this.currentId;
  }

  setScreenPosition(x: number, y: number, visible: boolean): void {
    if (this.root.hidden) return;
    if (window.innerWidth < 640) {
      this.root.classList.add("docked");
      this.root.style.removeProperty("left");
      this.root.style.removeProperty("top");
      return;
    }
    this.root.classList.remove("docked");
    const width = this.root.offsetWidth || 300;
    const height = this.root.offsetHeight || 120;
    const margin = 22;
    let left = x + 26;
    let top = y - height * 0.5;
    if (!visible) {
      left = window.innerWidth - width - margin;
      top = window.innerHeight - height - 96;
    }
    if (left + width > window.innerWidth - margin) left = x - width - 26;
    left = Math.max(14, Math.min(left, window.innerWidth - width - 14));
    top = Math.max(14, Math.min(top, window.innerHeight - height - 14));
    this.root.style.left = `${left}px`;
    this.root.style.top = `${top}px`;
  }
}
