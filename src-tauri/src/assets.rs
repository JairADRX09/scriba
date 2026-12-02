use crate::{
    error::{AppError, Result},
    persistence::{ensure_regular_file, local_directory, regular_file_if_present, uuid, Store},
};
use image::{ImageFormat, ImageReader};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{Cursor, Read, Write},
    path::{Path, PathBuf},
};
use uuid::Uuid;

const MAX_BYTES: u64 = 20 * 1024 * 1024;
const MAX_DIMENSION: u32 = 8192;
const MAX_PIXELS: u64 = 25_000_000;

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Image {
    pub hash: String,
    pub mime: String,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResourceImage {
    pub resource_id: Uuid,
    pub image: Image,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Marker {
    pub location_id: Uuid,
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cartography {
    pub map: Option<Image>,
    pub marker: Option<Marker>,
    pub resource_images: Vec<ResourceImage>,
}

impl Store {
    pub fn cartography(&self, world: Uuid) -> Result<Cartography> {
        self.with_world(world, |database, _| cartography(database))
    }

    pub fn import_image(
        &self,
        world: Uuid,
        source: &Path,
        resource: Option<Uuid>,
    ) -> Result<Cartography> {
        ensure_regular_file(source)?;
        let mut bytes = Vec::new();
        File::open(source)?
            .take(MAX_BYTES + 1)
            .read_to_end(&mut bytes)?;
        if bytes.is_empty() || bytes.len() as u64 > MAX_BYTES {
            return Err(AppError::new(
                "image_size",
                "Usa una imagen de hasta 20 MB.",
            ));
        }
        let reader = ImageReader::new(Cursor::new(&bytes)).with_guessed_format()?;
        let mime = match reader.format() {
            Some(ImageFormat::Jpeg) => "image/jpeg",
            Some(ImageFormat::Png) => "image/png",
            _ => return Err(image_error()),
        };
        let (width, height) = reader.into_dimensions().map_err(|_| image_error())?;
        if width == 0
            || height == 0
            || width > MAX_DIMENSION
            || height > MAX_DIMENSION
            || u64::from(width) * u64::from(height) > MAX_PIXELS
        {
            return Err(AppError::new(
                "image_size",
                "Usa una imagen de hasta 8192 píxeles por lado y 25 megapíxeles.",
            ));
        }
        let format = if mime == "image/png" {
            ImageFormat::Png
        } else {
            ImageFormat::Jpeg
        };
        let mut decoder = ImageReader::with_format(Cursor::new(&bytes), format);
        let mut limits = image::Limits::default();
        limits.max_image_width = Some(MAX_DIMENSION);
        limits.max_image_height = Some(MAX_DIMENSION);
        limits.max_alloc = Some(220 * 1024 * 1024);
        decoder.limits(limits);
        decoder.decode().map_err(|_| image_error())?;
        let hash = format!("{:x}", Sha256::digest(&bytes));
        self.with_world(world, |database, world_path| {
            let transaction = database.transaction()?;
            if let Some(resource) = resource {
                let exists: bool = transaction.query_row("SELECT EXISTS(SELECT 1 FROM resources WHERE id=?1)", [resource.to_string()], |row| row.get(0))?;
                if !exists {
                    return Err(AppError::new("resource_missing", "La ficha ya no existe en este mundo."));
                }
            }
            let destination = blob_path(world_path, &hash, mime)?;
            let intact = if destination.exists() {
                ensure_regular_file(&destination)?;
                let mut stored = Vec::new();
                File::open(&destination)?.take(MAX_BYTES + 1).read_to_end(&mut stored)?;
                stored == bytes
            } else {
                false
            };
            if !intact {
                let temporary = destination.with_extension(format!("{}.tmp", Uuid::new_v4()));
                let mut file = File::create_new(&temporary)?;
                file.write_all(&bytes)?;
                file.sync_all()?;
                drop(file);
                fs::rename(temporary, &destination)?;
            }
            transaction.execute(
                "INSERT INTO assets VALUES (?1,?2,?3,?4,?5) ON CONFLICT(hash) DO NOTHING",
                params![hash, mime, width, height, bytes.len() as i64],
            )?;
            if let Some(resource) = resource {
                transaction.execute(
                    "INSERT INTO resource_images VALUES (?1,?2)
                     ON CONFLICT(resource_id) DO UPDATE SET asset_hash=excluded.asset_hash",
                    params![resource.to_string(), hash],
                )?;
            } else {
                transaction.execute(
                    "DELETE FROM map_marker WHERE EXISTS(SELECT 1 FROM world_map WHERE asset_hash<>?1)",
                    [&hash],
                )?;
                transaction.execute(
                    "INSERT INTO world_map VALUES (1,?1)
                     ON CONFLICT(singleton) DO UPDATE SET asset_hash=excluded.asset_hash",
                    [&hash],
                )?;
            }
            transaction.commit()?;
            cartography(database)
        })
    }

    pub fn asset_bytes(&self, world: Uuid, hash: &str) -> Result<Vec<u8>> {
        validate_hash(hash)?;
        self.with_world(world, |database, world_path| {
            let (mime, size): (String, i64) = database
                .query_row(
                    "SELECT mime,bytes FROM assets WHERE hash=?1",
                    [hash],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .optional()?
                .ok_or_else(image_error)?;
            let path = blob_path(world_path, hash, &mime)?;
            ensure_regular_file(&path).map_err(|_| missing_image())?;
            let mut bytes = Vec::new();
            File::open(path)?
                .take(MAX_BYTES + 1)
                .read_to_end(&mut bytes)?;
            if bytes.len() as i64 != size || format!("{:x}", Sha256::digest(&bytes)) != hash {
                return Err(missing_image());
            }
            Ok(bytes)
        })
    }

    pub fn marker(&self, world: Uuid, marker: Option<Marker>) -> Result<Cartography> {
        self.with_world(world, |database, _| {
            if let Some(marker) = marker {
                if !(0.0..=1.0).contains(&marker.x) || !(0.0..=1.0).contains(&marker.y) {
                    return Err(AppError::new("marker", "Coloca el pin dentro de la imagen."));
                }
                let count = database.execute(
                    "INSERT INTO map_marker SELECT 1, id, ?2, ?3 FROM resources
                     WHERE id=?1 AND kind='place' AND EXISTS(SELECT 1 FROM world_map)
                     ON CONFLICT(singleton) DO UPDATE SET location_id=excluded.location_id,x=excluded.x,y=excluded.y",
                    params![marker.location_id.to_string(), marker.x, marker.y],
                )?;
                if count == 0 {
                    return Err(AppError::new("marker_location", "Importa un mapa y selecciona un lugar del mundo."));
                }
            } else {
                database.execute("DELETE FROM map_marker", [])?;
            }
            cartography(database)
        })
    }
}

fn image_error() -> AppError {
    AppError::new(
        "image_format",
        "La imagen debe ser un archivo JPEG o PNG válido.",
    )
}

fn missing_image() -> AppError {
    AppError::new(
        "image_missing",
        "La copia local de la imagen falta o está dañada. Puedes importarla de nuevo.",
    )
}

fn validate_hash(hash: &str) -> Result<()> {
    if hash.len() != 64
        || !hash
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    {
        return Err(image_error());
    }
    Ok(())
}

fn blob_path(world: &Path, hash: &str, mime: &str) -> Result<PathBuf> {
    validate_hash(hash)?;
    let resources = local_directory(&world.join("recursos"))?;
    let folder = local_directory(&resources.join("blobs"))?;
    if resources.parent() != Some(world) || folder.parent() != Some(&resources) {
        return Err(image_error());
    }
    let extension = match mime {
        "image/png" => "png",
        "image/jpeg" => "jpg",
        _ => return Err(image_error()),
    };
    let path = folder.join(format!("{hash}.{extension}"));
    regular_file_if_present(&path)?;
    Ok(path)
}

pub fn cartography(database: &Connection) -> Result<Cartography> {
    let map = database.query_row(
        "SELECT a.hash,a.mime,a.width,a.height FROM world_map m JOIN assets a ON m.asset_hash=a.hash",
        [], |row| Ok(Image { hash: row.get(0)?, mime: row.get(1)?, width: row.get(2)?, height: row.get(3)? }),
    ).optional()?;
    let marker: Option<(String, f64, f64)> = database.query_row(
        "SELECT m.location_id,m.x,m.y FROM map_marker m JOIN resources r ON r.id=m.location_id AND r.kind='place'",
        [], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    ).optional()?;
    let marker = marker
        .map(|(id, x, y)| {
            Ok::<_, AppError>(Marker {
                location_id: uuid(&id)?,
                x,
                y,
            })
        })
        .transpose()?;
    let mut statement = database.prepare(
        "SELECT ri.resource_id,a.hash,a.mime,a.width,a.height FROM resource_images ri JOIN assets a ON ri.asset_hash=a.hash ORDER BY ri.resource_id",
    )?;
    let rows: Vec<(String, Image)> = statement
        .query_map([], |row| {
            Ok((
                row.get(0)?,
                Image {
                    hash: row.get(1)?,
                    mime: row.get(2)?,
                    width: row.get(3)?,
                    height: row.get(4)?,
                },
            ))
        })?
        .collect::<rusqlite::Result<_>>()?;
    let resource_images = rows
        .into_iter()
        .map(|(id, image)| {
            Ok(ResourceImage {
                resource_id: uuid(&id)?,
                image,
            })
        })
        .collect::<Result<Vec<_>>>()?;
    Ok(Cartography {
        map,
        marker,
        resource_images,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{records::ResourceKind, temporal::NewCheckpoint};

    #[test]
    fn import_copies_source_and_historical_marker_survives_removal() {
        let temp = tempfile::tempdir().unwrap();
        let source = temp.path().join("mapa.png");
        image::RgbImage::new(3, 4).save(&source).unwrap();
        let bytes = fs::read(&source).unwrap();
        let app = temp.path().join("app");
        let store = Store::new(app.clone()).unwrap();
        let id = store.create("Veren", None, None).unwrap().summary.id;
        let arven = store
            .new_resource(id, ResourceKind::Place, "Arven", None)
            .unwrap();
        let map = store.import_image(id, &source, None).unwrap().map.unwrap();
        store.import_image(id, &source, Some(arven.id)).unwrap();
        store
            .marker(
                id,
                Some(Marker {
                    location_id: arven.id,
                    x: 0.6,
                    y: 0.3,
                }),
            )
            .unwrap();
        let checkpoint = Uuid::new_v4();
        store
            .create_checkpoint(
                id,
                NewCheckpoint {
                    request_id: checkpoint,
                    title: "Mapa".to_owned(),
                    date: None,
                    events: vec![],
                    chapter_id: None,
                    resource_ids: vec![],
                },
            )
            .unwrap();
        fs::rename(&source, temp.path().join("otra.png")).unwrap();
        drop(store);
        let store = Store::new(app).unwrap();
        let reopened = store.open_registered(id).unwrap().cartography;
        assert_eq!(reopened.map.unwrap().hash, map.hash);
        assert_eq!(reopened.marker.unwrap().location_id, arven.id);
        assert_eq!(reopened.resource_images[0].image.hash, map.hash);
        assert_eq!(store.asset_bytes(id, &map.hash).unwrap(), bytes);
        store.marker(id, None).unwrap();
        assert!(store.cartography(id).unwrap().marker.is_none());
        let archived = store.checkpoint(id, checkpoint).unwrap();
        assert_eq!(
            archived.snapshot.cartography.marker.unwrap().location_id,
            arven.id
        );
        assert_eq!(store.open_registered(id).unwrap().resources[0].id, arven.id);
    }
}
