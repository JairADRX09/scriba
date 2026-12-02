# Fase 1

| Incremento | Entrega | Dependencia | Verificación |
| --- | --- | --- | --- |
| F1.01 | Arranque Tauri y biblioteca inicial, herramientas, fixture Veren y CI | Toolchain Windows y dependencias | Tipos, formato, lint, pruebas, arranque nativo |
| F1.02 | Gestor, manifiesto, migración SQLite, borradores y respaldo | F1.01 | T01–T03 y reapertura en disco |
| F1.03 | Workspace, Tiptap, expedientes, relaciones y asistencia local | F1.02 | T01–T04 y navegación entre recursos |
| F1.04 | Checkpoints, manifiestos, historial y cola durable | F1.03 | T05–T06 y proyección temporal |
| F1.05 | Copia de imágenes y marcador normalizado con vigencia | F1.04 | T13–T14 y consulta histórica |
| F1.06 | Extracción local, validación, evidencia y caso Aldren | F1.04–F1.05 y modelo local autorizado | T06–T12 y evaluación de modelo real |
| F1.07 | Pruebas de aceptación, instalación, recuperación y documentación | F1.01–F1.06 | Matriz completa y ejecución en Windows |

Los contratos empiezan en el límite React–Tauri. La migración inicial crea los metadatos y documentos en SQLite. Los incrementos siguientes añaden tablas y pruebas reproducibles conforme entren en uso. Cada comando que modifica el proyecto validará la identidad del mundo y su versión esperada cuando corresponda.
