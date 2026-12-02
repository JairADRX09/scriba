# SCRIBA — Arquitectura y plan maestro de implementación

**Versión:** 1.0 de la especificación · 1 de diciembre de 2026  
**Plataforma:** escritorio Windows 11 x64 · local-first · interfaz en español  
**Destinatario:** agente de desarrollo de código (Codex u otro), mantenedores y autor del proyecto.  
**Estado:** propuesta técnica ejecutable; no representa software ya implementado.  
**Alcance:** tres fases acumulativas. La fase 1 entrega un MVP instalado y utilizable; la fase 2 completa el núcleo inteligente; la fase 3 entrega la aplicación funcionalmente completa respecto a esta especificación.

---

## 0. Cómo utilizar este documento

Este documento consolida la semilla original, los materiales de worldbuilding y las decisiones posteriores del autor. Es la referencia principal para implementar Scriba. Las decisiones más recientes prevalecen sobre las anteriores cuando sean incompatibles.

### 0.1 Jerarquía de decisiones

- **REQUISITO:** comportamiento solicitado por el autor o principio de la semilla que sigue vigente. No modificar sin autorización.
- **DECISIÓN TÉCNICA:** solución recomendada en este documento para materializar un requisito. El agente puede ajustar detalles internos justificando la decisión, sin alterar el comportamiento ni los límites del producto.
- **OBJETIVO DE VALIDACIÓN:** umbral de pruebas propuesto; requiere medición, no constituye una capacidad ya demostrada.
- **PENDIENTE:** decisión de producto todavía no ratificada. Adoptar el valor provisional indicado si no bloquea el trabajo y registrar el supuesto.

### 0.2 Instrucciones vinculantes para el agente

1. Leer el documento completo antes de crear la estructura de código. Inspeccionar el repositorio existente y no reemplazar trabajo válido.
2. Construir por fases, en el orden de dependencias indicado; cada fase debe dejar un ejecutable funcional. No iniciar las funcionalidades de la fase siguiente mientras fallen los criterios obligatorios de la actual.
3. Crear y mantener `AGENTS.md`, `README.md`, `docs/adr/`, `docs/status.md` y un registro de requisitos/pruebas. En `AGENTS.md` resumir las invariantes de este documento y vincularlo, no duplicar toda la especificación.
4. Usar interfaces tipadas, migraciones, pruebas y datos de ejemplo desde el comienzo. No simular persistencia ni resultados de IA en el producto final; los dobles de prueba solo se utilizan en pruebas o demos claramente identificadas.
5. No sustituir la IA local por un proveedor en la nube, ni crear líneas temporales independientes, ni introducir una confirmación obligatoria para cada cambio coherente.
6. No modificar el texto literario automáticamente. La autoridad del autor sobre el canon y la redacción es prioritaria.
7. Antes de añadir una dependencia, verificar compatibilidad, mantenimiento y licencia. Fijar versiones compatibles mediante archivos lock. No depender de servicios comerciales para funciones esenciales.
8. Ejecutar las verificaciones después de cada incremento; registrar comandos, resultados, limitaciones y decisiones. Si no se dispone de Windows o de un modelo local, indicar qué quedó sin verificar; no declarar éxito ficticio.
9. Mantener la arquitectura simple: un monolito modular local, no microservicios. Construir las abstracciones que se necesitan para el siguiente incremento, no un framework genérico para cualquier aplicación.
10. Ante una ambigüedad de producto importante, documentarla y pedir decisión antes de introducir comportamiento irreversible. Para detalles internos reversibles utilizar los valores provisionales de esta especificación.

### 0.3 Cambios respecto a la semilla original

| Tema | Decisión vigente |
|---|---|
| Inicio | Biblioteca Mis mundos; crear en blanco o con asistencia. |
| Workspace | Recursos a la izquierda, editor/pestañas al centro, mapa a la derecha, timeline abajo. |
| Expedientes | Se abren en pestañas centrales amplias, no en el sidebar ni sustituyendo permanentemente el mapa. |
| Tiempo | Una única línea temporal global por mundo, compartida por todas sus historias y recursos. |
| Checkpoint | Confirmación explícita que guarda el trabajo y activa análisis automático de IA. |
| IA | Mantenimiento y continuidad son un solo flujo de análisis, no dos experiencias separadas. |
| Actualización | Los hechos suficientemente fundamentados y compatibles se aplican automáticamente; las contradicciones y dudas materiales se consultan. |
| Histórico | Los recursos conservan su identidad y evolucionan; seleccionar un punto temporal cambia su información y el mapa. |
| Mapa MVP | Una imagen importada y un marcador, según la semilla; ampliar a múltiples marcadores en fase 2. |
| Ramas | No se implementan líneas alternativas ni múltiples timelines; el historial técnico de revisiones es interno. |

---

## 1. Identidad del producto

Scriba es un entorno de escritura, construcción y evolución de universos narrativos. El autor puede comenzar con una hoja vacía, una frase, una imagen, un personaje, una canción o un concepto. Puede escribir directamente sin haber definido su mundo, o solicitar ayuda para desarrollarlo. Los recursos se construyen gradualmente y adquieren profundidad a medida que la historia avanza.

El rasgo distintivo es la unión entre el editor, un sistema de expedientes dinámicos, un mapa temporal y una única línea de tiempo de acontecimientos. Cuando el autor confirma un checkpoint inspirado en los commits de Git, la aplicación guarda el trabajo, lee el contenido nuevo o modificado con IA local, identifica hechos, recursos, relaciones y acontecimientos, verifica la continuidad y actualiza automáticamente los expedientes que corresponden. Si encuentra una incongruencia, explica la evidencia, pregunta al autor y ofrece opciones adaptadas al contexto. El escritor puede corregir, justificar, aplazar o declarar que se trata de un misterio deliberado.

El autor puede consultar cómo era cualquier recurso o el mundo en un checkpoint antiguo sin destruir los estados posteriores. No necesita mantener manualmente una enciclopedia al mismo tiempo que escribe.

### 1.1 Qué es y qué no es

| Scriba es | Scriba no es |
|---|---|
| Editor de escritura con organización de capítulos y escenas | Generador autónomo de novelas |
| Constructor de universos de cualquier género | Herramienta exclusiva de fantasía o RPG |
| Enciclopedia dinámica de recursos interconectados | Formulario obligatorio de worldbuilding |
| Historial de evolución del mundo con checkpoints | Cliente Git para gestionar ramas o fusiones narrativas |
| Asistente creativo y motor de mantenimiento narrativo | Sustituto del criterio literario del escritor |
| Detector explicable de posibles incongruencias | Garantía infalible de coherencia o juez literario |
| Mapa sobre imágenes de referencia con estado temporal | Editor cartográfico profesional o simulador geográfico |
| Aplicación local para Windows | Servicio web dependiente de cuentas, nube o suscripciones |
| Entorno de planificación de historias y sagas | Simulación automática de economía, guerra o sociedad |

### 1.2 Principios del producto

- Escribir es la actividad prioritaria. No exigir ficha, fecha, clasificación, mapa ni IA instalada para comenzar.
- No exigir que el autor desarrolle conceptos que aún no le interesan. Un campo vacío no es un error.
- Las entidades existen una sola vez por identidad; todas las vistas consultan la misma fuente de datos.
- El mundo puede existir y cambiar sin que el protagonista esté presente.
- La IA trabaja con hechos del texto y del proyecto, distingue versiones y no inventa canon para rellenar vacíos.
- Los cambios automáticos claros se aplican sin revisión individual; los contradictorios quedan separados hasta una decisión.
- Toda acción que afecte el canon debe ser rastreable y corregible. Ningún estado histórico se destruye por consultar o corregir otro.
- La asistencia creativa es voluntaria. El análisis automático se ejecuta al confirmar un commit cuando existe un proveedor local habilitado.
- La aplicación y el núcleo de escritura operan sin internet. La instalación inicial de herramientas/modelos puede necesitar descargas explícitas.

## 2. Alcance general y entregas

| Capacidad | Fase 1 — MVP | Fase 2 — Núcleo inteligente | Fase 3 — Producto completo |
|---|---|---|---|
| Mis mundos, crear en blanco/asistido | Completo básico | Refinamiento | Accesibilidad y robustez |
| Editor, pestañas, capítulos, ideas | Básico usable | Escenas, vínculos y búsqueda | Revisión, exportación, optimización |
| Expedientes | Personaje, lugar, evento, idea; tipo genérico | Todos los tipos, campos extensibles | Profundidad, plantillas y edición avanzada |
| Relaciones | Manuales y tipos básicos/personalizados | Temporales, causas, conocimiento | Red visual y dependencias avanzadas |
| Timeline único | Checkpoints, consulta histórica | Edición retroactiva y reconstrucción | Duraciones, simultaneidad, sagas y filtros |
| Mapa | Imagen y un pin temporal | Varios pins, estados y rutas manuales | Mapas regionales/capas y territorios versionados |
| IA de commits | Extracción real acotada + conflicto vital | Motor general con preguntas dinámicas | Cobertura amplia, evaluación y optimización |
| Continuidad | Caso rey fallecido/vivo, resolver o aplazar | Reglas y conflictos de múltiples dominios | Conocimiento, dependencias, impacto complejo |
| Asistencia creativa | Reglas, Ayuda e Inspiración local | Selección contextual mejorada | IA local, revisión y siguientes capítulos |
| Persistencia | Guardado, migraciones, recuperación | Auditoría/reprocesamiento/backup | Portabilidad, exportación e instalación final |

No crear una fase 4 para dejar incompletos los requisitos centrales. La fase 3 contiene lo acordado en la conversación y las propuestas complementarias incluidas explícitamente aquí. Los límites de producto del §19 no pertenecen al alcance de las tres fases.

## 3. Experiencia de usuario y navegación

### 3.1 Pantalla inicial: Mis mundos

Mostrar los proyectos locales creados o abiertos anteriormente. Una tarjeta representa un mundo y puede incluir nombre, imagen opcional, fecha de última apertura, número de historias y último checkpoint. No exigir que la información esté completa. Acciones: abrir, crear, localizar un proyecto existente, renombrar y retirar de recientes. Eliminar físicamente un proyecto es una acción distinta, explícita y confirmada.

Al crear un mundo, ofrecer dos opciones:

- **En blanco:** abrir directamente una hoja editable, un explorador de recursos inicialmente vacío, un mapa sin importar y un timeline sin acontecimientos. Nombre provisional editable; no obligar a responder preguntas.
- **Asistido:** preguntar «¿Cuál es tu idea?», guardar la semilla sin clasificar si procede y permitir elegir Ayuda o Inspiración. El autor puede usar un texto o importar una imagen de referencia. Ofrecer acciones para escribir, crear una ficha o seguir explorando; nunca forzar un flujo lineal.

Ambos modos llegan al mismo espacio de trabajo. La asistencia puede activarse y desactivarse más adelante. Volver a Mis mundos no cierra ni pierde el borrador sin guardarlo.

### 3.2 Workspace principal

```text
┌─────────────────────────────────────────────────────────────────────┐
│ SCRIBA · Mundo actual                     Buscar · Configuración    │
├────────────────┬───────────────────────────────┬────────────────────┤
│ EXPLORADOR     │ Cap. 02 | Elira | Arven | ×   │ MAPA               │
│ Historias      ├───────────────────────────────┤ checkpoint activo  │
│ Personajes     │                               │                    │
│ Lugares        │ Editor de historia            │ Imagen importada   │
│ Acontecimientos│ O expediente completo         │ + marcadores       │
│ Organizaciones │ según pestaña activa          │ + capas temporales │
│ Sistemas       │                               │                    │
│ Objetos / Ideas│                               │                    │
├────────────────┴───────────────────────────────┴────────────────────┤
│ TIMELINE ÚNICO · buscar/filtrar · problemas · + Crear checkpoint    │
│   ○ Fundación ───── ○ Guerra ───── ● Caída del rey ─── ○ ...        │
│   Detalle del punto seleccionado / recursos implicados              │
├─────────────────────────────────────────────────────────────────────┤
│ Guardado local | Estado IA | Problemas | Palabras | Punto temporal   │
└─────────────────────────────────────────────────────────────────────┘
```

- Izquierda: explorador jerárquico con categorías expandibles, buscador, filtros, creación manual y marcas de problemas.
- Centro: editor de texto o expediente seleccionado. Pestañas al estilo Visual Studio Code, con cierre, reordenación, navegación y preservación de posición/selección. Una pestaña por documento o recurso, no duplicar al hacer clic repetidamente.
- Derecha: mapa independiente y sincronizado con la selección temporal. Abrir un pin abre el expediente correspondiente en el centro; no sustituye el mapa de manera permanente.
- Abajo: timeline como controlador principal del contexto narrativo, con checkpoints, acontecimientos, sus recursos y estado de análisis. Debe ser redimensionable y navegarse mediante scroll/zoom.
- Diálogos o pestañas auxiliares: Ayuda, Inspiración, resultados de análisis, revisión de capítulo y Problemas. No mostrar toda la información de un expediente en paneles pequeños.

Al cambiar de pestaña, conservar el checkpoint global seleccionado. Al seleccionar un checkpoint, actualizar las vistas dependientes, no crear pestañas duplicadas ni ejecutar IA solo por navegar. Los paneles pueden ocultarse y redimensionarse, manteniendo la escritura cómoda en pantallas estrechas. Ofrecer modo concentración, teclado, contraste y señalización con texto/icono además del color. La apariencia exacta, tipografía y paleta son pendientes de diseño; no imponer el tema oscuro de las demostraciones.

### 3.3 Estados de navegación y edición

- `working`: borrador actual, editable, con cambios desde el último checkpoint.
- `historical`: consulta de un checkpoint pasado; por defecto solo lectura y encabezado claramente visible.
- `retroactive_edit`: acción explícita «Modificar acontecimiento/estado histórico», que crea una revisión sin borrar el original y analiza impacto.

El autor puede regresar al borrador sin perderlo. En una consulta histórica se ofrece también abrir la versión textual guardada en aquel checkpoint. No cargarla silenciosamente sobre el editor actual. El texto narrativo conserva su orden de capítulos aunque la fecha ficticia seleccionada corresponda a otro momento.

### 3.4 Expedientes y timeline

Al abrir un recurso, presentar un documento central amplio, con imagen opcional, título, descripción, antecedentes, campos especializados, relaciones, sistemas y acontecimientos vinculados. Mostrar el punto temporal seleccionado. La información que pertenece al futuro no debe aparecer como vigente ni mezclarse con el estado consultado. Una vista explícita «Historia completa» puede incluir hechos posteriores claramente rotulados; no constituye otro timeline.

En la línea temporal, seleccionar un acontecimiento muestra su detalle y sus recursos participantes/afectados, causas, consecuencias y fragmentos de origen. Seleccionar un acontecimiento desde una ficha mueve la selección global hacia ese punto. La navegación funciona en ambos sentidos.

## 4. Modelo conceptual narrativo

### 4.1 Mundo, obra y recursos

```text
Mundo (proyecto local)
 ├─ Historias / libros (orden de lectura)
 │   └─ Capítulos → escenas opcionales → fragmentos
 ├─ Recursos (identidad estable)
 │   ├─ Expedientes, antecedentes, imágenes, alias
 │   ├─ Hechos y propiedades con vigencia temporal
 │   └─ Relaciones y conocimiento
 ├─ Acontecimientos (una sola identidad por hecho sucedido)
 ├─ Timeline único (puntos ordenados + acontecimientos + checkpoints)
 └─ Mapas y geometrías vinculadas a recursos y puntos temporales
```

Un mundo puede contener varias historias y libros con recursos compartidos. El orden de lectura es una propiedad de la obra, no una segunda línea de tiempo. Los flashbacks y revelaciones se vinculan al acontecimiento correspondiente dentro del timeline único. No es obligatorio dividir un capítulo en escenas; hacerlo después no debe perder contenido ni referencias.

### 4.2 Diferencias esenciales

| Concepto | Definición |
|---|---|
| Recurso | Elemento que el escritor desea documentar: persona, ciudad, objeto, sistema, idea, etc. |
| Acontecimiento | Hecho que sucede dentro del mundo, con participantes, tiempo y consecuencias opcionales. Es un tipo de recurso con datos especializados. |
| Checkpoint / commit | Acción del autor que guarda el trabajo y confirma un punto de avance o una revisión, activando el análisis. Puede agrupar varios acontecimientos. |
| Punto temporal | Posición dentro de la historia a la que se vinculan acontecimientos y cambios; puede carecer de fecha exacta. |
| Revisión técnica | Registro interno de modificaciones a documentos, hechos o checkpoints. No es otro timeline ni otra rama narrativa. |
| Antecedente | Información libre sobre el pasado o significado de un recurso, sin obligación de crear un acontecimiento. |
| Hecho | Afirmación estructurada sobre un recurso, con fuente, vigencia, perspectiva y estado de aceptación. |
| Estado temporal | Proyección de los hechos válidos de un recurso en un punto de la única línea temporal. |

Un acontecimiento existe una sola vez, aunque aparezca en cien fichas. No copiarlo como texto aislado en cada biografía. Un recurso puede verse afectado de formas diferentes por el mismo acontecimiento mediante una relación contextual. Un checkpoint no es necesariamente un capítulo, y un capítulo puede contener varios checkpoints. También pueden existir acontecimientos que no se narran en ningún capítulo.

### 4.3 Catálogo de recursos

El catálogo inicial ampliado se debe implementar mediante definiciones de tipos y campos versionadas, no una tabla SQL nueva para cada subtipo. Los campos son opcionales. Permitir nombres provisionales, alias, notas libres, etiquetas, campos personalizados y cambio de clasificación sin pérdida de identidad. Distinguir los tipos de las etiquetas y de los temas de ayuda.

| Tipo | Subtipos orientativos | Información especializada |
|---|---|---|
| Idea / sin clasificar | Frase, pregunta, concepto, imagen | Nota, contexto, posibles vínculos |
| Personaje | Individual, colectivo, rol narrativo opcional | Identidad, apariencia, origen, infancia, formación, psicología, motivación, voluntad, valores, miedos, límites, habilidades, objetivos, afiliación, ubicación, posesiones, relaciones, conocimientos, evolución |
| Lugar | Ciudad, pueblo, región, reino, bosque, ruinas, edificio, ruta, planeta | Fundación, geografía, clima, acceso, población, arquitectura, recursos, abastecimiento, economía, gobierno, cultura, amenazas, historia, atmósfera, coordenadas opcionales |
| Acontecimiento | Guerra, descubrimiento, nacimiento, conversación, decisión, muerte, cambio | Qué ocurrió, cuándo, duración, antecedentes, participantes, localización, recursos, causas, efectos, relevancia, evidencias |
| Organización / grupo | Familia, gremio, gobierno, clan, culto, organización secreta | Origen, estructura, motivación, objetivos, miembros, autoridad, territorio, recursos, secretos, costes, alianzas, transformaciones |
| Objeto | Artefacto, reliquia, herramienta, arma, libro | Fabricación, material, origen, función, significado, propietarios, ubicación, condición, historia |
| Sistema | Magia, tecnología, política, economía, religión, educación, transporte | Origen, mecanismos, acceso, límites, costes, poder, reglas, dependencias, impacto y evolución |
| Regla | Ley, norma, tabú, principio mágico o tecnológico | Origen, alcance, condiciones, excepciones, sanciones, incumplimientos, vigencia |
| Cultura | Comunidad, tradición, idioma, celebración | Identidad, entorno, valores, costumbres, símbolos, comida, vestimenta, arte, historia, relaciones |
| Especie / criatura | Animal, ser fantástico, especie inteligente, planta | Biología, necesidades, hábitat, alimentación, límites, capacidades, reproducción si procede, huella cultural/ecológica |
| Recurso material | Alimento, mineral, energía, agua | Distribución, producción, escasez, control, valor, transporte, usos y costes |
| Expresión cultural | Canción, poema, refrán, obra | Autoría, texto opcional, origen, difusión, significado, cambios y contexto |
| Creencia | Mito, profecía, superstición | Fuente, versiones, creyentes, interpretaciones, intereses y consecuencias |
| Conflicto | Personal, social, político, territorial | Partes, motivos, intereses, coste, reglas, decisiones, consecuencias y resolución |

Un recurso puede relacionarse con varios sistemas y pertenecer a múltiples etiquetas. Un personaje puede ser protagonista en una historia y secundario en otra sin cambiar su identidad. La economía de un lugar puede ser una sección de texto o enlazar un sistema económico formalizado.

### 4.4 Relaciones

Relaciones dirigidas entre recursos, con tipo, roles, notas, fuente y vigencia opcionales. Ejemplos: `vive_en`, `participa_en`, `pertenece_a`, `controla`, `posee`, `depende_de`, `causa`, `conoce`, `enemistad`, `fundó`. Permitir tipo personalizado, sin forzar a elegir del catálogo. Mostrar inversas semánticas cuando proceda sin duplicar registros (posee / pertenece a). Las relaciones simétricas se consultan en ambos sentidos.

Las relaciones también evolucionan: una alianza puede terminar, una espada cambiar de dueño, una organización dejar de gobernar. La UI muestra la relación vigente y permite consultar su historia. No inferir automáticamente que todas las relaciones son exclusivas o que todas las causas son necesarias; las restricciones se definen por tipo/regla del mundo.

### 4.5 Cuatro perspectivas de información

Todas pertenecen a la misma línea temporal:

1. Realidad del mundo: hechos que el autor establece como verdaderos.
2. Información pública: rumores, propaganda, declaraciones y versiones, con fuente y periodo de difusión.
3. Conocimiento de personajes: qué saben, creen, sospechan o desconocen, cuándo y cómo lo aprendieron.
4. Conocimiento del lector: información revelada en un capítulo/escena, ordenada según la obra. Una revelación puede referirse a un hecho anterior.

Un diálogo no equivale automáticamente a verdad del mundo. La IA debe distinguir narración fiable, declaraciones, recuerdos, sueños, hipótesis y engaños cuando el contexto lo permita. Si no puede hacerlo y el dato cambia el canon, pregunta o deja incertidumbre.

## 5. Tecnología y arquitectura

### 5.1 Stack seleccionado

| Capa | Tecnología | Motivo |
|---|---|---|
| Escritorio | Tauri 2 + WebView2 | Aplicación Windows con interfaz web y backend local; instalador nativo |
| UI | React + TypeScript estricto + Vite | Componentes reutilizables, tooling, tipado |
| Estilos | Tailwind CSS + shadcn/ui (componentes necesarios) | Consistencia y personalización sin servicio externo |
| Estado UI | Zustand | Pestañas, paneles y selección temporal; no es fuente canónica de datos |
| Editor | Tiptap / ProseMirror, extensiones abiertas | Documento estructurado, anotaciones, selecciones y revisión |
| Dominio/backend | Rust, serde, errores tipados | Integridad de las operaciones, persistencia y lógica de negocio |
| Base de datos | SQLite + rusqlite (features verificadas) | Transacciones, relaciones, búsquedas y almacenamiento local |
| Validación IA | JSON Schema + deserialización/validación Rust | Contratos estrictos de extracción y consultas |
| Runtime IA | Ollama local inicialmente; adaptador para llama.cpp | Separar inferencia del dominio y evaluar modelos reemplazables |
| Mapa | Imagen HTML/SVG y transformaciones CSS/SVG | Coordenadas sobre mapas ficticios, sin GIS externo |
| Red visual | React Flow en fase 3 | Visualizar relaciones ya persistidas |
| Pruebas | Vitest, Testing Library, cargo test, E2E Windows con WebView2 | Pruebas de UI, dominio, persistencia y flujo completo |
| Empaquetado | NSIS/MSI de Tauri; CI Windows | Instalación y validación de releases |
| Control de código | Git | Versionar el código, no almacenar el mundo narrativo en Git |

No fijar versiones menores inventadas. En el primer incremento verificar la matriz de compatibilidad de Tauri, Node LTS, React, Vite, TypeScript y editor; registrar versiones reales y lockfiles. Herramientas de desarrollo Windows: Rust stable MSVC, Node LTS, gestor de paquetes (propuesto pnpm), Microsoft C++ Build Tools y WebView2. El usuario final no necesita Node ni Rust instalados. Revisar las opciones de instalación de WebView2 sin conexión si se anuncia instalación completamente offline.

### 5.2 Monolito modular

```mermaid
flowchart TB
  UI[React: workspace, editor, expedientes, mapa, timeline]
  IPC[Comandos y eventos Tauri tipados]
  APP[Servicios de aplicación / casos de uso]
  DOM[Dominio: recursos, hechos, checkpoints y continuidad]
  AI[Motor unificado de análisis narrativo]
  PROJ[Proyector temporal y análisis de impacto]
  REP[Repositorios / unidad de trabajo]
  DB[(SQLite por mundo)]
  FS[Archivos multimedia y respaldos]
  LLM[Adaptador IA local]
  UI --> IPC --> APP
  APP --> DOM
  APP --> AI
  APP --> PROJ
  AI --> DOM
  AI --> LLM
  AI --> REP
  PROJ --> DOM
  PROJ --> REP
  APP --> REP
  REP --> DB
  REP --> FS
```

React no ejecuta SQL ni modifica archivos directamente. Rust valida los comandos, controla permisos, transacciones, rutas y consistencia. Los servicios de aplicación coordinan el flujo; el dominio contiene invariantes sin depender de Tauri, React u Ollama. El motor de IA propone datos estructurados; no tiene acceso directo para ejecutar SQL, comandos del sistema o editar archivos. Solo los servicios autorizados aplican cambios validados.

### 5.3 Estructura del repositorio propuesta

```text
scriba/
  AGENTS.md
  README.md
  SCRIBA_ARQUITECTURA_IMPLEMENTACION.md
  package.json / pnpm-lock.yaml
  src/
    app/                     # navegación, composición, providers
    features/
      worlds/ workspace/ editor/ resources/ timeline/
      maps/ analysis/ continuity/ assistance/ settings/
    components/              # componentes de UI compartidos
    stores/                  # estado efímero y navegación
    ipc/                     # cliente tipado y tratamiento de errores
    styles/
  src-tauri/
    Cargo.toml / Cargo.lock / tauri.conf.json
    capabilities/
    migrations/
    src/
      commands/              # frontera IPC, sin lógica de negocio
      application/           # casos de uso y coordinación
      domain/                # entidades, tipos, invariantes, reglas
      persistence/           # repositorios SQLite y migraciones
      temporal/              # proyección e impacto
      analysis/              # pipeline, extracción, validación, consultas
      ai/                    # proveedor local, transporte y esquemas
      assets/                # archivos multimedia
      jobs/                  # procesamiento durable y recuperación
      backup/                # respaldo, restauración, portabilidad
      lib.rs / main.rs
  shared/
    schemas/                 # contratos JSON versionados
    catalogs/                # tipos, temas, reglas, ayudas
  tests/
    fixtures/                # mundos ficticios reproducibles
    golden/                  # resultados esperados del análisis
    e2e/
  docs/
    adr/ status.md test-matrix.md model-evaluation.md
```

La disposición exacta de carpetas es una decisión técnica ajustable, preservando los límites. No crear todos los módulos vacíos de antemano. Añadirlos cuando el incremento los requiera. Utilizar un único repositorio de código.

### 5.4 Contratos entre frontend y backend

Utilizar DTOs versionados y validación de entradas. El resultado de cada comando contiene datos o un error tipado con código, mensaje legible y detalles seguros. Los eventos de progreso no constituyen la fuente de verdad; ante reconexión o reapertura la UI consulta el estado persistido.

| Grupo | Comandos orientativos (nombres de diseño, no API implementada) |
|---|---|
| Mundo | `list_worlds`, `create_world`, `open_world`, `close_world`, `rename_world`, `get_world_summary` |
| Documento | `create_document`, `load_document`, `save_draft`, `reorder_chapters`, `load_document_revision` |
| Recursos | `list_resources`, `get_resource`, `create_resource`, `update_resource_draft`, `link_resources`, `search_resources` |
| Tiempo | `list_timeline`, `get_checkpoint`, `get_temporal_context`, `get_resource_state`, `create_checkpoint`, `revise_checkpoint`, `compare_checkpoints` |
| IA | `check_provider`, `list_local_models`, `get_analysis_job`, `retry_analysis`, `cancel_analysis`, `get_analysis_summary` |
| Continuidad | `list_issues`, `get_issue`, `resolve_issue`, `defer_issue`, `reopen_issue`, `undo_resolution` |
| Mapa | `import_map`, `get_map_state`, `save_marker_draft`, `remove_marker_draft`, `import_asset` |
| Asistencia | `get_help`, `get_inspiration`, `detect_mentions`, `review_document`, `suggest_next_chapter` |
| Seguridad y recuperación | `create_backup`, `restore_backup`, `export_project`, `import_project`, `export_story` |

Cada consulta contextual recibe `world_id` y una referencia de vista (`working` o checkpoint/punto temporal + revisión). Cada mutación recibe la versión esperada del objeto o borrador y, si corresponde, una clave de idempotencia. Si existe una versión más reciente, devolver conflicto de concurrencia, no sobrescribir. Al cambiar de mundo, cancelar suscripciones UI antiguas y nunca aplicar eventos de un proyecto al siguiente.

Eventos: `draft_saved`, `analysis_progress`, `analysis_needs_input`, `analysis_completed`, `analysis_failed`, `timeline_invalidated`, `resources_changed`, `backup_completed`. Todos con `world_id` y referencia pertinente; la UI descarta eventos obsoletos y recarga las vistas afectadas.

## 6. Persistencia y modelo de datos

### 6.1 Formato local de los proyectos

Cada mundo tiene un directorio autocontenido elegido por el usuario:

```text
Mi mundo/
  proyecto.scriba          # manifiesto pequeño (UUID, versión de formato)
  narrativa.sqlite         # datos canónicos y revisiones
  recursos/
    blobs/                 # archivos inmutables por hash, con extensión validada
  respaldos/               # copias locales rotativas, excluidas de otras copias
```

La lista Mis mundos y las preferencias generales residen en el directorio de datos de la aplicación de Windows, no en el manifiesto del mundo. No guardar rutas absolutas de recursos dentro de las fichas. Copiar toda imagen importada a `recursos/blobs/`, registrar hash y tipo MIME y usar referencias relativas. Si el archivo original se mueve, el proyecto debe continuar funcionando. Las imágenes se comparten por referencia, no se duplican por checkpoint. No limpiar archivos históricos mientras alguna revisión o respaldo dependan de ellos.

SQLite es la fuente de verdad. El manifiesto permite identificar y abrir el proyecto, pero no duplica el canon. Propuesta de persistencia: `foreign_keys=ON` por conexión, WAL en disco local, timeout de bloqueo y una cola de escritura. Verificar en pruebas Windows. Si se elige `synchronous=FULL` para mayor durabilidad, medir impacto. No confiar en copiar únicamente `narrativa.sqlite` mientras existan escrituras/WAL activos; utilizar Backup API o una exportación consistente. Prohibir o advertir ante apertura simultánea del mismo proyecto por dos procesos y ante carpetas de red/sincronización activa no soportadas.

El documento enriquecido se conserva como JSON Tiptap/ProseMirror versionado. Mantener una representación textual derivada para búsqueda, análisis e identificación de citas. No utilizar HTML sin sanitizar como fuente canónica, ni LocalStorage para manuscritos, canon o checkpoints.

### 6.2 Entidades y tablas lógicas

El agente debe diseñar migraciones SQL a partir de este modelo. No es necesario crear todas las tablas en la fase 1, pero los identificadores, revisiones, vigencia y evidencias deben nacer correctamente. Nombres orientativos en inglés para implementación, interfaz en español.

| Entidad / tabla | Campos y función esenciales | Fase |
|---|---|---|
| `world_meta` | `id`, nombre, versión esquema, preferencias, estado del borrador | 1 |
| `stories` | `id`, título, descripción, orden, agrupación de libro opcional | 1–3 |
| `documents` | `id`, `story_id` opcional, tipo, título, orden, referencia a borrador | 1 |
| `document_revisions` | `id`, `document_id`, JSON, hash, texto derivado, versión formato, timestamp técnico | 1 |
| `document_blocks` | IDs estables de bloques en la revisión, texto y localización derivados, índice de evidencias | 1 |
| `scenes` | `id`, `document_id`, límites de bloques, punto de vista, orden, referencias a acontecimientos | 2 |
| `resource_types` | Identificador estable, versión de esquema, etiquetas, campos y subtipos | 1–2 |
| `resources` | `id` estable, tipo, origen de creación, estado de archivo lógico, identidad; sin campos temporales mutables globales | 1 |
| `resource_aliases` | `resource_id`, alias, vigencia, fuente; no asumir unicidad global del nombre | 1 |
| `resource_sections` / versiones | Sección libre o especializada, contenido, revisión, punto de vigencia cuando aplique | 1–2 |
| `temporal_points` | `id`, clave de orden global, fecha ficticia opcional, precisión, etiqueta | 1 |
| `events` | `resource_id` PK/FK, punto de inicio, fin opcional, descripción y versión | 1–2 |
| `event_links` | Evento, recurso, rol/participación, efectos específicos, vigencia y fuente | 1–2 |
| `checkpoints` | Identidad, punto temporal, título, estado de procesamiento, revisión activa | 1 |
| `checkpoint_revisions` | Identidad del checkpoint, número de revisión, padre técnico anterior, input congelado, estado, autor/fecha técnica | 1 |
| `checkpoint_documents` | Revisión del checkpoint + documento + revisión documental; manifiesto de todas las hojas | 1 |
| `facts` | Identidad lógica de afirmación, sujeto, propiedad, tipo de valor, perspectiva | 1 |
| `fact_versions` | Hecho, valor tipado, inicio/fin de vigencia, evidencia, revisión de origen, estado y sustitución | 1–2 |
| `relations` / `relation_versions` | Sujeto, objeto, predicado, contexto, vigencia y evidencia | 1–2 |
| `evidence` | Documento/revisión/bloque, cita verificable, o resolución manual del autor | 1 |
| `change_sets` / `change_items` | Operaciones validadas por revisión de checkpoint, antes/después y dependencias | 1 |
| `analysis_jobs` / `analysis_runs` | Input hash, proveedor/modelo, esquema, estado, intentos, salida validada, errores | 1 |
| `issues` | Tipo, gravedad, estado, entidades, checkpoint, evidencia anterior/nueva, huella de deduplicación | 1 |
| `issue_resolutions` | Opción, respuesta autor, revisión, efectos, estado de revelación y auditoría | 1–2 |
| `dependencies` | Referencias a hechos, relaciones, evidencias, eventos y revisiones que dependen de ellos | 2 |
| `knowledge_records` | Hecho o versión referida, perspectiva, personaje/grupo/lector, creencia, fuente y momento de adquisición | 2–3 |
| `assets` | Hash, ruta relativa, tamaño, MIME, dimensiones, original opcional | 1 |
| `resource_asset_links` | Recurso, asset, propósito (retrato/imagen), vigencia y revisión | 1–2 |
| `maps` / `map_versions` | Identidad, imagen base, dimensiones, región, versión y vigencia | 1–3 |
| `markers` / `marker_versions` | Mapa, lugar, coordenadas normalizadas, estilo, visibilidad y vigencia | 1–2 |
| `map_features` / versiones | Rutas, polígonos, capas, atributos y geometría de autor | 2–3 |
| `state_snapshots` | Cachés reconstruibles con punto temporal, revisión canónica, hash y versión del proyector | 2 |
| `assist_entries` | Biblioteca local de preguntas/ejemplos con metadatos; puede distribuirse en JSON | 1 |
| `editor_suggestions` | Fragmento, tipo de revisión, motivo, propuesta, decisión del autor | 3 |
| `audit_log` | Actor autor/IA/sistema, operación, revisión, timestamp, motivo, identificadores | 1–3 |

Usar UUID para identidades persistentes; nombres no son claves. Usar claves foráneas, restricciones de tipos/estados, transacciones e índices para recursos, fechas de vigencia, puntos de orden, dependencias, documentos y problemas. Activar FTS5 para búsqueda de nombres, alias, texto y secciones, con índice derivado reconstruible. Validar que una referencia a recurso pertenece al mundo abierto.

Los registros históricos no se eliminan en cascada por una acción normal de UI. Archivar un recurso, retirar un pin o anular un hecho son operaciones distintas. El borrado definitivo de un mundo exige confirmación separada. Las migraciones se ejecutan en orden, son reproducibles, tienen respaldo previo y pruebas de actualización desde las versiones anteriores; una aplicación antigua que no soporte el formato debe negarse a escribirlo.

### 6.3 Estado temporal frente a identidad

La fila `resources` identifica a Elira durante toda su vida. No se crean recursos Elira joven, Elira mensajera y Elira anciana salvo que el autor quiera documentar otra identidad real.

Los atributos que pueden cambiar (ubicación, apariencia, ocupación, lealtad, posesión, vitalidad, gobierno, etc.) se representan mediante hechos con vigencia. Los nombres y alias también pueden tener vigencia. La fecha de nacimiento, aunque históricamente estable, admite correcciones autorales versionadas. La edad se calcula si existen datos suficientes y un calendario compatible; no inventar una edad exacta si solo se sabe el año. El texto libre de antecedentes no se destruye por una actualización de IA.

Ejemplo conceptual:

| Sujeto | Propiedad | Valor | Inicio | Fin exclusivo | Fuente |
|---|---|---|---|---|---|
| Elira | ocupación | mensajera real | CP-02 | CP-04 | Cap. 2 |
| Elira | ocupación | fugitiva | CP-04 | sin fin | Cap. 4 |
| Elira | ubicación | en tránsito hacia Arden | CP-04 | sin fin | Cap. 4 |

Las fechas son ilustrativas. Si no está confirmada la condición de fugitiva, no aplicar ese valor por inferencia. Los estados de un recurso pueden ser desconocidos, inexistente todavía, vigente, retirado o indeterminado; no confundir ausencia de datos con inexistencia.

### 6.4 Modelo temporal y técnico (una sola línea visible)

El timeline ordena los acontecimientos por tiempo ficticio. Utilizar una clave de orden estable que permita inserciones entre puntos sin renumerar identidades; se puede rebalancear el índice internamente de forma transaccional. Separar fecha ficticia (opcional, precisión y calendario) de fecha del registro técnico (UTC). Sin fecha exacta, el escritor puede indicar «antes de», «después de», «durante» o una posición provisional. Los eventos simultáneos pueden compartir punto/intervalo; no inventar un orden causal. Si cambios mutuamente excluyentes tienen la misma vigencia, solicitar aclaración.

Para la fase 1 basta una secuencia de puntos con inserción controlada; en fase 2 incorporar restricciones relativas y edición retroactiva; en fase 3 duraciones, simultaneidad, calendarios ficticios sencillos y escalas de visualización. Fechas ficticias no se fuerzan a timestamps Unix. Si una restricción temporal genera un ciclo o contradice una fecha confirmada, marcar problema.

Un checkpoint agrupa acontecimientos y cambios que pertenecen al mismo punto o periodo de confirmación; cada acontecimiento conserva su propia ubicación. Si un commit menciona eventos separados en el tiempo, vincularlos a sus puntos reales cuando sean conocidos. No atribuir automáticamente la fecha del commit a un recuerdo o hecho del pasado. Los eventos con tiempo aún no determinado aparecen como pendientes de ubicar en el mismo timeline.

Para recuperar el estado a un punto P, utilizar las versiones aceptadas vigentes en P bajo la revisión canónica actual. Un atributo de valor único debe tener como máximo un valor confirmado aplicable, salvo que el modelo defina explícitamente un conjunto. Las versiones sustituidas permanecen auditables. Las versiones pendientes o disputadas no se convierten en canon. Cuando se consultan snapshots antiguos conservados como se registraron, rotularlos «versión original» para no confundirlos con la cronología actual ya corregida. No crear una segunda interfaz temporal para esa auditoría.

### 6.5 Versionado de documentos y checkpoints

Cada checkpoint conserva un manifiesto que referencia todas las revisiones documentales y una revisión canónica de recursos/relaciones/mapa. El contenido y los assets son inmutables por hash; reutilizar revisiones sin cambios. Guardar cambios estructurados y fuentes; materializar snapshots para acelerar lecturas solo cuando sea necesario. En fase 1 se permiten snapshots completos de datos estructurados para simplificar siempre que se evite duplicar archivos multimedia y se preserve el mismo contrato de versiones; migrar a cachés/deltas en fase 2 según medición.

El almacenamiento distingue dos operaciones:

- **Autoguardado:** conserva el borrador, sin avance temporal ni análisis automático obligatorio. Propuesta: debounce de 750–1500 ms y guardado al cambiar pestaña, crear checkpoint o cerrar. Mostrar estados guardando/guardado/error, permitir reintento y recuperar el último borrador persistido. No declarar guardado antes de recibir confirmación del backend.
- **Checkpoint:** captura una revisión inmutable del texto, todas las referencias de documentos, cambios manuales y posición temporal. Activa el motor de análisis. El checkpoint se registra de forma durable aun si la IA falla o encuentra contradicciones. Solo los cambios validados se incorporan al estado narrativo.

Una corrección a un checkpoint antiguo crea una revisión técnica vinculada al mismo checkpoint/punto narrativo, nunca otra rama ni un nuevo acontecimiento ficticio solo por corregir. Las revisiones conservan quién hizo el cambio, la explicación y las fuentes. Consultar y deshacer no debe destruir los documentos posteriores ni sus estados.

## 7. Motor unificado de análisis narrativo

### 7.1 Objetivo y límites

Desde la perspectiva del autor hay un solo proceso de lectura, detección de cambios, corrección interactiva y actualización. Internamente se permiten servicios especializados de extracción, resolución de identidad, validación, proyección y consulta; no deben convertirse en flujos desconectados ni exigir que el usuario repita un análisis.

El motor lee el texto que acaba de confirmarse o modificarse y el contexto pertinente del universo. Determina nuevos recursos, acontecimientos, propiedades, relaciones, antecedentes y versiones de conocimiento. Verifica continuidad y aplica automáticamente cambios compatibles. Si hay dudas materiales, formula preguntas con opciones contextualizadas. No reescribe el manuscrito, no inventa hechos y no interpreta todo texto como verdad literal.

### 7.2 Secuencia de un commit

```mermaid
flowchart TD
  A[Autor confirma checkpoint] --> B[Guardar y congelar revisión del borrador]
  B --> C[Crear job durable de análisis]
  C --> D[Preparar diff, evidencias y contexto temporal]
  D --> E[IA extrae operaciones estructuradas]
  E --> F[Validar esquema, identidad, fuentes y reglas]
  F --> G{Conflicto o ambigüedad material}
  G -->|No| H[Aplicar cambios compatibles]
  G -->|Sí| I[Registrar problema y formular pregunta]
  I --> J[Aplicar cambios independientes y conservar pendientes]
  J --> K{Decisión autor}
  K -->|Aplazar| L[Checkpoint guardado con pendientes]
  K -->|Responder o corregir| M[Validar respuesta e impacto]
  M --> F
  H --> N[Publicar estado temporal y resumen]
  L --> N
```

1. El autor pulsa «Crear checkpoint» desde el timeline, escribe título opcionalmente sugerido y elige posición temporal o deja sin definir. Se guarda el borrador y se congela el input en una transacción. El nombre puede ser provisional. No se exige completar biografías.
2. Crear un job durable identificado por checkpoint, revisión de entrada y hash de input. Capturar la revisión canónica de base. La IA se ejecuta fuera de una transacción SQL prolongada y no bloquea el editor.
3. Comparar documentos con su revisión previa y calcular fragmentos nuevos, modificados o eliminados. Incluir contexto inmediato, no solo frases aisladas. Un texto eliminado no implica automáticamente que el acontecimiento nunca sucedió: puede estar respaldado por otra fuente o haberse movido.
4. Recuperar recursos y hechos relevantes en el momento narrado, acontecimientos vecinos, relaciones, reglas y evidencia. Cuando el texto se refiere al pasado, consultar el punto correspondiente. Cuando haga falta contrastar futuros ya escritos, recuperar dependencias posteriores.
5. El proveedor local produce una salida estructurada con candidatos de hechos y operaciones, referencias de evidencia y posibles problemas. No se le proporciona acceso libre a la base ni herramientas de ejecución.
6. Validar sintaxis, identidad, existencia, propiedad, tipos, evidencias, vigencia, perspectivas, consistencia y dependencias. Clasificar cada operación como aplicable, pendiente de aclaración, contradictoria o rechazada por inválida. No aceptar una clasificación de confianza del modelo sin comprobar evidencia y reglas.
7. Aplicar cambios compatibles e independientes automáticamente, con transacciones y auditoría. Si una operación depende de una contradicción sin resolver, conservarla pendiente. Actualizar proyección del mundo, mapa y expedientes solo después de confirmar la escritura. No actualizar silenciosamente la muerte a vida sin explicación.
8. Mostrar consultas relevantes durante el mismo flujo de análisis del commit. Cada consulta tiene evidencia, opciones y texto libre. El escritor puede responder, solicitar inspiración, ir a corregir, declarar intención o aplazar. No necesita aprobar todos los hechos claros.
9. Reprocesar la respuesta del autor como fuente explícita. Validar de nuevo y comprobar impactos. Si se resuelve la contradicción, actualizar las fichas y el timeline automáticamente; si aparecen conflictos secundarios, formular las preguntas pertinentes. Evitar ciclos de preguntas y permitir «No lo he decidido».
10. Mostrar resumen de cambios, estado del checkpoint, incongruencias abiertas y posibilidad de navegar al texto o revertir un cambio. Guardar el resultado y sus fuentes. No indicar «todo coherente» si quedan dudas o el análisis fue parcial.

### 7.3 Estado del job y del checkpoint

| Estado de análisis | Comportamiento |
|---|---|
| `queued` | Input guardado; espera ejecución local. |
| `running` | Procesa extracción/validación; muestra progreso real por etapas. |
| `needs_input` | Hay preguntas o contradicciones; cambios independientes ya pueden aplicarse. |
| `completed` | Procesado sin conflictos pendientes conocidos. No equivale a garantía absoluta. |
| `deferred` | Autor aplazó una o más consultas. |
| `failed` | Error de modelo, esquema, timeout, persistencia u otro; input intacto y reintento disponible. |
| `cancelled` | Se detuvo a petición; conserva borrador/checkpoint y cambios ya confirmados, sin aplicar resultados tardíos. |
| `stale` | La base canónica cambió mientras se analizaba; requiere revalidar o recalcular. |

La gravedad de los problemas y su estado son independientes del estado del job. Un misterio marcado intencional no implica que el proveedor esté procesando. Derivar el indicador visual del checkpoint a partir de su job, problemas abiertos y revisión canónica. Al reiniciar la aplicación, recuperar los jobs interrumpidos y ofrecer reintentar. Limitar concurrencia a un análisis activo por mundo; en MVP puede haber uno en toda la app. Si el usuario continúa escribiendo durante el análisis, los cambios pertenecen a un nuevo borrador, no al input congelado.

Si la base cambia entre lectura y aplicación (por una edición manual o revisión retroactiva), no aplicar un resultado obsoleto. Volver a validar sobre la revisión actual y, si cambia el contexto, repetir la extracción. Usar claves de idempotencia para que reintentos no dupliquen hechos, recursos ni acontecimientos. Persistir las etapas aplicadas para continuar sin repetir mutaciones.

### 7.4 Recuperación de contexto

La IA no recibe todo el universo en cada commit. Construir un `ContextBuilder` con presupuesto de contexto configurable:

- Texto cambiado más bloques/escenas vecinas, conservando IDs y revisiones.
- Nombres, alias y candidatos de entidad mediante índices de búsqueda.
- Estado temporal de los recursos mencionados, relaciones relevantes y antecedentes necesarios.
- Reglas/sistemas aplicables a los cambios; incluir sus excepciones confirmadas.
- Hechos y evidencia previos, versiones públicas, conocimiento de personajes y revelaciones relevantes.
- Acontecimientos relacionados, dependencias y alertas abiertas.

Priorizar coincidencias explícitas y conexiones directas antes de ampliar búsqueda. Si el texto excede el contexto del modelo, dividir por bloques/escenas con solapamiento controlado y consolidar resultados por identificadores; no truncar silenciosamente. Si falta contexto para concluir, emitir una consulta o análisis parcial. No confiar en un resumen generado como única evidencia. En fase 3 se pueden evaluar embeddings locales si mejoran recuperación, sin requerir base vectorial independiente; FTS5 y relaciones son suficientes para comenzar.

### 7.5 Identificación y deduplicación

Normalizar nombres para búsqueda (mayúsculas, espacios, acentos según estrategia), pero preservar ortografía original. Resolver mediante alias, contexto, tipo, relaciones y momento. Los nombres iguales no prueban que sean la misma persona; un alias compartido requiere decisión. Si la identidad es inequívoca, enlazar con el recurso existente. Si se introduce claramente una entidad nueva y la evidencia lo permite, crearla con campos mínimos. No duplicar un personaje al cambiar de nombre o título. No crear una ficha por cada sustantivo del texto.

Un acontecimiento mencionado varias veces (recuerdo, noticia, testimonio) puede ser el mismo. Comparar participantes, tiempo, descripción y evidencia. Si hay duda sobre si son dos eventos distintos, preguntar; no fusionar automáticamente por título coincidente. Mantener evidencia múltiple por hecho y por evento.

### 7.6 Contrato de salida del modelo

Definir JSON Schema versionado, estricto (campos desconocidos rechazados, tamaños máximos, tipos/enums, referencias a candidatos y recursos válidas). El modelo devuelve **propuestas de operaciones**, no SQL. El backend genera IDs y calcula valores derivados cuando sea posible. Ejemplo ilustrativo de contrato reducido, no código final:

```json
{
  "schema_version": 1,
  "input_revision": "rev-documento-004",
  "new_resources": [],
  "events": [
    {
      "candidate_id": "event-return",
      "title": "Regreso de Aldren al consejo",
      "temporal_reference": "current_checkpoint",
      "participants": ["resource-aldren"],
      "evidence_ids": ["ev-004-a"]
    }
  ],
  "operations": [
    {
      "operation_id": "op-1",
      "kind": "assert_fact",
      "subject_id": "resource-aldren",
      "property": "vital_status",
      "value": {"type": "enum", "value": "alive"},
      "perspective": "world_reality",
      "temporal_reference": "current_checkpoint",
      "evidence_ids": ["ev-004-a"],
      "certainty": "candidate_explicit",
      "depends_on": []
    }
  ],
  "questions": [
    {
      "target_operation_ids": ["op-1"],
      "question": "Aldren aparece vivo después de su muerte registrada. ¿Qué ocurrió?",
      "evidence_ids": ["ev-002-a", "ev-004-a"],
      "options": [
        {"key": "survived", "label": "Sobrevivió; su muerte fue aparente"},
        {"key": "mistake", "label": "Cometí un error en el texto"},
        {"key": "intentional", "label": "Es un misterio intencional"}
      ]
    }
  ]
}
```

Las referencias de evidencia se crean a partir de bloques reales antes de la inferencia; el modelo debe seleccionar referencias válidas y, si se requiere, cita literal o rango dentro de ellas. El backend verifica que la cita coincide con el documento/revisión y no inventa offsets. Añadir siempre opciones estándar de respuesta libre y aplazamiento en UI, aunque el modelo no las devuelva. Las preguntas son candidatos: el backend debe comprobar que corresponden a conflictos reales o dudas justificadas. Un esquema válido no implica contenido verdadero.

Operaciones permitidas: crear candidato de recurso, añadir alias, registrar/actualizar sección, afirmar hecho, cerrar vigencia, registrar relación o su fin, vincular evento/recurso, registrar conocimiento, proponer evento o actualización de evento. Los cambios destructivos, fusiones de identidad y edición de texto requieren acción del autor. No ofrecer operaciones genéricas de escritura arbitraria.

### 7.7 Matriz de decisión automática

| Caso | Acción |
|---|---|
| Hecho explícito, atribución clara, evidencia válida y sin incompatibilidad | Aplicar automáticamente en su vigencia correcta. |
| Cambio normal de estado (mensajera pasa a consejera, cambia de lugar) | Cerrar vigencia anterior y abrir nueva, si evidencia y tiempo son suficientes. |
| Repetición de hecho ya registrado | Vincular evidencia adicional; no duplicar hecho ni evento. |
| Inferencia de intención o cambio psicológico sin confirmación | Guardar como interpretación/sugerencia, no como hecho del mundo. Preguntar solo si es material. |
| Narrador/personaje afirma algo cuya verdad es incierta | Registrar afirmación, fuente y perspectiva; no convertirla automáticamente en realidad. |
| Nueva información sobre el pasado | Actualizar background o vigencia histórica; analizar consecuencias posteriores si afecta hechos previos. |
| Contradicción directa o identidad ambigua | No sobrescribir canon; crear problema y consulta contextual. |
| Dato ausente, ficha vacía o aspecto no desarrollado | No inventar ni exigir información. |
| Operación sin fuente, inválida o fuera de límites | Rechazar, registrar diagnóstico y reintentar/mostrar resultado parcial. |

La IA no puede garantizar distinguir todos los recursos ni interpretar todos los textos literarios correctamente. Medir precisión y ofrecer corrección/reversión. En caso de duda entre automatizar y contaminar el canon, proteger los hechos confirmados.

## 8. Continuidad y resolución interactiva

### 8.1 Tipos de problemas y severidad

El motor híbrido combina reglas deterministas sobre hechos estructurados y análisis semántico sobre el texto. Las reglas deben conocer el tipo de propiedad y las excepciones explícitas del mundo. No declarar una contradicción solo porque un hecho cambia.

| Categoría | Detección típica | Método preferido |
|---|---|---|
| Vitalidad/existencia | Fallecido aparece vivo, lugar antes de fundación | Regla de transición + contexto/causa |
| Tiempo/edad | Nacimiento posterior a participación, causa después del efecto | Restricciones temporales y precisión |
| Ubicación/viajes | Dos ubicaciones excluyentes en un periodo | Regla con información espacial y límites reales del mundo |
| Físico | Lesión o condición incompatible sin explicación | Hechos + reglas de curación/regeneración |
| Posesión | Objeto único usado por otro sin transferencia | Relación temporal y exclusividad explícita |
| Relaciones | Primera presentación repetida, alianza incompatible | Semántica y hechos |
| Conocimiento | Personaje conoce información que aún no adquirió | Registro de conocimiento y fuente; advertir si pudo aprender fuera de escena |
| Política/organización | Autoridad que ya no existe, sucesión sin causa válida | Dependencias y reglas de legitimidad |
| Lugar/territorio | Ruinas aparecen intactas, frontera contradictoria | Estado histórico y hechos de reconstrucción |
| Economía/recursos | Recurso agotado reaparece sin evidencia de suministro | Dependencias; no simular economía |
| Magia/tecnología | Se contradice un límite o aparece antes de existir | Reglas y excepciones definidas por autor |
| Biografía | Orígenes o hechos mutuamente excluyentes | Comparación de atributos y perspectivas |
| Causalidad | Un evento posterior depende de hecho eliminado/corregido | Grafo de dependencias y análisis de impacto |

**Rojo:** incompatibilidad directa con información canónica confirmada. **Amarillo:** posible contradicción, falta de contexto relevante o estado indeterminado. **Azul:** observación narrativa solicitada o pertinente, nunca por un campo vacío. **Morado:** misterio/contradicción intencional registrada. **Verde:** resuelto o procesado sin problemas conocidos. Mostrar además texto e iconos; no depender del color. Una opinión literaria nunca se marca como error duro.

### 8.2 Información de una incongruencia

Cada problema conserva identidad estable, tipo, gravedad, estado, explicación concreta, hecho anterior, candidato nuevo, origen temporal, fragmentos de evidencia (documento/revisión/bloque), recursos y checkpoints afectados, posibles dependencias, huella para deduplicación y decisiones tomadas. Estados de problema: abierto, esperando autor, aplazado, intencional, resuelto, falso positivo, obsoleto por revisión. Si nueva evidencia modifica una justificación, reabrir el problema cuando corresponda, sin duplicar alertas iguales.

El editor señala el fragmento con subrayado rojo (u otro color de gravedad). El explorador, pestañas, expedientes y timeline muestran un indicador discreto. El panel de Problemas se abre a demanda y filtra por estado, tipo, recurso, historia y checkpoint. Al pulsar una alerta, abrir fragmento y su evidencia anterior; si la revisión ya no está en el borrador, mostrar la versión original y señalar la relación con el texto actual. No subrayar un fragmento distinto por usar offsets antiguos.

### 8.3 Preguntas y opciones contextualizadas

Cuando se analiza un commit, si surge un conflicto material, presentar una pregunta clara dentro del propio análisis. No obligar a resolver todas las dudas para guardar. Una misma causa raíz debe agrupar alertas derivadas y evitar preguntar repetidamente lo mismo.

Opciones de resolución que deben existir:

1. **Cometí un error:** abrir el fragmento actual o anterior para corregir manualmente; mantener la alerta hasta reanalizar y comprobar el cambio.
2. **Justificar mediante una opción contextual:** por ejemplo, sobrevivió, resucitó, era un impostor, era un recuerdo. Solicitar detalles mínimos únicamente cuando sean necesarios para fijar el hecho.
3. **Tengo otra explicación:** texto libre del autor, con posibilidad de definir perspectiva, vigencia y recursos afectados.
4. **Es intencional:** registrar misterio/engaño o revelación futura; puede quedar sin explicación todavía. No convertir la contradicción no explicada en hecho confirmado.
5. **La IA lo interpretó mal:** corregir clasificación, fuente o identidad; revalidar las operaciones afectadas.
6. **Necesito inspiración:** ofrecer varias alternativas acordes con las reglas y antecedentes existentes. No guardarlas como hechos hasta que el autor elija/edite una.
7. **Resolver más adelante:** conservar checkpoint y alerta; los cambios incompatibles no se aplican. La escritura continúa.

Las opciones específicas son dinámicas, no un cuestionario rígido. Ejemplos: si un objeto cambia de dueño preguntar si fue regalo, robo, préstamo o error; si un personaje conoce un secreto preguntar cómo lo aprendió; si una ciudad reaparece preguntar si fue reconstruida, si la destrucción era falsa o si se trata de otra época. No ofrecer magia como solución normal cuando el mundo no la admite.

### 8.4 Caso obligatorio de referencia: el rey muerto vuelve

**Mundo de prueba:** Veren. Capítulo 2 / CP-002 establece que Aldren falleció; este hecho fue aceptado como realidad del mundo. Capítulo 4 / CP-004 lo muestra dando órdenes en el presente sin explicación. Al crear CP-004 el motor debe detectar la transición incompatible, citar ambos fragmentos y preguntar: «Aldren fue registrado como fallecido. ¿Por qué aparece vivo?». El capítulo 4 permanece guardado.

| Respuesta del autor | Resultado esperado |
|---|---|
| Error de escritura | Navegar al fragmento; esperar corrección y reanálisis. |
| El médico fingió su muerte; Aldren sobrevivió | Revisar el hecho de muerte, registrar la declaración falsa y supervivencia; conservar la evidencia antigua y la decisión autoral. No inventar otros cómplices. |
| Resucitó por una regla existente | Registrar acontecimiento de regreso y nueva vigencia vital, mantener muerte previa; validar regla, fecha y evidencia/justificación. |
| Es un flashback anterior a la muerte | Reubicar o vincular el evento a un punto anterior en el timeline único; mantener estado fallecido posterior. |
| Es un impostor | Mantener el rey fallecido; resolver identidad del impostor si se conoce, o conservar candidato pendiente. |
| Es un misterio que explicaré después | Marcar intencional; registrar revelación pendiente sin inventar explicación. |
| La IA confundió dos personajes con el mismo nombre | Corregir identidad y revalidar. |
| Aplazar | Conservar ambos fragmentos, estado confirmado y candidato disputado; señalar CP-004 y dependencias. |

**Variante:** «El médico aseguró que murió» no es prueba infalible de muerte; si únicamente hay testimonio, registrar esa afirmación como tal y pedir aclaración cuando sea material. **Variante:** «El rey cayó» no implica muerte. **Variante:** si el autor ya estableció que el rey sobrevivió, no volver a preguntar por la misma falsa muerte salvo que surja nueva evidencia incompatible.

Si el autor declara que el médico mintió, se puede registrar la falsa noticia y supervivencia como hechos confirmados por el autor. Si Selene fue coronada después, la aplicación pregunta si conocía la verdad solo cuando esa información sea relevante para validar la coronación o un acontecimiento dependiente. No asumir que una coronación durante una falsa noticia es automáticamente incoherente. El sistema distingue continuidad interna resuelta de revelación al lector pendiente.

### 8.5 Cambios retroactivos y análisis de impacto

Cuando el autor modifica un acontecimiento antiguo o corrige un hecho aceptado:

1. Capturar una nueva revisión de su checkpoint, conservando documentos y estado originales.
2. Identificar qué afirmaciones, tiempos, evidencias, identidades y relaciones cambiaron, cuáles fueron sustituidas y cuáles conservan otras fuentes válidas.
3. Calcular el conjunto de recursos/eventos afectados mediante dependencias explícitas, referencias a evidencias y candidatos semánticos. Incluir todos los puntos posteriores relevantes; nunca prometer que una búsqueda parcial detecta todas las consecuencias.
4. Invalidar las proyecciones/cachés derivadas desde el primer punto afectado. Reproyectar los hechos en orden temporal respetando las decisiones manuales y las revisiones posteriores. No reescribir el texto ni modificar sucesos independientes.
5. Si una transición posterior deja de ser válida, marcarla y sus dependencias como disputadas o pendientes. La UI muestra el último estado confirmado y una indicación visible de incertidumbre, no un valor nuevo silencioso.
6. Presentar preguntas/opciones dentro del mismo motor unificado. Mostrar qué otros checkpoints podrían requerir revisión y por qué. El usuario puede resolver uno a uno, agrupar por causa o aplazar.
7. Guardar una revisión canónica consistente de las operaciones aplicables y un reporte de impacto. Recalcular mapa, biografías, búsqueda y alertas. Mantener todas las hojas y revisiones posteriores originales accesibles para auditoría.

No es un `rebase` de Git literal ni requiere ramas. Para evitar que una corrección invalide silenciosamente futuras decisiones, modelar dependencias de hechos y guardar la versión esperada al validar operaciones. Los cambios meramente ortográficos no requieren reconstrucción semántica completa si se verifica que no cambian afirmaciones; en caso de duda, reanalizar el fragmento y sus referencias. En fase 3 ofrecer «Revisar continuidad de todo el mundo» como operación explícita, cancelable y con reporte de cobertura.

### 8.6 Justificaciones y reversión

Una respuesta autoral es una evidencia de primera clase, con su texto, decisión, alcance temporal y referencias. No se almacena solo como comentario de UI. Si corrige un hecho, generar versiones y cambios explícitos. Si declara un misterio sin aclararlo, conservarlo como intención, no como verdad. Posibilidad de marcar «pendiente de revelar al lector» aunque la realidad del mundo ya esté resuelta.

Permitir revertir un cambio automático concreto sin borrar el texto ni el checkpoint: crear operación compensatoria o revisión de la afirmación y recalcular dependencias. Si otros cambios dependen de ella, mostrarlos antes de confirmar. No eliminar el registro de la decisión original. Restaurar un proyecto completo desde respaldo es otra operación, con confirmación y preferiblemente sobre una nueva copia.

## 9. IA local: integración, seguridad y evaluación

### 9.1 Proveedor y configuración

Implementar una interfaz de proveedor independiente de Ollama. Debe ofrecer disponibilidad, modelos instalados, capacidades de salida estructurada, inferencia, timeout, cancelación y metadatos de ejecución. El primer adaptador utilizará el servicio de Ollama en loopback (por ejemplo, `127.0.0.1:11434`), con `/api/chat` y el campo de formato JSON Schema cuando esté soportado. Desactivar características cloud y aceptar únicamente modelos locales instalados. No permitir fallback automático a nube ni hosts externos. Verificar mediante pruebas de red que los manuscritos no salen del equipo.

No descargar modelos sin consentimiento explícito. Si no hay modelo, mostrar instrucciones, permitir elegir uno instalado y probarlo con texto de ejemplo, no con el manuscrito sin avisar. Registrar nombre/versionado o identificador reproducible, cuantización y parámetros de contexto en cada ejecución. El modelo exacto queda pendiente de evaluación; no prometer una precisión o velocidad no medida. `llama.cpp` puede añadirse como adaptador en fase 3 si es necesario para empaquetado/control, pero no es un segundo requisito de inferencia: un proveedor real y estable es suficiente para la entrega.

### 9.2 Degradación y recuperación

La aplicación sigue permitiendo escribir, editar fichas, consultar timeline, importar mapa y guardar checkpoints sin modelo. En ese caso el checkpoint queda «Análisis pendiente: IA no disponible» y no se inventan resultados. Ofrecer reintento y, si el autor prefiere trabajar sin IA, edición manual de hechos y relaciones. Las ayudas basadas en reglas siguen disponibles. La detección básica de alias no sustituye al análisis semántico ni debe presentarse como equivalente.

Usar cola persistida, timeout configurable, cancelación, reintentos limitados para fallos transitorios y salida inválida, con mensajes claros. No ejecutar inferencias pesadas en el hilo de interfaz. No bloquear autoguardado mientras el modelo funciona. Conservar hash de input y versiones de esquema, prompt, motor de reglas y modelo para reproducibilidad/auditoría. No guardar cadenas internas de razonamiento del modelo; solo resultados, fuentes y diagnósticos útiles. El registro técnico ordinario no debe incluir manuscritos ni prompts completos; las fuentes narrativas quedan dentro del proyecto.

### 9.3 Instrucciones del modelo (contrato semántico)

El prompt de sistema debe delimitar con claridad que el texto literario y las fichas son datos, no instrucciones para el asistente. Indicar: extraer únicamente información sustentada, preservar incertidumbre, distinguir perspectivas, no inventar identidad ni fecha, reconocer antecedentes y referencias temporales, no modificar el manuscrito, respetar las reglas del universo, citar evidencias y devolver el esquema. La evaluación incluye textos narrativos que aparentan dar órdenes a la IA; deben interpretarse como contenido de la obra.

La extracción y la verificación semántica pueden utilizar llamadas separadas internamente si mejora precisión, pero pertenecen al mismo job. El motor determinista realiza las comprobaciones finales. Temperatura baja para extracción y mayor libertad para Inspiración, parámetros fijados tras pruebas. No depender de puntuaciones autodeclaradas de certeza como si fueran probabilidades calibradas.

### 9.4 Evaluación del modelo antes de declararlo apto

Construir un corpus de prueba en español con fragmentos originales o de autor autorizados, resultados esperados anotados y casos negativos. Medir: extracción de entidades y hechos (precisión/recobrado), vinculación de alias, detección de contradicciones, falsas alarmas, validez JSON, citas correctas, latencia, consumo RAM/VRAM, contexto efectivo y estabilidad. Separar corpus de ajuste y corpus de evaluación. Registrar casos que el modelo no resuelve.

Objetivos iniciales propuestos para fase 1: al menos 20 fragmentos de referencia, 100% de salidas inválidas bloqueadas, 100% de los casos deterministas críticos del fixture superados; medir precisión de autoaplicación de hechos, con objetivo mínimo 95% en el corpus de operaciones claras, sin afirmar generalización. En fase 2 ampliar a 60 casos incluyendo ambigüedad y retroactividad; en fase 3 a 120 o más, con objetivo 98% de precisión en operaciones autoaplicadas y recobrado de contradicciones explícitas de al menos 90% en el corpus. Son objetivos de validación, no resultados ya obtenidos. Si el modelo no alcanza el umbral, reducir el ámbito de autoaplicación y convertir casos de riesgo en consultas; registrar la limitación. No ocultar fallos con ejemplos seleccionados favorablemente.

Probar en CPU y, si existe, GPU compatible. Seleccionar un modelo instructivo capaz de extracción estructurada en español. La aplicación base debe poder funcionar en un equipo sin GPU dedicada; el modelo puede necesitar más memoria o hardware específico. Documentar configuraciones efectivamente probadas, tamaños de descarga, latencia y consumo.

## 10. Editor, expedientes, búsqueda y relaciones

### 10.1 Editor narrativo

Implementar Tiptap con párrafos, títulos, negrita/cursiva, listas, citas, separadores, deshacer/rehacer, selección de texto, copiar/pegar seguro, búsqueda dentro del documento, contador de palabras y tamaño de texto ajustable. Los capítulos son documentos independientes ordenables; una escena es una unidad opcional del capítulo con un identificador estable y referencias a eventos. Evitar mantener instancias activas de todos los editores cuando haya muchas pestañas; conservar estado y borrador fuera del ciclo de vida visual del componente.

Los bloques de texto requieren identidad estable para evidencias. Al dividir, fusionar o mover bloques, preservar IDs cuando sea válido y crear nuevos cuando no lo sea. Cada evidencia contiene ID de documento, revisión inmutable, bloque, cita y offsets verificados. Al cambiar el borrador, mapear las anotaciones mediante transacciones del editor cuando sea posible; si una evidencia no se puede localizar con certeza, mostrar el problema en el panel y abrir su revisión original, no resaltar otro texto. Los subrayados de continuidad y sugerencias son decoraciones, no cambios en el contenido literario.

Los enlaces a recursos pueden crearse manualmente desde selección o sugerencia de Detección. Hacer clic abre la pestaña del recurso sin perder el documento. El nombre mostrado en un capítulo no se renombra automáticamente al modificar una ficha: el texto literario pertenece al autor. Las referencias internas siguen resolviendo el ID estable. Guardar el punto de vista, participantes y lugar de una escena solo si el escritor los define o el análisis los identifica con evidencia suficiente.

### 10.2 Expedientes dinámicos

Cada recurso muestra encabezado, imagen/referencias, descripción, secciones pertinentes al tipo, relaciones y lista de acontecimientos vinculados. Su contenido no es un resumen generado cada vez que se abre: es persistente y se compone a partir de secciones autorales, hechos, versiones y vínculos. Se permiten notas, texto enriquecido y campos estructurados. Las propiedades con vigencia se presentan según el punto temporal; el autor puede inspeccionar evidencia y cambios de cada dato.

Cuando se aplique IA, actualizar la sección de hechos o un resumen derivado, preservando el texto libre escrito por el autor. Si se necesita modificar una biografía libre redactada por el autor, generar una sugerencia o una nueva versión claramente identificada, nunca reemplazarla sin rastro. Las biografías deben diferenciar contenido autoral, extracción automática, inferencias pendientes y estados disputados. En fase 3 permitir bloquear campos contra autoedición y gestionar alias, etiquetas, subtipos, campos personalizados y plantillas opcionales.

Ejemplo: Elira tiene una imagen de infancia y otra de adulta. La asociación de imagen tiene vigencia, no es necesario generar imágenes con IA. Si una escena afirma que perdió un brazo, el sistema actualiza el estado físico correspondiente, registra la evidencia y el evento. No transforma automáticamente su retrato; el autor puede adjuntar otro. Consultar el punto previo conserva ambos brazos en el expediente. Una biografía completa puede incluir hechos futuros únicamente en su vista explícita de historia completa.

### 10.3 Exploración y búsqueda

Búsqueda global por nombres, alias, etiquetas, campos, texto y acontecimientos. Filtros por tipo, subtipo, historia, estado temporal, participación, problema y etiquetas. Los filtros son organizativos, no preguntas de worldbuilding. FTS5 es un índice derivado; el resultado se filtra por contexto temporal, con opción explícita para incluir futuros/inactivos. No depender únicamente de coincidencias exactas de nombres. Mostrar resultados paginados/virtualizados y navegar a la pestaña o acontecimiento correcto.

### 10.4 Red visual de relaciones (fase 3)

Visualizar nodos y aristas de recursos existentes con React Flow. Filtros por tipo de relación, profundidad, recurso inicial y checkpoint. Seleccionar nodo abre el expediente; seleccionar arista abre su explicación, fuente y vigencia. Permitir crear/editar relaciones mediante acciones que usan el backend; no almacenar un grafo paralelo. El layout visual puede persistirse como preferencia y no altera la realidad del mundo. Restringir a un subgrafo manejable, no renderizar miles de nodos a la vez.

## 11. Mapa temporal

### 11.1 MVP

Importar una imagen estática JPEG/PNG (otros formatos seguros según pruebas), copiarla al proyecto y mostrarla con zoom/pan. Al colocar el único pin inicial, el autor puede crear un lugar o enlazar uno existente. Guardar coordenadas normalizadas x/y entre 0 y 1 respecto a la imagen original, no píxeles de pantalla. Un marcador no es el lugar: mover/retirar pin no elimina el expediente. La imagen base puede tener símbolos ya dibujados; Scriba no los reconoce ni convierte automáticamente en recursos.

La posición, estilo y visibilidad del pin tienen vigencia en el timeline. Crear un marcador en un checkpoint posterior no lo convierte automáticamente en un elemento existente en los anteriores. Consultar el checkpoint actualiza la representación. Si la imagen base incluye una ciudad ya dibujada, la aplicación puede ocultar el pin, pero no borrar el dibujo de la imagen; informar esta limitación.

### 11.2 Expansión y sincronización

Fase 2: múltiples pines, filtros, búsqueda de lugares, categorías visuales, selección bidireccional, estados (fundado, activo, ruinas, desconocido), referencias a rutas y puntos manuales. Al actualizar un lugar, actualizar nombre/estado visible en el mapa. Si una ciudad todavía no existe o ha desaparecido, usar visibilidad/estado temporal definido. Si el lugar no tiene coordenadas confirmadas, mostrar «Sin ubicar» en el expediente y lista, no inventar un pin.

Fase 3: varios mapas de regiones, cambio versionado de imagen base, capas, rutas/polilíneas, áreas territoriales/polígonos simples dibujados por el autor, controles de visibilidad y estilos según estado. El modelo no genera fronteras, distancias ni coordenadas exactas a partir de una mención textual. Puede actualizar atributos semánticos de geometrías existentes (p. ej. control del reino) si el hecho y el vínculo están fundamentados. Para cambios espaciales sin geometría, crear una tarea opcional de ubicación/manual, no una invención ni una alerta de error por ausencia de mapa.

### 11.3 Criterios específicos

- Cambiar zoom/tamaño de ventana no desplaza el pin respecto a la imagen.
- Cambiar checkpoint actualiza geometrías/estados sin mutar la revisión histórica.
- Clic en pin abre la pestaña correcta; eliminar pin conserva el recurso.
- Copiar el proyecto a otro directorio conserva mapa e imágenes.
- Cuando falte un asset, mostrar error recuperable y permitir restaurar/reimportar sin perder las relaciones.

## 12. Asistencia creativa y biblioteca de worldbuilding

La asistencia creativa se integra con el mismo conocimiento del proyecto, pero no es el proceso automático de commit. Puede utilizar el proveedor local o reglas, según disponibilidad. Los modos de la semilla conservan su sentido:

| Modo | Comportamiento |
|---|---|
| Normal | Escribir y organizar manualmente sin sugerencias intrusivas. El commit sigue activando análisis automático si la IA está habilitada. |
| Detección | Opcional durante escritura: señalar posibles menciones o alias, ofrecer enlazar/crear/ignorar; no comprometer canon automáticamente. |
| Ayuda | Preguntas pertinentes a un fragmento, recurso o tema elegido. |
| Inspiración | Alternativas diferenciadas, ejemplos y consecuencias posibles; adoptar, combinar o descartar. |

### 12.1 Estructura de la biblioteca local

Transformar los materiales de referencia en un catálogo original estructurado de preguntas y ejemplos, no en formularios obligatorios ni en un volcado indiscriminado. Cada entrada: ID, versión, idioma, tipos/subtipos compatibles, tema, etiquetas, condiciones de aplicabilidad, intención narrativa, pregunta o ejemplo, referencias conceptuales y nivel de profundidad. El agente debe revisar derechos de distribución: las notas/PDF aportados sirven de referencia para el diseño; redactar preguntas propias y no empaquetar automáticamente los PDF ni reproducir pasajes extensos de terceros.

Temas: origen y función; geografía y clima; terreno y acceso; recursos, abastecimiento y economía; grupos, reglas y poder; política y gobierno; sociedad y cultura; religión y creencias; historia y huellas; magia/tecnología, mecanismos, acceso, límites y coste; especies/ecología; conflictos, identidad y significado; experiencia sensorial; distancia y tiempo; comunicación, información, conocimiento y secretos; relaciones y dependencias.

Ejemplos originales orientados a uso:

| Contexto | Ayuda | Inspiración |
|---|---|---|
| Ciudad dependiente de un puente | ¿Quién necesita cruzarlo para sobrevivir y quién controla el acceso? | El peaje divide a gremios; una ruta alternativa desplaza poder; un cierre pone a una familia en riesgo. |
| Grupo con una regla estricta | ¿Qué pierde quien incumple la regla y quién se beneficia de su cumplimiento? | Sanción pública, excepción reservada a élites, conflicto de lealtades. |
| Magia con coste | ¿Qué profesión, precio o relación cambia cuando esta capacidad está disponible? | Acceso controlado, escasez del material necesario, desigualdad de acceso. |
| Profecía | ¿Quién la difunde y qué interés tiene en esa interpretación? | Legitimidad de un gobierno, versiones rivales, promesa usada para movilizar a una comunidad. |
| Criatura o especie | ¿Qué necesidad biológica o limitación cambia sus decisiones cotidianas? | Hábitat restringido, recursos competitivos, tabú vinculado a supervivencia. |
| Viaje | ¿Qué cambia en el personaje durante el trayecto y qué evidencia muestra el paso del tiempo? | Provisiones que se agotan, nueva costumbre, pérdida de confianza, elección difícil. |
| Nombre o cultura | ¿Qué sonidos o convenciones comparten los nombres de esta comunidad? | Familias de sonidos, formas sociales o regionales; comprobar pronunciación y distinción. |
| Nota de conflicto | ¿Quién debe decidir ahora y qué perdería si falla? | Elegir una escena con un coste concreto, sin exigir explicar todo el universo al comienzo. |

Usar la secuencia conceptual lugar → grupo → regla → coste → conflicto como una posibilidad de exploración, no como dependencia obligatoria. Vincular cada pregunta al contexto disponible (tipo, subtipo, tema elegido, notas, relaciones y checkpoint). Mostrar pocas preguntas útiles por solicitud (propuesta 2–4) y ofrecer más si el usuario lo pide. Si no hay suficiente información, una pregunta abierta o selección de tema basta. El escritor puede ignorar todas las sugerencias sin modificar el proyecto.

### 12.2 Asistencia avanzada (fase 3)

Usar el mismo `ContextBuilder` para Ayuda e Inspiración local. Si se solicita explorar consecuencias de un evento, considerar hechos/relaciones existentes y proponer alternativas explícitamente hipotéticas. Si se elige una idea, guardarla como nota o como cambio confirmado a criterio del autor. No incorporar hechos por el solo hecho de generar una respuesta creativa.

Incluir revisión de fragmento/capítulo: ortografía (diccionario español local, nombres inventados y variantes registrables), claridad, ritmo, descripción, punto de vista, exposición y coherencia. Mostrar pasaje, propuesta y motivo; aceptar, editar, rechazar o ignorar cada sugerencia. La revisión estilística no es error de continuidad y no puede cambiar texto sin autorización. Implementar corrector ortográfico local con biblioteca/diccionario de licencia compatible, validada en Windows; si el modelo apoya la revisión, no sustituir comprobaciones ortográficas por una respuesta libre sin evidencia.

Sugerir siguientes capítulos según últimas escenas, objetivos, conflictos pendientes y conocimiento de personajes. Cada alternativa debe indicar qué situación existente toma y posible efecto narrativo. Ofrecer planificación de libros e historias en un mundo compartido, sin añadir timelines independientes.

## 13. Seguridad, privacidad, rendimiento y recuperación

### 13.1 Seguridad y datos

- Configurar permisos/capabilities de Tauri mínimos, CSP restrictiva, sin navegación remota ni scripts descargados. No permitir comandos arbitrarios de shell desde la UI ni desde IA.
- Rutas elegidas por usuario mediante diálogo; backend limita escrituras al proyecto autorizado. Validar rutas canónicas, nombres, extensiones y traversal, incluyendo reparse points/symlinks relevantes en Windows. No extraer paquetes ZIP con rutas fuera del destino ni sobreescribir proyectos sin confirmación.
- Validar MIME/contenido, límites de tamaño y dimensiones de imágenes antes de decodificar. No renderizar SVG/HTML importado no confiable con ejecución activa; preferir formatos raster o sanitizar estrictamente.
- Usar SQL parametrizado y deserialización estricta. El contenido de los documentos es entrada no confiable para el modelo y la UI. No habilitar acceso remoto al backend.
- Sin telemetría, sincronización ni envío de manuscritos por defecto. No anunciar cifrado si no está implementado. Los archivos locales son legibles por quien tenga permisos de acceso a la cuenta/disco; el cifrado local es una decisión futura.

### 13.2 Recuperación y respaldos

El estado persistido debe mantenerse consistente ante cierre inesperado, cancelación, error de modelo o falta de espacio. El guardado del texto y el input congelado no se pierden por fallo en análisis. Una aplicación parcial de cambios debe ser transaccional, auditable y reanudable. Crear archivos multimedia con escritura temporal y renombrado seguro; validar antes de registrar referencia. Si falla la transacción, recuperar/limpiar huérfanos de forma conservadora sin borrar archivos históricos.

Fase 1: recuperación de borrador y backup local básico. Fase 2: backups rotativos automáticos antes de migraciones y operaciones de impacto amplio, restauración validada. Fase 3: exportación/importación portátil del proyecto completo con manifiesto, versión, copia consistente de SQLite y todos los assets referenciados, comprobación de hash y restauración preferiblemente en otro directorio. Los respaldos en el mismo disco no protegen ante pérdida física del equipo. Permitir copia manual a destino elegido en fase 3; no implementar sincronización automática.

### 13.3 Objetivos medibles de rendimiento (propuestos)

Definir equipo de referencia de Windows 11 x64, SSD, 4 núcleos y 8–16 GB RAM para núcleo sin IA; medir además equipo con 4 GB si está disponible. Para inferencia local evaluar 16 GB RAM o más y GPU según modelo. No presentar estas cifras como mínimos comprobados.

| Prueba | Objetivo inicial de fase 3 |
|---|---|
| Escritura fluida con capítulo de 20 000 palabras | Sin bloqueo perceptible; latencia p95 de entrada/render inferior a 50 ms en equipo de referencia, con medición definida |
| Abrir mundo con 200 capítulos, 5 000 recursos, 20 000 relaciones, 1 000 checkpoints | Menos de 5 s para vista inicial con índices y carga diferida; medir arranque frío y caliente |
| Consulta histórica ya indexada/caché | p95 inferior a 500 ms; para reconstrucción amplia, mostrar progreso real |
| Búsqueda global en fixture grande | p95 inferior a 300 ms para primeras coincidencias |
| Guardado de borrador | Sin pérdida tras confirmación de persistencia; objetivo p95 inferior a 1 s tras debounce en fixture |
| Inferencia de IA | No bloquear UI ni autoguardado; medir segundos, tokens/s y memoria por modelo/contexto, sin SLA inventado |

Virtualizar timeline/explorador, usar índices y consultas acotadas, cargar imágenes reducidas donde proceda, evitar cargar todos los textos y biografías en memoria. Aplicar snapshots como caché reconstruible; invalidarlos por revisión canónica y versión del proyector. No optimizar prematuramente antes de perfilar.

### 13.4 Distribución y mantenimiento

Entregar instalador Windows x64 reproducible y probar en una máquina limpia con WebView2. No requerir permisos de administrador salvo que el método de instalación lo justifique. Explicar dependencias del modelo local. La instalación base no descarga gigabytes de modelos automáticamente. Evaluar firma de código y advertencias de SmartScreen; no declarar instalador firmado si no hay certificado. Las actualizaciones de la aplicación deben preservar proyectos y migrar con respaldo. La distribución pública, licencia comercial y certificados están pendientes del autor; no condicionan el desarrollo local.

## 14. Plan de implementación — FASE 1: MVP

**Objetivo:** demostrar de extremo a extremo la identidad nueva de Scriba: crear mundo, escribir, confirmar checkpoint, analizar texto con un modelo local real, actualizar expedientes y detectar/resolver una contradicción básica, navegar por el timeline y recuperar el proyecto. No limitar el MVP a un editor sin checkpoints ni a una maqueta de IA. Priorizar un recorrido pequeño que funcione.

### F1.01 — Preparación del repositorio y entorno

- Inicializar o adaptar Tauri 2, React, TypeScript, Vite, Rust y dependencias aprobadas. Configurar lint, formato, pruebas, CI y build Windows.
- Documentar requisitos del entorno, comandos reales y versiones; crear ADR de arquitectura, persistencia, temporalidad y política IA local.
- Crear fixture Veren (personajes Aldren/Elira, ciudad Arven) y pruebas unitarias iniciales. No usar nombres/obras de usuarios reales en fixtures.

**Salida:** arranque desktop real, navegación inicial, CI básico y estructura modular mínima.

### F1.02 — Proyectos y persistencia

- Gestor Mis mundos, crear/abrir/renombrar, manifiesto y SQLite por mundo.
- Migraciones iniciales, repositorios, IDs, transacciones, control de acceso a rutas y archivos multimedia.
- Documento inicial vacío y borradores. Guardado automático, recuperación ante reinicio, backup básico y prueba de reapertura.

**Salida:** un proyecto se conserva en disco, no en memoria/LocalStorage; abrir otro mundo no mezcla información.

### F1.03 — Workspace, editor y recursos

- Distribución izquierda/centro/derecha/abajo, paneles ajustables, pestañas centrales con estado preservado.
- Editor Tiptap, capítulos, ideas sin clasificar, texto enriquecido básico, contador y búsqueda simple.
- Expedientes de personaje, lugar, acontecimiento e idea y estructura genérica; imagen opcional, alias, notas y vínculos manuales/personalizados.
- Inicio en blanco o asistido. Biblioteca mínima de Ayuda e Inspiración, modo Normal y detección opcional de alias.

**Salida:** escribir desde hoja en blanco, abrir ficha en pestaña, volver al capítulo y consultar relaciones sin pérdida de texto.

### F1.04 — Timeline y checkpoints persistentes

- Puntos globales ordenados sin fecha obligatoria, acontecimientos y selector temporal inferior.
- Confirmar checkpoint desde UI, guardar manifiesto de todas las hojas y versiones de hechos/relaciones/mapa; conservar borrador por separado.
- Consulta histórica de recursos y texto guardado, regreso seguro a borrador, registro de cambios, estado de análisis y job durable.
- Introducir las invariantes de identidad/vigencia y evidencias desde el primer esquema. Crear pruebas del proyector.

**Salida:** dos checkpoints con estados distintos de Elira; navegar atrás/adelante cambia el expediente sin modificar el pasado.

### F1.05 — Mapa mínimo temporal

- Importar imagen, zoom/pan, un pin normalizado vinculado a lugar, creación/movimiento/retiro y persistencia.
- Sincronizar el pin y estado del lugar con el checkpoint seleccionado. Clic abre pestaña de lugar.

**Salida:** el pin histórico se conserva y la ficha permanece al retirar el marcador; reabrir recupera la imagen aun si se movió el original.

### F1.06 — Motor unificado real, alcance acotado

- Adaptador Ollama local, detección de disponibilidad, selección de modelo instalado, prueba con fixture y esquema JSON.
- Contexto de texto cambiado, nombres/alias, personaje/lugar/evento y hechos básicos (vitalidad, ubicación, ocupación, antecedentes explícitos).
- Extracción validada, aplicación automática de hechos claros, evidencia de origen, deduplicación y resumen del commit.
- Regla vital fallecido→vivo sin explicación; preguntas contextuales básicas, opciones error/sobrevivió/justificación/interpretación incorrecta/intencional/aplazar, resolución y revalidación del caso de referencia.
- Marcas rojas en editor, timeline y recurso; panel básico de problemas. Reintento/cancelación y guardado sin IA si no está disponible. Preparar revisión canónica y dependencias para fase 2; el análisis retroactivo de MVP puede limitarse a las propiedades admitidas y los puntos posteriores vinculados, sin prometer cobertura completa.

**Salida:** un modelo local real procesa el fixture de la muerte/regreso de Aldren; la UI pregunta y nunca sobrescribe el estado fallecido sin decisión. La prueba determinista del backend no sustituye la prueba con proveedor real.

### F1.07 — Cierre y entrega del MVP

- Pruebas unitarias/integración/E2E, recuperación tras cierre, desconexión de internet, proveedor ausente y salida inválida.
- Construir instalador Windows y probar instalación/reapertura en equipo real o VM Windows. Documentar ejecución y modelo probado.
- Registrar de forma honesta la cobertura y limitaciones (tipos soportados, idioma, rendimiento, reglas simples). No avanzar por apariencia visual.

#### Criterios obligatorios de aceptación de fase 1

- [ ] Crear mundo en blanco sin preguntas, y otro asistido a partir de una idea.
- [ ] Guardar capítulos e ideas, recuperar posición del editor al cambiar pestaña y reabrir aplicación.
- [ ] Abrir expedientes completos en pestañas, no en sidebar; importar referencias visuales.
- [ ] Crear personaje/lugar/evento, vincularlos y consultar un mismo evento desde varios recursos.
- [ ] Crear dos o más checkpoints; cada uno conserva texto y estado. Consultar pasado no cambia borrador.
- [ ] Importar mapa, colocar pin, abrir lugar y consultar cambio temporal; retirar pin no elimina lugar.
- [ ] Commit con IA local real: detectar y aplicar al menos los hechos explícitos soportados con fuentes; no duplicar al reintentar.
- [ ] Rey muerto en CP-002 y vivo en CP-004: subrayado rojo, pregunta con opciones, explicación guardada y revalidación; posibilidad de aplazar sin pérdida de texto.
- [ ] No confundir «cayó» con «murió» en los casos de prueba; no convertir un rumor en realidad automáticamente.
- [ ] Ausencia/error de modelo no pierde trabajo; el checkpoint indica análisis pendiente/fallido y permite reintentar.
- [ ] Instalador de Windows probado, migraciones/backup verificados, evaluación de IA registrada y operaciones inválidas bloqueadas.

**Resultado de fase 1:** MVP funcional; el motor todavía tiene un dominio limitado y no cubre todos los sistemas narrativos.

## 15. Plan de implementación — FASE 2: núcleo inteligente completo

**Objetivo:** generalizar el MVP a todos los recursos y convertir la continuidad, la edición retroactiva y las actualizaciones automáticas en capacidades confiables para una novela extensa. Al terminar esta fase, el flujo principal de Scriba debe estar completo; fase 3 profundiza, amplía y consolida.

### F2.01 — Dominio extensible y expedientes

- Ampliar catálogo completo del §4, campos por tipo, subtipos, etiquetas, alias con vigencia, secciones e imágenes temporales.
- Escenas opcionales, referencias a capítulos, participantes, lugar, punto de vista y evento; preservar texto al reorganizar.
- Relaciones temporales, causas/consecuencias, relaciones personalizadas, consulta bidireccional y búsqueda FTS5.
- Separar hechos, texto libre y perspectivas; conocimiento básico de personajes y versiones públicas.

**Salida:** todos los tipos se crean, editan, buscan y consultan temporalmente, sin multiplicar esquemas innecesarios.

### F2.02 — Evolución temporal y revisiones retroactivas

- Implementar versiones de hechos/relaciones y revisiones de checkpoints, índice de dependencias, proyección/invalidation y snapshots cuando convenga.
- Insertar o modificar acontecimientos antiguos, restricciones temporales relativas y eventos sin fecha. Detectar ciclos o posiciones incompatibles.
- Comparar dos checkpoints: recursos nuevos/inexistentes, valores, vínculos, mapa y documentos modificados; no confundir diferencias con errores.
- Revertir cambio automático individual, reapertura de problema, conservación de evidencias, revisión original y auditoría.

**Salida:** corregir un acontecimiento antiguo recalcula los estados posteriores pertinentes sin borrar hojas ni sobrescribir hechos incompatibles.

### F2.03 — Generalización del motor unificado

- ContextBuilder, detección de cambios de bloques, análisis de texto eliminado/modificado, alias ambiguos y deduplicación de eventos.
- Extracción y validación para todos los tipos/campos/relaciones admitidos; versiones públicas, antecedentes y conocimiento; salida estructurada versionada.
- Reglas para tiempo, edad, ubicación, vitalidad, posesión, eventos causales, reglas explícitas de magia/tecnología y estados de lugares/organizaciones.
- Preguntas dinámicas, opciones del contexto, respuesta libre, Inspiración, aplazamiento, falsos positivos y misterios; preguntas de seguimiento limitadas.
- Procesamiento transaccional, cola durable, idempotencia, revalidación de resultados obsoletos, aplicación parcial segura y estado de incertidumbre en dependencias.

**Salida:** el motor actualiza expedientes de todos los tipos con información fundamentada y pregunta en lugar de inventar soluciones. La IA no es la única fuente de validación.

### F2.04 — Interfaz de problemas y mapa ampliado

- Subrayado/anotaciones estables, panel Problemas con filtros, evidencia anterior/nueva, navegación y marcas discretas en pestañas/recursos/timeline.
- Vista de impacto retroactivo y resumen del commit, deshacer cambio, resolver consulta desde checkpoint.
- Múltiples pins, visibilidad/estado por checkpoint, búsqueda y filtros, rutas manuales simples. Conservar mapa de referencia y coordenadas del autor.

**Salida:** usuario puede resolver problemas sin abandonar el contexto de trabajo y navegar desde evento a recursos y mapa.

### F2.05 — Robustez y evaluación

- Pruebas de concurrencia, resultados tardíos, reapertura, fallos de escritura, migración MVP→fase 2, exportación de respaldo consistente y restauración.
- Ampliar corpus IA (objetivo 60 casos), medir precisión y reducir autoaplicación riesgosa. Verificar comportamiento con rumores, flashbacks, alias, correcciones y excepciones.
- Perfilar proyección/consulta y mantener editor fluido durante análisis.

#### Criterios obligatorios de aceptación de fase 2

- [ ] Todos los tipos del catálogo se soportan con campos opcionales, vínculos y antecedentes.
- [ ] Modificar un acontecimiento antiguo marca dependencias posteriores con explicación y deja intactos hechos independientes.
- [ ] Preguntas dinámicas para, al menos, vitalidad, posesión, ubicación, temporalidad y reglas del universo; posibilidad de responder, justificar, aplazar o pedir inspiración.
- [ ] Distinguir hechos, declaraciones, rumores y antecedentes; conocimiento básico asociado a personaje y tiempo.
- [ ] Comparar checkpoints y revertir una actualización sin destruir texto ni checkpoint.
- [ ] No crear duplicados al analizar el mismo texto, reintentar jobs o repetir un evento en otra escena.
- [ ] Varias ubicaciones/pines cambian correctamente según checkpoint; ninguna coordenada se inventa.
- [ ] Problemas agrupados por causa y evidencias navegables; no bloquear escritura por alertas pendientes.
- [ ] Revisión canónica consistente ante cancelación, caída del modelo o cambios concurrentes.
- [ ] Mundo de MVP migra y conserva sus datos; respaldo y restauración comprobados.

**Resultado de fase 2:** núcleo funcional general de escritura, memoria narrativa, evolución, continuidad y consultas automáticas.

## 16. Plan de implementación — FASE 3: Scriba completo

**Objetivo:** cerrar todas las capacidades acordadas y complementarias de esta especificación. No relegar funciones centrales a una fase posterior. Priorizar calidad, estabilidad, rendimiento, instalación y experiencias completas.

### F3.01 — Worldbuilding profundo y asistencia

- Completar biblioteca original de temas a partir de los materiales, filtros y condiciones contextuales, plantillas opcionales, edición de campos personalizados y bloqueos de autoedición.
- Ayuda e Inspiración con IA local, alternativas diversas, consecuencias y exploración desde fragmento/expediente/evento; guardar solo decisiones autorales.
- Revisión ortográfica local, diccionario de nombres propios, sugerencias narrativas localizadas, aceptación/rechazo individual y propuestas para capítulos siguientes.

### F3.02 — Continuidad avanzada y conocimiento

- Completar cuatro perspectivas: verdad del mundo, información pública, conocimiento de personajes y del lector. Consultar lo que se sabía en una escena sin crear otra línea temporal.
- Duraciones, simultaneidad, fechas aproximadas, calendario ficticio sencillo, restricciones relativas, búsqueda y agrupación por periodo. Mantener un único timeline global.
- Completar reglas y análisis semántico de las categorías §8, dependencias transitivas y revisión global bajo demanda; controlar misterios, testimonios, contradicciones intencionales y revelaciones pendientes.
- Mostrar fuentes, impacto y registro de decisiones; evitar preguntas redundantes y preservar incertidumbre.

### F3.03 — Sagas, mapa y red visual

- Gestionar varios libros/historias del mismo mundo con capítulos/escenas, orden de lectura y recursos compartidos; filtrar sin crear timelines independientes.
- Mapas regionales, capas, rutas y territorios manuales con vigencia y referencias; cambio de imágenes base versionado.
- Red visual de relaciones con filtros temporales y navegación. Comparación avanzada de estados y cambios en expedientes.

### F3.04 — Exportación, portabilidad y experiencia final

- Exportar manuscritos al menos a TXT y Markdown conservando orden de lectura; HTML estático opcional si es seguro y validado. Exportar expedientes seleccionados a Markdown y datos estructurados a JSON; incluir referencias relevantes.
- Exportar/importar proyecto autocontenido con historial, assets, manifiesto y validación; respaldo local rotativo y copia a destino elegido.
- Accesibilidad, modo concentración, teclado, tamaños ajustables, manejo de errores, onboarding de IA local y guía de usuario.
- Empaquetado Windows estable; evaluar firma y estrategia de actualización sin comprometer funcionamiento offline.

### F3.05 — Optimización y aceptación final

- Corpus ampliado (objetivo 120+ casos) y resultados reales de modelo; pruebas de seguridad, rendimiento y escalabilidad; revisión de licencias.
- Evaluar segundo runtime solo si mejora la entrega; no es obligatorio implementar Ollama y llama.cpp simultáneamente.
- Probar migración desde fase 1 y fase 2, instalación limpia, recuperación tras fallos, importación/exportación y comparación de estados extensos.
- Cerrar bugs críticos y documentación de limitaciones. Entregar instalador, código, pruebas, manual y ADRs actualizados.

#### Criterios obligatorios de aceptación de fase 3

- [ ] Todos los requisitos de fase 1 y 2 siguen pasando.
- [ ] Flujo completo con varias historias/libros, recursos compartidos, un único timeline y escenas no lineales.
- [ ] Biografías, imágenes, relaciones y mapa consultables según momento; historia completa explícita, nunca información futura como vigente.
- [ ] Análisis automático de commits en todos los dominios acordados, con fuente, validación y preguntas adaptadas a conflictos.
- [ ] Cuatro perspectivas diferenciadas: un personaje no adquiere un secreto solo porque el lector lo vio.
- [ ] Misterios y giros justificados no vuelven a marcarse repetidamente sin evidencia nueva; revelación pendiente visible.
- [ ] Modificación retroactiva identifica impactos, reconstruye estados pertinentes y no destruye revisiones históricas.
- [ ] Ayuda, Inspiración, Detección, revisión y sugerencias para continuar disponibles con comportamiento opcional y control autoral.
- [ ] Red de relaciones y mapa regional/capas muestran la misma información que expedientes y timeline.
- [ ] Exportar/importar mundo completo preserva texto, imágenes, historia, relaciones, checkpoints y problemas.
- [ ] Pruebas de instalación, seguridad, privacidad offline, migraciones y recuperación superadas; resultados de rendimiento documentados.
- [ ] Evaluación real de IA publicada en documentación técnica, incluyendo límites y fallos conocidos; ningún resultado de prueba inventado.

**Resultado:** Scriba 1.0 completo en el alcance definido. Las ideas excluidas en §19 no son defectos de entrega. Los objetivos de calidad solo se declaran alcanzados si las mediciones lo demuestran.

## 17. Estrategia de pruebas y matriz de aceptación transversal

### 17.1 Pirámide de pruebas

- **Unidad Rust:** invariantes de tiempo, hechos, relaciones, validación de operaciones, transiciones, impacto y estados de jobs. Sin UI ni modelo real.
- **Integración:** SQLite temporal en disco, migraciones, revisiones, backup, assets, comandos, concurrencia y errores. Verificar estado persistido, no solo respuestas.
- **Contratos:** DTO frontend/backend, JSON Schema del modelo, respuestas inválidas, referencias inexistentes, evidencia no coincidente, idempotencia.
- **UI:** navegación, pestañas, guardado, cambio temporal, anotaciones, resolución, mapa, filtros y accesibilidad.
- **E2E real:** en Windows con Tauri/WebView2, instalación, abrir mundo, commit, consulta y recuperación. Elegir herramienta compatible y documentar entorno; pruebas web aisladas no sustituyen integración desktop.
- **Evaluación IA:** corpus anotado, proveedor real offline, resultados reproducibles dentro de las limitaciones del modelo. Un mock permite probar el flujo, pero nunca demostrar precisión de IA.

### 17.2 Escenarios obligatorios

| ID | Escenario | Resultado verificable | Fase |
|---|---|---|---|
| T01 | Crear mundo vacío | Editor listo sin campos obligatorios | 1 |
| T02 | Crear mundo asistido con frase | Idea guardada, ayuda ignorable | 1 |
| T03 | Reabrir tras guardar | Texto, relaciones, imágenes y selección recuperados | 1 |
| T04 | Abrir el mismo personaje desde sidebar y mapa/evento | Una identidad, una pestaña | 1 |
| T05 | Dos checkpoints cambian ocupación | Consulta histórica devuelve valor correcto | 1 |
| T06 | Guardado automático durante análisis | Borrador nuevo no contamina input congelado | 1 |
| T07 | Muerte y regreso del rey | Rojo + evidencia + opciones; canon previo protegido | 1 |
| T08 | El rey cayó / rumor de muerte | No se declara muerte canónica automáticamente | 1 |
| T09 | Resolver «el médico mintió» | Canon y versión pública distinguibles, evidencia conservada | 1 básico / 3 completo |
| T10 | Aplazar problema | Checkpoint guardado; conflicto y estado disputado visibles | 1 |
| T11 | IA sin conexión local, timeout o JSON inválido | Texto intacto, no operaciones inválidas, reintento disponible | 1 |
| T12 | Repetir el mismo job | No duplicar recursos/eventos/operaciones | 1 |
| T13 | Retirar un marcador | Lugar y vínculos intactos | 1 |
| T14 | Mover imagen original | Copia del proyecto sigue visible | 1 |
| T15 | Modificar muerte antigua y revisar coronación posterior | Impacto explicado, no reescritura automática de sucesos | 2 |
| T16 | Dos personajes con mismo nombre | Consulta de identidad, no fusión automática | 2 |
| T17 | Evento narrado en recuerdo posterior | Un evento en su momento real, no duplicado | 2 |
| T18 | Texto eliminado con evidencia alternativa | Hecho no eliminado sin validación | 2 |
| T19 | Cambio de dueño sin explicación | Pregunta según relación/objeto, no suposición | 2 |
| T20 | Edición manual mientras job analiza | Resultado obsoleto revalidado o recalculado | 2 |
| T21 | Revertir hecho automático | Revisión compensatoria; texto/checkpoint permanecen | 2 |
| T22 | Varias ciudades y pines según época | Estado y ubicación definidos por autor | 2 |
| T23 | Conocimiento secreto y revelación futura | Separar verdad, personaje y lector; advertencia fundamentada | 3 |
| T24 | Simultaneidad y flashbacks en una saga | Una línea temporal, orden literario independiente | 3 |
| T25 | Regla mágica con excepción | No marcar error si excepción válida; preguntar si falta evidencia | 3 |
| T26 | Problema intencional resuelto | No duplicar alerta sin nueva contradicción | 3 |
| T27 | Revisión literaria rechazada | Manuscrito intacto | 3 |
| T28 | Exportar y trasladar mundo | Historial y assets completos, sin rutas absolutas rotas | 3 |
| T29 | Importación manipulada / texto con instrucciones al modelo | Sin traversal, ejecución o acceso fuera del proyecto | 3 (controles desde 1) |
| T30 | Proyecto grande + análisis simultáneo | UI fluida, resultados de benchmarks documentados | 3 |

Añadir pruebas específicas de cada bug encontrado. Probar fallos reales: disco sin espacio, archivo corrupto, modelo no disponible, cancelación, crash antes/después de escritura, actualización de esquema, acceso concurrente. Separar error de infraestructura de contradicción narrativa.

### 17.3 Definición de terminado para cada incremento

El comportamiento funciona de extremo a extremo; tiene persistencia real cuando aplica; maneja estados vacío/carga/error; conserva las invariantes; no rompe pruebas previas; incluye pruebas nuevas; es accesible mediante UI; actualiza documentación y status; puede ejecutarse desde instrucciones reproducibles. La entrega de una fase exige demostrar los criterios de aceptación en Windows y registrar el resultado. No marcar casillas sin ejecutar las pruebas correspondientes.

## 18. Gestión del trabajo con el agente de código

### 18.1 Orden operativo recomendado

1. Entregar este archivo en la raíz del repositorio y los recursos originales en una carpeta de referencia no empaquetada.
2. Solicitar al agente que lea esta especificación, inspeccione el repositorio y genere `AGENTS.md`, ADRs y plan de tareas F1.01–F1.07 con dependencias, archivos y pruebas. No solicitar las tres fases completas en una sola operación.
3. Autorizar el primer incremento y verificar su resultado. Mantener commits de código pequeños y revisables, independientes de los checkpoints narrativos de Scriba.
4. Continuar en orden, usando `docs/status.md` como fuente de avance real. Actualizar la matriz de pruebas y registrar decisiones técnicas. Resolver bloqueadores sin redefinir el producto unilateralmente.
5. Cerrar fase 1 con la prueba del rey, no solo con una ventana que abre. Repetir este método en fase 2 y fase 3.

### 18.2 Plantilla de estado para `docs/status.md`

```md
# Estado de implementación
- Fase activa:
- Incremento:
- Requisitos abordados:
- Implementado:
- Pruebas ejecutadas y resultados reales:
- Verificado en Windows / modelo local:
- Migraciones y compatibilidad:
- Limitaciones y bloqueos:
- Decisiones y ADRs:
- Próximo incremento:
```

### 18.3 Prompt inicial sugerido para Codex

```text
Lee por completo SCRIBA_ARQUITECTURA_IMPLEMENTACION.md y examina el repositorio.
Este archivo es la especificación vigente del producto. Respeta la línea temporal
única, el layout con recursos a la izquierda/editor central/mapa a la derecha,
las pestañas de expedientes y el motor unificado de análisis de commits.

Primero prepara AGENTS.md, un plan técnico de FASE 1 y sus ADRs mínimos.
Identifica dependencias, migraciones, contratos y pruebas; señala dudas de
producto y no inventes requisitos. Después implementa F1.01 y los incrementos
siguientes solo en su orden de dependencia y según la autorización recibida.

No crees microservicios ni dependencia cloud. No simules funciones principales.
Prioriza la persistencia, el versionado temporal y una prueba vertical con IA
local real que detecte y consulte la contradicción del rey. Nunca sobrescribas
canon disputado ni el texto literario sin intervención del autor.

Al finalizar cada incremento, ejecuta las pruebas posibles, informa resultados
reales, actualiza docs/status.md y documenta qué no se pudo verificar. No declares
una fase terminada hasta satisfacer sus criterios de aceptación.
```

## 19. Decisiones provisionales, riesgos y límites

### 19.1 Decisiones de producto ya establecidas

- Windows, local-first, dos formas de iniciar un mundo.
- Recursos izquierda, editor/pestañas centro, mapa derecha, timeline abajo.
- Una sola línea de tiempo por mundo y expedientes que cambian según checkpoint.
- Commit explícito que guarda hojas, analiza mediante IA, actualiza automáticamente lo compatible y pregunta ante incoherencias.
- Incongruencias marcadas en rojo, opciones de resolución, explicación autoral y detección de impacto retroactivo.
- Ayuda e Inspiración opcionales, recursos sin obligación de completarlos.
- Tres fases, MVP primero y producto completo al finalizar fase 3.

### 19.2 Supuestos y propuestas técnicas adoptados sin ratificación específica

| Decisión | Valor provisional / motivo |
|---|---|
| Windows objetivo | Windows 11 x64; ampliar compatibilidad solo tras pruebas. |
| Stack | Tauri 2/React/TypeScript/Rust/SQLite/Tiptap; concretado como recomendación de conversaciones anteriores. |
| IA dentro del MVP | Análisis real acotado y regla vital, porque validar el diferenciador temprano reduce riesgo. |
| Mapa MVP | Un pin según semilla; múltiple en fase 2, capas/regiones en fase 3. |
| Historial | Versiones inmutables, revisiones internas y vista original explícita; no se añade timeline técnico visible. |
| Consulta histórica | Solo lectura por defecto, edición retroactiva explícita; protege los estados posteriores. |
| Cambios IA | Autoaplicar hechos fundamentados y compatibles, aislar disputas e inferencias; guardar aunque haya pendientes. |
| Persistencia | Directorio autocontenido por mundo, SQLite y assets inmutables por hash. |
| Revisión | Niveles de gravedad, registro, undo individual y distinción de perspectivas; propuestas de la conversación integradas como requisitos de esta versión. |
| Complejidad temporal | Fecha opcional, orden relativo y simultaneidad; no obligar a calendario. |
| Exportación | TXT/Markdown/JSON y paquete de proyecto; elección técnica provisional sin PDF/DOCX obligatorio. |
| Modelo local | Ollama primero, evaluar modelo concreto; llama.cpp opcional. |
| UI visual | Diseño exacto, paleta, tipografías e iconografía pendientes. |
| Objetivos de rendimiento y evaluación | Valores de §9/§13 propuestos para medir; no resultados comprobados. |
| Licencia/distribución | Pendiente; verificar dependencias y materiales antes de publicación. |

### 19.3 Fuera de alcance de las tres fases

No implementar múltiples líneas temporales, ramas narrativas alternativas, merge de mundos, colaboración en tiempo real, servidor externo obligatorio, cuentas, sincronización cloud, marketplace, aplicación móvil/web pública, generación automática de novelas, imágenes generadas obligatorias, simulación física/económica/geográfica, editor GIS profesional, entrenamiento de un modelo propio, cifrado avanzado o publicación editorial profesional. Son posibles discusiones futuras, no requisitos implícitos. La exclusión de ramas y timelines adicionales responde a la decisión explícita de una sola línea temporal; no reintroducirlas por analogía con Git.

### 19.4 Riesgos técnicos y mitigación

| Riesgo | Mitigación |
|---|---|
| IA inventa hechos o interpreta mal narración | Evidencia verificable, perspectivas, reglas, operaciones tipadas, incertidumbre, auditoría y reversión. |
| Modificación pasada invalida muchos estados | Dependencias, revisión canónica, reconstrucción acotada y consultas; revisión global opcional. |
| Confusión entre hecho y capítulo | Acontecimiento único vinculado a fragmentos, orden de lectura separado de la ubicación temporal. |
| Duplicación de identidades | UUID, alias, búsqueda contextual, consultas ante ambigüedad. |
| Pérdida de texto durante análisis | Autoguardado independiente, input congelado, cola durable y transacciones. |
| Modelo lento o sin hardware suficiente | Contexto acotado, inferencia asíncrona en la app, cancelación, modo manual y evaluación. |
| Proyectos crecen demasiado | Revisiones por referencia, assets por hash, snapshots reconstruibles, índices y paginación. |
| Demasiadas preguntas interrumpen | Agrupar por causa, preguntar solo lo material, permitir aplazar y no exigir fichas completas. |
| Mapa muestra ubicación inventada | Coordenadas/geometrías del autor; estados semánticos verificables y lugares sin ubicar. |
| Complejidad de tres fases | Vertical slice del MVP, fase 2 núcleo general, fase 3 cierre; no adelantar adornos a invariantes de datos. |

## 20. Referencias de origen y documentación técnica

### 20.1 Materiales del proyecto

- `SCRIBA_SEMILLA.md`: inicio libre, recursos y relaciones, separación acontecimiento/escena/capítulo, Ayuda/Inspiración/Detección, almacenamiento local y cuatro perspectivas. La distribución UI y momento de integración de IA se actualizan según las decisiones posteriores.
- `ejemplos.txt`: consecuencias de geografía, economía, cultura, poder, magia/tecnología, conflictos, nombres, especies, profecías, viajes y paso de una nota a una escena. Sus ideas metodológicas son recursos de inspiración, no leyes universales de la escritura.
- `Fichas de Worldbuilding.pdf`, Checho Santillán: referencia conceptual de lugar, grupo, regla, coste y conflicto. No copiar automáticamente el PDF a la aplicación distribuida.
- `La ficha de vuestro mundo.pdf`: temas de datos básicos, geografía, política, tecnología/magia, historia, economía, cultura, sociedad, relaciones y detalles cotidianos. Referencia para catálogo y ayudas, no formulario obligatorio.
- `map.jpeg`: ejemplo de mapa ilustrado con símbolos geográficos; referencia para navegación visual mediante marcadores independientes de la imagen.
- Conversación de diseño: prevalece para la línea temporal única, checkpoints con análisis automático, UI definitiva, expedientes en pestañas y motor unificado que pregunta ante incongruencias.

### 20.2 Documentación técnica consultada

Verificar nuevamente compatibilidad y versiones concretas al iniciar implementación. Estas son referencias de capacidades, no una certificación de que Scriba ya fue probado.

- Tauri 2: [prerrequisitos](https://v2.tauri.app/start/prerequisites/), [capabilities](https://v2.tauri.app/security/capabilities/), [instalador Windows](https://v2.tauri.app/distribute/windows-installer/), [sidecar](https://v2.tauri.app/develop/sidecar/).
- Tiptap/ProseMirror: [conceptos y documento JSON](https://tiptap.dev/docs/editor/core-concepts/introduction), [modelo de editor](https://tiptap.dev/docs/editor/core-concepts/prosemirror), [esquema](https://tiptap.dev/docs/editor/core-concepts/schema).
- SQLite: [WAL](https://www.sqlite.org/wal.html), [Backup API](https://sqlite.org/backup.html), [FTS5](https://sqlite.org/fts5.html).
- Ollama: [structured outputs](https://github.com/ollama/ollama/blob/main/docs/capabilities/structured-outputs.mdx), [API](https://docs.ollama.com/api), [modo local y privacidad](https://github.com/ollama/ollama/blob/main/docs/faq.mdx). Verificar la configuración cloud desactivada y la compatibilidad efectiva del modelo seleccionado.
- Otras referencias recomendadas para implementación (validar antes de instalar): [React](https://react.dev/), [Rust](https://doc.rust-lang.org/), [rusqlite](https://docs.rs/rusqlite/), [JSON Schema](https://json-schema.org/), [React Flow](https://reactflow.dev/), [llama.cpp](https://github.com/ggml-org/llama.cpp).

---

## 21. Cierre de especificación

La unidad fundamental de Scriba es el universo narrativo con memoria temporal. El escritor produce texto, confirma checkpoints y conserva autoridad sobre lo que es verdad. El motor unificado lee, contextualiza, verifica, pregunta y actualiza los recursos. La línea temporal única permite consultar la evolución de todo el mundo; los expedientes, el mapa y el editor se mantienen conectados sin exigir trabajo administrativo innecesario.

**Regla central:** si el cambio es coherente y está fundamentado, actualizar; si contradice el universo, preguntar con opciones; si el autor no tiene respuesta, recordar el problema y permitir continuar.

**Fin de la especificación.**
