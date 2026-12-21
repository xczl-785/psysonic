use super::*;
use crate::{library_readiness::library_server_is_ready, search::search_tracks};

const SOURCE: &str = "local-12345678-1234-1234-1234-123456789abc";

fn wav(seconds: u32) -> Vec<u8> {
    let samples = 8_000 * seconds;
    let mut bytes = Vec::new();
    bytes.extend(b"RIFF");
    bytes.extend((36 + 2 * samples).to_le_bytes());
    bytes.extend(b"WAVEfmt ");
    bytes.extend(16_u32.to_le_bytes());
    bytes.extend(1_u16.to_le_bytes());
    bytes.extend(1_u16.to_le_bytes());
    bytes.extend(8_000_u32.to_le_bytes());
    bytes.extend(16_000_u32.to_le_bytes());
    bytes.extend(2_u16.to_le_bytes());
    bytes.extend(16_u16.to_le_bytes());
    bytes.extend(b"data");
    bytes.extend((2 * samples).to_le_bytes());
    bytes.resize(bytes.len() + (2 * samples) as usize, 0);
    bytes
}

#[test]
fn refresh_indexes_owned_relative_tracks_and_preserves_originals() {
    let temp = tempfile::tempdir().unwrap();
    let one = temp.path().join("One").join("Disc");
    fs::create_dir_all(&one).unwrap();
    let source = one.join("Piano.wav");
    fs::write(&source, wav(1)).unwrap();
    fs::write(one.join("Broken.flac"), b"not audio").unwrap();
    let store = LibraryStore::open_in_memory();

    let roots = [
        one.parent().unwrap().display().to_string(),
        one.display().to_string(),
    ];
    let scan = refresh(&store, SOURCE, &roots).unwrap();
    assert_eq!((scan.track_count, scan.skipped_count), (1, 1));
    assert_eq!(scan.folders.len(), 2);
    assert!(library_server_is_ready(&store, SOURCE).unwrap());
    let track = search_tracks(&store, SOURCE, "Piano", 10, &[])
        .unwrap()
        .remove(0);
    assert_eq!(track.title, "Piano");
    assert_eq!(
        resolve_track_path(&store, SOURCE, &track.id).unwrap(),
        Some(source.canonicalize().unwrap().display().to_string())
    );
    assert!(
        resolve_track_path(&store, SOURCE, "../Piano.wav")
            .unwrap()
            .is_none()
    );
    assert!(refresh(&store, "https://example.org", &[]).is_err());

    fs::write(&source, wav(2)).unwrap();
    let added = one.join("Guitar.wav");
    fs::write(&added, wav(1)).unwrap();
    let scan2 = refresh(&store, SOURCE, &roots).unwrap();
    assert_eq!(scan.folders, scan2.folders);
    assert_eq!(scan2.track_count, 2);
    let retained = search_tracks(&store, SOURCE, "Piano", 10, &[])
        .unwrap()
        .remove(0);
    assert_eq!(retained.id, track.id);
    let stored: (String, i64, String) = store
        .with_read_conn(|db| {
            db.query_row(
                "SELECT server_path,duration_sec,raw_json FROM track WHERE server_id=?1 AND id=?2",
                params![SOURCE, track.id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
        })
        .unwrap();
    assert_eq!((&*stored.0, stored.1), ("Piano.wav", 2));
    assert!(!stored.2.contains(&temp.path().display().to_string()));
    assert!(
        refresh(
            &store,
            SOURCE,
            &[temp.path().join("Missing").display().to_string()]
        )
        .is_err()
    );
    assert_eq!(
        search_tracks(&store, SOURCE, "Piano", 10, &[])
            .unwrap()
            .len(),
        1
    );
    fs::remove_file(&source).unwrap();
    assert!(
        resolve_track_path(&store, SOURCE, &track.id)
            .unwrap()
            .is_none()
    );
    assert_eq!(refresh(&store, SOURCE, &roots).unwrap().track_count, 1);
    assert!(
        search_tracks(&store, SOURCE, "Piano", 10, &[])
            .unwrap()
            .is_empty()
    );
    assert_eq!(refresh(&store, SOURCE, &[]).unwrap().track_count, 0);
    assert_eq!(fs::read(&added).unwrap(), wav(1));
}

#[cfg(unix)]
#[test]
fn scan_and_resolve_do_not_follow_symlink_escape() {
    use std::os::unix::fs::symlink;
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("Music");
    fs::create_dir(&root).unwrap();
    let outside = temp.path().join("Outside.wav");
    fs::write(&outside, wav(1)).unwrap();
    symlink(&outside, root.join("Escape.wav")).unwrap();
    let original = root.join("Original.wav");
    fs::write(&original, wav(1)).unwrap();
    let store = LibraryStore::open_in_memory();
    let roots = [root.display().to_string()];
    assert_eq!(refresh(&store, SOURCE, &roots).unwrap().track_count, 1);
    let id = search_tracks(&store, SOURCE, "Original", 1, &[])
        .unwrap()
        .remove(0)
        .id;
    fs::remove_file(&original).unwrap();
    symlink(&outside, &original).unwrap();
    assert!(resolve_track_path(&store, SOURCE, &id).unwrap().is_none());
}

#[test]
fn album_artwork_is_source_owned_cached_and_refreshed_without_writing_images() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let track_file = root.join("Piano.wav");
    let cover_file = root.join("Folder.PNG");
    // A real 1x1 PNG, independent of the OS and any synthesis dependencies.
    let png = [
        137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 4,
        0, 0, 0, 181, 28, 12, 2, 0, 0, 0, 11, 73, 68, 65, 84, 120, 218, 99, 252, 255, 31, 0, 3, 3,
        2, 0, 239, 163, 155, 73, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ];
    fs::write(track_file, wav(1)).unwrap();
    fs::write(&cover_file, png).unwrap();
    let store = LibraryStore::open_in_memory();
    let roots = [root.display().to_string()];
    refresh(&store, SOURCE, &roots).unwrap();
    let album_id: String = store
        .with_read_conn(|db| {
            db.query_row("SELECT id FROM album WHERE server_id=?1", [SOURCE], |r| {
                r.get(0)
            })
        })
        .unwrap();
    let art = cover(&store, SOURCE, &album_id).unwrap().unwrap();
    assert_eq!((&*art.mime_type, &*art.bytes), ("image/png", &png[..]));
    assert!(
        cover(
            &store,
            "local-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
            &album_id
        )
        .unwrap()
        .is_none()
    );
    assert_eq!(fs::read(&cover_file).unwrap(), png);
    fs::remove_file(&cover_file).unwrap();
    assert!(cover(&store, SOURCE, &album_id).unwrap().is_some());
    refresh(&store, SOURCE, &roots).unwrap();
    assert!(cover(&store, SOURCE, &album_id).unwrap().is_none());
}

#[test]
fn folder_index_browses_exact_children_and_retires_removed_paths() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("Songs");
    let nested = root.join("Live_%").join("东京");
    fs::create_dir_all(&nested).unwrap();
    fs::create_dir(root.join("Empty")).unwrap();
    fs::write(root.join("Home.wav"), wav(1)).unwrap();
    fs::write(nested.join("Stage.wav"), wav(1)).unwrap();
    let roots = [root.display().to_string()];
    let store = LibraryStore::open_in_memory();
    let scan = refresh(&store, SOURCE, &roots).unwrap();
    let id = &scan.folders[0].id;
    let first = list_directory(&store, SOURCE, id, "").unwrap();
    assert_eq!(
        first
            .directories
            .iter()
            .map(|d| d.name.as_str())
            .collect::<Vec<_>>(),
        ["Empty", "Live_%"]
    );
    assert_eq!(first.tracks[0].title, "Home");
    assert_eq!(first.tracks.len(), 1);
    let second = list_directory(&store, SOURCE, id, "Live_%").unwrap();
    assert_eq!(second.directories[0].path, "Live_%/东京");
    assert!(second.tracks.is_empty());
    let leaf = list_directory(&store, SOURCE, id, &second.directories[0].path).unwrap();
    assert_eq!(leaf.tracks[0].title, "Stage");
    let track = leaf.tracks[0].id.as_str();
    let location = track_directory(&store, SOURCE, track).unwrap().unwrap();
    assert_eq!(location.root_id, *id);
    assert_eq!(location.relative_dir, "Live_%/东京");
    for path in ["/", "../", "Live_X/东京", root.to_str().unwrap()] {
        let result = list_directory(&store, SOURCE, id, path).unwrap();
        assert!(result.tracks.is_empty() && result.directories.is_empty());
    }
    let other = "local-00000000-0000-0000-0000-000000000000";
    assert!(
        list_directory(&store, other, id, "")
            .unwrap()
            .directories
            .is_empty()
    );
    assert!(track_directory(&store, other, track).unwrap().is_none());
    assert!(list_directory(&store, "https://example.test", id, "").is_err());
    fs::remove_dir_all(root.join("Live_%")).unwrap();
    refresh(&store, SOURCE, &roots).unwrap();
    assert!(track_directory(&store, SOURCE, track).unwrap().is_none());
    assert_eq!(
        list_directory(&store, SOURCE, id, "")
            .unwrap()
            .directories
            .len(),
        1
    );
}

#[test]
fn local_ratings_and_favorites_survive_refresh_and_reopen_by_owner() {
    use lofty::config::WriteOptions;
    use lofty::tag::{Accessor, Tag, TagExt, TagType};
    let temp = tempfile::tempdir().unwrap();
    let music = temp.path().join("Music");
    fs::create_dir(&music).unwrap();
    let source = music.join("Piano.wav");
    fs::write(&source, wav(1)).unwrap();
    let mut tag = Tag::new(TagType::Id3v2);
    tag.set_artist("Studio Ensemble".into());
    tag.set_album("Live Piano".into());
    tag.save_to_path(&source, WriteOptions::default()).unwrap();
    let db = temp.path().join("index.sqlite");
    let store = LibraryStore::open_path_for_test(&db).unwrap();
    let roots = [music.display().to_string()];
    refresh(&store, SOURCE, &roots).unwrap();
    let (id, album, artist): (String, String, String) = store
        .with_read_conn(|conn| {
            conn.query_row(
                "SELECT id,album_id,artist_id FROM track WHERE server_id=?1 AND deleted=0",
                [SOURCE],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
        })
        .unwrap();
    assert!(set_entity_rating(&store, SOURCE, "track", &id, 6).is_err());
    assert!(set_entity_starred(&store, "https://remote", "track", &id, true).is_err());
    assert!(
        set_entity_starred(
            &store,
            "local-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
            "track",
            &id,
            true
        )
        .is_err()
    );
    for (kind, id, rating) in [
        ("track", &id, 4),
        ("album", &album, 5),
        ("artist", &artist, 3),
    ] {
        set_entity_starred(&store, SOURCE, kind, id, true).unwrap();
        set_entity_rating(&store, SOURCE, kind, id, rating).unwrap();
    }
    refresh(&store, SOURCE, &roots).unwrap();
    drop(store);
    let store = LibraryStore::open_path_for_test(&db).unwrap();
    let favorites = crate::starred_browse::list_starred(&store, SOURCE).unwrap();
    assert_eq!(favorites.tracks[0].user_rating, Some(4));
    assert_eq!(favorites.albums[0].raw_json["userRating"], 5);
    assert_eq!(favorites.artists[0].raw_json["userRating"], 3);
    set_entity_starred(&store, SOURCE, "album", &album, false).unwrap();
    set_entity_rating(&store, SOURCE, "album", &album, 0).unwrap();
    let favorites = crate::starred_browse::list_starred(&store, SOURCE).unwrap();
    assert!(favorites.albums.is_empty());
    assert_eq!(favorites.tracks.len(), 1);
}

#[test]
fn registered_refresh_upgrades_legacy_stamps_then_is_noop_and_respects_empty_registration() {
    let temp = tempfile::tempdir().unwrap();
    fs::write(temp.path().join("Legacy.wav"), wav(1)).unwrap();
    let roots = [temp.path().display().to_string()];
    let store = LibraryStore::open_in_memory();
    refresh(&store, SOURCE, &roots).unwrap();
    let id = search_tracks(&store, SOURCE, "Legacy", 1, &[])
        .unwrap()
        .remove(0)
        .id;
    store
        .with_conn_mut("legacy", |db| {
            db.execute("UPDATE local_track_file SET file_revision='100:123'", [])?;
            Ok(())
        })
        .unwrap();
    assert_eq!(
        refresh_registered(&store, SOURCE, &[])
            .unwrap()
            .unwrap()
            .track_count,
        1
    );
    assert_eq!(
        search_tracks(&store, SOURCE, "Legacy", 1, &[]).unwrap()[0].id,
        id
    );
    assert!(refresh_registered(&store, SOURCE, &[]).unwrap().is_none());
    refresh(&store, SOURCE, &[]).unwrap();
    assert!(
        refresh_registered(&store, SOURCE, &roots)
            .unwrap()
            .is_none()
    );
    assert!(resolve_track_path(&store, SOURCE, &id).unwrap().is_none());
    assert!(temp.path().join("Legacy.wav").is_file());
}

#[test]
fn rename_keeps_identity_and_owned_state_but_duplicate_moves_do_not() {
    let temp = tempfile::tempdir().unwrap();
    let one = temp.path().join("One");
    let two = temp.path().join("Two");
    fs::create_dir_all(&one).unwrap();
    fs::create_dir_all(&two).unwrap();
    let file = one.join("Before.wav");
    fs::write(&file, wav(1)).unwrap();
    fs::write(one.join("Ambiguous.wav"), wav(2)).unwrap();
    fs::write(two.join("Twin.wav"), wav(2)).unwrap();
    let roots = [one.display().to_string(), two.display().to_string()];
    let store = LibraryStore::open_in_memory();
    refresh(&store, SOURCE, &roots).unwrap();
    let id = search_tracks(&store, SOURCE, "Before", 1, &[])
        .unwrap()
        .remove(0)
        .id;
    let ambiguous = search_tracks(&store, SOURCE, "Ambiguous", 1, &[])
        .unwrap()
        .remove(0)
        .id;
    set_entity_starred(&store, SOURCE, "track", &id, true).unwrap();
    set_entity_rating(&store, SOURCE, "track", &id, 4).unwrap();
    store.with_conn_mut("stats/playlists",|db| {
        db.execute("UPDATE track SET play_count=8 WHERE server_id=?1 AND id=?2", params![SOURCE,id])?;
        db.execute("INSERT INTO local_playlist (server_id,id,name,created_ms,changed_ms) VALUES (?1,'p','Saved',0,0)", [SOURCE])?;
        db.execute("INSERT INTO local_playlist_entry VALUES (?1,'p',0,?2)", params![SOURCE,id])?;
        Ok(())
    }).unwrap();
    let moved = two.join("After.wav");
    fs::rename(&file, &moved).unwrap();
    fs::rename(one.join("Ambiguous.wav"), one.join("New.wav")).unwrap();
    refresh_registered(&store, SOURCE, &[]).unwrap().unwrap();
    assert_eq!(
        resolve_track_path(&store, SOURCE, &id).unwrap(),
        Some(moved.canonicalize().unwrap().display().to_string())
    );
    assert_eq!(
        search_tracks(&store, SOURCE, "After", 1, &[]).unwrap()[0].id,
        id
    );
    assert_ne!(
        search_tracks(&store, SOURCE, "New", 1, &[]).unwrap()[0].id,
        ambiguous
    );
    let (stars, rating, plays, entry): (Option<i64>,i64,i64,String) = store.with_read_conn(|db|
        db.query_row("SELECT starred_at,user_rating,play_count,(SELECT track_id FROM local_playlist_entry WHERE server_id=?1 AND playlist_id='p') FROM track WHERE server_id=?1 AND id=?2", params![SOURCE,id], |row|
            Ok((row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?)))
    ).unwrap();
    assert!(stars.is_some());
    assert_eq!((rating, plays, entry), (4, 8, id.clone()));
    fs::write(&file, wav(3)).unwrap();
    refresh_registered(&store, SOURCE, &[]).unwrap().unwrap();
    let replacement = search_tracks(&store, SOURCE, "Before", 1, &[])
        .unwrap()
        .remove(0)
        .id;
    assert_ne!(replacement, id);
    assert_eq!(fs::read(moved).unwrap(), wav(1));
}
