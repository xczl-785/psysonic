# Architecture entry

Implementation details and behavior live in the source, tests and [capability owners](../../capabilities/README.md). This map identifies where to begin.

| Boundary | Responsibility | Entry |
| --- | --- | --- |
| Desktop UI | Route and host React feature surfaces | [AppRoutes](../../src/app/AppRoutes.tsx), [AppShell](../../src/app/AppShell.tsx) |
| Native desktop host | Startup, window and Tauri command registration | [Tauri host](../../src-tauri/src/lib.rs) |
| Native audio | Playback pipeline, preload and mixing | [Audio crate](../../src-tauri/crates/psysonic-audio/Cargo.toml) |
| Local catalog | Metadata indexing, query and scoped identity | [Library crate](../../src-tauri/crates/psysonic-library/Cargo.toml) |
| Server scope | Resolve profile, current route and browse membership | [serverEndpoint](../../src/lib/server/serverEndpoint.ts), [libraryBrowseScope](../../src/lib/library/libraryBrowseScope.ts) |

## Shared channels to review before changing ownership

| Channel | Participants | Arbitration entry |
| --- | --- | --- |
| Playback / queue control | Ordinary playback, Orbit, system media actions | [playbackRouting](../../src/features/playback/store/playbackRouting.ts); [Orbit contract](../../ORBIT.md) |
| Media resolution | Browse, offline and playback paths | [mediaResolver](../../src/store/mediaResolver.ts), [offlineMediaResolve](../../src/features/offline/utils/offlineMediaResolve.ts) |
| Local index ingestion | Initial sync, explicit and background refresh requests | [librarySyncQueue](../../src/lib/library/librarySyncQueue.ts) |

No arbitration changes were made when establishing this map. Recheck ownership and the affected participants before modifying these channels.
