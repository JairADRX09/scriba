import { useEffect, useState } from "react";
import {
  api,
  errorMessage,
  type AnalysisSettings,
  type Fact,
  type Issue,
  type Resolution,
} from "./ipc";

export function ModelPanel({
  worldId,
  onClose,
  onChanged,
}: {
  worldId: string;
  onClose: () => void;
  onChanged: (model: string | null) => void;
}) {
  const [settings, setSettings] = useState<AnalysisSettings | null>(null);
  const [selection, setSelection] = useState("");
  const [request, setRequest] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void api.analysisSettings(worldId).then(
      (result) => {
        if (active) {
          setSettings(result);
          setSelection(result.selected ?? "");
        }
      },
      (reason: unknown) => {
        if (active) setError(errorMessage(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [worldId, request]);

  async function act(run: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await run();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="analysis-panel" aria-labelledby="local-ai">
      <div className="analysis-heading">
        <h2 id="local-ai">IA local</h2>
        <button className="quiet" onClick={onClose}>
          Cerrar
        </button>
      </div>
      {!settings && !error && <p className="muted">Consultando Ollama…</p>}
      {settings && (
        <>
          {settings.availability && <p>{settings.availability}</p>}
          {settings.models.length === 0 && (
            <p className="muted">
              Inicia Ollama en modo local e instala un modelo en el equipo.
              Puedes seguir escribiendo y guardando checkpoints.
            </p>
          )}
          <label>
            Modelo para este mundo{" "}
            <select
              value={selection}
              onChange={(event) => setSelection(event.target.value)}
            >
              <option value="">Desactivado</option>
              {settings.selected &&
                !settings.models.some(
                  ({ name }) => name === settings.selected,
                ) && (
                  <option disabled value={settings.selected}>
                    {settings.selected} · no disponible
                  </option>
                )}
              {settings.models.map(({ name }) => (
                <option value={name} key={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="button-row">
            <button
              className="primary small"
              disabled={busy || selection === (settings.selected ?? "")}
              onClick={() =>
                void act(async () => {
                  await api.selectModel(worldId, selection || null);
                  setSettings({ ...settings, selected: selection || null });
                  onChanged(selection || null);
                  setMessage(
                    selection
                      ? "Modelo habilitado para los checkpoints de este mundo."
                      : "Análisis mediante modelo desactivado.",
                  );
                })
              }
            >
              Guardar
            </button>
            <button
              className="secondary small"
              disabled={
                busy || !settings.models.some(({ name }) => name === selection)
              }
              onClick={() =>
                void act(async () => {
                  await api.testModel(selection);
                  setMessage(
                    "El modelo extrajo el hecho esperado del texto ficticio de Veren.",
                  );
                })
              }
            >
              Probar con Veren
            </button>
            <button
              className="quiet"
              disabled={busy}
              onClick={() => setRequest(request + 1)}
            >
              Volver a consultar
            </button>
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

const states: Record<Issue["state"], string> = {
  open: "Incongruencia",
  deferred: "Aplazado",
  resolved: "Resuelto",
  intentional: "Misterio intencional",
  false_positive: "Interpretación descartada",
  needs_correction: "Corrección pendiente",
};

export function unresolved(issue: Issue) {
  return (
    issue.state === "open" ||
    issue.state === "deferred" ||
    issue.state === "needs_correction"
  );
}

export function IssuesPanel({
  issues,
  onClose,
  source,
  resolve,
}: {
  issues: Issue[];
  onClose: () => void;
  source: (checkpoint: string | null, document: string | null) => void;
  resolve: (
    issue: Issue,
    choice: Resolution,
    explanation: string,
  ) => Promise<void>;
}) {
  return (
    <section
      className="analysis-panel problems-panel"
      aria-labelledby="problems-heading"
    >
      <div className="analysis-heading">
        <h2 id="problems-heading">Problemas de continuidad</h2>
        <button className="quiet" onClick={onClose}>
          Cerrar
        </button>
      </div>
      {issues.length === 0 && (
        <p className="muted">
          Aquí aparecerán las incongruencias detectadas en los checkpoints
          analizados.
        </p>
      )}
      <ul className="issue-list">
        {issues.map((issue) => (
          <li key={issue.id}>
            <IssueCard issue={issue} source={source} resolve={resolve} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function IssueCard({
  issue,
  source,
  resolve,
}: {
  issue: Issue;
  source: (checkpoint: string | null, document: string | null) => void;
  resolve: (
    issue: Issue,
    choice: Resolution,
    explanation: string,
  ) => Promise<void>;
}) {
  const [choice, setChoice] = useState<Resolution>("defer");
  const [explanation, setExplanation] = useState("");
  const [busy, setBusy] = useState(false);
  const [inspiration, setInspiration] = useState(false);
  return (
    <article className={unresolved(issue) ? "issue open" : "issue"}>
      <span className="issue-status">{states[issue.state]}</span>
      <h3>
        {issue.resourceName} fue registrado como fallecido. ¿Por qué aparece
        vivo?
      </h3>
      <div className="issue-evidence">
        <div>
          <strong>Fuente anterior</strong>
          <blockquote>{issue.previousQuote}</blockquote>
          {issue.previousDocumentId && (
            <button
              className="quiet"
              onClick={() =>
                source(issue.earlierCheckpointId, issue.previousDocumentId)
              }
            >
              Ver fuente anterior
            </button>
          )}
        </div>
        <div>
          <strong>Pasaje del checkpoint</strong>
          <blockquote>{issue.candidateQuote}</blockquote>
          {issue.candidateDocumentId && (
            <button
              className="quiet"
              onClick={() =>
                source(issue.checkpointId, issue.candidateDocumentId)
              }
            >
              Ver pasaje
            </button>
          )}
        </div>
      </div>
      {issue.explanation && (
        <p className="preserved-text">{issue.explanation}</p>
      )}
      {unresolved(issue) && (
        <form
          className="issue-form"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            void resolve(issue, choice, explanation).finally(() =>
              setBusy(false),
            );
          }}
        >
          <label>
            Decisión
            <select
              value={choice}
              onChange={(event) => setChoice(event.target.value as Resolution)}
            >
              <option value="defer">Resolver más adelante</option>
              <option value="error">Cometí un error en el texto</option>
              <option value="survived">
                Sobrevivió, su muerte fue aparente
              </option>
              <option value="explained">
                Tengo una justificación para su regreso
              </option>
              <option value="misread">La IA lo interpretó mal</option>
              <option value="intentional">Es un misterio intencional</option>
            </select>
          </label>
          <label>
            Explicación
            <textarea
              rows={2}
              required={choice === "explained" || choice === "survived"}
              value={explanation}
              onChange={(event) => setExplanation(event.target.value)}
            />
          </label>
          <div className="button-row">
            <button className="primary small" disabled={busy}>
              Registrar decisión
            </button>
            <button
              className="quiet"
              type="button"
              onClick={() => setInspiration(!inspiration)}
            >
              Inspiración
            </button>
          </div>
          {inspiration && (
            <ul>
              <li>
                Alguien obtuvo una ventaja al difundir una versión falsa de la
                muerte.
              </li>
              <li>
                El fragmento pertenece a un momento anterior cuya ubicación
                todavía no se revela.
              </li>
              <li>
                Un testigo reconoció los atributos del cargo y dio por sentada
                la identidad.
              </li>
            </ul>
          )}
        </form>
      )}
    </article>
  );
}

export function Facts({
  facts,
  open,
}: {
  facts: Fact[];
  open: (id: string) => void;
}) {
  if (!facts.length) return null;
  const labels: Record<string, string> = {
    vital_status: "Estado vital",
    location: "Ubicación",
    occupation: "Ocupación",
  };
  return (
    <section className="relations">
      <h2>Hechos registrados</h2>
      <ul className="facts">
        {facts.map((fact) => (
          <li key={fact.id}>
            <strong>{labels[fact.property] ?? fact.property}</strong>
            <span>
              {fact.value === "dead"
                ? "Fallecido"
                : fact.value === "alive"
                  ? "Vivo"
                  : fact.value}
            </span>
            <small>
              {fact.perspective === "public_report"
                ? "Versión pública"
                : "Canon confirmado"}
            </small>
            <blockquote>{fact.quote}</blockquote>
            <button className="quiet" onClick={() => open(fact.checkpointId)}>
              Ver checkpoint
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
