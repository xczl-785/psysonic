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

## Impact and verification

When adjusting playback events, check listening-history and connected-destination consumers separately. Review [PRIVACY.md](../PRIVACY.md) for disclosures, not as proof of live integration health. Source reviewed; no live provider account or recap flow exercised.
