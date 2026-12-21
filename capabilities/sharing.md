# Shared listening and sharing

## Quick Read

- **id**: `sharing`
- **name**: Shared listening and sharing

## Responsibility and entry points

[ORBIT.md](../ORBIT.md) owns the detailed host/guest experience, transport and session edge cases. This page routes Orbit separately from the Share page and outbound item sharing; a shared item is not a live session.

## Current rules

- **Sharing-01 — Orbit session boundary.** The host starts and owns playback; guests join the same Navidrome instance with separate user accounts. Guests mirror the session and may suggest tracks subject to host settings. The server must be reachable from each client. Follow ORBIT.md for owner/guest rights, session lifetime and queue limits.

**Evidence**:
- `src/features/orbit/utils/host.ts` — `startOrbitSession`, `endOrbitSession`; `src/features/orbit/utils/guest.ts` — `joinOrbitSession`, `evaluateOrbitSuggestGate`, `sendOrbitSuggestions`; `src/features/orbit/utils/shareLink.ts` — `parseOrbitShareLink`.
- **Sharing-02 — Item share routes differ.** Item sharing offers an outbound share model; received Psysonic payloads can resolve into local actions including queue changes. Public Navidrome shares use a distinct playback path. Do not use a public-share URL as proof that Orbit can join, or assume all configured servers can create public share links.

**Evidence**:
- `src/features/share/outboundShare.ts` — `useOutboundShareModel`; `src/features/share/applySharePaste.ts` — `applySharePasteQueue`, `applySharePastePayload`; `src/features/share/playNavidromePublicShare.ts` — `playNavidromePublicShare`; `src/features/share/shareAvailability.ts` — `resolveNavidromeShareAvailability`, `NAVIDROME_SHARE_MIN_VERSION`.

## Impact and verification

Changes to server identity or active-server selection can affect invite resolution; changes to playback ownership or queue actions can affect Orbit and received item shares. Follow the index for each owning capability. Source reviewed; concurrent host/guest and real public-link playback were not run.
