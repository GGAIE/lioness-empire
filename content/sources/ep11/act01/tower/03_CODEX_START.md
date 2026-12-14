# Codex Start Notes

## Scene structure
- Episode: EP11
- Route: TOWER_A / TOWER_B / TOWER_C / TOWER_D
- Act: ACT01
- Scene count per route: 4
- Choice owner: Olivia only, but ACT01 has no effective choices.

## Required flags written before ACT01
- `TAROT_ROUTE = TOWER`
- `SHALIA_SACRIFICE` may already be true depending on EP10 representation.
- Route sub-branch flag should already be resolved before scene entry:
  - `TOWER_SUBROUTE = OTTERDAM / KABAGANGDE / KALADIN_DROG / FEIERSTONE`
- For A route only:
  - `ROUTE_06 = SACRED / WORLD` controls Alicia vs Ella reception difference.

## Recommended scene IDs
- `EP11_TOWER_A_ACT01_SC01` ... `SC04`
- `EP11_TOWER_B_ACT01_SC01` ... `SC04`
- `EP11_TOWER_C_ACT01_SC01` ... `SC04`
- `EP11_TOWER_D_ACT01_SC01` ... `SC04`

## Result expectations
- A route ends with `OTTERDAM_COUNCIL_GATHERING_READY = true`
- B route ends with `ROYAL_CONTACT_RESTORED = true`
- C route ends with `KALADIN_RUMOR_OF_FRAGMENTATION = true`
- D route ends with `ELIA_SAFEHOUSE_ESTABLISHED = true`

## Notes
- Keep player-facing UI free of route labels in-scene.
- Use SC03/SC04 in B and C to feed ACT02 transition directly.
- D route should preserve sudden tonal contrast; no exposition dump in ACT01.
