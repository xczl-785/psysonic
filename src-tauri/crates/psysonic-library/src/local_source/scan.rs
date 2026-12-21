use super::*;
use std::collections::{HashMap, HashSet};
use std::io::Read;

pub(super) struct IndexedTrack {
    pub id: String,
    pub root_id: String,
    pub revision: String,
}

pub(super) struct Scan {
    pub changed: Vec<LocalTrack>,
    pub removed: Vec<String>,
    pub directories: Vec<(String, String)>,
    pub total: usize,
    pub skipped: usize,
}

fn revision_key(meta: &fs::Metadata) -> Option<String> {
    let modified = meta.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    let base = format!("v2:{}:{}", meta.len(), modified.as_nanos());
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        Some(format!(
            "{base}:{}:{}:{}:{}",
            meta.dev(),
            meta.ino(),
            meta.ctime(),
            meta.ctime_nsec()
        ))
    }
    #[cfg(not(unix))]
    Some(base)
}

fn fingerprint(revision: &str) -> Option<&str> {
    let (stamp, hash) = revision.split_once('|')?;
    (stamp.starts_with("v2:") && hash.len() == 64).then_some(hash)
}

fn digest(path: &Path) -> Option<String> {
    let mut file = fs::File::open(path).ok()?;
    let mut hasher = Sha256::new();
    let mut buf = [0; 64 * 1024];
    loop {
        let n = file.read(&mut buf).ok()?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Some(format!("{:x}", hasher.finalize()))
}

use lofty::config::{ParseOptions, ParsingMode};
use lofty::file::{AudioFile, TaggedFileExt};
use lofty::probe::Probe;
use lofty::tag::{Accessor, ItemKey};

pub(super) struct LocalTrack {
    pub id: String,
    pub root_id: String,
    pub path: String,
    pub relative_path: String,
    pub title: String,
    pub album: String,
    pub artist: String,
    pub album_artist: String,
    pub album_id: String,
    pub artist_id: String,
    pub album_artist_id: String,
    pub duration_ms: i64,
    pub track: Option<u32>,
    pub disc: Option<u32>,
    pub year: Option<u32>,
    pub genre: Option<String>,
    pub bit_rate: Option<u32>,
    pub suffix: String,
    pub size: i64,
    pub modified_ms: i64,
    pub revision: String,
}

pub(super) fn collect(
    folders: &[LocalFolder],
    known: &BTreeMap<PathBuf, usize>,
    indexed: &HashMap<String, IndexedTrack>,
    taken: &HashSet<String>,
) -> Result<Scan, String> {
    let mut seen = HashSet::new();
    let mut existing = HashSet::new();
    let mut current_hashes: HashMap<String, usize> = HashMap::new();
    let mut total = 0;
    let mut tracks = Vec::new();
    let mut directories = Vec::new();
    let mut skipped = 0;
    for (root_index, root) in folders.iter().enumerate() {
        let root_path = Path::new(&root.path);
        let mut stack = vec![root_path.to_path_buf()];
        while let Some(directory) = stack.pop() {
            let entries =
                fs::read_dir(&directory).map_err(|e| format!("{}: {e}", directory.display()))?;
            for entry in entries {
                let entry = entry.map_err(|e| format!("{}: {e}", directory.display()))?;
                let path = entry.path();
                let kind = entry
                    .file_type()
                    .map_err(|e| format!("{}: {e}", path.display()))?;
                if kind.is_dir() {
                    if known.get(&path).is_none_or(|owner| *owner == root_index) {
                        if let Some(relative) =
                            path.strip_prefix(root_path).ok().and_then(Path::to_str)
                        {
                            directories.push((
                                root.id.clone(),
                                relative.replace(std::path::MAIN_SEPARATOR, "/"),
                            ));
                        }
                        stack.push(path);
                    }
                } else if kind.is_file() {
                    let suffix = path
                        .extension()
                        .and_then(|s| s.to_str())
                        .unwrap_or_default()
                        .to_ascii_lowercase();
                    if matches!(
                        suffix.as_str(),
                        "flac"
                            | "mp3"
                            | "m4a"
                            | "m4b"
                            | "aac"
                            | "alac"
                            | "wav"
                            | "ogg"
                            | "oga"
                            | "opus"
                            | "aif"
                            | "aiff"
                            | "aifc"
                    ) {
                        let Some(path_str) = path.to_str() else {
                            skipped += 1;
                            continue;
                        };
                        seen.insert(path_str.to_owned());
                        let Some(meta) = entry.metadata().ok() else {
                            skipped += 1;
                            continue;
                        };
                        let Some(stamp) = revision_key(&meta) else {
                            skipped += 1;
                            continue;
                        };
                        let old = indexed.get(path_str);
                        if let Some(old) = old {
                            if old.root_id == root.id
                                && old
                                    .revision
                                    .split_once('|')
                                    .is_some_and(|(recorded, _)| recorded == stamp)
                            {
                                if let Some(hash) = fingerprint(&old.revision) {
                                    *current_hashes.entry(hash.to_owned()).or_default() += 1;
                                    existing.insert(path_str.to_owned());
                                    total += 1;
                                    continue;
                                }
                            }
                        }
                        if let Some(mut track) =
                            read_track(&path, root_path, root, suffix, &meta, &stamp)
                        {
                            if let Some(old) = old {
                                track.id.clone_from(&old.id);
                            }
                            *current_hashes
                                .entry(fingerprint(&track.revision).unwrap().to_owned())
                                .or_default() += 1;
                            existing.insert(path_str.to_owned());
                            tracks.push(track);
                            total += 1;
                        } else if let Some(old) = old {
                            // A watcher may see a temporarily unreadable file while a
                            // writer is replacing it. Keep the last valid snapshot.
                            if let Some(hash) = fingerprint(&old.revision) {
                                *current_hashes.entry(hash.to_owned()).or_default() += 1;
                            }
                            existing.insert(path_str.to_owned());
                            total += 1;
                            skipped += 1;
                        } else {
                            skipped += 1;
                        }
                    }
                }
            }
        }
    }
    let mut old_hashes = HashMap::<&str, Vec<(&str, &IndexedTrack)>>::new();
    for (path, track) in indexed {
        if let Some(hash) = fingerprint(&track.revision) {
            old_hashes.entry(hash).or_default().push((path, track));
        }
    }
    let mut removed: Vec<_> = indexed
        .iter()
        .filter(|(p, _)| !existing.contains(*p))
        .map(|(_, track)| track.id.clone())
        .collect();
    for track in &mut tracks {
        if indexed.contains_key(&track.path) {
            continue;
        }
        let hash = fingerprint(&track.revision).unwrap();
        if current_hashes.get(hash) == Some(&1) {
            if let Some(matches) = old_hashes.get(hash) {
                if let [(old_path, old)] = matches.as_slice() {
                    if !seen.contains(*old_path) {
                        track.id.clone_from(&old.id);
                        // Delete the prior original mapping as part of replacement.
                        continue;
                    }
                }
            }
        }
        if taken.contains(&track.id) {
            for attempt in 0_u64.. {
                let id = stable_id(
                    "track",
                    &[&track.path, &track.revision, &attempt.to_string()],
                );
                if !taken.contains(&id) {
                    track.id = id;
                    break;
                }
            }
        }
    }
    tracks.sort_unstable_by(|a, b| a.id.cmp(&b.id));
    removed.sort_unstable();
    directories.sort_unstable();
    Ok(Scan {
        changed: tracks,
        removed,
        directories,
        total,
        skipped,
    })
}

fn read_track(
    path: &Path,
    root_path: &Path,
    root: &LocalFolder,
    suffix: String,
    meta: &fs::Metadata,
    stamp: &str,
) -> Option<LocalTrack> {
    if !authorized_file(path, root_path) {
        return None;
    }
    let properties = meta.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    let tagged = Probe::open(path)
        .ok()?
        .guess_file_type()
        .ok()?
        .options(
            ParseOptions::new()
                .parsing_mode(ParsingMode::Relaxed)
                .read_cover_art(false),
        )
        .read()
        .ok()?;
    let duration_ms = tagged.properties().duration().as_millis().try_into().ok()?;
    if duration_ms == 0 {
        return None;
    }
    let tag = tagged.primary_tag().or_else(|| tagged.first_tag());
    let fallback_title = path.file_stem()?.to_str()?;
    let parent = path.parent()?;
    let title = tag
        .and_then(|tag| tag.title())
        .filter(|value| !value.trim().is_empty())
        .map(|v| v.into_owned())
        .unwrap_or_else(|| fallback_title.to_owned());
    let artist = tag
        .and_then(|tag| tag.artist())
        .filter(|value| !value.trim().is_empty())
        .map(|v| v.into_owned())
        .unwrap_or_default();
    let album_artist = tag
        .and_then(|tag| tag.get_string(ItemKey::AlbumArtist))
        .filter(|value| !value.trim().is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| artist.clone());
    let album = tag
        .and_then(|tag| tag.album())
        .filter(|value| !value.trim().is_empty())
        .map(|v| v.into_owned())
        .unwrap_or_else(|| {
            parent
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or(&root.name)
                .to_owned()
        });
    let original = path.to_str()?;
    let relative_path = path
        .strip_prefix(root_path)
        .ok()?
        .to_str()?
        .replace(std::path::MAIN_SEPARATOR, "/");
    let album_group = if album_artist.is_empty() {
        parent.to_str()?
    } else {
        &album_artist
    };
    let hash = digest(path)?;
    if revision_key(&fs::metadata(path).ok()?)?.as_str() != stamp {
        return None;
    }
    Some(LocalTrack {
        id: stable_id("track", &[original]),
        root_id: root.id.clone(),
        path: original.to_owned(),
        relative_path,
        artist_id: stable_id("artist", &[&artist.to_lowercase()]),
        album_artist_id: stable_id("artist", &[&album_artist.to_lowercase()]),
        album_id: stable_id(
            "album",
            &[&root.id, &album_group.to_lowercase(), &album.to_lowercase()],
        ),
        title,
        album,
        artist,
        album_artist,
        duration_ms,
        track: tag.and_then(|tag| tag.track()),
        disc: tag.and_then(|tag| tag.disk()),
        year: tag
            .and_then(|tag| tag.date())
            .map(|date| u32::from(date.year)),
        genre: tag.and_then(|tag| tag.genre()).map(|v| v.into_owned()),
        bit_rate: tagged.properties().audio_bitrate(),
        suffix,
        size: meta.len().try_into().ok()?,
        modified_ms: properties.as_millis().try_into().ok()?,
        revision: format!("{stamp}|{hash}"),
    })
}
