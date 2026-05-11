# Horse-Recognition Modern Surface (legacy-repo-rebuilder)

## Legacy intent preserved

- Original repository purpose: classify/classify-like workflow across `Arabian`, `Mustang`, and `Unicorn` URL sets for toy horse image recognition.
- Preservation approach:
  - Keep class semantics (`Arabian`, `Mustang`, `Unicorn`) intact.
  - Preserve the `.txt` file bucket concept (`arabians.txt`, `mustangs.txt`, `unicorns.txt`) via upload controls.
  - Preserve “load + run” user flow in a deterministic, local environment.

## Modernized extension

- Added a dedicated `modern/` UI path with:
  - Input panel (custom URL paste + mode toggle).
  - Legacy-compatible reference file loading for each class.
  - Batch run with clear prediction table and top alternatives.
  - Confidence/conflict summary and class frequency bars.
  - Session restore from `localStorage`.
  - JSON export for review handoff.

## Rejected alternatives

- No external model inference service or notebook execution was kept in this web path, to avoid unstable runtime dependencies and keep run evidence deterministic.
- No backend deployment was required for this phase beyond static rendering.

## Run notes

- Branch: `legacy-rebuild/Horse-Recognition-20260511-1715`
- Worktree: `automation-runs/legacy-rebuild/worktrees/Horse-Recognition-20260511-1715`
- Repo cache: `automation-runs/legacy-rebuild/repos/Horse-Recognition`

## Verification evidence

- `node --check modern/app.js` (syntax check)
- `git diff --check`
- local smoke: `python -m http.server` and `http://127.0.0.1:PORT/modern/index.html`

## Next safe action

- Add compact confusion matrix rendering and deterministic fixture import/fixture diff export for easier manual quality checks.
