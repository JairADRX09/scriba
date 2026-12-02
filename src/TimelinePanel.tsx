import { useState } from "react";
import type {
  Chapter,
  Checkpoint,
  CheckpointDraft,
  Resource,
  Timeline,
} from "./ipc";

export const statusLabels: Record<Checkpoint["status"], string> = {
  queued: "Pendiente",
  running: "En análisis",
  needs_input: "Requiere atención",
  completed: "Procesado",
  deferred: "Aplazado",
  failed: "Análisis fallido",
  cancelled: "Cancelado",
  stale: "Requiere reanálisis",
};

export function TimelinePanel({
  height,
  value,
  resources,
  chapters,
  activeChapterId,
  activeResourceId,
  selected,
  choose,
  openResource,
  openChapter,
  create,
  modelEnabled,
  problems,
  retry,
  cancel,
}: {
  height: number;
  value: Timeline;
  resources: Resource[];
  chapters: Pick<Chapter, "id" | "title">[];
  activeChapterId: string;
  activeResourceId?: string;
  selected: string | null;
  choose: (id: string | null) => void;
  openResource: (id: string) => void;
  openChapter: (id: string) => void;
  modelEnabled: boolean;
  problems: string[];
  retry: (id: string) => void;
  cancel: (id: string) => void;
  create: (request: CheckpointDraft) => Promise<boolean>;
}) {
  const [form, setForm] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [eventIds, setEventIds] = useState<string[]>([]);
  const [resourceIds, setResourceIds] = useState<string[]>([]);
  const [chapterId, setChapterId] = useState("");
  const [requestId, setRequestId] = useState("");
  const [busy, setBusy] = useState(false);
  const available = resources.filter(
    (item) =>
      item.kind === "event" &&
      !value.events.some(({ resourceId }) => resourceId === item.id),
  );
  const current = value.checkpoints.find(({ id }) => id === selected);
  return (
    <section className="timeline" style={{ height }}>
      <div className="timeline-header">
        <h2>Cronología</h2>
        {selected === null && (
          <button
            className="secondary small"
            aria-expanded={form}
            onClick={() => {
              if (!form) {
                setRequestId(crypto.randomUUID());
                setChapterId(activeChapterId || chapters.at(-1)?.id || "");
                setResourceIds(activeResourceId ? [activeResourceId] : []);
                setEventIds([]);
              }
              setForm(!form);
            }}
          >
            + Checkpoint
          </button>
        )}
      </div>
      <div className="timeline-points" aria-label="Puntos de la cronología">
        <button
          aria-pressed={selected === null}
          onClick={() => {
            setForm(false);
            choose(null);
          }}
        >
          Borrador
        </button>
        {value.checkpoints.map((item) => (
          <button
            key={item.id}
            aria-pressed={selected === item.id}
            onClick={() => {
              setForm(false);
              choose(item.id);
            }}
          >
            {item.title}
            {problems.includes(item.id) && (
              <span className="issue-dot" aria-label="Problema de continuidad">
                {" "}
                !
              </span>
            )}
            <small>
              {item.chapter && `${item.chapter.title} · `}
              {item.date && `${item.date} · `}
              {statusLabels[item.status]}
            </small>
          </button>
        ))}
      </div>
      {current?.message && (
        <p className="muted timeline-detail">{current.message}</p>
      )}
      {current?.status === "queued" && !modelEnabled && (
        <p className="muted timeline-detail">
          Análisis pendiente. Configura un modelo en IA local para analizarlo.
        </p>
      )}
      {current &&
        modelEnabled &&
        ["failed", "stale", "queued", "cancelled"].includes(current.status) && (
          <button className="quiet" onClick={() => retry(current.id)}>
            Reintentar análisis
          </button>
        )}
      {current && ["running", "queued"].includes(current.status) && (
        <button className="quiet" onClick={() => cancel(current.id)}>
          Cancelar análisis
        </button>
      )}
      {current && (current.chapter || current.resourceIds.length > 0) && (
        <div className="checkpoint-links">
          {current.chapter && (
            <button
              className="quiet"
              onClick={() => openChapter(current.chapter!.id)}
            >
              {current.chapter.title}
            </button>
          )}
          {current.resourceIds.map((id) => {
            const resource = resources.find((item) => item.id === id);
            return (
              resource && (
                <button
                  className="quiet"
                  key={id}
                  onClick={() => openResource(id)}
                >
                  {resource.name}
                </button>
              )
            );
          })}
        </div>
      )}
      {form && selected === null && (
        <form
          className="checkpoint-form"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            void create({
              title,
              date: date.trim() || null,
              events: eventIds,
              requestId,
              chapterId: chapterId || null,
              resourceIds,
            })
              .then((saved) => {
                if (saved) {
                  setForm(false);
                  setTitle("");
                  setDate("");
                  setEventIds([]);
                  setResourceIds([]);
                }
              })
              .finally(() => setBusy(false));
          }}
        >
          <input
            aria-label="Título del checkpoint"
            placeholder="Título opcional"
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
          />
          <input
            aria-label="Fecha ficticia"
            placeholder="Fecha ficticia opcional"
            value={date}
            maxLength={120}
            onChange={(event) => setDate(event.target.value)}
          />
          <label className="checkpoint-chapter">
            Capítulo
            <select
              value={chapterId}
              onChange={(event) => setChapterId(event.target.value)}
            >
              {chapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  {chapter.title}
                </option>
              ))}
            </select>
          </label>
          <button className="primary small" disabled={busy}>
            Confirmar checkpoint
          </button>
          {resources.length > 0 && (
            <fieldset>
              <legend>Fichas vinculadas</legend>
              {resources.map(({ id, name }) => (
                <label className="check" key={id}>
                  <input
                    type="checkbox"
                    checked={resourceIds.includes(id)}
                    onChange={(event) =>
                      setResourceIds((all) =>
                        event.target.checked
                          ? [...all, id]
                          : all.filter((item) => item !== id),
                      )
                    }
                  />
                  {name}
                </label>
              ))}
            </fieldset>
          )}
          {available.length > 0 && (
            <fieldset>
              <legend>Acontecimientos de este punto</legend>
              {available.map(({ id, name }) => (
                <label className="check" key={id}>
                  <input
                    type="checkbox"
                    checked={eventIds.includes(id)}
                    onChange={(event) =>
                      setEventIds((all) =>
                        event.target.checked
                          ? [...all, id]
                          : all.filter((item) => item !== id),
                      )
                    }
                  />
                  {name}
                </label>
              ))}
            </fieldset>
          )}
        </form>
      )}
    </section>
  );
}
