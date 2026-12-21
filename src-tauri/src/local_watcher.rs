//! A bounded signal per configured source. Native callbacks don't scan or call
//! the renderer; the worker coalesces bursts, then asks the catalog to reconcile
//! its currently registered roots (not the callback's historical configuration).
use std::{
    collections::{BTreeMap, HashMap},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, Receiver, RecvTimeoutError, SyncSender},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};

use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use psysonic_library::{local_source, LibraryRuntime};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State};

const QUIET: Duration = Duration::from_millis(650);
const MAX_BURST: Duration = Duration::from_secs(4);

#[derive(Debug, Deserialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LocalWatchSource {
    server_key: String,
    roots: Vec<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalWatchUpdate {
    server_key: String,
    requested_roots: Vec<String>,
    folders: Vec<local_source::LocalFolder>,
    track_count: u32,
    skipped_count: u32,
}

struct Worker {
    roots: Vec<String>,
    running: Arc<AtomicBool>,
    pulse: SyncSender<()>,
}

impl Drop for Worker {
    fn drop(&mut self) {
        self.running.store(false, Ordering::Release);
        let _ = self.pulse.try_send(());
    }
}

#[derive(Default)]
pub(crate) struct LocalWatcherState(Mutex<HashMap<String, Worker>>);

pub(crate) fn stop_on_exit(app: &AppHandle, event: RunEvent) {
    if !matches!(event, RunEvent::Exit) {
        return;
    }
    if let Some(state) = app.try_state::<LocalWatcherState>() {
        if let Ok(mut workers) = state.0.lock() {
            workers.clear();
        }
    }
}

/// Same exact namespace as the catalog. Remote profiles may not acquire native watchers.
fn is_local_key(key: &str) -> bool {
    key.strip_prefix("local-").is_some_and(|id| {
        id.len() == 36
            && id.bytes().enumerate().all(|(i, c)| {
                if matches!(i, 8 | 13 | 18 | 23) {
                    c == b'-'
                } else {
                    c.is_ascii_hexdigit() && !c.is_ascii_uppercase()
                }
            })
    })
}

#[tauri::command]
#[specta::specta]
pub(crate) fn local_library_watch_sources(
    app: AppHandle,
    runtime: State<'_, LibraryRuntime>,
    watcher: State<'_, LocalWatcherState>,
    sources: Vec<LocalWatchSource>,
) -> Result<(), String> {
    let mut worker_map = watcher.0.lock().map_err(|e| e.to_string())?;
    let mut next: HashMap<_, _> = sources
        .into_iter()
        .filter(|source| is_local_key(&source.server_key))
        .map(|source| (source.server_key, source.roots))
        .collect();
    worker_map.retain(|server_key, worker| {
        if next.get(server_key) == Some(&worker.roots) {
            next.remove(server_key);
            true
        } else {
            false
        }
    });
    for (server_key, roots) in next {
        // No watchers and no bootstrap needed for an intentionally empty source.
        if roots.is_empty() {
            continue;
        }
        let store = Arc::clone(&runtime.store);
        let handle = app.clone();
        let key = server_key.clone();
        let requested_roots = roots.clone();
        let watch_paths = roots
            .iter()
            .map(PathBuf::from)
            .filter(|path| path.is_absolute())
            .collect();
        let worker = spawn_worker(
            roots,
            watch_paths,
            move |bootstrap| {
                let roots = if bootstrap {
                    requested_roots.as_slice()
                } else {
                    &[]
                };
                match local_source::refresh_registered(&store, &key, roots) {
                    Ok(Some(scan)) => Some(LocalWatchUpdate {
                        server_key: key.clone(),
                        requested_roots: requested_roots.clone(),
                        folders: scan.folders,
                        track_count: scan.track_count,
                        skipped_count: scan.skipped_count,
                    }),
                    Ok(None) => None,
                    Err(err) => {
                        // Missing disks and permissions should not toast during startup.
                        // The parent watch allows automatic retry when the path returns.
                        eprintln!("Local library background refresh: {err}");
                        None
                    }
                }
            },
            move |update| {
                let _ = handle.emit("local-library:updated", update);
            },
        )?;
        worker_map.insert(server_key, worker);
    }
    Ok(())
}

fn spawn_worker<T: Send + 'static>(
    roots: Vec<String>,
    paths: Vec<PathBuf>,
    mut refresh: impl FnMut(bool) -> Option<T> + Send + 'static,
    notify_projection: impl Fn(T) + Send + 'static,
) -> Result<Worker, String> {
    let running = Arc::new(AtomicBool::new(true));
    let life = Arc::clone(&running);
    let (pulse, events) = mpsc::sync_channel(1);
    let on_event = pulse.clone();
    std::thread::Builder::new()
        .name("local-library-watch".into())
        .spawn(move || {
            // Canonicalize in the worker, never in the startup IPC or React path.
            let paths: Vec<_> = paths
                .into_iter()
                .map(|path| path.canonicalize().unwrap_or(path))
                .collect();
            let observed = paths.clone();
            let rearm = Arc::new(AtomicBool::new(false));
            let request_rearm = Arc::clone(&rearm);
            let native = RecommendedWatcher::new(
                move |result: notify::Result<Event>| {
                    let wake = match result {
                        Err(_) => {
                            request_rearm.store(true, Ordering::Release);
                            true
                        }
                        Ok(event) if relevant(&event, &observed) => {
                            let topology_change = matches!(
                                event.kind,
                                notify::EventKind::Create(_)
                                    | notify::EventKind::Remove(_)
                                    | notify::EventKind::Modify(notify::event::ModifyKind::Name(_))
                            ) && event
                                .paths
                                .iter()
                                .any(|path| observed.iter().any(|root| root.starts_with(path)));
                            if event.need_rescan() || topology_change {
                                request_rearm.store(true, Ordering::Release);
                            }
                            true
                        }
                        Ok(_) => false,
                    };
                    if wake {
                        let _ = on_event.try_send(());
                    }
                },
                Config::default().with_follow_symlinks(false),
            );
            if let Ok(mut native) = native {
                let mut bindings = WatchBindings::default();
                bindings.reconcile(&mut native, &paths);
                run_worker(
                    &events,
                    &life,
                    || {
                        if rearm.swap(false, Ordering::AcqRel) {
                            bindings.clear(&mut native);
                        }
                        bindings.reconcile(&mut native, &paths);
                    },
                    &mut refresh,
                    &notify_projection,
                );
            } else if life.load(Ordering::Acquire) {
                let update = refresh(true);
                if life.load(Ordering::Acquire) {
                    if let Some(update) = update {
                        notify_projection(update);
                    }
                }
            }
        })
        .map_err(|e| e.to_string())?;
    Ok(Worker {
        roots,
        running,
        pulse,
    })
}

fn relevant(event: &Event, roots: &[PathBuf]) -> bool {
    !event.kind.is_access()
        && (event.need_rescan()
            || event.paths.is_empty()
            || event.paths.iter().any(|p| {
                roots
                    .iter()
                    .any(|root| p.starts_with(root) || root.starts_with(p))
            }))
}

/// Watch each extant root recursively and its nearest extant parent for
/// unplug/recreate. A root that is absent at startup need not be polled.
#[derive(Default)]
struct WatchBindings(BTreeMap<PathBuf, RecursiveMode>);

impl WatchBindings {
    fn clear(&mut self, watcher: &mut RecommendedWatcher) {
        for path in std::mem::take(&mut self.0).into_keys() {
            let _ = watcher.unwatch(&path);
        }
    }

    fn reconcile(&mut self, watcher: &mut RecommendedWatcher, roots: &[PathBuf]) {
        let mut desired = BTreeMap::new();
        for root in roots {
            if let Some(parent) = root.ancestors().skip(1).find(|p| p.is_dir()) {
                desired
                    .entry(parent.to_owned())
                    .or_insert(RecursiveMode::NonRecursive);
            }
            if root.is_dir() {
                desired.insert(root.clone(), RecursiveMode::Recursive);
            }
        }
        // Native backends may retire their own watch when a folder disappears.
        // Reconcile desired membership, allowing a later create to subscribe.
        self.0.retain(|path, mode| {
            if desired.get(path) == Some(mode) {
                return true;
            }
            let _ = watcher.unwatch(path);
            false
        });
        for (path, mode) in desired {
            if !self.0.contains_key(&path) && watcher.watch(&path, mode).is_ok() {
                self.0.insert(path, mode);
            }
        }
    }
}

fn wait_burst(events: &Receiver<()>, running: &AtomicBool, quiet: Duration, cap: Duration) -> bool {
    let until = Instant::now() + cap;
    while running.load(Ordering::Acquire) {
        let remaining = until.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            return true;
        }
        match events.recv_timeout(quiet.min(remaining)) {
            Ok(()) => (),
            Err(RecvTimeoutError::Timeout) => return running.load(Ordering::Acquire),
            Err(RecvTimeoutError::Disconnected) => return false,
        }
    }
    false
}

fn run_worker<T>(
    events: &Receiver<()>,
    running: &AtomicBool,
    mut rebind: impl FnMut(),
    mut refresh: impl FnMut(bool) -> Option<T>,
    emit: impl Fn(T),
) {
    let mut initial = true;
    while running.load(Ordering::Acquire) {
        let update = refresh(initial);
        if !running.load(Ordering::Acquire) {
            break;
        }
        if let Some(update) = update {
            emit(update);
        }
        initial = false;
        if events.recv().is_err() || !wait_burst(events, running, QUIET, MAX_BURST) {
            break;
        }
        rebind();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn system_watcher_delivers_startup_create_modify_delete_and_stops_on_drop() {
        let root = tempfile::tempdir().unwrap();
        let path = root.path().canonicalize().unwrap();
        let file = path.join("fixture.wav");
        let (updates, observed) = mpsc::channel();
        let check_file = file.clone();
        let mut last = None;
        let source = spawn_worker(
            vec![path.to_string_lossy().into_owned()],
            vec![path],
            move |initial| {
                let current = std::fs::read(&check_file).ok();
                if initial || current != last {
                    last = current.clone();
                    Some((initial, current))
                } else {
                    None
                }
            },
            move |update| {
                let _ = updates.send(update);
            },
        )
        .unwrap();
        let timeout = Duration::from_secs(8);
        assert_eq!(observed.recv_timeout(timeout).unwrap(), (true, None));
        std::fs::write(&file, b"audio-one").unwrap();
        assert_eq!(
            observed.recv_timeout(timeout).unwrap(),
            (false, Some(b"audio-one".to_vec()))
        );
        std::fs::write(&file, b"audio-two").unwrap();
        assert_eq!(
            observed.recv_timeout(timeout).unwrap(),
            (false, Some(b"audio-two".to_vec()))
        );
        std::fs::remove_file(&file).unwrap();
        assert_eq!(observed.recv_timeout(timeout).unwrap(), (false, None));
        drop(source);
        // An in-flight notify can race shutdown; the projection sender must be
        // released, proving the worker and platform subscriptions terminated.
        while observed.recv_timeout(timeout).is_ok() {}
        assert_eq!(observed.try_recv(), Err(mpsc::TryRecvError::Disconnected));
    }

    #[test]
    fn system_watcher_publishes_catalog_changes_and_skips_non_music_events() {
        use psysonic_library::{local_source, LibraryStore};
        const SERVER: &str = "local-00000000-0000-0000-0000-000000000010";
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().canonicalize().unwrap();
        let source = path.join("Track.wav");
        let make_wav = |seconds: u32| {
            let samples = 8_000 * seconds;
            let mut wave = b"RIFF".to_vec();
            wave.extend((36 + 2 * samples).to_le_bytes());
            wave.extend(b"WAVEfmt ");
            wave.extend(16_u32.to_le_bytes());
            wave.extend(1_u16.to_le_bytes());
            wave.extend(1_u16.to_le_bytes());
            wave.extend(8_000_u32.to_le_bytes());
            wave.extend(16_000_u32.to_le_bytes());
            wave.extend(2_u16.to_le_bytes());
            wave.extend(16_u16.to_le_bytes());
            wave.extend(b"data");
            wave.extend((2 * samples).to_le_bytes());
            wave.resize(wave.len() + (2 * samples) as usize, 0);
            wave
        };
        std::fs::write(&source, make_wav(1)).unwrap();
        let roots = vec![path.to_string_lossy().into_owned()];
        let db = LibraryStore::open_in_memory();
        let bootstrap = roots.clone();
        let (emit, updates) = mpsc::channel();
        let _worker = spawn_worker(
            roots,
            vec![path.clone()],
            move |first| {
                local_source::refresh_registered(&db, SERVER, if first { &bootstrap } else { &[] })
                    .unwrap()
                    .map(|result| result.track_count)
            },
            move |count| {
                let _ = emit.send(count);
            },
        )
        .unwrap();
        let timeout = Duration::from_secs(8);
        assert_eq!(updates.recv_timeout(timeout).unwrap(), 1);
        std::fs::write(path.join("Cover.txt"), "non-music").unwrap();
        assert_eq!(
            updates.recv_timeout(Duration::from_secs(2)),
            Err(RecvTimeoutError::Timeout)
        );
        std::fs::write(&source, make_wav(2)).unwrap();
        assert_eq!(updates.recv_timeout(timeout).unwrap(), 1);
        std::fs::write(path.join("Add.wav"), make_wav(1)).unwrap();
        assert_eq!(updates.recv_timeout(timeout).unwrap(), 2);
        std::fs::remove_file(source).unwrap();
        assert_eq!(updates.recv_timeout(timeout).unwrap(), 1);
    }

    #[test]
    fn burst_has_a_maximum_wait_while_changes_keep_arriving() {
        let (tx, rx) = mpsc::sync_channel(1);
        let producer = std::thread::spawn(move || {
            for _ in 0..25 {
                let _ = tx.try_send(());
                std::thread::sleep(Duration::from_millis(5));
            }
        });
        let started = Instant::now();
        assert!(wait_burst(
            &rx,
            &AtomicBool::new(true),
            Duration::from_millis(25),
            Duration::from_millis(55),
        ));
        assert!(started.elapsed() < Duration::from_millis(150));
        producer.join().unwrap();
    }

    #[test]
    fn filters_reads_and_unrelated_sibling_paths() {
        let root = PathBuf::from("/music/source");
        let read = Event::new(notify::EventKind::Access(notify::event::AccessKind::Any))
            .add_path(root.join("song.wav"));
        let sibling = Event::new(notify::EventKind::Any).add_path(PathBuf::from("/music/other"));
        let inside = Event::new(notify::EventKind::Any).add_path(root.join("song.wav"));
        assert!(!relevant(&read, std::slice::from_ref(&root)));
        assert!(!relevant(&sibling, std::slice::from_ref(&root)));
        assert!(relevant(&inside, &[root]));
    }
}
