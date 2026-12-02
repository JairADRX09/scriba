use crate::error::{AppError, Result};
use reqwest::{redirect::Policy, Client, RequestBuilder};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

const LOOPBACK: &str = "http://127.0.0.1:11434";
const MAX_RESPONSE: usize = 3 * 1024 * 1024;

#[derive(Clone)]
pub struct Ollama {
    client: Client,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct LocalModel {
    pub name: String,
    pub digest: String,
    pub size: u64,
    pub details: ModelDetails,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct ModelDetails {
    format: String,
    quantization_level: String,
}

#[derive(Deserialize)]
struct ModelList {
    models: Vec<LocalModel>,
}

#[derive(Deserialize)]
struct ChatResponse {
    message: ChatMessage,
    done_reason: Option<String>,
}

#[derive(Deserialize)]
struct ChatMessage {
    content: String,
}

pub trait LocalProvider {
    async fn models(&self) -> Result<Vec<LocalModel>>;
    async fn infer(
        &self,
        model: &str,
        schema: &Value,
        instructions: &str,
        input: &Value,
    ) -> Result<String>;
}

impl Ollama {
    pub fn new() -> Result<Self> {
        let client = Client::builder()
            .no_proxy()
            .redirect(Policy::none())
            .connect_timeout(Duration::from_secs(3))
            .timeout(Duration::from_secs(150))
            .build()
            .map_err(|_| unavailable())?;
        Ok(Self { client })
    }

    pub async fn local_model(&self, name: &str) -> Result<LocalModel> {
        let model = self
            .models()
            .await?
            .into_iter()
            .find(|model| model.name == name)
            .ok_or_else(|| {
                AppError::new(
                    "model_missing",
                    "Selecciona un modelo GGUF instalado en Ollama.",
                )
            })?;
        let metadata: Value = response(
            self.client
                .post(format!("{LOOPBACK}/api/show"))
                .timeout(Duration::from_secs(8))
                .json(&json!({ "model": name })),
        )
        .await?;
        let has_local_weights = metadata["model_info"]["general.parameter_count"]
            .as_u64()
            .is_some_and(|count| count > 0);
        if !has_local_weights
            || metadata
                .get("remote_model")
                .is_some_and(|value| !value.is_null() && value != "")
            || metadata
                .get("remote_host")
                .is_some_and(|value| !value.is_null() && value != "")
        {
            return Err(AppError::new(
                "model_remote",
                "El modelo no presenta metadatos de pesos locales.",
            ));
        }
        Ok(model)
    }
}

impl LocalProvider for Ollama {
    async fn models(&self) -> Result<Vec<LocalModel>> {
        let list: ModelList = response(
            self.client
                .get(format!("{LOOPBACK}/api/tags"))
                .timeout(Duration::from_secs(5)),
        )
        .await?;
        Ok(list
            .models
            .into_iter()
            .filter(|model| {
                model.size > 0
                    && model.details.format == "gguf"
                    && !model.name.ends_with(":cloud")
                    && !model.name.ends_with("-cloud")
                    && !model.digest.is_empty()
            })
            .collect())
    }

    async fn infer(
        &self,
        model: &str,
        schema: &Value,
        instructions: &str,
        input: &Value,
    ) -> Result<String> {
        let response: ChatResponse = response(
            self.client
                .post(format!("{LOOPBACK}/api/chat"))
                .json(&json!({
                    "model": model,
                    "stream": false,
                    "keep_alive": "15m",
                    "format": schema,
                    "messages": [
                        { "role": "system", "content": instructions },
                        { "role": "user", "content": input.to_string() }
                    ],
                    "options": { "temperature": 0, "num_ctx": 8192, "num_predict": 1600 }
                })),
        )
        .await?;
        if response.done_reason.as_deref() == Some("length") {
            return Err(AppError::new(
                "model_output",
                "Ollama truncó la respuesta. Reintenta con un modelo adecuado.",
            ));
        }
        Ok(response.message.content)
    }
}

async fn response<T: DeserializeOwned>(request: RequestBuilder) -> Result<T> {
    let mut response = request.send().await.map_err(transport_error)?;
    if !response.status().is_success() {
        return Err(AppError::new(
            "model_response",
            "Ollama no pudo procesar la solicitud.",
        ));
    }
    let mut payload = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(transport_error)? {
        if payload.len() + chunk.len() > MAX_RESPONSE {
            return Err(AppError::new(
                "model_output",
                "La respuesta del proveedor local excede el tamaño admitido.",
            ));
        }
        payload.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&payload)
        .map_err(|_| AppError::new("model_output", "Ollama devolvió una respuesta inválida."))
}

fn transport_error(error: reqwest::Error) -> AppError {
    if error.is_timeout() {
        AppError::new("model_timeout", "Ollama superó el tiempo de espera.")
    } else {
        unavailable()
    }
}

fn unavailable() -> AppError {
    AppError::new(
        "ollama_unavailable",
        "Ollama no está disponible en este equipo.",
    )
}
