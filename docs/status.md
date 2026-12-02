# Estado de implementación

**Fase activa:** 1 · Integración y aceptación de Windows.

## Entrega

- Biblioteca de mundos, creación en blanco y asistida, gestor local SQLite, borradores recuperables y respaldo manual de la base.
- Espacio de trabajo con Tiptap, expedientes y vínculos, asistencia local por tipos y temas, y detección de menciones conocida.
- Cronología única, checkpoints con manifiestos y texto congelado, consulta histórica y mapa con un pin versionado.
- Integración real con Ollama en loopback. Cola persistida, selección del modelo, extracción con evidencia y panel de problemas para transiciones vitales.
- Instalador NSIS x64 generado para la compilación de desarrollo.

## Actualización 0.1.1

- La biblioteca identifica los mundos con mapa. Al abrir un mundo, la carga inicial incluye el mapa, su pin y las imágenes de las fichas.
- Los checkpoints conservan todas las hojas y abren su capítulo principal. También pueden enlazar fichas. La migración 6 recupera el capítulo más probable de los checkpoints existentes mediante las revisiones guardadas.
- El explorador ofrece creación manual de fichas y filtros personalizados. Los cambios de filtro se guardan en el mundo y en sus snapshots.
- Verificado en WebView2 con un perfil de prueba. Se crearon las cinco clases de fichas, se guardó un filtro, se abrieron checkpoints de dos capítulos y, tras reiniciar, se recuperaron un mapa y una imagen de ficha. La prueba Rust también verifica la copia local tras mover el original y la migración de los capítulos de checkpoints anteriores.

## Verificado

- Windows x64, compilación 26200, WebView2 158.0.4370.45, Node 22.20.0, pnpm 10.28.0 y Rust 1.94.1 MSVC.
- `pnpm check` aprobó formato, lint, tipos, prueba de la biblioteca y compilación frontend. `cargo test` aprobó 10 pruebas de persistencia, cronología, mapa y resolución determinista. La [matriz](test-matrix.md) detalla la cobertura.
- `node tests/e2e/windows-smoke.mjs` abrió Scriba en WebView2 y verificó creación en ambos modos, escritura, consulta histórica y reapertura con un perfil temporal.
- La [prueba de instalación](../tests/e2e/install-smoke.ps1) instaló el NSIS x64 en una carpeta temporal, repitió el recorrido nativo, verificó dos checkpoints analizados por Ollama y registró el aplazamiento de la contradicción de Aldren. Retiró la instalación de prueba al terminar.
- Ollama 0.40.19 y Qwen2.5 7B se instalaron con autorización para verificar los textos ficticios de Veren.
- El ensayo real detectó la contradicción de Aldren y preservó el canon. En el corpus se aplicaron 8 de los 10 hechos esperados, con 2 omisiones y sin falsos positivos.

## Alcance pendiente

- El analizador inicial se centra en vitalidad, ocupación y ubicación explícitas de personajes registrados. Los demás dominios, las revisiones retroactivas generales, los mapas múltiples, la revisión literaria y la planificación de sagas corresponden a las etapas siguientes.
- Los respaldos actuales son copias consistentes de SQLite. El paquete autocontenido de traslado y la restauración de todos los archivos se desarrollan en etapas posteriores.
- Falta repetir la instalación en una máquina Windows limpia para cerrar la aceptación. La prueba local usa el WebView2 disponible en el equipo. Quedan pendientes las pruebas nativas de interrupción del proveedor y concurrencia prolongada, y el flujo de análisis se limita a los tipos de hechos indicados.

Consulta el [plan de fase 1](fase-1.md), las [pruebas](test-matrix.md) y la [evaluación del modelo](model-evaluation.md).
