# Neonstead: Glowhouse handoff

The branch is based on `72bc943d5ff06f047892626ae35dd38e90582ade`. It distinguishes bare and tilled beds and temporarily defers the Menu tip only where it actually covers the focused plot. The action stays available, the tip returns when clear, and its dismissal state is unchanged.

## Before resuming

1. Run `git fetch origin` and identify the current `origin/main` plus any newer development branch or pull request. Read their new commits and diffs relative to the base above, including the project instructions, tests and touched files. Check the current worktree with `git status --short` before making any change.
2. Keep any local edits intact. Compare newer gameplay, HUD and room-art changes with this branch. If the owner’s work already solves the same problem, use it and do not replay this candidate. Otherwise integrate only in a clean, separate worktree after review. Do not force-push or overwrite another branch.
3. Re-run the project suite and type/build checks on the integrated revision. In the actual game, enter Glowhouse with an undismissed Menu tip, reach the plot and compare bare versus tilled in narrow landscape and portrait. Verify the tip returns away from the plot or on exit, and test keyboard, touch and at least one browser/WebGL setup.

Before handoff, the two code changes together passed 833 Vitest checks, TypeScript, a Vite build and 78 isolated Phaser Canvas configurations. No browser, WebGL or device verification yet. The separate station-marker and action-button timing issue is documented but not fixed here; avoid solving it with unconditional HUD redraws. Audio/settings changes are not part of this branch.
