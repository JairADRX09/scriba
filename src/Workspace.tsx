import { useEffect, useRef, useState, type PointerEvent } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { JSONContent } from "@tiptap/core";
import { Facts, IssuesPanel, ModelPanel, unresolved } from "./AnalysisPanels";
import {
  placeTopics,
  resourceLabels,
  suggestions,
  type PlaceTopic,
} from "./assistance";
import { ChapterEditor } from "./editor/ChapterEditor";
import { Drafts, type SaveState } from "./editor/Drafts";
import { AssetPicture, MapPanel } from "./MapPanel";
import { TimelinePanel } from "./TimelinePanel";
import {
  api,
  errorMessage,
  type Asset,
  type Cartography,
  type Checkpoint,
  type CheckpointDraft,
  type Fact,
  type Historical,
  type Issue,
  type Resolution,
  type Relation,
  type Resource,
  type ResourceFilter,
  type ResourceKind,
  type Timeline,
  type WorldView,
} from "./ipc";

const panels = [
  { kind: "character", title: "Personajes" },
  { kind: "place", title: "Lugares" },
  { kind: "event", title: "Acontecimientos" },
  { kind: "idea", title: "Ideas" },
  { kind: "generic", title: "Otros recursos" },
] as const;

function prose(node: JSONContent): string {
  if (node.text) return node.text;
  return (
    node.content?.map(prose).join(node.type === "paragraph" ? "" : " ") ?? ""
  );
}

export function Workspace({
  initial,
  onLeave,
}: {
  initial: WorldView;
  onLeave: () => void;
}) {
  const id = initial.summary.id;
  const [drafts] = useState(() => new Drafts(id, initial.documents));
  const [chapterIds, setChapterIds] = useState(
    initial.documents.map((chapter) => chapter.id),
  );
  const [resources, setResources] = useState(initial.resources);
  const [filters, setFilters] = useState(initial.filters);
  const [filterId, setFilterId] = useState("");
  const [newFilterName, setNewFilterName] = useState<string | null>(null);
  const [creatingFilter, setCreatingFilter] = useState(false);
  const [resourceDrafts, setResourceDrafts] = useState<
    Record<string, Resource>
  >({});
  const saveOpenSheets = useRef<() => Promise<void>>(() => Promise.resolve());
  const [relations, setRelations] = useState(initial.relations);
  const [tabs, setTabs] = useState(() =>
    [
      initial.documents[0]?.id,
      initial.resources.find(({ kind }) => kind === "idea")?.id,
    ].filter((tab): tab is string => Boolean(tab)),
  );
  const [active, setActive] = useState(() => tabs.at(-1) ?? "");
  const workingTab = useRef(active);
  const lastChapter = useRef(initial.documents[0]?.id ?? "");
  const [name, setName] = useState(initial.summary.name);
  const [savedName, setSavedName] = useState(initial.summary.name);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [newKind, setNewKind] = useState<ResourceKind | null>(null);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [assist, setAssist] = useState<"help" | "inspiration" | null>(null);
  const [detection, setDetection] = useState(false);
  const [mentioned, setMentioned] = useState<Resource[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [side, setSide] = useState(true);
  const [map, setMap] = useState(true);
  const [timeline, setTimeline] = useState(true);
  const [leftSize, setLeftSize] = useState(238);
  const [rightSize, setRightSize] = useState(296);
  const [bottomSize, setBottomSize] = useState(148);
  const [moving, setMoving] = useState<string | null>(null);
  const [time, setTime] = useState<Timeline>({ checkpoints: [], events: [] });
  const [worldMap, setWorldMap] = useState<Cartography>(initial.cartography);
  const [history, setHistory] = useState<Historical | null>(null);
  const [analysisPanel, setAnalysisPanel] = useState<
    "settings" | "issues" | null
  >(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [facts, setFacts] = useState<Fact[]>([]);
  const temporalRequest = useRef(0);
  const visibleResources = history?.snapshot.resources ?? resources;
  const visibleFilters = history?.snapshot.filters ?? filters;
  const effectiveFilter = visibleFilters.some(({ id }) => id === filterId)
    ? filterId
    : "";
  const visibleRelations = history?.snapshot.relations ?? relations;
  const visibleMap = history?.snapshot.cartography ?? worldMap;
  const historyId = history?.checkpoint.id ?? null;
  const polling = time.checkpoints.some(
    ({ status }) =>
      status === "running" || (status === "queued" && selectedModel),
  );
  const openIssues = issues.filter(unresolved);
  const chapter = history
    ? history.documents.find(({ id }) => id === active)
    : drafts.get(active);
  const resource = history
    ? visibleResources.find(({ id }) => id === active)
    : (resourceDrafts[active] ??
      visibleResources.find(({ id }) => id === active));

  useEffect(() => {
    let active = true;
    void api.analysisSettings(id).then(
      (result) => {
        if (active) setSelectedModel(result.selected);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      void Promise.all([
        api.facts(id, historyId),
        api.issues(id),
        api.timeline(id),
      ]).then(
        ([facts, issues, time]) => {
          if (active) {
            setFacts(facts);
            setIssues(issues);
            setTime(time);
          }
        },
        (reason: unknown) => {
          if (active) setError(errorMessage(reason));
        },
      );
    refresh();
    const interval = polling ? window.setInterval(refresh, 1600) : undefined;
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [id, historyId, polling]);

  useEffect(() => {
    drafts.onStatus(setSaveState);
    if (!isTauri()) return;
    const window = getCurrentWindow();
    let registered = true;
    const unsub = window.onCloseRequested(async (event) => {
      event.preventDefault();
      try {
        await drafts.flush();
        await saveOpenSheets.current();
        await window.destroy();
      } catch (reason) {
        setError(errorMessage(reason));
      }
    });
    void unsub.catch((reason: unknown) => {
      if (registered) setError(errorMessage(reason));
    });
    return () => {
      registered = false;
      void unsub.then(
        (unlisten) => unlisten(),
        () => undefined,
      );
    };
  }, [drafts]);

  async function run(task: () => Promise<void>) {
    setError("");
    setNotice("");
    try {
      await task();
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  function activate(tab: string, historical: boolean) {
    if (tab) setTabs((all) => (all.includes(tab) ? all : [...all, tab]));
    setActive(tab);
    if (!historical) {
      workingTab.current = tab;
      if (drafts.get(tab)) lastChapter.current = tab;
    }
    setAssist(null);
    setWordCount(0);
    setMentioned([]);
    setIgnored([]);
  }

  function chooseHistory(checkpoint: string | null, target?: string) {
    const request = ++temporalRequest.current;
    void run(async () => {
      await drafts.flush();
      const next = checkpoint ? await api.checkpoint(id, checkpoint) : null;
      if (request === temporalRequest.current) {
        setHistory(next);
        const tab = next
          ? (target ??
            next.checkpoint.chapter?.id ??
            next.documents[0]?.id ??
            "")
          : (target ?? workingTab.current);
        activate(tab, !!next);
      }
    });
  }

  function showSource(checkpoint: string | null, document: string | null) {
    if (!document) return;
    chooseHistory(checkpoint, document);
    setAnalysisPanel(null);
  }

  async function resolve(
    issue: Issue,
    choice: Resolution,
    explanation: string,
  ) {
    await run(async () => {
      setIssues(await api.resolveIssue(id, issue.id, choice, explanation));
      const [facts, timeline] = await Promise.all([
        api.facts(id, historyId),
        api.timeline(id),
      ]);
      setFacts(facts);
      setTime(timeline);
      if (choice === "error") showSource(null, issue.candidateDocumentId);
    });
  }

  async function createCheckpoint(request: CheckpointDraft) {
    let saved = false;
    await run(async () => {
      await drafts.flush();
      for (const edit of Object.values(resourceDrafts))
        await saveResource(edit);
      setTime(await api.createCheckpoint(id, request));
      setNotice("Checkpoint guardado.");
      saved = true;
    });
    return saved;
  }

  async function saveResource(item: Resource) {
    const result = await api.updateResource(id, item);
    setResources((all) =>
      all.map((resource) => (resource.id === result.id ? result : resource)),
    );
    setResourceDrafts((all) => {
      const current = all[result.id];
      const next = { ...all };
      if (current && current !== item)
        next[result.id] = { ...current, version: result.version };
      else delete next[result.id];
      return next;
    });
  }

  saveOpenSheets.current = async () => {
    for (const item of Object.values(resourceDrafts)) await saveResource(item);
  };

  function importImage(resourceId: string | null) {
    void run(async () => {
      const result = await api.importImage(id, resourceId);
      if (result) setWorldMap(result);
    });
  }

  function open(tab: string) {
    if (tab === active) return;
    void run(async () => {
      await drafts.flush();
      activate(tab, !!history);
    });
  }

  function close(tab: string) {
    void run(async () => {
      await drafts.flush();
      setTabs((all) => all.filter((item) => item !== tab));
      if (tab === active) {
        activate(
          tabs[tabs.indexOf(tab) + 1] ?? tabs[tabs.indexOf(tab) - 1] ?? "",
          !!history,
        );
      }
    });
  }

  function move(from: string, target: string) {
    if (from === target) return;
    setTabs((old) => {
      const position = old.indexOf(target);
      if (position < 0 || !old.includes(from)) return old;
      const ordered = old.filter((item) => item !== from);
      ordered.splice(position, 0, from);
      return ordered;
    });
  }

  function resize(
    event: PointerEvent<HTMLButtonElement>,
    edge: "left" | "right" | "bottom",
  ) {
    const horizontal = edge !== "bottom";
    const start = horizontal ? event.clientX : event.clientY;
    const size =
      edge === "left" ? leftSize : edge === "right" ? rightSize : bottomSize;
    const show =
      edge === "left"
        ? setLeftSize
        : edge === "right"
          ? setRightSize
          : setBottomSize;
    const direction = edge === "left" ? 1 : -1;
    const button = event.currentTarget;
    const motion = (update: globalThis.PointerEvent) => {
      const end = horizontal ? update.clientX : update.clientY;
      show(
        Math.round(
          Math.min(
            horizontal ? 380 : 330,
            Math.max(horizontal ? 170 : 86, size + (end - start) * direction),
          ),
        ),
      );
    };
    button.setPointerCapture(event.pointerId);
    button.addEventListener("pointermove", motion);
    button.addEventListener(
      "lostpointercapture",
      () => button.removeEventListener("pointermove", motion),
      { once: true },
    );
  }

  function addChapter() {
    void run(async () => {
      const next = await api.createChapter(id);
      drafts.add(next);
      setChapterIds((all) => [...all, next.id]);
      open(next.id);
    });
  }

  function addResource(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newKind || creating) return;
    setCreating(true);
    void run(async () => {
      const result = await api.createResource(
        id,
        newKind,
        newName,
        effectiveFilter || null,
      );
      setResources((all) => [...all, result]);
      setNewKind(null);
      setNewName("");
      open(result.id);
    }).finally(() => setCreating(false));
  }

  function startResource(kind: ResourceKind) {
    if (history) chooseHistory(null);
    setNewKind(kind);
    setNewName("");
    setNewFilterName(null);
  }

  function addFilter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newFilterName === null || creatingFilter) return;
    setCreatingFilter(true);
    void run(async () => {
      const filter = await api.createFilter(id, newFilterName);
      setFilters((all) => [...all, filter]);
      setFilterId(filter.id);
      setNewFilterName(null);
    }).finally(() => setCreatingFilter(false));
  }

  function detect(body: JSONContent) {
    if (!detection) return;
    const words = prose(body).toLocaleLowerCase("es");
    setMentioned(
      resources.filter((item) =>
        [item.name, ...item.aliases].some((value) => {
          const term = value.toLocaleLowerCase("es");
          const tokens = words.split(/[^\p{L}\p{N}]+/u);
          return term.includes(" ")
            ? words.includes(term)
            : tokens.includes(term);
        }),
      ),
    );
  }

  const includes = (value: string) =>
    value
      .toLocaleLowerCase("es")
      .includes(search.trim().toLocaleLowerCase("es"));

  return (
    <div className="workspace">
      <header className="workspace-bar">
        <button
          className="brand"
          aria-label="Volver a Mis mundos"
          onClick={() =>
            void run(async () => {
              await drafts.flush();
              await saveOpenSheets.current();
              await api.closeWorld(id);
              onLeave();
            })
          }
        >
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
        </button>
        <label className="world-title">
          <span>Mis mundos /</span>
          <input
            aria-label="Nombre del mundo"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              const next = name.trim() || savedName;
              setName(next);
              if (next !== savedName)
                void run(async () => {
                  await api.renameWorld(id, next);
                  setSavedName(next);
                });
            }}
          />
        </label>
        <div className="layout-actions">
          <button
            aria-expanded={analysisPanel === "settings"}
            onClick={() =>
              setAnalysisPanel(analysisPanel === "settings" ? null : "settings")
            }
          >
            IA local
          </button>
          <button
            className={openIssues.length ? "with-issue" : ""}
            aria-expanded={analysisPanel === "issues"}
            onClick={() =>
              setAnalysisPanel(analysisPanel === "issues" ? null : "issues")
            }
          >
            Problemas{openIssues.length ? ` (${openIssues.length})` : ""}
          </button>
          <button aria-pressed={side} onClick={() => setSide(!side)}>
            Explorador
          </button>
          <button aria-pressed={map} onClick={() => setMap(!map)}>
            Mapa
          </button>
          <button
            aria-pressed={timeline}
            onClick={() => setTimeline(!timeline)}
          >
            Cronología
          </button>
          <button
            onClick={() => {
              const visible = !(side || map || timeline);
              setSide(visible);
              setMap(visible);
              setTimeline(visible);
            }}
          >
            Concentración
          </button>
          <button
            onClick={() =>
              void run(async () => {
                await drafts.flush();
                await api.backupWorld(id);
                setNotice("Respaldo local creado.");
              })
            }
          >
            Respaldo
          </button>
        </div>
      </header>
      {error && (
        <p className="workspace-message error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="workspace-message" role="status">
          {notice}
        </p>
      )}
      {analysisPanel === "settings" && (
        <ModelPanel
          worldId={id}
          onClose={() => setAnalysisPanel(null)}
          onChanged={setSelectedModel}
        />
      )}
      {analysisPanel === "issues" && (
        <IssuesPanel
          issues={issues}
          onClose={() => setAnalysisPanel(null)}
          source={showSource}
          resolve={resolve}
        />
      )}
      <div className="work-area">
        {side && (
          <>
            <aside className="explorer" style={{ width: leftSize }}>
              <h2>Explorador</h2>
              <div className="explorer-actions">
                <button
                  className="secondary small"
                  onClick={() => startResource("generic")}
                >
                  + Recurso
                </button>
                {!history && (
                  <button
                    className="secondary small"
                    onClick={() => {
                      setNewKind(null);
                      setNewFilterName(newFilterName === null ? "" : null);
                    }}
                  >
                    + Filtro
                  </button>
                )}
              </div>
              <input
                type="search"
                aria-label="Buscar fichas o capítulos"
                placeholder="Buscar…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {visibleFilters.length > 0 && (
                <label className="explorer-filter">
                  Filtrar fichas
                  <select
                    value={effectiveFilter}
                    onChange={(event) => setFilterId(event.target.value)}
                  >
                    <option value="">Todos los recursos</option>
                    {visibleFilters.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {newFilterName !== null && !history && (
                <form className="new-resource" onSubmit={addFilter}>
                  <label>
                    Nombre del filtro
                    <input
                      value={newFilterName}
                      onChange={(event) => setNewFilterName(event.target.value)}
                      maxLength={120}
                      placeholder="Lenguas, Política…"
                      required
                      autoFocus
                    />
                  </label>
                  <button className="primary small" disabled={creatingFilter}>
                    Crear filtro
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => setNewFilterName(null)}
                  >
                    Cancelar
                  </button>
                </form>
              )}
              {newKind && !history && (
                <form className="new-resource" onSubmit={addResource}>
                  <label>
                    Tipo de recurso
                    <select
                      value={newKind}
                      onChange={(event) =>
                        setNewKind(event.target.value as ResourceKind)
                      }
                    >
                      {Object.entries(resourceLabels).map(([kind, label]) => (
                        <option key={kind} value={kind}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Nombre de la ficha
                    <input
                      aria-label="Nombre de la ficha"
                      value={newName}
                      onChange={(event) => setNewName(event.target.value)}
                      maxLength={120}
                      required
                      autoFocus
                    />
                  </label>
                  {effectiveFilter && (
                    <small>
                      Filtro:{" "}
                      {
                        visibleFilters.find(({ id }) => id === effectiveFilter)
                          ?.name
                      }
                    </small>
                  )}
                  <button className="primary small" disabled={creating}>
                    Crear
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => setNewKind(null)}
                  >
                    Cancelar
                  </button>
                </form>
              )}
              <details open>
                <summary>Historia</summary>
                {(history?.documents.map(({ id }) => id) ?? chapterIds).map(
                  (documentId) => {
                    const document = history
                      ? history.documents.find(({ id }) => id === documentId)
                      : drafts.get(documentId);
                    return document && includes(document.title) ? (
                      <button
                        key={documentId}
                        className={active === documentId ? "selected" : ""}
                        onClick={() => open(documentId)}
                      >
                        {document.title}
                      </button>
                    ) : null;
                  },
                )}
                {!history && (
                  <button className="add" onClick={addChapter}>
                    + Capítulo
                  </button>
                )}
              </details>
              {panels.map(({ kind, title }) => (
                <details
                  key={kind}
                  open={
                    Boolean(search) ||
                    visibleResources.some((item) => item.kind === kind)
                  }
                >
                  <summary>{title}</summary>
                  {visibleResources
                    .filter(
                      (item) =>
                        item.kind === kind &&
                        (!effectiveFilter ||
                          item.filterIds.includes(effectiveFilter)) &&
                        includes([item.name, ...item.aliases].join(" ")),
                    )
                    .map((item) => (
                      <button
                        key={item.id}
                        className={active === item.id ? "selected" : ""}
                        onClick={() => open(item.id)}
                      >
                        {item.name}
                        {openIssues.some(
                          ({ resourceId }) => resourceId === item.id,
                        ) && (
                          <span
                            className="issue-dot"
                            title="Problema de continuidad"
                            aria-label="Problema de continuidad"
                          >
                            {" "}
                            !
                          </span>
                        )}
                      </button>
                    ))}
                  {!history && (
                    <button className="add" onClick={() => startResource(kind)}>
                      + {resourceLabels[kind]}
                    </button>
                  )}
                </details>
              ))}
            </aside>
            <button
              className="resize-bar"
              aria-label="Cambiar ancho del explorador"
              onPointerDown={(event) => resize(event, "left")}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft")
                  setLeftSize(Math.max(170, leftSize - 16));
                if (event.key === "ArrowRight")
                  setLeftSize(Math.min(380, leftSize + 16));
              }}
            />
          </>
        )}
        <section className="work-center" aria-label="Editor y expedientes">
          {history && (
            <div className="history-banner">
              <strong>{history.checkpoint.title}</strong> · Consulta histórica
              <button className="quiet" onClick={() => chooseHistory(null)}>
                Volver al borrador
              </button>
            </div>
          )}
          <nav className="tabs" aria-label="Pestañas de trabajo">
            {tabs.map((tab) => {
              const title =
                history?.documents.find(({ id }) => id === tab)?.title ??
                history?.snapshot.resources.find(({ id }) => id === tab)
                  ?.name ??
                drafts.get(tab)?.title ??
                resources.find((item) => item.id === tab)?.name;
              return (
                <div
                  key={tab}
                  className={tab === active ? "tab active" : "tab"}
                  draggable
                  onDragStart={() => setMoving(tab)}
                  onDragEnd={() => setMoving(null)}
                  onDragOver={(event) => {
                    if (moving) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (moving) move(moving, tab);
                    setMoving(null);
                  }}
                >
                  <button
                    aria-current={tab === active ? "page" : undefined}
                    onClick={() => open(tab)}
                    onKeyDown={(event) => {
                      const delta =
                        event.key === "ArrowLeft"
                          ? -1
                          : event.key === "ArrowRight"
                            ? 1
                            : 0;
                      if (!event.altKey || !delta) return;
                      const adjacent = tabs[tabs.indexOf(tab) + delta];
                      if (adjacent) {
                        event.preventDefault();
                        move(tab, adjacent);
                      }
                    }}
                  >
                    {title}
                  </button>
                  <button
                    className="tab-close"
                    aria-label={`Cerrar ${title}`}
                    onClick={() => close(tab)}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </nav>
          {chapter && (
            <>
              <ChapterEditor
                key={`${chapter.id}:${history?.checkpoint.id ?? "working"}`}
                chapter={chapter}
                readOnly={!!history}
                markedQuotes={openIssues
                  .filter(
                    (issue) =>
                      issue.candidateDocumentId === chapter.id &&
                      (!history || issue.checkpointId === historyId),
                  )
                  .map(({ candidateQuote }) => candidateQuote)}
                change={(update) => {
                  drafts.stage(chapter.id, update);
                  if (update.body) detect(update.body);
                }}
                rename={(title) => drafts.stage(chapter.id, { title })}
                count={setWordCount}
              />
              {!history && (
                <div className="mention-bar">
                  <button
                    aria-pressed={detection}
                    onClick={() => {
                      setDetection(!detection);
                      if (detection) setMentioned([]);
                    }}
                  >
                    Detección de menciones
                  </button>
                  {mentioned
                    .filter((item) => !ignored.includes(item.id))
                    .map((item) => (
                      <span key={item.id}>
                        <button onClick={() => open(item.id)}>
                          {item.name}
                        </button>
                        <button
                          aria-label={`Ignorar mención de ${item.name}`}
                          onClick={() => setIgnored((all) => [...all, item.id])}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                </div>
              )}
            </>
          )}
          {resource && (
            <ResourceSheet
              key={`${resource.id}:${history?.checkpoint.id ?? "working"}`}
              item={resource}
              resources={visibleResources}
              relations={visibleRelations}
              filters={visibleFilters}
              worldId={id}
              asset={
                visibleMap.resourceImages.find(
                  ({ resourceId }) => resourceId === resource.id,
                )?.image
              }
              readOnly={!!history}
              importImage={() => importImage(resource.id)}
              chooseHistory={chooseHistory}
              checkpoints={time.checkpoints.filter(
                (point) =>
                  (!history || point.position <= history.checkpoint.position) &&
                  point.resourceIds.includes(resource.id),
              )}
              facts={facts.filter(
                ({ resourceId }) => resourceId === resource.id,
              )}
              disputed={openIssues.some(
                ({ resourceId }) => resourceId === resource.id,
              )}
              change={(next) =>
                setResourceDrafts((all) => ({ ...all, [next.id]: next }))
              }
              save={() =>
                run(async () => {
                  await saveResource(resource);
                  setNotice("Ficha guardada.");
                })
              }
              link={(target, predicate, notes) =>
                run(async () => {
                  const relation = await api.link(
                    id,
                    resource.id,
                    target,
                    predicate,
                    notes,
                  );
                  setRelations((all) => [...all, relation]);
                })
              }
              open={open}
              assist={assist}
              setAssist={setAssist}
            />
          )}
          {!resource && !chapter && (
            <p className="panel-empty">
              {history
                ? "La pestaña activa no estaba disponible en este punto."
                : "Abre un capítulo o una ficha desde el explorador."}
            </p>
          )}
        </section>
        {map && (
          <>
            <button
              className="resize-bar"
              aria-label="Cambiar ancho del mapa"
              onPointerDown={(event) => resize(event, "right")}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight")
                  setRightSize(Math.max(170, rightSize - 16));
                if (event.key === "ArrowLeft")
                  setRightSize(Math.min(380, rightSize + 16));
              }}
            />
            <aside className="map-panel" style={{ width: rightSize }}>
              <MapPanel
                worldId={id}
                data={visibleMap}
                places={visibleResources.filter(({ kind }) => kind === "place")}
                open={open}
                readOnly={!!history}
                importMap={() => importImage(null)}
                createPlace={async (name) => {
                  let place: Resource | null = null;
                  await run(async () => {
                    const created = await api.createResource(id, "place", name);
                    setResources((all) => [...all, created]);
                    place = created;
                  });
                  return place;
                }}
                saveMarker={(marker) =>
                  void run(async () =>
                    setWorldMap(await api.saveMarker(id, marker)),
                  )
                }
              />
            </aside>
          </>
        )}
      </div>
      {timeline && (
        <>
          <button
            className="resize-bar horizontal"
            aria-label="Cambiar altura de la cronología"
            onPointerDown={(event) => resize(event, "bottom")}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown")
                setBottomSize(Math.max(86, bottomSize - 16));
              if (event.key === "ArrowUp")
                setBottomSize(Math.min(330, bottomSize + 16));
            }}
          />
          <TimelinePanel
            height={bottomSize}
            value={time}
            resources={visibleResources}
            chapters={chapterIds.flatMap((id) => {
              const chapter = drafts.get(id);
              return chapter ? [chapter] : [];
            })}
            activeChapterId={lastChapter.current}
            activeResourceId={resource?.id}
            selected={history?.checkpoint.id ?? null}
            choose={chooseHistory}
            openResource={open}
            openChapter={open}
            create={createCheckpoint}
            modelEnabled={!!selectedModel}
            problems={openIssues.map(({ checkpointId }) => checkpointId)}
            retry={(checkpoint) =>
              void run(async () => {
                await api.retryAnalysis(id, checkpoint);
                setTime(await api.timeline(id));
              })
            }
            cancel={(checkpoint) =>
              void run(async () => {
                await api.cancelAnalysis(id, checkpoint);
                setTime(await api.timeline(id));
              })
            }
          />
        </>
      )}
      <footer className="workspace-footer">
        <span aria-live="polite">
          {saveState === "saved"
            ? "Borrador guardado en local"
            : saveState === "saving"
              ? "Guardando borrador…"
              : "Error al guardar el borrador"}
        </span>
        <span>
          {selectedModel ? "IA local habilitada" : "IA local desactivada"}
        </span>
        {saveState === "error" && (
          <button
            className="quiet"
            onClick={() => void run(() => drafts.flush())}
          >
            Reintentar
          </button>
        )}
        <span>
          {wordCount} {wordCount === 1 ? "palabra" : "palabras"}
        </span>
      </footer>
    </div>
  );
}

function ResourceSheet({
  item,
  resources,
  relations,
  filters,
  worldId,
  asset,
  readOnly,
  importImage,
  chooseHistory,
  checkpoints,
  facts,
  disputed,
  change,
  save,
  link,
  open,
  assist,
  setAssist,
}: {
  item: Resource;
  resources: Resource[];
  relations: Relation[];
  filters: ResourceFilter[];
  worldId: string;
  asset?: Asset;
  readOnly: boolean;
  importImage: () => void;
  checkpoints: Checkpoint[];
  chooseHistory: (id: string | null, resourceId?: string) => void;
  facts: Fact[];
  disputed: boolean;
  change: (next: Resource) => void;
  save: () => Promise<void>;
  link: (target: string, predicate: string, notes: string) => Promise<void>;
  open: (id: string) => void;
  assist: "help" | "inspiration" | null;
  setAssist: (mode: "help" | "inspiration" | null) => void;
}) {
  const [aliasInput, setAliasInput] = useState(item.aliases.join(", "));
  const [placeTopic, setPlaceTopic] = useState<PlaceTopic | "">("");
  const [target, setTarget] = useState("");
  const [predicate, setPredicate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [linking, setLinking] = useState(false);
  const linked = relations.filter(
    ({ subjectId, objectId }) => subjectId === item.id || objectId === item.id,
  );

  return (
    <article className="resource-sheet">
      {disputed && (
        <p className="with-issue">
          Hay un hecho en disputa. Consulta el panel Problemas.
        </p>
      )}
      {asset && (
        <div className="resource-image">
          <AssetPicture
            key={asset.hash}
            worldId={worldId}
            asset={asset}
            alt={`Referencia visual de ${item.name}`}
          />
        </div>
      )}
      {!readOnly && (
        <button className="secondary small image-action" onClick={importImage}>
          {asset ? "Cambiar imagen" : "Adjuntar imagen"}
        </button>
      )}
      {readOnly ? (
        <div className="historical-resource">
          <span className="muted">{resourceLabels[item.kind]}</span>
          <h1>{item.name}</h1>
          {item.occupation && <p>{item.occupation}</p>}
          {item.description && (
            <p className="preserved-text">{item.description}</p>
          )}
          {item.aliases.length > 0 && (
            <p className="muted">{item.aliases.join(", ")}</p>
          )}
          {item.filterIds.length > 0 && (
            <p className="muted">
              {filters
                .filter(({ id }) => item.filterIds.includes(id))
                .map(({ name }) => name)
                .join(", ")}
            </p>
          )}
        </div>
      ) : (
        <form
          className="resource-form"
          onSubmit={(event) => {
            event.preventDefault();
            setSaving(true);
            void save().finally(() => setSaving(false));
          }}
        >
          <label>
            Tipo
            <select
              value={item.kind}
              onChange={(event) =>
                change({ ...item, kind: event.target.value as ResourceKind })
              }
            >
              {Object.entries(resourceLabels).map(([kind, label]) => (
                <option key={kind} value={kind}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nombre
            <input
              value={item.name}
              required
              maxLength={120}
              onChange={(event) =>
                change({ ...item, name: event.target.value })
              }
            />
          </label>
          <label>
            Notas y antecedentes
            <textarea
              rows={6}
              value={item.description}
              onChange={(event) =>
                change({ ...item, description: event.target.value })
              }
            />
          </label>
          <label>
            Alias, separados por comas
            <input
              value={aliasInput}
              onChange={(event) => {
                const raw = event.target.value;
                setAliasInput(raw);
                change({
                  ...item,
                  aliases: raw
                    .split(",")
                    .map((alias) => alias.trim())
                    .filter(Boolean),
                });
              }}
            />
          </label>
          {item.kind === "character" && (
            <label>
              Ocupación
              <input
                maxLength={120}
                value={item.occupation}
                onChange={(event) =>
                  change({ ...item, occupation: event.target.value })
                }
              />
            </label>
          )}
          {filters.length > 0 && (
            <fieldset className="sheet-filters">
              <legend>Filtros de la ficha</legend>
              {filters.map(({ id, name }) => (
                <label key={id} className="check">
                  <input
                    type="checkbox"
                    checked={item.filterIds.includes(id)}
                    onChange={(event) =>
                      change({
                        ...item,
                        filterIds: event.target.checked
                          ? [...item.filterIds, id]
                          : item.filterIds.filter((filter) => filter !== id),
                      })
                    }
                  />
                  {name}
                </label>
              ))}
            </fieldset>
          )}
          <div className="button-row">
            <button className="primary" disabled={saving}>
              Guardar ficha
            </button>
            <button
              type="button"
              className="secondary"
              aria-pressed={assist === "help"}
              onClick={() => setAssist(assist === "help" ? null : "help")}
            >
              Ayuda
            </button>
            <button
              type="button"
              className="secondary"
              aria-pressed={assist === "inspiration"}
              onClick={() =>
                setAssist(assist === "inspiration" ? null : "inspiration")
              }
            >
              Inspiración
            </button>
          </div>
        </form>
      )}
      {checkpoints.length > 0 && (
        <section className="relations">
          <h2>Checkpoints vinculados</h2>
          <div className="checkpoint-links">
            {checkpoints.map(({ id, title }) => (
              <button
                className="quiet"
                key={id}
                onClick={() => chooseHistory(id, item.id)}
              >
                {title}
              </button>
            ))}
          </div>
        </section>
      )}
      <Facts facts={facts} open={chooseHistory} />
      {assist && (
        <section className="assistance">
          <h2>{assist === "help" ? "Ayuda" : "Inspiración"}</h2>
          {item.kind === "place" && (
            <label>
              Tema de exploración{" "}
              <select
                value={placeTopic}
                onChange={(event) =>
                  setPlaceTopic(event.target.value as PlaceTopic | "")
                }
              >
                <option value="">Exploración general</option>
                {Object.entries(placeTopics).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <ul>
            {suggestions(item.kind, assist, placeTopic || undefined).map(
              (suggestion) => (
                <li key={suggestion}>{suggestion}</li>
              ),
            )}
          </ul>
        </section>
      )}
      <section className="relations">
        <h2>Vínculos</h2>
        {linked.map((relation) => {
          const other = resources.find(
            ({ id }) =>
              id ===
              (relation.subjectId === item.id
                ? relation.objectId
                : relation.subjectId),
          );
          return (
            other && (
              <div key={relation.id} className="relation-line">
                <button className="quiet" onClick={() => open(other.id)}>
                  {other.name}
                </button>
                <span>
                  {relation.subjectId === item.id ? "→" : "←"}{" "}
                  {relation.predicate}
                </span>
                {relation.notes && <small>{relation.notes}</small>}
              </div>
            )
          );
        })}
        {resources.length > 1 && !readOnly && (
          <form
            className="link-form"
            onSubmit={(event) => {
              event.preventDefault();
              setLinking(true);
              void link(target, predicate, notes).finally(() =>
                setLinking(false),
              );
            }}
          >
            <label>
              Ficha vinculada
              <select
                required
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              >
                <option value="">Elige una ficha</option>
                {resources
                  .filter((other) => other.id !== item.id)
                  .map((other) => (
                    <option key={other.id} value={other.id}>
                      {other.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Relación
              <input
                required
                value={predicate}
                maxLength={120}
                onChange={(event) => setPredicate(event.target.value)}
                placeholder="Por ejemplo, ocurrió en"
              />
            </label>
            <label>
              Nota del vínculo
              <input
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
            <button className="secondary" disabled={linking}>
              Vincular
            </button>
          </form>
        )}
      </section>
    </article>
  );
}
