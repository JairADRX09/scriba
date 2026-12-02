use crate::{
    analysis::{self, Input, INSTRUCTIONS, SCHEMA_VERSION},
    error::{AppError, Result},
    ollama::{LocalModel, LocalProvider, Ollama},
    persistence::Store,
};
use rusqlite::{params, OptionalExtension};
use serde::Serialize;
use serde_json::{json, Value};
use std::{collections::HashMap, sync::Mutex};
use tauri::{AppHandle, Manager};
use tokio::sync::watch;
use uuid::Uuid;

#[derive(Default)]
pub struct Jobs(Mutex<HashMap<Uuid, watch::Sender<bool>>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub selected: Option<String>,
    pub models: Vec<LocalModel>,
    pub availability: Option<&'static str>,
}

pub fn launch(app: &AppHandle, world: Uuid) {
    let jobs = app.state::<Jobs>();
    let Ok(mut active) = jobs.0.lock() else {
        return;
    };
    if active.contains_key(&world) {
        return;
    }
    let (cancel, mut signal) = watch::channel(false);
    active.insert(world, cancel);
    drop(active);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let store = app.state::<Store>();
        let outcome = run_queue(&store, world, &mut signal).await;
        if let Ok(mut active) = app.state::<Jobs>().0.lock() {
            active.remove(&world);
        }
        if matches!(outcome, Ok(true)) && pending(&store, world).unwrap_or(false) {
            launch(&app, world);
        }
    });
}

pub fn interrupt(app: &AppHandle, world: Uuid) {
    if let Ok(active) = app.state::<Jobs>().0.lock() {
        if let Some(sender) = active.get(&world) {
            let _ = sender.send(true);
        }
    }
}

pub async fn settings(store: &Store, world: Uuid) -> Result<Settings> {
    let selected = model_name(store, world)?;
    let result = Ollama::new()?.models().await;
    Ok(match result {
        Ok(models) => Settings {
            selected,
            models,
            availability: None,
        },
        Err(error) => Settings {
            selected,
            models: Vec::new(),
            availability: Some(error.message),
        },
    })
}

pub async fn choose_model(store: &Store, world: Uuid, model: Option<String>) -> Result<()> {
    if let Some(model) = &model {
        Ollama::new()?.local_model(model).await?;
    }
    store.with_world(world, |database, _| {
        if let Some(model) = model {
            database.execute(
                "INSERT INTO world_settings VALUES ('model',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                [model],
            )?;
        } else {
            database.execute("DELETE FROM world_settings WHERE key='model'", [])?;
        }
        Ok(())
    })
}

pub async fn test_model(model: &str) -> Result<()> {
    let provider = Ollama::new()?;
    provider.local_model(model).await?;
    let id = "74900000-0000-4000-8000-000000000001";
    let input = json!({
        "resources": [{"id": id, "name":"Aldren","type":"character","aliases":[]}],
        "blocks": [{"id":"example", "text":"Aldren murió al amanecer."}]
    });
    let output = provider
        .infer(model, &analysis::schema(), INSTRUCTIONS, &input)
        .await?;
    let output: Value = serde_json::from_str(&output)?;
    if output["schema_version"] != SCHEMA_VERSION
        || !output["facts"].as_array().is_some_and(|facts| {
            facts.iter().any(|fact| {
                fact["resource_id"] == id
                    && fact["block_id"] == "example"
                    && fact["property"] == "vital_status"
                    && fact["value"] == "dead"
                    && fact["quote"] == "Aldren murió al amanecer."
            })
        })
    {
        return Err(AppError::new(
            "model_evidence",
            "El modelo no extrajo la evidencia esperada del ejemplo.",
        ));
    }
    Ok(())
}

pub fn retry(store: &Store, world: Uuid, id: Uuid) -> Result<()> {
    store.with_world(world, |database, _| {
        let count = database.execute(
            "UPDATE analysis_jobs SET status='queued',message=NULL WHERE checkpoint_revision_id IN
             (SELECT id FROM checkpoint_revisions WHERE checkpoint_id=?1)
             AND status IN ('failed','cancelled','stale','queued')",
            [id.to_string()],
        )?;
        if count == 0 {
            return Err(AppError::new(
                "job_state",
                "Este checkpoint no tiene un análisis reintentable.",
            ));
        }
        Ok(())
    })
}

pub fn cancel(store: &Store, world: Uuid, checkpoint: Uuid) -> Result<bool> {
    store.with_world(world, |database, _| {
        let transaction = database.transaction()?;
        let active: bool = transaction.query_row(
            "SELECT EXISTS(SELECT 1 FROM analysis_jobs j JOIN checkpoint_revisions r ON r.id=j.checkpoint_revision_id
             WHERE r.checkpoint_id=?1 AND j.status='running')",
            [checkpoint.to_string()], |row| row.get(0),
        )?;
        transaction.execute(
            "UPDATE analysis_jobs SET status='cancelled', message='Análisis cancelado por el autor.'
             WHERE checkpoint_revision_id IN (SELECT id FROM checkpoint_revisions WHERE checkpoint_id=?1)
             AND status IN ('running','queued')",
            [checkpoint.to_string()],
        )?;
        transaction.commit()?;
        Ok(active)
    })
}

fn model_name(store: &Store, world: Uuid) -> Result<Option<String>> {
    store.with_world(world, |database, _| {
        database
            .query_row(
                "SELECT value FROM world_settings WHERE key='model'",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(Into::into)
    })
}

fn pending(store: &Store, world: Uuid) -> Result<bool> {
    store.with_world(world, |database, _| {
        let ready: bool = database.query_row(
            "SELECT EXISTS(SELECT 1 FROM world_settings WHERE key='model')
            AND EXISTS(SELECT 1 FROM analysis_jobs WHERE status IN ('queued','running'))
            AND NOT EXISTS(SELECT 1 FROM analysis_jobs WHERE status='failed')",
            [],
            |row| row.get(0),
        )?;
        Ok(ready)
    })
}

async fn run_queue(store: &Store, world: Uuid, signal: &mut watch::Receiver<bool>) -> Result<bool> {
    store.with_world(world, |database, _| {
        database.execute("UPDATE analysis_jobs SET status='queued', message='Análisis interrumpido. Reanudando.' WHERE status='running'", [])?;
        Ok(())
    })?;
    let provider = Ollama::new()?;
    while !*signal.borrow() {
        let Some(model) = model_name(store, world)? else {
            return Ok(false);
        };
        let Some(input) = claim(store, world)? else {
            return Ok(true);
        };
        let result = tokio::select! {
            biased;
            _ = signal.changed() => return Ok(false),
            result = execute(store, world, &provider, &model, &input) => result
        };
        if let Err(error) = result {
            store.with_world(world, |database, _| {
                database.execute("UPDATE analysis_jobs SET status='failed', message=?1 WHERE id=?2 AND status='running'",
                    params![error.message,input.job_id])?;
                database.execute("UPDATE analysis_runs SET status='failed' WHERE job_id=?1 AND attempt=(SELECT attempts FROM analysis_jobs WHERE id=?1)", [&input.job_id])?;
                Ok(())
            })?;
            return Ok(false);
        }
    }
    Ok(false)
}

fn claim(store: &Store, world: Uuid) -> Result<Option<Input>> {
    store.with_world(world, |database, _| {
        let transaction = database.transaction()?;
        let oldest: Option<(String, String)> = transaction.query_row(
            "SELECT j.id,j.status FROM analysis_jobs j JOIN checkpoint_revisions r ON r.id=j.checkpoint_revision_id
             JOIN checkpoints c ON c.id=r.checkpoint_id JOIN temporal_points p ON p.id=c.point_id
             WHERE j.status IN ('queued','failed') ORDER BY p.position LIMIT 1",
            [], |row| Ok((row.get(0)?, row.get(1)?)),
        ).optional()?;
        let Some((job, status)) = oldest else { return Ok(None) };
        if status != "queued" { return Ok(None); }
        let input = analysis::load_input(&transaction, &job)?;
        transaction.execute("UPDATE analysis_jobs SET status='running', attempts=attempts+1, message='Leyendo el checkpoint guardado.' WHERE id=?1", [&job])?;
        transaction.commit()?;
        Ok(Some(input))
    })
}

async fn execute(
    store: &Store,
    world: Uuid,
    provider: &Ollama,
    model: &str,
    input: &Input,
) -> Result<()> {
    let (batches, mut partial) = input.batches();
    let mut facts = Vec::new();
    if !batches.is_empty() {
        let model_info = provider.local_model(model).await?;
        store.with_world(world, |database, _| {
            database.execute(
                "INSERT INTO analysis_runs SELECT id,attempts,?1,?2,'running' FROM analysis_jobs WHERE id=?3 AND status='running'",
                params![serde_json::to_string(&model_info)?, SCHEMA_VERSION, input.job_id],
            )?;
            Ok(())
        })?;
        let schema = analysis::schema();
        for (index, batch) in batches.iter().enumerate() {
            let message = format!(
                "Extrayendo hechos · bloque {} de {}",
                index + 1,
                batches.len()
            );
            store.with_world(world, |database, _| {
                database.execute(
                    "UPDATE analysis_jobs SET message=?1 WHERE id=?2 AND status='running'",
                    params![message, input.job_id],
                )?;
                Ok(())
            })?;
            let output = provider.infer(model, &schema, INSTRUCTIONS, batch).await?;
            let (mut validated, omitted) = analysis::validate(&output, batch, input)?;
            partial |= omitted > 0;
            facts.append(&mut validated);
        }
    }
    store.with_world(world, |database, _| {
        analysis::apply(database, input, &facts, partial)
    })
}
