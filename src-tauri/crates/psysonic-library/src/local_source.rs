//! User-owned originals are never managed as offline downloads. The local
//! index publishes one atomic read-only filesystem snapshot to the same
//! track/artist/album projections as remote sources.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{OptionalExtension, params};
use serde::Serialize;
use sha2::{Digest, Sha256};

use crate::LibraryStore;

mod artwork;
mod directory;
pub use directory::{LocalDirectory, LocalTrackDirectory, list_directory, track_directory};
mod ingest;
pub mod playlists;
mod preferences;
mod scan;
#[cfg(test)]
mod tests;

pub use artwork::{LocalCover, cover};
pub use preferences::{set_entity_rating, set_entity_starred};

static REFRESH: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Serialize, specta::Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LocalFolder {
    pub id: String,
    pub name: String,
    pub path: String,
}

#[derive(Debug, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct LocalScanResult {
    pub folders: Vec<LocalFolder>,
    pub track_count: u32,
    pub skipped_count: u32,
}

pub(crate) fn require_local_key(key: &str) -> Result<(), String> {
    let valid = key.strip_prefix("local-").is_some_and(|id| {
        id.len() == 36
            && id.bytes().enumerate().all(|(i, c)| {
                if matches!(i, 8 | 13 | 18 | 23) {
                    c == b'-'
                } else {
                    c.is_ascii_hexdigit() && !c.is_ascii_uppercase()
                }
            })
    });
    if valid {
        Ok(())
    } else {
        Err("Invalid local source".into())
    }
}

fn stable_id(kind: &str, keys: &[&str]) -> String {
    let mut digest = Sha256::new();
    for key in keys {
        digest.update((key.len() as u64).to_le_bytes());
        digest.update(key.as_bytes());
    }
    format!("local-{kind}-{:x}", digest.finalize())
}

fn unix_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .min(i64::MAX as u128) as i64
}

pub fn refresh(
    store: &LibraryStore,
    server_id: &str,
    roots: &[String],
) -> Result<LocalScanResult, String> {
    require_local_key(server_id)?;
    let _guard = REFRESH
        .lock()
        .map_err(|_| "Local library refresh interrupted".to_string())?;
    refresh_locked(store, server_id, roots, true)?.ok_or_else(|| "Missing scan result".into())
}

pub fn refresh_registered(
    store: &LibraryStore,
    server_id: &str,
    bootstrap_roots: &[String],
) -> Result<Option<LocalScanResult>, String> {
    require_local_key(server_id)?;
    let _guard = REFRESH
        .lock()
        .map_err(|_| "Local library refresh interrupted".to_string())?;
    refresh_locked(store, server_id, bootstrap_roots, false)
}

fn refresh_locked(
    store: &LibraryStore,
    server_id: &str,
    requested_roots: &[String],
    manual: bool,
) -> Result<Option<LocalScanResult>, String> {
    let (registered, initialized, indexed, taken, old_directories) = store.with_read_conn(|conn| {
        let registered = conn.prepare(
            "SELECT id,name,path FROM local_library_root WHERE server_id=?1 ORDER BY rowid"
        )?.query_map([server_id], |row| Ok(LocalFolder {
            id: row.get(0)?, name: row.get(1)?, path: row.get(2)?,
        }))?.collect::<rusqlite::Result<Vec<_>>>()?;
        let initialized: bool = !registered.is_empty() || conn.query_row(
            "SELECT EXISTS (SELECT 1 FROM sync_state WHERE server_id=?1 AND library_scope='' AND last_full_sync_at IS NOT NULL)",
            [server_id], |row| row.get(0)
        )?;
        let indexed = conn.prepare(
            "SELECT path,track_id,root_id,file_revision FROM local_track_file WHERE server_id=?1"
        )?.query_map([server_id], |row| Ok((row.get::<_, String>(0)?, scan::IndexedTrack {
            id: row.get(1)?, root_id: row.get(2)?, revision: row.get(3)?,
        })))?.collect::<rusqlite::Result<HashMap<_, _>>>()?;
        let taken = conn.prepare("SELECT id FROM track WHERE server_id=?1 AND deleted=1")?
            .query_map([server_id], |row| row.get::<_, String>(0))?
            .collect::<rusqlite::Result<HashSet<_>>>()?;
        let old_directories = conn.prepare(
            "SELECT root_id,path FROM local_library_directory WHERE server_id=?1 ORDER BY root_id,path"
        )?.query_map([server_id], |row| Ok((row.get::<_, String>(0)?,row.get::<_, String>(1)?)))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok((registered, initialized, indexed, taken, old_directories))
    })?;
    let selected = if manual || !initialized {
        requested_roots.to_vec()
    } else {
        registered
            .iter()
            .map(|folder| folder.path.clone())
            .collect()
    };
    // Keep input order for the folder picker, but use the most specific owner
    // when roots overlap so the same real file is indexed exactly once.
    let mut folders = Vec::new();
    let mut known = BTreeMap::<PathBuf, usize>::new();
    for root in &selected {
        let path = fs::canonicalize(root).map_err(|e| format!("{root}: {e}"))?;
        if !manual && initialized && path.to_str() != Some(root.as_str()) {
            return Err(format!("{root}: registered music folder changed location"));
        }
        if !path.is_dir() {
            return Err(format!("{root}: expected a music folder"));
        }
        if known.contains_key(&path) {
            continue;
        }
        let persisted = path.to_str().ok_or("Music folder path is not valid text")?;
        let folder = LocalFolder {
            id: stable_id("root", &[persisted]),
            name: path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(persisted)
                .into(),
            path: persisted.into(),
        };
        known.insert(path, folders.len());
        folders.push(folder);
    }

    let mut taken = taken;
    taken.extend(indexed.values().map(|track| track.id.clone()));
    let scan = scan::collect(&folders, &known, &indexed, &taken)?;
    let root_changed = folders != registered;
    let directories_changed = scan.directories != old_directories;
    let changed = !initialized
        || root_changed
        || directories_changed
        || !scan.changed.is_empty()
        || !scan.removed.is_empty();
    if changed {
        ingest::publish(
            store,
            server_id,
            &folders,
            &scan,
            root_changed || directories_changed,
        )?;
    } else if manual {
        // A user-requested refresh must still invalidate changed sidecar artwork,
        // without reparsing untouched audio or rebuilding browse projections.
        store.with_conn_mut("local_source.refresh_artwork", |conn| {
            conn.execute(
                "DELETE FROM local_cover_cache WHERE server_id=?1",
                [server_id],
            )?;
            Ok(())
        })?;
    } else {
        return Ok(None);
    }
    Ok(Some(LocalScanResult {
        folders,
        track_count: u32::try_from(scan.total).unwrap_or(u32::MAX),
        skipped_count: u32::try_from(scan.skipped).unwrap_or(u32::MAX),
    }))
}

/// Read only a catalog-authorized original; no arbitrary path comes from IPC.
/// A stale queue ref to missing/removed/replaced-by-link media resolves to None.
pub fn resolve_track_path(
    store: &LibraryStore,
    server_id: &str,
    track_id: &str,
) -> Result<Option<String>, String> {
    require_local_key(server_id)?;
    let found = store.with_read_conn(|conn| {
        conn.query_row(
            "SELECT f.path, r.path FROM local_track_file f
               JOIN local_library_root r ON r.server_id=f.server_id AND r.id=f.root_id
               WHERE f.server_id=?1 AND f.track_id=?2",
            params![server_id, track_id],
            |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)),
        )
        .optional()
    })?;
    Ok(found.and_then(|(file, root)| {
        authorized_file(Path::new(&file), Path::new(&root)).then_some(file)
    }))
}

fn authorized_file(path: &Path, root: &Path) -> bool {
    if !fs::symlink_metadata(path).is_ok_and(|meta| meta.file_type().is_file()) {
        return false;
    }
    fs::canonicalize(path).is_ok_and(|real| real == path && real.starts_with(root))
}
