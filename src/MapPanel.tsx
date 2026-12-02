import { useEffect, useRef, useState } from "react";
import {
  api,
  errorMessage,
  type Asset,
  type Cartography,
  type Marker,
  type Resource,
} from "./ipc";

export function AssetPicture({
  worldId,
  asset,
  alt,
}: {
  worldId: string;
  asset: Asset;
  alt: string;
}) {
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let url = "";
    void api
      .imageBytes(worldId, asset.hash)
      .then((bytes) => {
        if (!active) return;
        if (!(bytes instanceof ArrayBuffer) && !Array.isArray(bytes)) {
          setError("Scriba no pudo leer el archivo de imagen.");
          return;
        }
        const data = Array.isArray(bytes) ? Uint8Array.from(bytes) : bytes;
        url = URL.createObjectURL(new Blob([data], { type: asset.mime }));
        setSource(url);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason));
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [worldId, asset.hash, asset.mime, attempt]);
  if (error)
    return (
      <div className="asset-error">
        <p className="error" role="alert">
          {error}
        </p>
        <button
          className="quiet"
          onClick={(event) => {
            event.stopPropagation();
            setError("");
            setSource("");
            setAttempt((previous) => previous + 1);
          }}
        >
          Volver a cargar imagen
        </button>
      </div>
    );
  if (!source) return <p className="muted">Cargando imagen…</p>;
  return (
    <img
      src={source}
      width={asset.width}
      height={asset.height}
      alt={alt}
      draggable={false}
      onError={() => setError("Scriba no pudo mostrar el archivo de imagen.")}
    />
  );
}

export function MapPanel({
  worldId,
  data,
  places,
  readOnly,
  open,
  importMap,
  saveMarker,
  createPlace,
}: {
  worldId: string;
  data: Cartography;
  places: Resource[];
  readOnly: boolean;
  open: (id: string) => void;
  importMap: () => void;
  saveMarker: (marker: Marker | null) => void;
  createPlace: (name: string) => Promise<Resource | null>;
}) {
  const [zoom, setZoom] = useState(1);
  const [placing, setPlacing] = useState(false);
  const [newPlace, setNewPlace] = useState(false);
  const [placeNameInput, setPlaceNameInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [location, setLocation] = useState("");
  const [width, setWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const pan = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const place = location || data.marker?.locationId || places[0]?.id || "";
  const marker = data.marker;
  const placeName = places.find(({ id }) => id === marker?.locationId)?.name;
  const canPlace = placing && !readOnly && !!place;

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [data.map?.hash]);

  return (
    <div className="map-tool">
      <div className="map-title">
        <h2>Mapa</h2>
        {!readOnly && (
          <button className="secondary small" onClick={importMap}>
            {data.map ? "Cambiar" : "Importar"}
          </button>
        )}
      </div>
      {!data.map && (
        <p className="panel-empty">Aún no hay un mapa de este mundo.</p>
      )}
      {data.map && (
        <>
          <div className="map-controls">
            <button
              aria-label="Alejar mapa"
              onClick={() => setZoom(Math.max(1, zoom - 0.25))}
            >
              −
            </button>
            <span>{Math.round(zoom * 100)} %</span>
            <button
              aria-label="Acercar mapa"
              onClick={() => setZoom(Math.min(4, zoom + 0.25))}
            >
              +
            </button>
          </div>
          <div
            className="map-frame"
            ref={frame}
            onPointerDown={(event) => {
              if (
                canPlace ||
                event.button !== 0 ||
                (event.target as Element).closest("button")
              )
                return;
              const element = event.currentTarget;
              pan.current = {
                x: event.clientX,
                y: event.clientY,
                left: element.scrollLeft,
                top: element.scrollTop,
              };
              element.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!pan.current) return;
              event.currentTarget.scrollLeft =
                pan.current.left - (event.clientX - pan.current.x);
              event.currentTarget.scrollTop =
                pan.current.top - (event.clientY - pan.current.y);
            }}
            onLostPointerCapture={() => {
              pan.current = null;
            }}
          >
            <div
              className={canPlace ? "map-image placing" : "map-image"}
              style={{
                width: width ? width * zoom : "100%",
                aspectRatio: `${data.map.width} / ${data.map.height}`,
              }}
              onClick={(event) => {
                if (!canPlace) return;
                const box = event.currentTarget.getBoundingClientRect();
                const clamp = (value: number) =>
                  Math.min(1, Math.max(0, value));
                saveMarker({
                  locationId: place,
                  x: clamp((event.clientX - box.left) / box.width),
                  y: clamp((event.clientY - box.top) / box.height),
                });
                setPlacing(false);
              }}
            >
              <AssetPicture
                key={data.map.hash}
                worldId={worldId}
                asset={data.map}
                alt="Mapa del mundo"
              />
              {marker && placeName && (
                <button
                  className="map-pin"
                  title={placeName}
                  aria-label={`Abrir ${placeName} desde el mapa`}
                  style={{
                    left: `${marker.x * 100}%`,
                    top: `${marker.y * 100}%`,
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    open(marker.locationId);
                  }}
                >
                  ◆
                </button>
              )}
            </div>
          </div>
          {placeName && marker && (
            <button
              className="quiet map-link"
              onClick={() => open(marker.locationId)}
            >
              {placeName}
            </button>
          )}
          {!readOnly && (
            <div className="pin-form">
              {places.length > 0 ? (
                <>
                  <label>
                    Lugar del pin
                    <select
                      value={place}
                      onChange={(event) => setLocation(event.target.value)}
                    >
                      {places.map(({ id, name }) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="button-row">
                    <button
                      className="secondary small"
                      aria-pressed={placing}
                      onClick={() => setPlacing(!placing)}
                    >
                      {placing
                        ? "Cancelar colocación"
                        : marker
                          ? "Mover pin"
                          : "Colocar pin"}
                    </button>
                    {marker && (
                      <button
                        className="quiet"
                        onClick={() => saveMarker(null)}
                      >
                        Retirar
                      </button>
                    )}
                  </div>
                  {placing && (
                    <p className="muted">
                      Elige un punto de la imagen o{" "}
                      <button
                        className="quiet"
                        onClick={() => {
                          saveMarker({ locationId: place, x: 0.5, y: 0.5 });
                          setPlacing(false);
                        }}
                      >
                        usa el centro
                      </button>
                      .
                    </p>
                  )}
                </>
              ) : (
                <p className="muted">
                  Elige o crea un lugar para vincular un pin.
                </p>
              )}
              <button
                className="quiet"
                aria-expanded={newPlace}
                onClick={() => setNewPlace(!newPlace)}
              >
                Crear lugar desde el mapa
              </button>
              {newPlace && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    setCreating(true);
                    void createPlace(placeNameInput)
                      .then((place) => {
                        if (place) {
                          setLocation(place.id);
                          setNewPlace(false);
                          setPlaceNameInput("");
                          setPlacing(true);
                        }
                      })
                      .finally(() => setCreating(false));
                  }}
                >
                  <label>
                    Nombre del lugar
                    <input
                      required
                      maxLength={120}
                      value={placeNameInput}
                      onChange={(event) =>
                        setPlaceNameInput(event.target.value)
                      }
                    />
                  </label>
                  <button className="secondary small" disabled={creating}>
                    Crear y colocar pin
                  </button>
                </form>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
