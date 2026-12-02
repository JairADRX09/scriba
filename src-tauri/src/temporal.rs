use crate::{
    assets::{cartography, Cartography},
    error::{AppError, Result},
    persistence::{title, uuid, Document, Store},
    records::{filters, relations, resources, Relation, Resource, ResourceFilter},
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use uuid::Uuid;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EventPoint {
    pub resource_id: Uuid,
    pub checkpoint_id: Uuid,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub resources: Vec<Resource>,
    pub relations: Vec<Relation>,
    pub events: Vec<EventPoint>,
    #[serde(default)]
    pub cartography: Cartography,
    #[serde(default)]
    pub filters: Vec<ResourceFilter>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Checkpoint {
    pub id: Uuid,
    pub title: String,
    pub date: Option<String>,
    pub position: i64,
    pub status: String,
    pub message: Option<String>,
    pub chapter: Option<ChapterReference>,
    pub resource_ids: Vec<Uuid>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChapterReference {
    pub id: Uuid,
    pub title: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Timeline {
    pub checkpoints: Vec<Checkpoint>,
    pub events: Vec<EventPoint>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Historical {
    pub checkpoint: Checkpoint,
    pub snapshot: Snapshot,
    pub documents: Vec<Document>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NewCheckpoint {
    pub request_id: Uuid,
    pub title: String,
    pub date: Option<String>,
    pub events: Vec<Uuid>,
    #[serde(default)]
    pub chapter_id: Option<Uuid>,
    #[serde(default)]
    pub resource_ids: Vec<Uuid>,
}

impl Store {
    pub fn timeline(&self, world: Uuid) -> Result<Timeline> {
        self.with_world(world, |database, _| timeline(database))
    }

    pub fn checkpoint(&self, world: Uuid, checkpoint: Uuid) -> Result<Historical> {
        self.with_world(world, |database, _| historical(database, checkpoint))
    }

    pub fn create_checkpoint(&self, world: Uuid, request: NewCheckpoint) -> Result<Timeline> {
        let name = if request.title.trim().is_empty() {
            None
        } else {
            Some(title(&request.title)?)
        };
        let date = request
            .date
            .as_deref()
            .map(str::trim)
            .filter(|date| !date.is_empty())
            .map(title)
            .transpose()?;
        if request.events.len() > 200 || request.resource_ids.len() > 200 {
            return Err(AppError::new(
                "checkpoint_events",
                "Selecciona hasta 200 recursos y 200 acontecimientos para este checkpoint.",
            ));
        }
        self.with_world(world, |database, _| {
            let transaction = database.transaction()?;
            let checkpoint = request.request_id.to_string();
            let exists: bool = transaction.query_row("SELECT EXISTS(SELECT 1 FROM checkpoints WHERE id=?1)", [&checkpoint], |row| row.get(0))?;
            if exists {
                return timeline(&transaction);
            }
            let chapter = match request.chapter_id {
                Some(id) => {
                    let id = id.to_string();
                    let exists: bool = transaction.query_row(
                        "SELECT EXISTS(SELECT 1 FROM documents WHERE id=?1)", [&id], |row| row.get(0),
                    )?;
                    if !exists {
                        return Err(AppError::new("checkpoint_chapter", "El capítulo no pertenece a este mundo."));
                    }
                    Some(id)
                }
                None => transaction.query_row(
                    "SELECT d.id FROM documents d JOIN stories s ON d.story_id=s.id
                     ORDER BY (trim(d.body_text)<>'') DESC,s.reading_order DESC,d.reading_order DESC LIMIT 1",
                    [], |row| row.get::<_, String>(0),
                ).optional()?,
            };
            let position: i64 = transaction.query_row("SELECT COALESCE(MAX(position),0)+1 FROM temporal_points", [], |row| row.get(0))?;
            let label = name.map(str::to_owned).unwrap_or_else(|| format!("Checkpoint {position}"));
            let point = Uuid::new_v4().to_string();
            let revision = Uuid::new_v4().to_string();
            transaction.execute("INSERT INTO temporal_points VALUES (?1,?2,?3,?4)", params![point, position, date, label])?;
            transaction.execute("INSERT INTO checkpoints (id,point_id,chapter_id) VALUES (?1,?2,?3)", params![checkpoint, point, chapter])?;
            for event in &request.events {
                let changed = transaction.execute(
                    "INSERT INTO event_points SELECT id, ?2 FROM resources WHERE id=?1 AND kind='event'
                     ON CONFLICT(resource_id) DO NOTHING",
                    params![event.to_string(), point],
                )?;
                if changed == 0 {
                    return Err(AppError::new("checkpoint_events", "Algún acontecimiento ya tiene un punto o dejó de ser válido."));
                }
            }
            let mut seen = HashSet::new();
            for resource in request.resource_ids.into_iter().chain(request.events).filter(|resource| seen.insert(*resource)) {
                let added = transaction.execute(
                    "INSERT INTO checkpoint_resources SELECT ?1,id FROM resources WHERE id=?2",
                    params![checkpoint,resource.to_string()],
                )?;
                if added == 0 {
                    return Err(AppError::new("checkpoint_resource", "Una ficha seleccionada no pertenece a este mundo."));
                }
            }
            let frozen = Snapshot { resources: resources(&transaction)?, relations: relations(&transaction)?, events: event_points(&transaction)?, cartography: cartography(&transaction)?, filters: filters(&transaction)? };
            let snapshot = serde_json::to_string(&frozen)?;
            let chapters = freeze_documents(&transaction)?;
            let hash = format!("{:x}", Sha256::digest(serde_json::to_vec(&(&snapshot, &chapters))?));
            transaction.execute("INSERT INTO checkpoint_revisions VALUES (?1,?2,1,?3,?4)",
                params![revision, checkpoint, snapshot, hash])?;
            for (order, chapter) in chapters.iter().enumerate() {
                transaction.execute("INSERT INTO checkpoint_documents VALUES (?1,?2,?3)", params![revision, chapter, order as i64])?;
            }
            transaction.execute(
                "INSERT INTO analysis_jobs (id,checkpoint_revision_id,status) VALUES (?1,?2,'queued')",
                params![Uuid::new_v4().to_string(), revision],
            )?;
            transaction.execute(
                "INSERT INTO audit_log (checkpoint_id,actor,action,detail) VALUES (?1,'author','checkpoint_created',?2)",
                params![checkpoint, hash],
            )?;
            transaction.commit()?;
            timeline(database)
        })
    }
}

fn freeze_documents(database: &Connection) -> Result<Vec<String>> {
    let mut statement = database.prepare(
        "SELECT d.id,d.title,d.body_json,d.body_text FROM documents d JOIN stories s ON d.story_id=s.id
         ORDER BY s.reading_order,d.reading_order",
    )?;
    let documents: Vec<_> = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
            ))
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut revisions = Vec::with_capacity(documents.len());
    for (id, title, body, text) in documents {
        let hash = format!(
            "{:x}",
            Sha256::digest(serde_json::to_vec(&(&title, &body))?)
        );
        database.execute(
            "INSERT INTO document_revisions VALUES (?1,?2,?3,?4,?5,?6)
             ON CONFLICT(document_id,content_hash) DO NOTHING",
            params![Uuid::new_v4().to_string(), id, hash, title, body, text],
        )?;
        let revision = database.query_row(
            "SELECT id FROM document_revisions WHERE document_id=?1 AND content_hash=?2",
            params![id, hash],
            |row| row.get(0),
        )?;
        revisions.push(revision);
    }
    Ok(revisions)
}

fn event_points(database: &Connection) -> Result<Vec<EventPoint>> {
    let mut statement = database.prepare(
        "SELECT ep.resource_id,c.id FROM event_points ep JOIN checkpoints c ON ep.point_id=c.point_id ORDER BY ep.resource_id",
    )?;
    let rows: Vec<(String, String)> = statement
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;
    rows.into_iter()
        .map(|(resource, checkpoint)| {
            Ok(EventPoint {
                resource_id: uuid(&resource)?,
                checkpoint_id: uuid(&checkpoint)?,
            })
        })
        .collect()
}

fn timeline(database: &Connection) -> Result<Timeline> {
    let mut statement = database.prepare(
        "SELECT c.id,p.label,p.fictional_date,p.position,j.status,j.message, focus.document_id,focus.title,
            (SELECT json_group_array(link.resource_id) FROM checkpoint_resources link WHERE link.checkpoint_id=c.id)
         FROM checkpoints c JOIN temporal_points p ON c.point_id=p.id
         JOIN checkpoint_revisions r ON c.id=r.checkpoint_id AND r.revision_number=1
         JOIN analysis_jobs j ON r.id=j.checkpoint_revision_id
         LEFT JOIN document_revisions focus ON focus.document_id=c.chapter_id AND focus.id IN (
            SELECT document_revision_id FROM checkpoint_documents WHERE checkpoint_revision_id=(
                SELECT id FROM checkpoint_revisions WHERE checkpoint_id=c.id ORDER BY revision_number DESC LIMIT 1
            )
         )
         ORDER BY p.position",
    )?;
    let rows: Vec<_> = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get(1)?,
                row.get(2)?,
                row.get(3)?,
                row.get(4)?,
                row.get(5)?,
                row.get::<_, Option<String>>(6)?
                    .zip(row.get::<_, Option<String>>(7)?),
                row.get::<_, String>(8)?,
            ))
        })?
        .collect::<rusqlite::Result<_>>()?;
    let checkpoints = rows
        .into_iter()
        .map(
            |(id, title, date, position, status, message, chapter, resource_ids)| {
                Ok(Checkpoint {
                    id: uuid(&id)?,
                    title,
                    date,
                    position,
                    status,
                    message,
                    chapter: chapter
                        .map(|(id, title)| -> Result<_> {
                            Ok(ChapterReference {
                                id: uuid(&id)?,
                                title,
                            })
                        })
                        .transpose()?,
                    resource_ids: serde_json::from_str(&resource_ids)?,
                })
            },
        )
        .collect::<Result<Vec<_>>>()?;
    Ok(Timeline {
        checkpoints,
        events: event_points(database)?,
    })
}

fn historical(database: &Connection, checkpoint_id: Uuid) -> Result<Historical> {
    let checkpoint = timeline(database)?
        .checkpoints
        .into_iter()
        .find(|item| item.id == checkpoint_id)
        .ok_or_else(|| {
            AppError::new(
                "checkpoint_missing",
                "No se encontró el checkpoint en este mundo.",
            )
        })?;
    let (revision, snapshot): (String, String) = database.query_row(
        "SELECT id,snapshot_json FROM checkpoint_revisions WHERE checkpoint_id=?1 ORDER BY revision_number DESC LIMIT 1",
        [checkpoint_id.to_string()], |row| Ok((row.get(0)?, row.get(1)?)),
    ).optional()?.ok_or_else(AppError::storage)?;
    let mut statement = database.prepare(
        "SELECT r.document_id,r.title,r.body_json FROM checkpoint_documents m
         JOIN document_revisions r ON m.document_revision_id=r.id WHERE m.checkpoint_revision_id=?1 ORDER BY m.reading_order",
    )?;
    let rows: Vec<(String, String, String)> = statement
        .query_map([revision], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?))
        })?
        .collect::<rusqlite::Result<_>>()?;
    let documents = rows
        .into_iter()
        .map(|(id, title, body)| {
            Ok(Document {
                id: uuid(&id)?,
                title,
                version: 0,
                body: serde_json::from_str(&body)?,
                selection: Default::default(),
            })
        })
        .collect::<Result<Vec<_>>>()?;
    Ok(Historical {
        checkpoint,
        snapshot: serde_json::from_str(&snapshot)?,
        documents,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{persistence::Draft, records::ResourceKind};
    use serde_json::json;

    fn request(id: Uuid) -> NewCheckpoint {
        NewCheckpoint {
            request_id: id,
            title: String::new(),
            date: None,
            events: Vec::new(),
            chapter_id: None,
            resource_ids: Vec::new(),
        }
    }

    #[test]
    fn history_keeps_identity_documents_and_frozen_input() {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::new(temp.path().join("app")).unwrap();
        let world = store.create("Veren", None, None).unwrap();
        let id = world.summary.id;
        let mut elira = store
            .new_resource(id, ResourceKind::Character, "Elira", None)
            .unwrap();
        elira.occupation = "Mensajera".into();
        let mut elira = store.update_resource(id, elira).unwrap();
        let first = Uuid::new_v4();
        let second = Uuid::new_v4();
        store.create_checkpoint(id, request(first)).unwrap();
        elira.occupation = "Consejera".into();
        store.update_resource(id, elira).unwrap();
        let body = json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Elira aceptó."}]}]});
        store
            .save_draft(
                id,
                Draft {
                    document_id: world.documents[0].id,
                    expected_version: 0,
                    title: "Capítulo 1".to_owned(),
                    body: body.clone(),
                    selection: Default::default(),
                },
            )
            .unwrap();
        store.create_checkpoint(id, request(second)).unwrap();
        assert_eq!(
            store
                .create_checkpoint(id, request(second))
                .unwrap()
                .checkpoints
                .len(),
            2
        );
        let a = store.checkpoint(id, first).unwrap();
        let b = store.checkpoint(id, second).unwrap();
        assert_eq!(a.snapshot.resources[0].id, b.snapshot.resources[0].id);
        assert_eq!(a.snapshot.resources[0].occupation, "Mensajera");
        assert_eq!(b.snapshot.resources[0].occupation, "Consejera");
        assert_ne!(a.documents[0].body, body);
        assert_eq!(b.documents[0].body, body);
        assert_eq!(store.open_registered(id).unwrap().documents[0].body, body);
    }

    #[test]
    fn checkpoint_opens_the_selected_chapter_and_links_filtered_resources() {
        let temp = tempfile::tempdir().unwrap();
        let app = temp.path().join("app");
        let store = Store::new(app.clone()).unwrap();
        let view = store.create("Veren", None, None).unwrap();
        let world = view.summary.id;
        let first = view.documents[0].id;
        let language = store.new_filter(world, "Lenguas").unwrap();
        assert_eq!(
            store.new_filter(world, "LENGUAS").unwrap_err().code,
            "filter_exists"
        );
        let arven = store
            .new_resource(world, ResourceKind::Place, "Arven", Some(language.id))
            .unwrap();
        let point_a = Uuid::new_v4();
        let point_b = Uuid::new_v4();
        let second = store.new_chapter(world).unwrap();
        store.save_draft(world, Draft {
            document_id: first, expected_version: 0, title: "Capítulo 1".to_owned(),
            body: json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Primer capítulo."}]}]}),
            selection: Default::default(),
        }).unwrap();
        let mut entry = request(point_a);
        entry.chapter_id = Some(first);
        store.create_checkpoint(world, entry).unwrap();
        store.save_draft(world, Draft {
            document_id: second.id, expected_version: 0, title: second.title.clone(),
            body: json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Segundo capítulo."}]}]}),
            selection: Default::default(),
        }).unwrap();
        let mut entry = request(point_b);
        entry.chapter_id = Some(second.id);
        entry.resource_ids = vec![arven.id];
        store.create_checkpoint(world, entry).unwrap();
        drop(store);

        let store = Store::new(app.clone()).unwrap();
        let view = store.open_registered(world).unwrap();
        assert_eq!(view.filters[0].id, language.id);
        assert_eq!(view.resources[0].filter_ids, vec![language.id]);
        let a = store.checkpoint(world, point_a).unwrap();
        let b = store.checkpoint(world, point_b).unwrap();
        assert_eq!(a.checkpoint.chapter.unwrap().id, first);
        assert_eq!(b.checkpoint.chapter.unwrap().id, second.id);
        assert_eq!(b.checkpoint.resource_ids, vec![arven.id]);
        assert_eq!(b.documents.len(), 2);
        assert_eq!(b.snapshot.resources[0].filter_ids, vec![language.id]);

        // Recreate the version 5 schema around these manifests to exercise the upgrade.
        store
            .with_world(world, |database, _| {
                database.execute_batch(
                    "DROP TABLE resource_filter_members; DROP TABLE resource_filters;
                 DROP TABLE checkpoint_resources; ALTER TABLE checkpoints DROP COLUMN chapter_id;
                 PRAGMA user_version=5;",
                )?;
                Ok(())
            })
            .unwrap();
        drop(store);
        let store = Store::new(app).unwrap();
        store.open_registered(world).unwrap();
        let time = store.timeline(world).unwrap();
        assert_eq!(time.checkpoints[0].chapter.as_ref().unwrap().id, first);
        assert_eq!(time.checkpoints[1].chapter.as_ref().unwrap().id, second.id);
    }
}
