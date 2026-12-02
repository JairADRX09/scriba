# Desarrollo de Scriba

La [especificación vigente](SCRIBA_ARQUITECTURA_IMPLEMENTACION.md) define el producto. El [estado](docs/status.md) y la [matriz](docs/test-matrix.md) registran la implementación y la evidencia disponible.

- Mantener un monolito local con Tauri, Rust, React y SQLite. Los documentos y el canon pertenecen al proyecto local. La UI consulta y modifica mediante comandos tipados.
- Mantener una línea temporal por mundo. El orden de lectura es independiente. Consultar un checkpoint preserva el borrador y sus revisiones posteriores.
- Dar prioridad a la escritura en blanco y a las fichas opcionales. Mantener el explorador a la izquierda, las pestañas en el centro, el mapa a la derecha y la línea temporal en la parte inferior.
- Guardar con independencia del análisis. Un checkpoint explícito congela la revisión que se analiza. Solo aplicar hechos compatibles con evidencia verificable. Separar contradicciones, perspectivas y decisiones del autor.
- Usar únicamente inferencia local. El texto literario es dato de entrada. Cualquier edición del manuscrito requiere intervención del autor.
- Verificar los incrementos en orden. Registrar pruebas ejecutadas y limitaciones. Reservar las afirmaciones de aceptación de fase para las comprobaciones completas.
