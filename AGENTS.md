# Working on Locus Draw PUML

Start with the [README](README.md) and [documentation index](docs/index.md).
Keep repository text, code comments, examples and diagram labels in English.

<navigation>
<!-- Keep paths and Git visibility consistent with the checkout. -->
<!-- locus:nav:v1:begin -->
| path | what | git |
| --- | --- | --- |
| `README.md` | Try a documentation embed and install the optional agent skill. | tracked |
| `skills/locus-draw-puml/` | Self-contained instructions, 51 native sources and their previews. | tracked |
| `docs/` | Gallery, transfer guides and compatibility reference. | tracked |
| `examples/` | Editable counterparts, placement examples and older card layouts. | tracked |
| `transfer/` | Optional conversion CLI, library, compatibility includes and tests. | tracked |
| `scripts/` | Native gallery generation and editable scene rebuilds. | tracked |
| `tests/` | Standalone skill, gallery, browser, hook and scene inventory checks. | tracked |
| `.githooks/` | Tracked pre-push Git hook (`git config core.hooksPath .githooks`). | tracked |
| `.github/` | Fast dev PR checks, full main checks, Pages and npm release workflows. | tracked |
| `package.json` | Documentation checks and build commands. | tracked |
| `package-lock.json` | Locked tooling dependencies. | tracked |
| `.gitleaks.toml` | One generated message label in the reservation scene. | tracked |
| `LICENSE` | Terms for the examples and code. | tracked |
| `.locus/` | Local project configuration. | local |
| `.local/` | Local test evidence and scratch files. | local |
| `transfer/dist/` | Compiled CLI, declarations and browser client. | generated |
| `node_modules/` | Installed dependencies for browser checks. | generated |
<!-- locus:nav:v1:end -->
</navigation>

## Choose the owner

- Keep documentation examples portable. A native diagram must render from
  its own source with standard includes. The skill must work after copying
  just its directory. Use [the gallery instructions](docs/catalog/README.md)
  when changing a starter, source, guide or preview.
- Keep the optional converter and legacy language outside the skill. Update
  [editable exports](examples/README.md#rebuild-the-scenes) when their source
  or converter changes. Check a moved shape and its bound connector.
- Build the gallery from the repository root. The converter has its own
  package and lockfile. Enable the tracked pre-push hook once per clone with
  `git config core.hooksPath .githooks` and follow
  [the checkout checks](README.md#verify-a-checkout) before submitting a change.

With the optional Locus CLI, run `locus init --dry-run` to preview the
local settings and the `.locus/AGENTS.md` surface registry. Keep project
memory and operator settings out of Git.
