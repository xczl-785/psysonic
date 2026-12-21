# Listening insights and music-network accounts

## Quick Read

- **id**: `listening-insights`
- **name**: Listening insights and music-network accounts

## Responsibility and entry points

Statistics, listening recap and connected music-network integrations. Player transport and audio analysis belong to their respective capability owners; connecting a music-network account does not add a music library server.

## Current rules

- **Listening-01 — Statistics sources differ.** Statistics uses server library aggregates/overview and a player-statistics view. Offline browsing can route to player statistics if recording is enabled; a local view is not a guarantee that live server statistics remain available. Recap derives a presentation from available listening data.

**Evidence**:
- `src/features/stats/pages/Statistics.tsx` — `fetchStatisticsLibraryAggregates`, `fetchStatisticsOverview`, `offlineBrowseActive`; `src/features/stats/utils/yearRecapDerive.ts`; `src/features/stats/components/YearRecapStory.tsx`.
- **Listening-02 — Provider accounts are capability-scoped.** Built-in wires include Audioscrobbler, ListenBrainz and Maloja. The runtime resolves account features and handles enrichment separately from playback-event dispatch. The scrobble orchestrator sends to enabled eligible destinations; do not infer every provider supports the same operations from a connected account alone.

**Evidence**:
- `src/music-network/registry/registerBuiltinWires.ts` — `registerBuiltinWires`; `src/music-network/runtime/MusicNetworkRuntime.ts`, `src/music-network/runtime/ScrobbleOrchestrator.ts`, `src/music-network/runtime/EnrichmentRouter.ts`.

- **Listening-03 — Native-folder listens stay local.** The existing playback-session gate writes completed session records only after more than 10 seconds of counted listening and skips writes in private mode. For an indexed native-folder original, an accepted session atomically increments the song's local count and advances its last-played timestamp. Repeating the same owner, song and session-start write does not count again. Ranked albums consume these counts; Mainstage Recently Played and Player Statistics use the session records. Remote-play counts and submissions retain their previous owners. A native-folder source does not submit a Subsonic or music-network scrobble.

**Evidence**:
- `src/features/playback/store/playListenSession.ts` — `playListenSessionFinalize`; `src/features/playback/store/submitTrackScrobble.ts` — `submitTrackScrobble`.
- `src-tauri/crates/psysonic-library/src/repos/play_session/mod.rs` — `PlaySessionRepository::insert`; `src-tauri/crates/psysonic-library/src/repos/play_session/tests/local_counts.rs` — `local_qualified_play_projects_once_and_remote_counts_are_unchanged`.
- `src/features/home/pages/homeFeedLoader.ts` — `loadServerAlbums`; `src-tauri/crates/psysonic-library/src/mainstage_browse.rs` — `recently_played_candidates_sql`; `src-tauri/crates/psysonic-library/src/most_played.rs` — `query_most_played`.

## Impact and verification

When adjusting playback events, check listening-history and connected-destination consumers separately. Review [PRIVACY.md](../PRIVACY.md) for disclosures, not as proof of live integration health. Source reviewed; no live provider account or recap flow exercised.
