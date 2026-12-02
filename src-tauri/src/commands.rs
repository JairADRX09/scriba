use crate::{
    analysis::{Fact, Issue, Resolution},
    assets::{Cartography, Marker},
    error::{AppError, Result},
    jobs::{self, Settings},
    persistence::{Document, Draft, Store, WorldSummary, WorldView},
    records::{Relation, Resource, ResourceFilter, ResourceKind},
    temporal::{Historical, NewCheckpoint, Timeline},
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;
use uuid::Uuid;

#[tauri::command]
pub fn list_worlds(state: State<'_, Store>) -> Result<Vec<WorldSummary>> {
    state.list()
}

#[tauri::command]
pub async fn create_world(
    app: AppHandle,
    name: String,
    seed: Option<String>,
    choose_folder: bool,
) -> Result<Option<WorldView>> {
    tauri::async_runtime::spawn_blocking(move || {
        let folder = if choose_folder {
            let Some(path) = app
                .dialog()
                .file()
                .set_title("Elige dónde guardar el mundo")
                .blocking_pick_folder()
            else {
                return Ok(None);
            };
            Some(path.into_path().map_err(|_| AppError::storage())?)
        } else {
            None
        };
        app.state::<Store>()
            .create(&name, seed.as_deref(), folder.as_deref())
            .map(Some)
    })
    .await
    .map_err(|_| AppError::storage())?
}

#[tauri::command]
pub async fn locate_world(app: AppHandle) -> Result<Option<WorldView>> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = app
            .dialog()
            .file()
            .set_title("Abre la carpeta de un mundo de Scriba")
            .blocking_pick_folder()
        else {
            return Ok(None);
        };
        let path = path.into_path().map_err(|_| AppError::storage())?;
        let view = app.state::<Store>().open_path(&path, None)?;
        jobs::launch(&app, view.summary.id);
        Ok(Some(view))
    })
    .await
    .map_err(|_| AppError::storage())?
}

#[tauri::command]
pub fn open_world(app: AppHandle, state: State<'_, Store>, world_id: Uuid) -> Result<WorldView> {
    let view = state.open_registered(world_id)?;
    jobs::launch(&app, world_id);
    Ok(view)
}

#[tauri::command]
pub fn close_world(app: AppHandle, state: State<'_, Store>, world_id: Uuid) -> Result<()> {
    jobs::interrupt(&app, world_id);
    state.close(world_id)
}

#[tauri::command]
pub fn forget_world(state: State<'_, Store>, world_id: Uuid) -> Result<()> {
    state.forget(world_id)
}

#[tauri::command]
pub fn rename_world(state: State<'_, Store>, world_id: Uuid, name: String) -> Result<()> {
    state.rename(world_id, &name)
}

#[tauri::command]
pub fn save_draft(state: State<'_, Store>, world_id: Uuid, draft: Draft) -> Result<i64> {
    state.save_draft(world_id, draft)
}

#[tauri::command]
pub async fn backup_world(app: AppHandle, world_id: Uuid) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || app.state::<Store>().backup(world_id))
        .await
        .map_err(|_| AppError::storage())?
}

#[tauri::command]
pub fn create_chapter(state: State<'_, Store>, world_id: Uuid) -> Result<Document> {
    state.new_chapter(world_id)
}

#[tauri::command]
pub fn create_resource(
    state: State<'_, Store>,
    world_id: Uuid,
    kind: ResourceKind,
    name: String,
    filter_id: Option<Uuid>,
) -> Result<Resource> {
    state.new_resource(world_id, kind, &name, filter_id)
}

#[tauri::command]
pub fn create_filter(
    state: State<'_, Store>,
    world_id: Uuid,
    name: String,
) -> Result<ResourceFilter> {
    state.new_filter(world_id, &name)
}

#[tauri::command]
pub fn update_resource(
    state: State<'_, Store>,
    world_id: Uuid,
    resource: Resource,
) -> Result<Resource> {
    state.update_resource(world_id, resource)
}

#[tauri::command]
pub fn link_resources(
    state: State<'_, Store>,
    world_id: Uuid,
    subject_id: Uuid,
    object_id: Uuid,
    predicate: String,
    notes: String,
) -> Result<Relation> {
    state.link(world_id, subject_id, object_id, &predicate, &notes)
}

#[tauri::command]
pub fn list_timeline(state: State<'_, Store>, world_id: Uuid) -> Result<Timeline> {
    state.timeline(world_id)
}

#[tauri::command]
pub fn create_checkpoint(
    app: AppHandle,
    state: State<'_, Store>,
    world_id: Uuid,
    request: NewCheckpoint,
) -> Result<Timeline> {
    let timeline = state.create_checkpoint(world_id, request)?;
    jobs::launch(&app, world_id);
    Ok(timeline)
}

#[tauri::command]
pub fn get_checkpoint(
    state: State<'_, Store>,
    world_id: Uuid,
    checkpoint_id: Uuid,
) -> Result<Historical> {
    state.checkpoint(world_id, checkpoint_id)
}

#[tauri::command]
pub fn get_cartography(state: State<'_, Store>, world_id: Uuid) -> Result<Cartography> {
    state.cartography(world_id)
}

#[tauri::command]
pub async fn import_image(
    app: AppHandle,
    world_id: Uuid,
    resource_id: Option<Uuid>,
) -> Result<Option<Cartography>> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = app
            .dialog()
            .file()
            .set_title("Importa una referencia visual")
            .add_filter("Imágenes JPEG y PNG", &["jpg", "jpeg", "png"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = path.into_path().map_err(|_| AppError::storage())?;
        app.state::<Store>()
            .import_image(world_id, &path, resource_id)
            .map(Some)
    })
    .await
    .map_err(|_| AppError::storage())?
}

#[tauri::command]
pub async fn read_asset(
    app: AppHandle,
    world_id: Uuid,
    hash: String,
) -> Result<tauri::ipc::Response> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<Store>()
            .asset_bytes(world_id, &hash)
            .map(tauri::ipc::Response::new)
    })
    .await
    .map_err(|_| AppError::storage())?
}

#[tauri::command]
pub fn save_marker(
    state: State<'_, Store>,
    world_id: Uuid,
    marker: Option<Marker>,
) -> Result<Cartography> {
    state.marker(world_id, marker)
}

#[tauri::command]
pub async fn analysis_settings(state: State<'_, Store>, world_id: Uuid) -> Result<Settings> {
    jobs::settings(&state, world_id).await
}

#[tauri::command]
pub async fn select_model(
    app: AppHandle,
    state: State<'_, Store>,
    world_id: Uuid,
    model: Option<String>,
) -> Result<()> {
    let enabled = model.is_some();
    jobs::choose_model(&state, world_id, model).await?;
    if enabled {
        jobs::launch(&app, world_id);
    } else {
        jobs::interrupt(&app, world_id);
    }
    Ok(())
}

#[tauri::command]
pub async fn test_model(model: String) -> Result<()> {
    jobs::test_model(&model).await
}

#[tauri::command]
pub fn get_facts(
    state: State<'_, Store>,
    world_id: Uuid,
    checkpoint_id: Option<Uuid>,
) -> Result<Vec<Fact>> {
    state.facts(world_id, checkpoint_id)
}

#[tauri::command]
pub fn list_issues(state: State<'_, Store>, world_id: Uuid) -> Result<Vec<Issue>> {
    state.issues(world_id)
}

#[tauri::command]
pub fn resolve_issue(
    state: State<'_, Store>,
    world_id: Uuid,
    issue_id: Uuid,
    choice: Resolution,
    explanation: String,
) -> Result<Vec<Issue>> {
    state.resolve(world_id, issue_id, choice, &explanation)
}

#[tauri::command]
pub fn retry_analysis(
    app: AppHandle,
    state: State<'_, Store>,
    world_id: Uuid,
    checkpoint_id: Uuid,
) -> Result<()> {
    jobs::retry(&state, world_id, checkpoint_id)?;
    jobs::launch(&app, world_id);
    Ok(())
}

#[tauri::command]
pub fn cancel_analysis(
    app: AppHandle,
    state: State<'_, Store>,
    world_id: Uuid,
    checkpoint_id: Uuid,
) -> Result<()> {
    if jobs::cancel(&state, world_id, checkpoint_id)? {
        jobs::interrupt(&app, world_id);
    }
    Ok(())
}
