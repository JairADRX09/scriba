import { invoke } from "@tauri-apps/api/core";
import type { JSONContent } from "@tiptap/core";

export interface AppInfo {
  version: string;
  local: boolean;
}

export function getAppInfo(): Promise<AppInfo> {
  return invoke("app_info");
}

export interface WorldSummary {
  id: string;
  name: string;
  lastOpened: string;
  hasMap: boolean;
}

export interface EditorSelection {
  from: number;
  to: number;
  scrollTop: number;
}

export interface Chapter {
  id: string;
  title: string;
  version: number;
  body: JSONContent;
  selection: EditorSelection;
}

export type ResourceKind = "idea" | "character" | "place" | "event" | "generic";

export interface Resource {
  id: string;
  kind: ResourceKind;
  name: string;
  description: string;
  aliases: string[];
  occupation: string;
  version: number;
  filterIds: string[];
}

export interface ResourceFilter {
  id: string;
  name: string;
}

export interface Relation {
  id: string;
  subjectId: string;
  objectId: string;
  predicate: string;
  notes: string;
}

export interface WorldView {
  summary: WorldSummary;
  documents: Chapter[];
  resources: Resource[];
  relations: Relation[];
  filters: ResourceFilter[];
  cartography: Cartography;
}

export interface EventPoint {
  resourceId: string;
  checkpointId: string;
}

export interface Checkpoint {
  id: string;
  title: string;
  date: string | null;
  position: number;
  status:
    | "queued"
    | "running"
    | "needs_input"
    | "completed"
    | "deferred"
    | "failed"
    | "cancelled"
    | "stale";
  message: string | null;
  chapter: Pick<Chapter, "id" | "title"> | null;
  resourceIds: string[];
}

export interface Timeline {
  checkpoints: Checkpoint[];
  events: EventPoint[];
}

export interface CheckpointDraft {
  requestId: string;
  title: string;
  date: string | null;
  events: string[];
  chapterId: string | null;
  resourceIds: string[];
}

export interface Asset {
  hash: string;
  mime: string;
  width: number;
  height: number;
}

export interface Marker {
  locationId: string;
  x: number;
  y: number;
}

export interface Cartography {
  map: Asset | null;
  marker: Marker | null;
  resourceImages: { resourceId: string; image: Asset }[];
}

export interface Historical {
  checkpoint: Checkpoint;
  snapshot: Pick<
    WorldView,
    "resources" | "relations" | "filters" | "cartography"
  > & {
    events: EventPoint[];
  };
  documents: Chapter[];
}

export interface Fact {
  id: string;
  resourceId: string;
  property: string;
  value: string;
  perspective: "world_reality" | "public_report";
  quote: string;
  checkpointId: string;
}

export interface Issue {
  id: string;
  checkpointId: string;
  earlierCheckpointId: string;
  resourceId: string;
  resourceName: string;
  previousDocumentId: string | null;
  candidateDocumentId: string | null;
  previousQuote: string;
  candidateQuote: string;
  state:
    | "open"
    | "deferred"
    | "resolved"
    | "intentional"
    | "false_positive"
    | "needs_correction";
  explanation: string | null;
}

export type Resolution =
  "error" | "survived" | "explained" | "misread" | "intentional" | "defer";

export interface AnalysisSettings {
  selected: string | null;
  availability: string | null;
  models: { name: string; digest: string; size: number }[];
}

export const api = {
  listWorlds: () => invoke<WorldSummary[]>("list_worlds"),
  openWorld: (worldId: string) => invoke<WorldView>("open_world", { worldId }),
  createWorld: (name: string, seed: string | null, chooseFolder: boolean) =>
    invoke<WorldView | null>("create_world", { name, seed, chooseFolder }),
  locateWorld: () => invoke<WorldView | null>("locate_world"),
  closeWorld: (worldId: string) => invoke<void>("close_world", { worldId }),
  forgetWorld: (worldId: string) => invoke<void>("forget_world", { worldId }),
  renameWorld: (worldId: string, name: string) =>
    invoke<void>("rename_world", { worldId, name }),
  saveDraft: (worldId: string, chapter: Chapter) =>
    invoke<number>("save_draft", {
      worldId,
      draft: {
        documentId: chapter.id,
        expectedVersion: chapter.version,
        title: chapter.title,
        body: chapter.body,
        selection: chapter.selection,
      },
    }),
  backupWorld: (worldId: string) => invoke<void>("backup_world", { worldId }),
  createChapter: (worldId: string) =>
    invoke<Chapter>("create_chapter", { worldId }),
  createResource: (
    worldId: string,
    kind: ResourceKind,
    name: string,
    filterId: string | null = null,
  ) => invoke<Resource>("create_resource", { worldId, kind, name, filterId }),
  createFilter: (worldId: string, name: string) =>
    invoke<ResourceFilter>("create_filter", { worldId, name }),
  updateResource: (worldId: string, resource: Resource) =>
    invoke<Resource>("update_resource", { worldId, resource }),
  link: (
    worldId: string,
    subjectId: string,
    objectId: string,
    predicate: string,
    notes: string,
  ) =>
    invoke<Relation>("link_resources", {
      worldId,
      subjectId,
      objectId,
      predicate,
      notes,
    }),
  timeline: (worldId: string) => invoke<Timeline>("list_timeline", { worldId }),
  checkpoint: (worldId: string, checkpointId: string) =>
    invoke<Historical>("get_checkpoint", { worldId, checkpointId }),
  createCheckpoint: (worldId: string, request: CheckpointDraft) =>
    invoke<Timeline>("create_checkpoint", { worldId, request }),
  cartography: (worldId: string) =>
    invoke<Cartography>("get_cartography", { worldId }),
  importImage: (worldId: string, resourceId: string | null) =>
    invoke<Cartography | null>("import_image", { worldId, resourceId }),
  imageBytes: (worldId: string, hash: string) =>
    invoke<ArrayBuffer | number[]>("read_asset", { worldId, hash }),
  saveMarker: (worldId: string, marker: Marker | null) =>
    invoke<Cartography>("save_marker", { worldId, marker }),
  analysisSettings: (worldId: string) =>
    invoke<AnalysisSettings>("analysis_settings", { worldId }),
  selectModel: (worldId: string, model: string | null) =>
    invoke<void>("select_model", { worldId, model }),
  testModel: (model: string) => invoke<void>("test_model", { model }),
  facts: (worldId: string, checkpointId: string | null) =>
    invoke<Fact[]>("get_facts", { worldId, checkpointId }),
  issues: (worldId: string) => invoke<Issue[]>("list_issues", { worldId }),
  resolveIssue: (
    worldId: string,
    issueId: string,
    choice: Resolution,
    explanation: string,
  ) =>
    invoke<Issue[]>("resolve_issue", { worldId, issueId, choice, explanation }),
  retryAnalysis: (worldId: string, checkpointId: string) =>
    invoke<void>("retry_analysis", { worldId, checkpointId }),
  cancelAnalysis: (worldId: string, checkpointId: string) =>
    invoke<void>("cancel_analysis", { worldId, checkpointId }),
};

export function errorMessage(reason: unknown): string {
  if (
    reason &&
    typeof reason === "object" &&
    "message" in reason &&
    typeof reason.message === "string"
  ) {
    return reason.message;
  }
  return "Scriba no pudo completar la acción. Vuelve a intentarlo.";
}
