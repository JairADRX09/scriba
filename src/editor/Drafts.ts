import { api, type Chapter } from "../ipc";

export type SaveState = "saved" | "saving" | "error";

export class Drafts {
  private readonly chapters = new Map<string, Chapter>();
  private readonly dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  private notify: (state: SaveState) => void = () => undefined;

  constructor(
    private worldId: string,
    chapters: Chapter[],
  ) {
    chapters.forEach((chapter) => this.chapters.set(chapter.id, chapter));
  }

  onStatus(notify: (state: SaveState) => void) {
    this.notify = notify;
  }

  add(chapter: Chapter) {
    this.chapters.set(chapter.id, chapter);
  }

  get(id: string) {
    return this.chapters.get(id);
  }

  stage(
    id: string,
    update: Partial<Pick<Chapter, "title" | "body" | "selection">>,
  ) {
    const chapter = this.chapters.get(id);
    if (!chapter) return;
    this.chapters.set(id, { ...chapter, ...update });
    this.dirty.add(id);
    this.notify("saving");
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => void this.flush().catch(() => undefined),
      900,
    );
  }

  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.running) return this.running;
    this.running = this.save().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async save() {
    try {
      for (const id of this.dirty) {
        while (this.dirty.has(id)) {
          const sent = this.chapters.get(id)!;
          this.dirty.delete(id);
          try {
            const version = await api.saveDraft(this.worldId, sent);
            this.chapters.set(id, { ...this.chapters.get(id)!, version });
          } catch (error) {
            this.dirty.add(id);
            throw error;
          }
        }
      }
      this.notify("saved");
    } catch (error) {
      this.notify("error");
      throw error;
    }
  }
}
