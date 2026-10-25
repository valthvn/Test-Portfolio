import {
  RECORDS,
  PUBLIC_RECORDS,
  SNAPSHOT,
  languageLabel,
  safeExternalUrl,
  topLanguages,
} from "../data/repositories.ts";

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(value: string): string {
  if (!value) return "non communiqué";
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return dateFormatter.format(parsed);
}

export class TextMode {
  private readonly root: HTMLElement;
  private readonly closeButton: HTMLElement;
  private readonly list: HTMLElement;
  private previousFocus: HTMLElement | null = null;

  constructor() {
    const root = document.getElementById("text-mode");
    const close = document.getElementById("text-close");
    const list = document.getElementById("text-list");
    if (!root || !close || !list) throw new Error("Text mode markup missing");
    this.root = root;
    this.closeButton = close;
    this.list = list;

    const intro = root.querySelector(".sheet-intro");
    if (intro) {
      intro.textContent = `${RECORDS.length} fragments · ${PUBLIC_RECORDS.length} dépôts publics et une fiche privée autorisée. Métadonnées figées le ${formatDate(SNAPSHOT.fetchedAt)}. Chaque nom, description et langage provient de l'API publique ; les descriptions absentes restent absentes.`;
    }

    this.closeButton.addEventListener("click", () => this.close());
    const heading = root.querySelector("#text-mode-title");
    if (heading) heading.textContent = `${RECORDS.length} fragments, ${PUBLIC_RECORDS.length} dépôts publics`;
    this.render();
  }

  private render(): void {
    const fragment = document.createDocumentFragment();
    for (const record of RECORDS) {
      const article = document.createElement("article");
      article.className = "record";
      article.id = `record-${record.id}`;

      const title = document.createElement("h2");
      title.textContent = record.name;
      article.append(title);

      const description = document.createElement("p");
      description.className = record.description ? "record-desc" : "record-desc missing";
      description.textContent =
        record.description ?? "Aucune description fournie dans les métadonnées publiques.";
      article.append(description);

      const meta = document.createElement("p");
      meta.className = "record-meta";
      const parts = [languageLabel(record)];
      if (record.fork) parts.push("fork");
      if (record.archived) parts.push("archivé");
      if (record.private) parts.push("fiche privée");
      const languages = topLanguages(record).filter(
        (language) => language !== record.language,
      );
      if (languages.length > 0) parts.push(languages.join(", "));
      meta.textContent = parts.join(" · ");
      article.append(meta);

      if (!record.private) {
        const dates = document.createElement("p");
        dates.className = "record-meta";
        dates.textContent = `Créé le ${formatDate(record.createdAt)} · dernier envoi le ${formatDate(record.pushedAt)}`;
        article.append(dates);
      }

      const links = document.createElement("p");
      links.className = "record-links";
      const url = safeExternalUrl(record.url);
      if (url) {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Dépôt GitHub";
        links.append(link);
      }
      const homepage = safeExternalUrl(record.homepage);
      if (homepage) {
        const link = document.createElement("a");
        link.href = homepage;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Site";
        links.append(link);
      }
      if (!record.private && links.childElementCount === 0) {
        const none = document.createElement("span");
        none.className = "record-meta";
        none.textContent = "Aucun lien public.";
        links.append(none);
      }
      if (links.childElementCount > 0) article.append(links);

      fragment.append(article);
    }
    this.list.replaceChildren(fragment);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    this.previousFocus = document.activeElement as HTMLElement | null;
    this.root.hidden = false;
    this.closeButton.focus();
  }

  close(): void {
    this.root.hidden = true;
    this.previousFocus?.focus();
    this.previousFocus = null;
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }
}
