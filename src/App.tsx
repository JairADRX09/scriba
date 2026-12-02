import { useEffect, useState } from "react";
import {
  api,
  errorMessage,
  getAppInfo,
  type AppInfo,
  type WorldSummary,
  type WorldView,
} from "./ipc";
import { Workspace } from "./Workspace";

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [world, setWorld] = useState<WorldView | null>(null);

  useEffect(() => {
    let active = true;
    void getAppInfo().then(
      (result) => {
        if (active) setInfo(result);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  return world ? (
    <Workspace
      key={world.summary.id}
      initial={world}
      onLeave={() => setWorld(null)}
    />
  ) : (
    <Library onOpen={setWorld} version={info?.version} />
  );
}

type CreationMode = "assisted";

function Library({
  onOpen,
  version,
}: {
  onOpen: (world: WorldView) => void;
  version?: string;
}) {
  const [mode, setMode] = useState<CreationMode | null>(null);
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [idea, setIdea] = useState("");
  const [customFolder, setCustomFolder] = useState(false);

  useEffect(() => {
    let active = true;
    void api
      .listWorlds()
      .then(
        (result) => {
          if (active) setWorlds(result);
        },
        (reason: unknown) => {
          if (active) setError(errorMessage(reason));
        },
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function open(run: () => Promise<WorldView | null>) {
    setBusy(true);
    setError("");
    try {
      const world = await run();
      if (world) onOpen(world);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function forget(world: WorldSummary) {
    setError("");
    try {
      await api.forgetWorld(world.id);
      setWorlds((list) => list.filter(({ id }) => id !== world.id));
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <div className="app-shell">
      <header className="app-bar">
        <button
          className="brand"
          onClick={() => setMode(null)}
          aria-label="Scriba, mis mundos"
        >
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>Scriba</span>
        </button>
        <span className="local-status">
          <i /> Escritorio local
        </span>
      </header>
      <main className="library">
        {mode ? (
          <form
            className="create-form"
            onSubmit={(event) => {
              event.preventDefault();
              void open(() => api.createWorld("", idea || null, customFolder));
            }}
          >
            <button
              type="button"
              className="quiet back"
              onClick={() => setMode(null)}
            >
              ← Mis mundos
            </button>
            <h1>¿Cuál es tu idea?</h1>
            <textarea
              aria-label="Tu idea"
              value={idea}
              onChange={(event) => setIdea(event.target.value)}
              placeholder="Una frase, un personaje, un lugar…"
              rows={5}
              maxLength={7000}
              autoFocus
            />
            <label className="check">
              <input
                type="checkbox"
                checked={customFolder}
                onChange={(event) => setCustomFolder(event.target.checked)}
              />{" "}
              Elegir carpeta
            </label>
            <button className="primary" disabled={busy}>
              Abrir espacio de escritura
            </button>
          </form>
        ) : (
          <>
            <div className="library-heading">
              <h1>Mis mundos</h1>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void open(api.locateWorld)}
              >
                Abrir carpeta
              </button>
            </div>
            <div className="creation-options" aria-label="Crear mundo">
              <button
                className="creation-card"
                disabled={busy}
                onClick={() =>
                  void open(() => api.createWorld("", null, customFolder))
                }
              >
                <span className="creation-icon" aria-hidden="true">
                  +
                </span>
                <strong>En blanco</strong>
                <span>Abre una hoja y empieza a escribir.</span>
              </button>
              <button
                className="creation-card"
                disabled={busy}
                onClick={() => setMode("assisted")}
              >
                <span className="creation-icon" aria-hidden="true">
                  ✦
                </span>
                <strong>Con asistencia</strong>
                <span>Explora una idea antes de escribir.</span>
              </button>
            </div>
            <label className="check library-folder">
              <input
                type="checkbox"
                checked={customFolder}
                onChange={(event) => setCustomFolder(event.target.checked)}
              />{" "}
              Elegir carpeta al crear
            </label>
            <section className="recent" aria-labelledby="recent-title">
              <h2 id="recent-title">Biblioteca</h2>
              {loading && <p className="muted">Cargando mundos…</p>}
              {!loading && !worlds.length && (
                <p className="muted">Aquí aparecerán los mundos que abras.</p>
              )}
              <ul className="world-list">
                {worlds.map((item) => (
                  <li key={item.id}>
                    <button
                      className="world-name"
                      disabled={busy}
                      onClick={() => void open(() => api.openWorld(item.id))}
                    >
                      <span className="world-mark" aria-hidden="true">
                        ◈
                      </span>
                      <span className="world-details">
                        <strong>{item.name}</strong>
                        <small>
                          {new Date(item.lastOpened).toLocaleString("es", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                          {item.hasMap && " · Mapa guardado"}
                        </small>
                      </span>
                    </button>
                    <button
                      className="quiet"
                      disabled={busy}
                      onClick={() => void forget(item)}
                      aria-label={`Retirar ${item.name} de recientes`}
                    >
                      Retirar
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </main>
      <footer className="app-footer">
        {version ? `Scriba ${version}` : "Scriba"}
      </footer>
    </div>
  );
}
