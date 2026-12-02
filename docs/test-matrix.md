# Matriz de pruebas

Los identificadores T01–T30 remiten al §17 de la [especificación](../SCRIBA_ARQUITECTURA_IMPLEMENTACION.md).

| Cobertura | Evidencia |
| --- | --- |
| F1.01 biblioteca inicial | Vitest y Testing Library aprobados. |
| F1.01 arranque desktop | Aplicación nativa iniciada en Windows con WebView2. El instalador NSIS x64 se probó en una carpeta temporal del mismo equipo. |
| T01–T02 | Smoke nativo de mundos en blanco y asistidos. La semilla sobrevive en SQLite. |
| T03 | Integración de persistencia verifica texto y posición del editor. Smoke nativo verifica reabrir después de reiniciar la aplicación. |
| T04 | Integración comprueba que dos vínculos usan el mismo acontecimiento y rechaza vínculos con otro mundo. El expediente se reutiliza al abrirlo. |
| T05 | Integración verifica la misma identidad de Elira como mensajera y como consejera en checkpoints distintos. |
| T06 | Integración verifica revisiones congeladas separadas del borrador. Falta medir escritura concurrente con inferencia prolongada en la UI. |
| T07 | Caso determinista, ensayo real de Ollama y ejecución desde el instalador aprobado. CP-002 aplica la muerte y CP-004 presenta el regreso como incongruencia. |
| T08 | Se descartan caídas, testimonios, negaciones y candidatos sin evidencia verificable. |
| T09–T10 | Prueba determinista de aplazamiento y resolución «el médico mintió», con versión pública, canon y texto preservado. El aplicativo instalado también aplazó el caso y conservó el capítulo. |
| T11 | Formato de salida inválido bloqueado en prueba. Falta una ejecución nativa con interrupción forzada del proveedor. |
| T12 | La prueba reaplica el mismo trabajo y verifica una sola alerta y ausencia de cambios repetidos en la proyección. |
| T13–T14 | Integración de disco comprueba consulta histórica del pin retirado y copia de mapa disponible al mover el original. |
| Regresión 0.1.1 | La prueba nativa de WebView2 verifica la biblioteca con mapa guardado, imágenes tras reiniciar, creación manual de los cinco tipos de ficha, filtros y apertura del capítulo y de las fichas asociados a un checkpoint. |
| Migraciones y respaldo de fase 1 | Pruebas de migración de SQLite 1 a 5, respaldo previo y lectura del borrador en una copia consistente. |
| T15–T22 | Pendientes de fase 2. |
| T23–T30 | Pendientes de fase 3, con controles iniciales de rutas y evidencia presentes en fase 1. |

## Comandos

```powershell
pnpm check
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --offline --locked --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --offline --locked --manifest-path src-tauri/Cargo.toml
pnpm tauri build --debug --bundles nsis
node tests/e2e/windows-smoke.mjs
.\tests\e2e\install-smoke.ps1
```

Con `SCRIBA_TEST_MODEL=qwen2.5:7b`, las pruebas nativas incluyen el flujo de Ollama real desde la interfaz.
