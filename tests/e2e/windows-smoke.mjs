import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { URL } from "node:url";

const profile = await mkdtemp(join(tmpdir(), "scriba-e2e-"));
const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
await new Promise((resume) => probe.close(resume));
const binary = resolve(process.argv[2] ?? "src-tauri/target/debug/scriba.exe");
let mapWorldId;
let placeId;
let webviewNumber = 0;

async function retry(test, message, attempts = 85) {
  let problem;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const result = await test();
      if (result) return result;
    } catch (error) {
      problem = error;
    }
    await delay(180);
  }
  throw new Error(message, { cause: problem });
}

async function launch(callback) {
  const child = spawn(binary, [], {
    windowsHide: true,
    env: {
      ...process.env,
      SCRIBA_E2E_HOME: profile,
      WEBVIEW2_USER_DATA_FOLDER: join(profile, `webview-${++webviewNumber}`),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}`,
    },
    stdio: "inherit",
  });
  let socket;
  try {
    const page = await retry(async () => {
      if (child.exitCode != null)
        throw new Error(`Scriba salió con ${child.exitCode}`);
      const result = await globalThis.fetch(
        `http://127.0.0.1:${port}/json/list`,
      );
      const targets = await result.json();
      return targets.find(
        (target) => target.type === "page" && target.title === "Scriba",
      );
    }, "WebView2 no publicó la ventana de Scriba");
    socket = new globalThis.WebSocket(page.webSocketDebuggerUrl);
    await once(socket, "open");
    const pending = new Map();
    let sequence = 0;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      const handler = pending.get(message.id);
      if (!handler) return;
      pending.delete(message.id);
      if (message.error) handler.reject(new Error(message.error.message));
      else handler.resolve(message.result);
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++sequence;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const read = async (expression) => {
      const response = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (response.exceptionDetails) {
        throw new Error(
          response.exceptionDetails.exception?.description ??
            response.exceptionDetails.text,
        );
      }
      return response.result.value;
    };
    const button = (text) =>
      read(`Array.from(document.querySelectorAll("button"))
      .find(b => b.offsetParent && !b.disabled && (b.innerText.trim() === ${JSON.stringify(text)} || b.getAttribute("aria-label") === ${JSON.stringify(text)}))?.click() ?? true`);
    const bodyHas = (text) =>
      retry(
        () => read(`document.body.innerText.includes(${JSON.stringify(text)})`),
        `No aparece ${text} en la ventana`,
      );
    const field = async (selector, value) => {
      assert(
        await read(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        if (!element) return false;
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element),"value").set.call(element,${JSON.stringify(value)});
        element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", {bubbles:true}));
        return true;
      })()`),
      );
    };
    await bodyHas("Mis mundos");
    await callback({ bodyHas, button, field, read, send });
  } finally {
    socket?.close();
    if (child.exitCode == null) {
      child.kill();
      await once(child, "exit");
    }
  }
}

await launch(async ({ bodyHas, button, field, read, send }) => {
  await bodyHas("Aquí aparecerán los mundos que abras.");
  await read(
    'Array.from(document.querySelectorAll(".creation-card")).find(b=>b.innerText.includes("En blanco")).click()',
  );
  await bodyHas("Capítulo 1");
  await retry(
    () => read('document.querySelector(".manuscript") != null'),
    "Falta el editor Tiptap",
  );
  await read('document.querySelector(".manuscript").focus()');
  await send("Input.insertText", { text: "Elira llegó al puente." });
  await bodyHas("Elira llegó al puente.");
  await button("+ Checkpoint");
  await field('input[aria-label="Título del checkpoint"]', "El puente");
  await button("Confirmar checkpoint");
  await bodyHas("Checkpoint guardado.");
  await read(
    'Array.from(document.querySelectorAll(".timeline-points button")).find(b=>b.innerText.includes("El puente")).click()',
  );
  await bodyHas("Consulta histórica");
  await bodyHas("Elira llegó al puente.");
  assert.equal(
    await read(
      'document.querySelector(".manuscript").getAttribute("contenteditable")',
    ),
    "false",
  );
  await button("Volver al borrador");
  await bodyHas("Elira llegó al puente.");

  const worlds = await read('window.__TAURI_INTERNALS__.invoke("list_worlds")');
  mapWorldId = worlds[0].id;
  for (const [kind, name] of [
    ["character", "Elira"],
    ["place", "Arven"],
    ["event", "Cierre del puente"],
    ["idea", "Un aviso sin firma"],
  ]) {
    await button("+ Recurso");
    await field(".new-resource select", kind);
    await field('input[aria-label="Nombre de la ficha"]', name);
    await button("Crear");
    await retry(
      () =>
        read(
          `document.querySelector(".resource-form input[required]")?.value === ${JSON.stringify(name)}`,
        ),
      `Falta la ficha manual ${name}`,
    );
  }

  await button("+ Filtro");
  await field('input[placeholder="Lenguas, Política…"]', "Lenguas");
  await button("Crear filtro");
  await retry(
    () =>
      read(
        'document.querySelector(".explorer-filter select")?.selectedOptions[0]?.textContent === "Lenguas"',
      ),
    "El filtro Lenguas no está seleccionado",
  );
  await button("+ Recurso");
  await field('input[aria-label="Nombre de la ficha"]', "Arvés");
  await button("Crear");
  await retry(
    () =>
      read(
        'document.querySelector(".resource-form input[required]")?.value === "Arvés"',
      ),
    "Falta la ficha manual Arvés",
  );
  assert(await read('document.querySelector(".sheet-filters input").checked'));
  await field(".explorer-filter select", "");

  await button("+ Capítulo");
  await retry(
    () =>
      read(
        'document.querySelector("input.chapter-title")?.value === "Capítulo 2"',
      ),
    "Falta el segundo capítulo",
  );
  await read('document.querySelector(".manuscript").focus()');
  await send("Input.insertText", { text: "Elira cruzó Arven." });
  await bodyHas("Elira cruzó Arven.");
  await button("+ Checkpoint");
  assert.equal(
    await read(
      'document.querySelector(".checkpoint-chapter select")?.selectedOptions[0]?.textContent',
    ),
    "Capítulo 2",
  );
  await field('input[aria-label="Título del checkpoint"]', "La ciudad");
  await read(
    'Array.from(document.querySelectorAll(".checkpoint-form label")).find(label => label.textContent.trim() === "Arven").querySelector("input").click()',
  );
  await button("Confirmar checkpoint");
  await bodyHas("Checkpoint guardado.");
  await read(
    'Array.from(document.querySelectorAll(".timeline-points button")).find(b=>b.innerText.includes("La ciudad")).click()',
  );
  await bodyHas("Consulta histórica");
  await bodyHas("Elira cruzó Arven.");
  await read(
    'Array.from(document.querySelectorAll(".timeline .checkpoint-links button")).find(b=>b.innerText === "Arven").click()',
  );
  await retry(
    () =>
      read(
        'document.querySelector(".historical-resource h1")?.textContent === "Arven"',
      ),
    "El checkpoint no abrió la ficha vinculada",
  );
  await read(
    'Array.from(document.querySelectorAll(".timeline-points button")).find(b=>b.innerText.includes("El puente")).click()',
  );
  await bodyHas("Elira llegó al puente.");
  await button("Volver al borrador");
  await bodyHas("Elira cruzó Arven.");

  const data = await read(
    `window.__TAURI_INTERNALS__.invoke("open_world", { worldId:${JSON.stringify(mapWorldId)} })`,
  );
  placeId = data.resources.find((item) => item.name === "Arven").id;
  await button("Volver a Mis mundos");
  await bodyHas("Mundo sin título");

  await read(
    'Array.from(document.querySelectorAll(".creation-card")).find(b=>b.innerText.includes("Con asistencia")).click()',
  );
  await bodyHas("¿Cuál es tu idea?");
  await field('textarea[aria-label="Tu idea"]', "Una canción sin autor.");
  await button("Abrir espacio de escritura");
  await bodyHas("Una canción sin autor.");
  await button("Ayuda");
  await bodyHas("¿Quién sería la primera persona en verse afectada");
  await button("Volver a Mis mundos");
  await bodyHas("Mis mundos");
});

// The Rust test exercises import. Seed only the temporary world here to exercise
// the normal startup and binary image delivery in a fresh WebView2 process.
const mapFolder = join(profile, "mundos", `Scriba-${mapWorldId}`);
const jpeg = await readFile(
  new URL("../../recursos_semilla/map.jpeg", import.meta.url),
);
const hash = createHash("sha256").update(jpeg).digest("hex");
await writeFile(join(mapFolder, "recursos", "blobs", `${hash}.jpg`), jpeg);
const mapDatabase = new DatabaseSync(join(mapFolder, "narrativa.sqlite"));
try {
  mapDatabase
    .prepare("INSERT INTO assets VALUES (?, 'image/jpeg', 1600, 900, ?)")
    .run(hash, jpeg.length);
  mapDatabase.prepare("INSERT INTO world_map VALUES (1, ?)").run(hash);
  mapDatabase
    .prepare("INSERT INTO resource_images VALUES (?, ?)")
    .run(placeId, hash);
  mapDatabase
    .prepare("INSERT INTO map_marker VALUES (1, ?, 0.4, 0.3)")
    .run(placeId);
} finally {
  mapDatabase.close();
}

await launch(async ({ bodyHas, button, read }) => {
  await bodyHas("Mundo sin título");
  assert.equal(
    await read('document.querySelectorAll(".world-list li").length'),
    2,
  );
  await read(
    'Array.from(document.querySelectorAll(".world-name")).find(item => item.innerText.includes("Mapa guardado")).click()',
  );
  await bodyHas("El puente");
  await retry(
    () =>
      read('document.querySelector(".map-image img")?.naturalWidth === 1600'),
    "El mapa guardado no se renderizó al volver a abrir el mundo",
  );
  await button("Abrir Arven desde el mapa");
  await retry(
    () =>
      read(
        'document.querySelector(".resource-image img")?.naturalWidth === 1600',
      ),
    "La imagen de la ficha no reapareció",
  );
  await bodyHas("Checkpoints vinculados");
  assert(
    await read(
      'Array.from(document.querySelectorAll(".explorer-filter option")).some(o => o.textContent === "Lenguas")',
    ),
  );
  await read(
    'Array.from(document.querySelectorAll(".timeline-points button")).find(b => b.innerText.includes("El puente")).click()',
  );
  await bodyHas("Elira llegó al puente.");
  await read(
    'Array.from(document.querySelectorAll(".timeline-points button")).find(b => b.innerText.includes("La ciudad")).click()',
  );
  await bodyHas("Elira cruzó Arven.");
});

process.stdout.write(
  "WebView2: dos capítulos y checkpoints, fichas, filtros, mapa e imágenes tras reabrir, y asistencia verificados.\n",
);

if (process.env.SCRIBA_TEST_MODEL) {
  await launch(async ({ bodyHas, button, field, read, send }) => {
    await read(
      'Array.from(document.querySelectorAll(".creation-card")).find(b=>b.innerText.includes("En blanco")).click()',
    );
    await bodyHas("Capítulo 1");
    await read(
      'Array.from(document.querySelectorAll("summary")).find(s=>s.textContent==="Personajes").click()',
    );
    await button("+ Personaje");
    await field('input[aria-label="Nombre de la ficha"]', "Aldren");
    await button("Crear");
    await bodyHas("Guardar ficha");
    await button("IA local");
    const model = process.env.SCRIBA_TEST_MODEL;
    await retry(
      () =>
        read(
          `Array.from(document.querySelectorAll(".analysis-panel select option")).some(option => option.value === ${JSON.stringify(model)})`,
        ),
      `Ollama no publicó el modelo ${model}`,
    );
    await field(".analysis-panel select", model);
    await button("Guardar");
    await bodyHas("Modelo habilitado");
    await read('document.querySelector(".analysis-heading button").click()');
    await read('document.querySelector(".explorer details button").click()');

    async function insert(text) {
      await retry(
        () => read('document.querySelector(".manuscript") != null'),
        "Falta el editor",
      );
      await read('document.querySelector(".manuscript").focus()');
      await send("Input.insertText", { text });
      await bodyHas(text);
    }

    async function checkpoint(title) {
      await button("+ Checkpoint");
      await field('input[aria-label="Título del checkpoint"]', title);
      await button("Confirmar checkpoint");
      await bodyHas("Checkpoint guardado.");
    }

    await insert("Aldren murió al amanecer.");
    await checkpoint("CP-002");
    await retry(
      () =>
        read(
          'document.querySelector(".timeline-points button:last-child")?.innerText.includes("Procesado")',
        ),
      "El motor no terminó de analizar CP-002",
      900,
    );
    await button("+ Capítulo");
    await retry(
      () =>
        read(
          'document.querySelector("input.chapter-title")?.value === "Capítulo 2"',
        ),
      "Falta el segundo capítulo",
    );
    await insert(
      "Aldren, vivo, entró en el consejo y ordenó abrir las puertas.",
    );
    await checkpoint("CP-004");
    await retry(
      () =>
        read(
          'document.querySelector(".timeline-points button:last-child")?.innerText.includes("Requiere atención")',
        ),
      "El motor no registró la contradicción de CP-004",
      900,
    );
    await button("Problemas (1)");
    await bodyHas("Aldren fue registrado como fallecido.");
    await bodyHas("Aldren murió al amanecer.");
    await button("Registrar decisión");
    await bodyHas("Aplazado");
    await read('document.querySelector(".analysis-heading button").click()');
    await bodyHas(
      "Aldren, vivo, entró en el consejo y ordenó abrir las puertas.",
    );
  });
  process.stdout.write(
    "WebView2 y Ollama: dos checkpoints reales, una contradicción de Aldren y manuscrito preservado.\n",
  );
}
