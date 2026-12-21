use std::{
    io::{Read, Write},
    path::Path,
    sync::Arc,
};

use psysonic_library::{local_source::playlists, LibraryRuntime};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_playlists_list(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
) -> Result<Vec<playlists::LocalPlaylist>, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || playlists::list(&store, &server_key))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_playlist_get(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    id: String,
) -> Result<playlists::LocalPlaylistDetail, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || playlists::detail(&store, &server_key, &id))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_playlist_mutate(
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    mutation: playlists::LocalPlaylistMutation,
) -> Result<Option<playlists::LocalPlaylist>, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || playlists::mutate(&store, &server_key, mutation))
        .await
        .map_err(|e| e.to_string())?
}

fn is_m3u(path: &Path) -> bool {
    path.extension()
        .and_then(|v| v.to_str())
        .is_some_and(|v| v.eq_ignore_ascii_case("m3u") || v.eq_ignore_ascii_case("m3u8"))
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_playlist_import(
    app: AppHandle,
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
) -> Result<Option<playlists::LocalPlaylistImport>, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = app
            .dialog()
            .file()
            .add_filter("M3U", &["m3u", "m3u8"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = path.into_path().map_err(|e| e.to_string())?;
        let path = path.canonicalize().map_err(|e| e.to_string())?;
        if !is_m3u(&path) || !path.is_file() {
            return Err("Expected an M3U or M3U8 playlist".into());
        }
        const LIMIT: u64 = 16 * 1024 * 1024;
        let mut bytes = Vec::new();
        std::fs::File::open(&path)
            .map_err(|e| e.to_string())?
            .take(LIMIT + 1)
            .read_to_end(&mut bytes)
            .map_err(|e| e.to_string())?;
        if bytes.len() as u64 > LIMIT {
            return Err("Playlist file is too large".into());
        }
        playlists::import_m3u(&store, &server_key, &path, &String::from_utf8_lossy(&bytes))
            .map(Some)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn local_playlist_export(
    app: AppHandle,
    runtime: State<'_, LibraryRuntime>,
    server_key: String,
    id: String,
) -> Result<bool, String> {
    let store = Arc::clone(&runtime.store);
    tauri::async_runtime::spawn_blocking(move || {
        let contents = playlists::export_m3u(&store, &server_key, &id)?;
        let Some(path) = app
            .dialog()
            .file()
            .add_filter("M3U", &["m3u8", "m3u"])
            .set_file_name("Playlist.m3u8")
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = path.into_path().map_err(|e| e.to_string())?;
        let path = if path.extension().is_none() {
            path.with_extension("m3u8")
        } else {
            path
        };
        if !is_m3u(&path) {
            return Err("Expected an M3U or M3U8 playlist".into());
        }
        std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(path)
            .map_err(|e| e.to_string())?
            .write_all(contents.as_bytes())
            .map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}
