mod analysis;
mod assets;
mod commands;
mod error;
mod jobs;
mod ollama;
mod persistence;
mod records;
mod temporal;

use serde::Serialize;
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: &'static str,
    local: bool,
}

#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo {
        version: env!("CARGO_PKG_VERSION"),
        local: true,
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app.path().app_local_data_dir()?;
            #[cfg(debug_assertions)]
            let data_dir =
                std::env::var_os("SCRIBA_E2E_HOME").map_or(data_dir, std::path::PathBuf::from);
            app.manage(persistence::Store::new(data_dir)?);
            app.manage(jobs::Jobs::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            commands::list_worlds,
            commands::create_world,
            commands::locate_world,
            commands::open_world,
            commands::close_world,
            commands::forget_world,
            commands::rename_world,
            commands::save_draft,
            commands::backup_world,
            commands::create_chapter,
            commands::create_resource,
            commands::create_filter,
            commands::update_resource,
            commands::link_resources,
            commands::list_timeline,
            commands::create_checkpoint,
            commands::get_checkpoint,
            commands::get_cartography,
            commands::import_image,
            commands::read_asset,
            commands::save_marker,
            commands::analysis_settings,
            commands::select_model,
            commands::test_model,
            commands::get_facts,
            commands::list_issues,
            commands::resolve_issue,
            commands::retry_analysis,
            commands::cancel_analysis,
        ])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar Scriba");
}

#[cfg(test)]
mod tests {
    use super::app_info;
    use serde_json::Value;

    #[test]
    fn app_info_identifies_the_local_application() {
        let info = app_info();
        assert!(info.local);
        assert_eq!(info.version, env!("CARGO_PKG_VERSION"));
    }

    #[test]
    fn veren_fixture_distinguishes_death_from_ambiguous_mentions() {
        let fixture: Value =
            serde_json::from_str(include_str!("../../tests/fixtures/veren.json")).unwrap();
        let resources = fixture["resources"].as_array().unwrap();
        assert_eq!(resources.len(), 3);
        let fragments = fixture["fragments"].as_array().unwrap();
        assert_eq!(fragments[0]["expectedVitalStatus"], "dead");
        assert_eq!(fragments[1]["expectedVitalStatus"], "alive");
        assert!(fragments[2]["expectedVitalStatus"].is_null());
        assert!(fragments[3]["expectedVitalStatus"].is_null());
    }
}
