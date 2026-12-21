use psysonic_core::ports::LocalTrackPathQuery;
use tauri::{AppHandle, Manager};

const PREFIX: &str = "psysonic-library-local://";
const MISSING: &str = "Local audio file is missing or no longer in the library.";

fn split_locator(url: &str) -> Option<(&str, &str)> {
    let (server, track) = url.strip_prefix(PREFIX)?.split_once('/')?;
    if !server.starts_with("local-")
        || !track.starts_with("local-track-")
        || !server
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-')
        || !track
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-')
    {
        return None;
    }
    Some((server, track))
}

/// Resolves only this source scheme. Other URLs (including downloaded files)
/// retain their pre-existing provenance.
pub(crate) fn resolve_native_local_input(
    app: &AppHandle,
    url: String,
    provenance: Option<bool>,
) -> Result<(String, Option<bool>), String> {
    if !url.starts_with(PREFIX) {
        return Ok((url, provenance));
    }
    let (server, track) = split_locator(&url).ok_or_else(|| MISSING.to_string())?;
    let query = app
        .try_state::<LocalTrackPathQuery>()
        .ok_or_else(|| MISSING.to_string())?;
    let path = query
        .resolve(server, track)?
        .ok_or_else(|| MISSING.to_string())?;
    Ok((format!("psysonic-local://{path}"), Some(true)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_locator_carries_keys_not_paths() {
        assert_eq!(
            split_locator("psysonic-library-local://local-123/local-track-abc"),
            Some(("local-123", "local-track-abc"))
        );
        assert!(
            split_locator("psysonic-library-local://local-123/local-track-abc/secret").is_none()
        );
        assert!(split_locator("psysonic-local:///some/cached/file").is_none());
    }
}
