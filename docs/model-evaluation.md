# Evaluación local de Scriba

La prueba usa Ollama 0.40.19, Qwen2.5 7B Q4_K_M y material ficticio original en español. El modelo se instala por separado. La aplicación envía solicitudes a `127.0.0.1:11434`, rechaza redirecciones y comprueba que el modelo expone metadatos de pesos locales.

El ensayo trabaja con los fragmentos de [Veren](../tests/fixtures/veren.json) y un [corpus de 20 casos](../tests/fixtures/extraction-es.json) de vitalidad, ubicación, ocupación y formulaciones ambiguas. Solo cuenta hechos verificados por el motor. La primera corrida real devolvió un párrafo con dos frases como fuente de la muerte del rey. El validador bloqueó la propuesta. Se añadió el recorte a una sola frase compatible y se volvió a ejecutar el ensayo.

| Comprobación | Resultado |
| --- | --- |
| Identidad de Qwen2.5 7B | `845dbda0ea48ed749caafd9e6037047aa19acfcfd82e704d7ca97d631a0b697e` |
| Caso Veren | Los dos checkpoints se procesaron. El regreso generó una sola incongruencia y la proyección conservó la muerte como estado confirmado. La aplicación instalada reprodujo el caso y guardó el aplazamiento desde la interfaz. |
| Primera evaluación comparable | 3 de 10 hechos esperados, 0 falsos positivos y 7 omisiones. |
| Evaluación tras ajustar las instrucciones por bloque | 8 de 10 hechos esperados, 0 falsos positivos y 2 omisiones. El ensayo completo tardó 28,6 s en el equipo disponible. |
| Omisiones | La aparición de Aldren vivo y el pasaje donde da órdenes, ambos cuando formaban parte de lotes con otros hechos. La primera aparición sí se detectó al analizar el checkpoint de Veren de forma individual. |

```powershell
$env:SCRIBA_TEST_MODEL = "qwen2.5:7b"
cargo test --locked --manifest-path src-tauri/Cargo.toml ollama_real_veren_and_spanish_corpus -- --ignored --nocapture
```

Los resultados se circunscriben al corpus y al equipo probado. La configuración de GPU, el consumo de memoria y la precisión fuera del corpus requieren mediciones adicionales. [Modelo evaluado](https://ollama.com/library/qwen2.5:7b)
