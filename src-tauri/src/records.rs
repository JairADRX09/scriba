use crate::{
    error::{AppError, Result},
    persistence::{empty_document, title, uuid, Document, Store},
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use uuid::Uuid;

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ResourceKind {
    Idea,
    Character,
    Place,
    Event,
    Generic,
}

impl ResourceKind {
    fn as_str(self) -> &'static str {
        match self {
            Self::Idea => "idea",
            Self::Character => "character",
            Self::Place => "place",
            Self::Event => "event",
            Self::Generic => "generic",
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Resource {
    pub id: Uuid,
    pub kind: ResourceKind,
    pub name: String,
    pub description: String,
    pub aliases: Vec<String>,
    pub occupation: String,
    pub version: i64,
    #[serde(default)]
    pub filter_ids: Vec<Uuid>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResourceFilter {
    pub id: Uuid,
    pub name: String,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(default, deny_unknown_fields)]
struct Properties {
    occupation: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Relation {
    pub id: Uuid,
    pub subject_id: Uuid,
    pub object_id: Uuid,
    pub predicate: String,
    pub notes: String,
}

impl Store {
    pub fn new_chapter(&self, world: Uuid) -> Result<Document> {
        self.with_world(world, |database, _| {
            let transaction = database.transaction()?;
            let (story, order): (String, i64) = transaction.query_row(
                "SELECT s.id, COALESCE(MAX(d.reading_order)+1,0) FROM stories s
                 LEFT JOIN documents d ON d.story_id=s.id GROUP BY s.id ORDER BY s.reading_order LIMIT 1",
                [],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )?;
            let chapter = Document {
                id: Uuid::new_v4(),
                title: format!("Capítulo {}", order + 1),
                body: empty_document(),
                version: 0,
                selection: Default::default(),
            };
            transaction.execute(
                "INSERT INTO documents (id, story_id, title, reading_order, body_json, body_text) VALUES (?1, ?2, ?3, ?4, ?5, '')",
                params![chapter.id.to_string(), story, chapter.title, order, chapter.body.to_string()],
            )?;
            transaction.commit()?;
            Ok(chapter)
        })
    }

    pub fn new_resource(
        &self,
        world: Uuid,
        kind: ResourceKind,
        name: &str,
        filter_id: Option<Uuid>,
    ) -> Result<Resource> {
        let name = title(name)?;
        self.with_world(world, |database, _| {
            let id = Uuid::new_v4();
            let transaction = database.transaction()?;
            transaction.execute(
                "INSERT INTO resources (id, kind, name) VALUES (?1, ?2, ?3)",
                params![id.to_string(), kind.as_str(), name],
            )?;
            let filter_ids: Vec<_> = filter_id.into_iter().collect();
            assign_filters(&transaction, id, &filter_ids)?;
            transaction.commit()?;
            Ok(Resource {
                id,
                kind,
                name: name.to_owned(),
                description: String::new(),
                aliases: Vec::new(),
                occupation: String::new(),
                version: 0,
                filter_ids,
            })
        })
    }

    pub fn update_resource(&self, world: Uuid, mut resource: Resource) -> Result<Resource> {
        resource.name = title(&resource.name)?.to_owned();
        if resource.description.len() > 250_000
            || resource.occupation.chars().count() > 120
            || resource.aliases.len() > 40
            || resource.filter_ids.len() > 200
        {
            return Err(AppError::new(
                "resource_size",
                "La ficha supera el tamaño admitido.",
            ));
        }
        for alias in &mut resource.aliases {
            *alias = title(alias)?.to_owned();
        }
        let properties = serde_json::to_string(&Properties {
            occupation: resource.occupation.clone(),
        })?;
        let aliases = serde_json::to_string(&resource.aliases)?;
        let mut seen = HashSet::new();
        resource.filter_ids.retain(|id| seen.insert(*id));
        self.with_world(world, |database, _| {
            let transaction = database.transaction()?;
            let version = transaction.query_row(
                "UPDATE resources SET kind=?1, name=?2, description=?3, aliases_json=?4, properties_json=?5, draft_version=draft_version+1
                 WHERE id=?6 AND draft_version=?7 RETURNING draft_version",
                params![resource.kind.as_str(), resource.name, resource.description, aliases, properties, resource.id.to_string(), resource.version],
                |row| row.get(0),
            ).optional()?;
            resource.version = version.ok_or_else(|| AppError::new("resource_conflict", "La ficha cambió. Reabre el mundo y vuelve a intentarlo."))?;
            transaction.execute("DELETE FROM resource_filter_members WHERE resource_id=?1", [resource.id.to_string()])?;
            assign_filters(&transaction, resource.id, &resource.filter_ids)?;
            transaction.commit()?;
            Ok(resource)
        })
    }

    pub fn new_filter(&self, world: Uuid, name: &str) -> Result<ResourceFilter> {
        let name = title(name)?;
        let normalized_name = name
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .to_lowercase();
        self.with_world(world, |database, _| {
            let id = Uuid::new_v4();
            let added = database.execute(
                "INSERT INTO resource_filters VALUES (?1,?2,?3) ON CONFLICT(normalized_name) DO NOTHING",
                params![id.to_string(), name, normalized_name],
            )?;
            if added == 0 {
                return Err(AppError::new("filter_exists", "Ya hay un filtro con ese nombre."));
            }
            Ok(ResourceFilter { id, name: name.to_owned() })
        })
    }

    pub fn link(
        &self,
        world: Uuid,
        subject: Uuid,
        object: Uuid,
        predicate: &str,
        notes: &str,
    ) -> Result<Relation> {
        let predicate = title(predicate)?;
        if subject == object || notes.len() > 20_000 {
            return Err(AppError::new(
                "relation",
                "Elige dos fichas diferentes y una nota más breve.",
            ));
        }
        self.with_world(world, |database, _| {
            let existing: i64 = database.query_row(
                "SELECT COUNT(*) FROM resources WHERE id IN (?1, ?2)",
                params![subject.to_string(), object.to_string()],
                |row| row.get(0),
            )?;
            if existing != 2 {
                return Err(AppError::new(
                    "relation",
                    "Las dos fichas deben pertenecer a este mundo.",
                ));
            }
            let id = Uuid::new_v4();
            let added = database.execute(
                "INSERT INTO relations VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(subject_id, object_id, predicate) DO NOTHING",
                params![
                    id.to_string(),
                    subject.to_string(),
                    object.to_string(),
                    predicate,
                    notes
                ],
            )?;
            if added != 1 {
                return Err(AppError::new("relation_exists", "Este vínculo ya existe."));
            }
            Ok(Relation {
                id,
                subject_id: subject,
                object_id: object,
                predicate: predicate.to_owned(),
                notes: notes.to_owned(),
            })
        })
    }
}

fn assign_filters(database: &Connection, resource_id: Uuid, filter_ids: &[Uuid]) -> Result<()> {
    for id in filter_ids {
        let added = database.execute(
            "INSERT INTO resource_filter_members SELECT ?1,id FROM resource_filters WHERE id=?2",
            params![resource_id.to_string(), id.to_string()],
        )?;
        if added == 0 {
            return Err(AppError::new(
                "filter_missing",
                "El filtro no pertenece a este mundo.",
            ));
        }
    }
    Ok(())
}

pub fn filters(database: &Connection) -> Result<Vec<ResourceFilter>> {
    let mut statement =
        database.prepare("SELECT id,name FROM resource_filters ORDER BY normalized_name")?;
    let rows = statement
        .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get(1)?)))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    rows.into_iter()
        .map(|(id, name)| {
            Ok(ResourceFilter {
                id: uuid(&id)?,
                name,
            })
        })
        .collect()
}

pub fn resources(database: &Connection) -> Result<Vec<Resource>> {
    let mut statement = database.prepare(
        "SELECT r.id,r.kind,r.name,r.description,r.aliases_json,r.properties_json,r.draft_version,
           (SELECT json_group_array(m.filter_id) FROM resource_filter_members m WHERE m.resource_id=r.id)
         FROM resources r ORDER BY r.rowid",
    )?;
    let rows: Vec<_> = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get(2)?,
                row.get(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
                row.get(6)?,
                row.get::<_, String>(7)?,
            ))
        })?
        .collect::<rusqlite::Result<_>>()?;
    rows.into_iter()
        .map(
            |(id, kind, name, description, aliases, properties, version, filter_ids)| {
                Ok(Resource {
                    id: uuid(&id)?,
                    kind: serde_json::from_value(serde_json::Value::String(kind))?,
                    name,
                    description,
                    aliases: serde_json::from_str(&aliases)?,
                    occupation: serde_json::from_str::<Properties>(&properties)?.occupation,
                    version,
                    filter_ids: serde_json::from_str(&filter_ids)?,
                })
            },
        )
        .collect()
}

pub fn relations(database: &Connection) -> Result<Vec<Relation>> {
    let mut statement = database
        .prepare("SELECT id,subject_id,object_id,predicate,notes FROM relations ORDER BY rowid")?;
    let rows: Vec<_> = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get(3)?,
                row.get(4)?,
            ))
        })?
        .collect::<rusqlite::Result<_>>()?;
    rows.into_iter()
        .map(|(id, subject, object, predicate, notes)| {
            Ok(Relation {
                id: uuid(&id)?,
                subject_id: uuid(&subject)?,
                object_id: uuid(&object)?,
                predicate,
                notes,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn links_share_a_single_event_and_reject_other_worlds() {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::new(temp.path().join("app")).unwrap();
        let world = store.create("Veren", None, None).unwrap().summary.id;
        let other = store.create("Otro mundo", None, None).unwrap().summary.id;
        let event = store
            .new_resource(world, ResourceKind::Event, "El cierre del puente", None)
            .unwrap();
        let elira = store
            .new_resource(world, ResourceKind::Character, "Elira", None)
            .unwrap();
        let arven = store
            .new_resource(world, ResourceKind::Place, "Arven", None)
            .unwrap();
        let outsider = store
            .new_resource(other, ResourceKind::Place, "Otro lugar", None)
            .unwrap();
        store
            .link(world, elira.id, event.id, "presenció", "")
            .unwrap();
        store
            .link(world, event.id, arven.id, "ocurrió en", "")
            .unwrap();
        assert!(store
            .link(world, event.id, outsider.id, "ocurrió en", "")
            .is_err());
        let chapter = store.new_chapter(world).unwrap();
        let reopened = store.open_registered(world).unwrap();
        assert_eq!(reopened.documents[1].id, chapter.id);
        assert_eq!(reopened.resources.len(), 3);
        assert_eq!(
            reopened.relations[0].object_id,
            reopened.relations[1].subject_id
        );
    }
}
