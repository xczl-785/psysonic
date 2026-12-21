use std::sync::Arc;

use psysonic_library::{local_source, LibraryRuntime};
use tauri::State;

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_library_refresh(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    roots: Vec<String>,
) -> Result<local_source::LocalScanResult, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || local_source::refresh(&store, &server_key, &roots))
        .await
        .map_err(|err| err.to_string())?
}

fn sidecar_lyrics(audio: &std::path::Path) -> Option<String> {
    use std::io::Read;
    const MAX_LYRIC_BYTES: u64 = 256 * 1024;
    let sidecar = audio.with_extension("lrc");
    let metadata = std::fs::symlink_metadata(&sidecar).ok()?;
    if !metadata.is_file() || metadata.len() > MAX_LYRIC_BYTES {
        return None;
    }
    let mut text = String::new();
    std::fs::File::open(sidecar)
        .ok()?
        .take(MAX_LYRIC_BYTES + 1)
        .read_to_string(&mut text)
        .ok()?;
    if text.len() as u64 > MAX_LYRIC_BYTES {
        return None;
    }
    let text = text.trim_start_matches('\u{feff}').trim();
    (!text.is_empty()).then(|| text.to_owned())
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_library_lyrics(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    track_id: String,
) -> Result<Option<String>, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = local_source::resolve_track_path(&store, &server_key, &track_id)? else {
            return Ok(None);
        };
        Ok(sidecar_lyrics(std::path::Path::new(&path))
            .or_else(|| psysonic_syncfs::cache::downloads::get_embedded_lyrics(path)))
    })
    .await
    .map_err(|err| err.to_string())?
}

#[cfg(test)]
mod lyrics_tests {
    use super::*;

    #[test]
    fn sidecar_reads_same_stem_with_bom_without_touching_audio() {
        let tmp = std::env::temp_dir().join(format!("psysonic-sidecar-{}", std::process::id()));
        std::fs::create_dir(&tmp).unwrap();
        let audio = tmp.join("a.flac");
        std::fs::write(&audio, b"original").unwrap();
        assert_eq!(sidecar_lyrics(&audio), None);
        let sidecar = audio.with_extension("lrc");
        std::fs::write(&sidecar, "\u{feff}[00:01.00]test\n").unwrap();
        assert_eq!(sidecar_lyrics(&audio).as_deref(), Some("[00:01.00]test"));
        std::fs::write(&sidecar, vec![b'x'; 256 * 1024 + 1]).unwrap();
        assert_eq!(sidecar_lyrics(&audio), None);
        assert_eq!(std::fs::read(&audio).unwrap(), b"original");
        std::fs::remove_dir_all(tmp).unwrap();
    }
}
#[tauri::command]
#[specta::specta]
pub(crate) async fn local_library_directory(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    root_id: String,
    relative_dir: String,
) -> Result<local_source::LocalDirectory, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        local_source::list_directory(&store, &server_key, &root_id, &relative_dir)
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_library_track_directory(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    track_id: String,
) -> Result<Option<local_source::LocalTrackDirectory>, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        local_source::track_directory(&store, &server_key, &track_id)
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_library_set_entity_starred(
    runtime: State<'_, LibraryRuntime>,
    server_id: String,
    kind: String,
    id: String,
    starred: bool,
) -> Result<(), String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        local_source::set_entity_starred(&store, &server_id, &kind, &id, starred)
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_library_set_entity_rating(
    runtime: State<'_, LibraryRuntime>,
    server_id: String,
    kind: String,
    id: String,
    rating: u8,
) -> Result<(), String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        local_source::set_entity_rating(&store, &server_id, &kind, &id, rating)
    })
    .await
    .map_err(|err| err.to_string())?
}
