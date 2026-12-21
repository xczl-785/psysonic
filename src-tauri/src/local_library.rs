use std::sync::Arc;

use psysonic_library::{LibraryRuntime, local_source};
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
