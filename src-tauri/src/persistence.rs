use crate::assets::{cartography, Cartography};
use crate::error::{AppError, Result};
use crate::records::{filters, relations, resources, Relation, Resource, ResourceFilter};
use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    fs::{self, File, OpenOptions},
    io::{Read, Write},
    path::{Component, Path, PathBuf, Prefix},
    sync::Mutex,
    time::Duration,
};
use uuid::Uuid;

const FORMAT_VERSION: u32 = 1;
const MIGRATIONS: [&str; 6] = [
    include_str!("../migrations/001-world.sql"),
    include_str!("../migrations/002-relations.sql"),
    include_str!("../migrations/003-timeline.sql"),
    include_str!("../migrations/004-assets.sql"),
    include_str!("../migrations/005-analysis.sql"),
    include_str!("../migrations/006-checkpoint-navigation.sql"),
];
const MANIFEST: &str = "proyecto.scriba";
const DATABASE: &str = "narrativa.sqlite";
const MAX_TITLE: usize = 120;
const MAX_DRAFT_BYTES: usize = 8_000_000;

pub struct Store {
    app_dir: PathBuf,
    open_worlds: Mutex<HashMap<Uuid, OpenWorld>>,
}

struct OpenWorld {
    path: PathBuf,
    _process_lock: File,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Manifest {
    world_id: Uuid,
    format_version: u32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorldSummary {
    pub id: Uuid,
    pub name: String,
    pub last_opened: String,
    pub has_map: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorldView {
    pub summary: WorldSummary,
    pub documents: Vec<Document>,
    pub resources: Vec<Resource>,
    pub relations: Vec<Relation>,
    pub filters: Vec<ResourceFilter>,
    pub cartography: Cartography,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub id: Uuid,
    pub title: String,
    pub version: i64,
    pub body: Value,
    pub selection: Selection,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct Selection {
    pub from: u32,
    pub to: u32,
    pub scroll_top: u32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Draft {
    pub document_id: Uuid,
    pub expected_version: i64,
    pub title: String,
    pub body: Value,
    pub selection: Selection,
}

impl Store {
    pub fn new(app_dir: PathBuf) -> Result<Self> {
        fs::create_dir_all(&app_dir)?;
        let store = Self {
            app_dir: local_directory(&app_dir)?,
            open_worlds: Mutex::new(HashMap::new()),
        };
        store.catalog()?.execute_batch(
            "CREATE TABLE IF NOT EXISTS recent_worlds (
                id TEXT PRIMARY KEY,
                path TEXT NOT NULL,
                name TEXT NOT NULL,
                last_opened TEXT NOT NULL
            );",
        )?;
        Ok(store)
    }

    fn catalog(&self) -> Result<Connection> {
        let path = self.app_dir.join("recent.sqlite");
        regular_file_if_present(&path)?;
        connect(&path, true)
    }

    pub fn list(&self) -> Result<Vec<WorldSummary>> {
        let catalog = self.catalog()?;
        let mut statement = catalog.prepare(
            "SELECT id, name, last_opened, path FROM recent_worlds ORDER BY last_opened DESC, name",
        )?;
        let rows: Vec<_> = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get::<_, String>(3)?,
                ))
            })?
            .collect::<rusqlite::Result<_>>()?;
        rows.into_iter()
            .map(|(id, name, last_opened, path)| {
                Ok(WorldSummary {
                    id: uuid(&id)?,
                    name,
                    last_opened,
                    has_map: recent_has_map(Path::new(&path), &id).unwrap_or(false),
                })
            })
            .collect()
    }

    pub fn create(
        &self,
        name: &str,
        seed: Option<&str>,
        directory: Option<&Path>,
    ) -> Result<WorldView> {
        let name = if name.trim().is_empty() {
            "Mundo sin título"
        } else {
            title(name)?
        };
        let seed = seed.map(str::trim).filter(|text| !text.is_empty());
        if seed.is_some_and(|text| text.len() > 30_000) {
            return Err(AppError::new(
                "seed_size",
                "La idea inicial es demasiado larga.",
            ));
        }
        let default_directory = self.app_dir.join("mundos");
        if directory.is_none() {
            fs::create_dir_all(&default_directory)?;
        }
        let parent = local_directory(directory.unwrap_or(&default_directory))?;
        let id = Uuid::new_v4();
        let path = parent.join(format!("Scriba-{id}"));
        fs::create_dir(&path)?;
        fs::create_dir(path.join("recursos"))?;
        fs::create_dir(path.join("recursos").join("blobs"))?;
        fs::create_dir(path.join("respaldos"))?;
        let mut database = connect(&path.join(DATABASE), true)?;
        let transaction = database.transaction()?;
        for migration in MIGRATIONS {
            transaction.execute_batch(migration)?;
        }
        transaction.execute(
            "INSERT INTO world_meta VALUES (?1, ?2)",
            params![id.to_string(), name],
        )?;
        let story = Uuid::new_v4().to_string();
        transaction.execute("INSERT INTO stories VALUES (?1, 'Historia 1', 0)", [&story])?;
        transaction.execute(
            "INSERT INTO documents (id, story_id, title, reading_order, body_json, body_text) VALUES (?1, ?2, 'Capítulo 1', 0, ?3, '')",
            params![Uuid::new_v4().to_string(), story, empty_document().to_string()],
        )?;
        if let Some(seed) = seed {
            let name: String = seed
                .lines()
                .next()
                .unwrap_or(seed)
                .chars()
                .take(MAX_TITLE)
                .collect();
            transaction.execute(
                "INSERT INTO resources (id, kind, name, description) VALUES (?1, 'idea', ?2, ?3)",
                params![Uuid::new_v4().to_string(), name, seed],
            )?;
        }
        transaction.commit()?;
        drop(database);
        let mut manifest = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(path.join(MANIFEST))?;
        manifest.write_all(&serde_json::to_vec_pretty(&Manifest {
            world_id: id,
            format_version: FORMAT_VERSION,
        })?)?;
        manifest.sync_all()?;
        self.open_path(&path, Some(id))
    }

    pub fn open_registered(&self, id: Uuid) -> Result<WorldView> {
        let path: Option<String> = self
            .catalog()?
            .query_row(
                "SELECT path FROM recent_worlds WHERE id = ?1",
                [id.to_string()],
                |row| row.get(0),
            )
            .optional()?;
        let path = path
            .ok_or_else(|| AppError::new("world_missing", "Este mundo ya no está en recientes."))?;
        self.open_path(Path::new(&path), Some(id))
    }

    pub fn open_path(&self, path: &Path, expected_id: Option<Uuid>) -> Result<WorldView> {
        let path = local_directory(path)?;
        let manifest_path = path.join(MANIFEST);
        ensure_regular_file(&manifest_path)?;
        let mut bytes = Vec::new();
        File::open(manifest_path)?
            .take(8193)
            .read_to_end(&mut bytes)?;
        if bytes.len() > 8192 {
            return Err(AppError::new(
                "manifest",
                "El manifiesto del proyecto no es válido.",
            ));
        }
        let manifest: Manifest = serde_json::from_slice(&bytes)?;
        let id = manifest.world_id;
        if manifest.format_version != FORMAT_VERSION
            || expected_id.is_some_and(|expected| expected != id)
        {
            return Err(AppError::new(
                "world_format",
                "El proyecto tiene otra identidad o una versión incompatible.",
            ));
        }
        let mut worlds = self.open_worlds.lock().map_err(|_| AppError::storage())?;
        let already_open = worlds.get(&id);
        if already_open.is_some_and(|world| world.path != path) {
            return Err(AppError::new(
                "world_open",
                "Ya hay una copia de este mundo abierta.",
            ));
        }
        let lock = if already_open.is_none() {
            let lock_path = path.join(".scriba.lock");
            regular_file_if_present(&lock_path)?;
            let lock = OpenOptions::new()
                .read(true)
                .write(true)
                .create(true)
                .truncate(false)
                .open(lock_path)?;
            lock.try_lock().map_err(|_| {
                AppError::new("world_open", "Otro proceso tiene este mundo abierto.")
            })?;
            Some(lock)
        } else {
            None
        };
        let database = world_database(&path, id, true)?;
        let name = database
            .query_row(
                "SELECT name FROM world_meta WHERE id = ?1",
                [id.to_string()],
                |row| row.get::<_, String>(0),
            )
            .optional()?
            .ok_or_else(|| {
                AppError::new("world_identity", "La base de datos pertenece a otro mundo.")
            })?;
        let last_opened: String =
            database.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now')", [], |row| {
                row.get(0)
            })?;
        let cartography = cartography(&database)?;
        let view = WorldView {
            documents: documents(&database)?,
            resources: resources(&database)?,
            relations: relations(&database)?,
            filters: filters(&database)?,
            summary: WorldSummary {
                id,
                name,
                last_opened,
                has_map: cartography.map.is_some(),
            },
            cartography,
        };
        self.catalog()?.execute(
            "INSERT INTO recent_worlds VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(id) DO UPDATE SET path=excluded.path, name=excluded.name, last_opened=excluded.last_opened",
            params![id.to_string(), path.to_str().ok_or_else(AppError::storage)?, view.summary.name, view.summary.last_opened],
        )?;
        if let Some(lock) = lock {
            worlds.insert(
                id,
                OpenWorld {
                    path,
                    _process_lock: lock,
                },
            );
        }
        Ok(view)
    }

    pub fn close(&self, id: Uuid) -> Result<()> {
        self.open_worlds
            .lock()
            .map_err(|_| AppError::storage())?
            .remove(&id);
        Ok(())
    }

    pub fn forget(&self, id: Uuid) -> Result<()> {
        self.catalog()?
            .execute("DELETE FROM recent_worlds WHERE id = ?1", [id.to_string()])?;
        Ok(())
    }

    pub fn rename(&self, id: Uuid, name: &str) -> Result<()> {
        let name = title(name)?;
        self.with_world(id, |database, _| {
            database.execute(
                "UPDATE world_meta SET name = ?1 WHERE id = ?2",
                params![name, id.to_string()],
            )?;
            self.catalog()?.execute(
                "UPDATE recent_worlds SET name = ?1 WHERE id = ?2",
                params![name, id.to_string()],
            )?;
            Ok(())
        })
    }

    pub fn save_draft(&self, world_id: Uuid, draft: Draft) -> Result<i64> {
        let title = title(&draft.title)?;
        let body = draft.body.to_string();
        if body.len() > MAX_DRAFT_BYTES {
            return Err(AppError::new(
                "draft_size",
                "El capítulo supera el tamaño admitido.",
            ));
        }
        if draft.body["type"] != "doc" || !draft.body["content"].is_array() {
            return Err(AppError::new(
                "draft_format",
                "El capítulo tiene un formato incorrecto.",
            ));
        }
        let text = document_text(&draft.body)?;
        let selection = serde_json::to_string(&draft.selection)?;
        self.with_world(world_id, |database, _| {
            let version = database.query_row(
                "UPDATE documents SET title=?1, body_json=?2, body_text=?3, selection_json=?4, draft_version=draft_version+1
                 WHERE id=?5 AND draft_version=?6 RETURNING draft_version",
                params![title, body, text, selection, draft.document_id.to_string(), draft.expected_version],
                |row| row.get(0),
            ).optional()?;
            version.ok_or_else(|| AppError::new("draft_conflict", "El borrador cambió. Reabre el mundo antes de volver a guardar."))
        })
    }

    pub fn backup(&self, world_id: Uuid) -> Result<()> {
        self.with_world(world_id, |database, path| save_backup(database, path))
    }

    pub fn with_world<T>(
        &self,
        id: Uuid,
        work: impl FnOnce(&mut Connection, &Path) -> Result<T>,
    ) -> Result<T> {
        let worlds = self.open_worlds.lock().map_err(|_| AppError::storage())?;
        let world = worlds
            .get(&id)
            .ok_or_else(|| AppError::new("world_closed", "Abre el mundo para continuar."))?;
        let mut database = world_database(&world.path, id, false)?;
        work(&mut database, &world.path)
    }
}

pub fn title(value: &str) -> Result<&str> {
    let value = value.trim();
    if value.is_empty() || value.chars().count() > MAX_TITLE || value.chars().any(char::is_control)
    {
        return Err(AppError::new(
            "title",
            "Escribe un título de 1 a 120 caracteres.",
        ));
    }
    Ok(value)
}

pub fn uuid(value: &str) -> Result<Uuid> {
    Uuid::parse_str(value).map_err(|_| AppError::storage())
}

pub fn empty_document() -> Value {
    json!({ "type": "doc", "content": [{ "type": "paragraph" }] })
}

fn document_text(body: &Value) -> Result<String> {
    fn visit(node: &Value, text: &mut String, depth: usize) -> Result<()> {
        if depth > 40 || !node.is_object() || !node["type"].is_string() {
            return Err(AppError::new(
                "draft_format",
                "El capítulo contiene un bloque incorrecto.",
            ));
        }
        if let Some(value) = node["text"].as_str() {
            text.push_str(value);
        }
        if let Some(children) = node["content"].as_array() {
            for child in children {
                visit(child, text, depth + 1)?;
            }
        }
        if matches!(
            node["type"].as_str(),
            Some("paragraph" | "heading" | "hardBreak")
        ) {
            text.push('\n');
        }
        Ok(())
    }

    let mut text = String::new();
    visit(body, &mut text, 0)?;
    text.truncate(text.trim_end().len());
    Ok(text)
}

fn documents(database: &Connection) -> Result<Vec<Document>> {
    let mut statement = database.prepare(
        "SELECT id, title, draft_version, body_json, selection_json FROM documents ORDER BY reading_order",
    )?;
    let rows: Vec<_> = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get(1)?,
                row.get(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        })?
        .collect::<rusqlite::Result<_>>()?;
    rows.into_iter()
        .map(|(id, title, version, body, selection)| {
            Ok(Document {
                id: uuid(&id)?,
                title,
                version,
                body: serde_json::from_str(&body)?,
                selection: serde_json::from_str(&selection)?,
            })
        })
        .collect()
}

fn save_backup(database: &Connection, path: &Path) -> Result<()> {
    let folder = local_directory(&path.join("respaldos"))?;
    if folder.parent() != Some(path) {
        return Err(AppError::new(
            "world_path",
            "La carpeta de respaldos se encuentra fuera del mundo.",
        ));
    }
    let id = Uuid::new_v4();
    let temporary = folder.join(format!(".{id}.tmp"));
    File::create_new(&temporary)?;
    let mut target = connect(&temporary, false)?;
    rusqlite::backup::Backup::new(database, &mut target)?.run_to_completion(
        100,
        Duration::from_millis(20),
        None,
    )?;
    target.pragma_update(None, "journal_mode", "DELETE")?;
    drop(target);
    fs::rename(temporary, folder.join(format!("{id}.sqlite")))?;
    Ok(())
}

fn recent_has_map(path: &Path, world_id: &str) -> Result<bool> {
    let path = local_directory(path)?;
    let db_path = path.join(DATABASE);
    ensure_regular_file(&db_path)?;
    for suffix in ["-wal", "-shm", "-journal"] {
        regular_file_if_present(&path.join(format!("{DATABASE}{suffix}")))?;
    }
    let database = Connection::open_with_flags(
        db_path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NOFOLLOW,
    )?;
    database.busy_timeout(Duration::ZERO)?;
    database.pragma_update(None, "trusted_schema", false)?;
    Ok(database.query_row(
        "SELECT EXISTS(SELECT 1 FROM world_map, world_meta WHERE world_meta.id=?1)",
        [world_id],
        |row| row.get(0),
    )?)
}

fn connect(path: &Path, create: bool) -> Result<Connection> {
    let flags = OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NOFOLLOW;
    let flags = if create {
        flags | OpenFlags::SQLITE_OPEN_CREATE
    } else {
        flags
    };
    let connection = Connection::open_with_flags(path, flags)?;
    connection.busy_timeout(Duration::from_secs(4))?;
    connection.pragma_update(None, "foreign_keys", true)?;
    Ok(connection)
}

fn world_database(path: &Path, id: Uuid, allow_migration: bool) -> Result<Connection> {
    if local_directory(path)? != path {
        return Err(AppError::new(
            "world_path",
            "La ubicación del mundo cambió mientras estaba abierto.",
        ));
    }
    let database_path = path.join(DATABASE);
    ensure_regular_file(&database_path)?;
    regular_file_if_present(&path.join("narrativa.sqlite-wal"))?;
    regular_file_if_present(&path.join("narrativa.sqlite-shm"))?;
    regular_file_if_present(&path.join("narrativa.sqlite-journal"))?;
    let mut database = connect(&database_path, false)?;
    database.pragma_update(None, "trusted_schema", false)?;
    let version =
        database.pragma_query_value(None, "user_version", |row| row.get::<_, u32>(0))? as usize;
    if version == 0
        || version > MIGRATIONS.len()
        || (!allow_migration && version != MIGRATIONS.len())
    {
        return Err(AppError::new(
            "schema_version",
            "Este esquema de Scriba requiere otra versión de la aplicación.",
        ));
    }
    let matches: bool = database.query_row(
        "SELECT EXISTS(SELECT 1 FROM world_meta WHERE id=?1)",
        [id.to_string()],
        |row| row.get(0),
    )?;
    if !matches {
        return Err(AppError::new(
            "world_identity",
            "La base de datos pertenece a otro mundo.",
        ));
    }
    if version < MIGRATIONS.len() {
        save_backup(&database, path)?;
        let transaction = database.transaction()?;
        for migration in &MIGRATIONS[version..] {
            transaction.execute_batch(migration)?;
        }
        transaction.commit()?;
    }
    database.pragma_update(None, "journal_mode", "WAL")?;
    database.pragma_update(None, "synchronous", "FULL")?;
    Ok(database)
}

pub fn local_directory(path: &Path) -> Result<PathBuf> {
    let metadata = fs::symlink_metadata(path)?;
    if !metadata.is_dir() || redirected(&metadata) {
        return Err(AppError::new(
            "world_path",
            "Selecciona una carpeta local sin redirecciones.",
        ));
    }
    let path = fs::canonicalize(path)?;
    if !matches!(path.components().next(), Some(Component::Prefix(prefix)) if matches!(prefix.kind(), Prefix::Disk(_) | Prefix::VerbatimDisk(_)))
    {
        return Err(AppError::new(
            "world_path",
            "Selecciona una carpeta en un disco local.",
        ));
    }
    Ok(path)
}

pub fn ensure_regular_file(path: &Path) -> Result<()> {
    let metadata = fs::symlink_metadata(path)?;
    if metadata.is_file() && !redirected(&metadata) {
        Ok(())
    } else {
        Err(AppError::new(
            "world_path",
            "El proyecto contiene un archivo redirigido o incompatible.",
        ))
    }
}

pub fn regular_file_if_present(path: &Path) -> Result<()> {
    match fs::symlink_metadata(path) {
        Ok(_) => ensure_regular_file(path),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.into()),
    }
}

fn redirected(metadata: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    metadata.file_attributes() & 0x0400 != 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn draft_and_seed_survive_reopening_and_backup() {
        let temp = tempfile::tempdir().unwrap();
        let app = temp.path().join("app");
        let store = Store::new(app.clone()).unwrap();
        let world = store
            .create("Veren", Some("Un puente sin guardias."), None)
            .unwrap();
        let world_id = world.summary.id;
        let chapter = &world.documents[0];
        let body = json!({
            "type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Elira cruza."}]}]
        });
        let request = || Draft {
            document_id: chapter.id,
            title: chapter.title.clone(),
            expected_version: 0,
            body: body.clone(),
            selection: Selection {
                from: 3,
                to: 3,
                scroll_top: 14,
            },
        };
        assert_eq!(store.save_draft(world_id, request()).unwrap(), 1);
        assert_eq!(
            store.save_draft(world_id, request()).unwrap_err().code,
            "draft_conflict"
        );
        store.backup(world_id).unwrap();
        store.rename(world_id, "Veren de invierno").unwrap();
        drop(store);

        let store = Store::new(app).unwrap();
        let world = store.open_registered(world_id).unwrap();
        assert_eq!(world.summary.name, "Veren de invierno");
        assert_eq!(world.documents[0].body, body);
        assert_eq!(world.documents[0].selection.scroll_top, 14);
        assert_eq!(world.resources[0].description, "Un puente sin guardias.");
        store
            .with_world(world_id, |_, path| {
                let backup = fs::read_dir(path.join("respaldos"))?
                    .next()
                    .unwrap()?
                    .path();
                let database = connect(&backup, false)?;
                let saved: String =
                    database.query_row("SELECT body_text FROM documents", [], |row| row.get(0))?;
                assert_eq!(saved, "Elira cruza.");
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn blank_worlds_are_independent_and_recent_removal_preserves_files() {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::new(temp.path().join("app")).unwrap();
        let first = store.create("", None, None).unwrap();
        let second = store.create("Otro mundo", None, None).unwrap();
        assert!(first.resources.is_empty());
        assert_eq!(first.documents[0].body, empty_document());
        assert_ne!(first.documents[0].id, second.documents[0].id);
        let path = store
            .with_world(first.summary.id, |_, path| Ok(path.to_path_buf()))
            .unwrap();
        store.close(first.summary.id).unwrap();
        store.forget(first.summary.id).unwrap();
        assert_eq!(store.list().unwrap().len(), 1);
        assert!(path.join(DATABASE).is_file());
        assert_eq!(
            store.open_path(&path, None).unwrap().summary.id,
            first.summary.id
        );
    }

    #[test]
    fn migrating_an_existing_world_keeps_its_data_and_creates_a_backup() {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::new(temp.path().join("catalog")).unwrap();
        let path = temp.path().join("old-world");
        fs::create_dir(&path).unwrap();
        fs::create_dir(path.join("respaldos")).unwrap();
        let world_id = Uuid::new_v4();
        let manifest = Manifest {
            world_id,
            format_version: FORMAT_VERSION,
        };
        fs::write(path.join(MANIFEST), serde_json::to_vec(&manifest).unwrap()).unwrap();
        let database = connect(&path.join(DATABASE), true).unwrap();
        database.execute_batch(MIGRATIONS[0]).unwrap();
        database
            .execute(
                "INSERT INTO world_meta VALUES (?1, 'Veren antiguo')",
                [world_id.to_string()],
            )
            .unwrap();
        database
            .execute(
                "INSERT INTO resources (id,kind,name) VALUES (?1,'place','Arven')",
                [Uuid::new_v4().to_string()],
            )
            .unwrap();
        drop(database);
        let migrated = store.open_path(&path, None).unwrap();
        assert_eq!(migrated.summary.name, "Veren antiguo");
        assert_eq!(migrated.resources[0].name, "Arven");
        assert_eq!(fs::read_dir(path.join("respaldos")).unwrap().count(), 1);
        store
            .with_world(world_id, |database, _| {
                let version: u32 =
                    database.pragma_query_value(None, "user_version", |row| row.get(0))?;
                assert_eq!(version as usize, MIGRATIONS.len());
                Ok(())
            })
            .unwrap();
    }
}
