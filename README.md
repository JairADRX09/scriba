# Scriba

Escritorio de escritura y construcción narrativa para Windows. La [arquitectura](SCRIBA_ARQUITECTURA_IMPLEMENTACION.md) define el producto y el [estado](docs/status.md) indica qué se puede ejecutar y qué comprobaciones siguen pendientes.

## Desarrollo en Windows

Instala Node.js 22.12 o superior, pnpm 10.28.0, Rust estable para `x86_64-pc-windows-msvc`, Microsoft C++ Build Tools y WebView2.

```powershell
pnpm install --frozen-lockfile
pnpm tauri dev
```

## Verificación y empaquetado

```powershell
pnpm check
cargo test --locked --manifest-path src-tauri/Cargo.toml
pnpm tauri build --target x86_64-pc-windows-msvc
```

El modelo local es independiente del instalador. El desarrollo de la integración se puede seguir en la [matriz de pruebas](docs/test-matrix.md).

## Usar Scriba

En **Mis mundos**, abre un capítulo en blanco o guarda una semilla en el modo asistido. El explorador abre fichas y capítulos en el centro. Desde **Mapa** puedes importar un JPEG o PNG, vincular un lugar y colocar el pin. La cronología conserva el estado de cada checkpoint y permite consultar su texto guardado.

La biblioteca identifica los proyectos con **Mapa guardado**. Al reabrir uno, Scriba carga el mapa, el pin y las imágenes de las fichas desde el propio proyecto.

Usa **+ Capítulo** para crear otra hoja. Al confirmar un checkpoint, puedes elegir el capítulo que abrirá y las fichas que quieres vincular. En el explorador, **+ Recurso** crea fichas de cualquier tipo disponible y **+ Filtro** crea categorías personales como Lenguas o Política. Las fichas existentes pueden asignarse a varios filtros desde su formulario.

Para analizar un checkpoint, inicia Ollama con `OLLAMA_NO_CLOUD=1`, abre **IA local** y elige un modelo instalado. **Probar con Veren** utiliza una frase ficticia. Con el modelo habilitado, los checkpoints entran en la cola al confirmarlos. Las incongruencias aparecen en **Problemas** con sus citas y opciones de resolución. [Configuración de Ollama](https://docs.ollama.com/faq)

Los mundos se guardan en la carpeta elegida al crearlos o, de manera predeterminada, en `%LOCALAPPDATA%\com.scriba.desktop\mundos`. **Respaldo** copia la base al subdirectorio `respaldos` del mundo.
