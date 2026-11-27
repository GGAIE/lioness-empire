# CODEX START

You are implementing `EP09 World ACT02` for the Lioness Empire HTML5 VN project.

## First objectives
1. Read `ACT02_FULL_SCRIPT.md`.
2. Register flags from `CHOICES_FLAGS_QA.md`.
3. Treat all no-impact options as flavour-only branches.
4. Preserve inherited ACT01 funding flags but do not change the battle outcome.
5. Insert CG hooks matching `PROMPTS_EN.md` and `CG_MANIFEST.md`.
6. Use included character sheets for Selica, Hebe, Roland.

## Important implementation boundaries
- No explicit depiction of sexual assault.
- SC01 is implied montage.
- SC03 and SC04 are montage-driven progression scenes.
- SC05 returns to full dramatic scene flow.
- Final land transfer is reserved for later议会/議會 content, not concluded here.

## Required memorable lines
- 芬利：「您真是個骯髒的政治家。」
- 奧莉維亞：「感謝你的讚美。」

## Save compatibility
Persist inherited ACT01 flags and new ACT02 flags into the route save structure.

## Visual reference patch v1.1
Use `HEBE_EP08_ACT05_ORIGINAL_REFERENCE.png` and `ROLAND_KACZYNSKI_SACRED_TURNAROUND_v1.0_CANDIDATE.png` instead of the v1.0 newly generated look-alikes. Do not consider candidate status approved.
