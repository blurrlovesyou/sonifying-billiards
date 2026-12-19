# Sonifying Billiards

An interactive web app for exploring mathematical billiards. Draw a polygon, launch a ball, and watch, hear and analyse the sequence of edges it hits.

Rust · WebAssembly · TypeScript · React · Tone.js

Built by Group 14B for the TU Delft CSE2000 Software Project (2026), for a client in mathematics research.

> This is a personal copy of the team's project, not the original repository. The original lived on TU Delft's GitLab, which is being decommissioned, so Daniël Voronkov, one of the five authors, keeps a copy here for archival and portfolio purposes. The project is the work of the whole team; see [Team](#team).

<!-- Live demo: uncomment once deployed and add your URL.
[Live demo](https://YOUR-SITE.pages.dev)
-->

## Screenshots

![Polygon Editor](docs/screenshots/polygon-editor.png)

| Sonification | Language |
| --- | --- |
| ![Sonification module](docs/screenshots/sonification.png) | ![Language module](docs/screenshots/language2.png) |

## About

In mathematical billiards, a point mass moves without friction inside a polygon and reflects off the walls. Label the edges `A`, `B`, `C`, and so on, and each trajectory becomes a word: the sequence of edges the ball hits. The set of all such words is the polygon's billiard language, an active research topic in dynamical systems.

This app runs in the browser and covers three uses:

- Teaching: build a polygon, launch balls and watch the words appear, with no setup and no code.
- Research: generate a polygon's language up to a chosen word length, filter it and inspect it as a prefix tree.
- Listening: every wall hit triggers a sound, so periodic trajectories become rhythms and complex ones become melodies.

It was designed for a low floor and a high ceiling: a guided tutorial for newcomers, full control for researchers.

## Features

The app has three modules that share one canvas and one project state. Switching between them keeps your scene.

**Polygon Editor**
- Build polygons by clicking vertices, typing coordinates, or adding length and angle steps from the previous vertex.
- Presets for triangles, squares and regular n-gons (3 to 20 sides).
- Convex and non-convex shapes. Self-intersecting polygons are flagged.
- Place point masses by click, coordinates or vector. Set direction, speed, colour and size, and start, stop or reset one ball or all of them.
- Ball trails, edge highlighting on every hit, and a live console that prints the collision word as it forms.
- Multiple polygons and balls on a pannable, zoomable canvas. A ball stops when it hits a vertex exactly.
- Import and export scenes as JSON.

**Sonification**
- Each polygon has its own sound source: a synth (waveform, ADSR envelope, detune, note length), a pitched sampler (built-in piano or your own sample) or a multi sampler (one sample per edge, for drums and percussion).
- Assign one or more notes to every edge.
- A mixer with 16 insert channels and a master channel, each with volume, pan, solo and mute, and free routing from polygons to channels.
- Seven effects per channel: reverb, delay, distortion, chorus, phaser, equalizer and filter.
- Master compressor and limiter, and recording of the master output.

**Language**
- Generate the billiard language of the selected polygon and ball start position, up to a maximum word length k (default 7).
- View it as a filterable word list (copy it or download it as `.txt`) or as a prefix tree, drawn as an SVG graph or as text.
- Edges are lettered in the order they were drawn: `A` is the first edge, `B` the second, as in the live console.
- Works for convex polygons only (see [limitations](#limitations-and-roadmap)).

**Throughout**
- A welcome screen with a blank scene, an interactive tutorial scene, a template scene and scene import. Step-by-step overlays cover the Polygon Editor and Sonification modules.
- Four themes: light and dark, each in normal and high contrast.

## How it works

The simulation engine is written in Rust and compiled to WebAssembly. The interface is a React app. They communicate only through a narrow API layer, SimAPI.

```mermaid
flowchart LR
  subgraph UI["web-ui (React, TypeScript, Vite)"]
    direction TB
    D[Dashboard] --> PM["ProjectManager<br/>shared state"]
    PM --> PE[Polygon Editor]
    PM --> SO[Sonification]
    PM --> LA[Language]
    PE & SO & LA --> SC["SharedCanvas<br/>Konva"]
    PM -- "edge hits" --> AU["Audio engine<br/>Tone.js"]
  end

  subgraph RS["sim-lib (Rust, WebAssembly)"]
    direction TB
    API["SimAPI<br/>wasm-bindgen"] --> SIM["Simulator"]
    API --> GEN["Generator"]
  end

  PM <-- "init, step, get_language" --> API
```

**Simulator.** Casts a ray from the ball along its direction, takes the closest intersected edge (so non-convex shapes work) and reflects the direction. All maths is double precision (`f64`) with [`nalgebra`](https://nalgebra.rs/) and an epsilon guard against drift over repeated bounces.

**Generator.** Builds the language by unfolding: instead of reflecting the ball, it reflects the polygon across each visible edge and tracks which edges stay visible through a narrowing view wedge. The result is a tree where every path is a valid word, covering all words up to length k.

**SimAPI.** Exposes only what the UI needs (`init_sim`, `step`, `get_pos`, `get_dir`, `get_history`, `get_language`, `import`, `export`) and converts types across the Rust and JavaScript boundary. Either side can change without rewriting the other.

**Shared state.** `ProjectManager` is a React context holding polygons, balls and view state, and it drives the animation loop. Modules read and write it through `useProjectManager()`.

| Choice | Reason |
| --- | --- |
| Rust compiled to WebAssembly, no backend | Language generation needs speed, precision and type safety. WASM provides that and keeps the app a single static site with no server to run. Python was too slow. C++ was close, but Rust's `wasm-pack` and `wasm-bindgen` toolchain and compile-time safety won out. |
| nalgebra | The reflection maths is simple enough that a full game-maths library wasn't needed. `parry2d` can be added later if collision performance requires it. |
| React and TypeScript | The team's strongest shared experience, a large ecosystem and type safety. |
| Vite | About five times faster clean builds than Webpack in the benchmarks we compared, with a larger community than esbuild. |
| Konva | A light canvas library built for editor-style apps, with native React bindings. D3 was too heavy and Fabric lacked first-class React support. |
| Tone.js | Mature Web Audio framework with synths, samplers, effects, scheduling and recording. |

## Getting started

Requirements:

- [Rust](https://rustup.rs/) 1.85 or newer (edition 2024), with the WebAssembly target: `rustup target add wasm32-unknown-unknown`
- [wasm-pack](https://rustwasm.github.io/wasm-pack/installer/): `cargo install wasm-pack`
- [Node.js](https://nodejs.org/) 22.12 or newer (developed on 24)

From the repository root:

```bash
# 1. Compile the Rust engine to WebAssembly
cd sim-lib
wasm-pack build --target web

# 2. Install and run the front end
cd ../web-ui
npm install
npm run dev
```

Then open the URL Vite prints, by default <http://localhost:5173>.

Do step 1 before `npm install`: the front end depends on the compiled package at `sim-lib/pkg` (`"sim-lib": "file:../sim-lib/pkg"`). Rebuild it whenever the Rust code changes, otherwise the TypeScript can drift out of sync with the exported functions.

| Where | Command | Purpose |
| --- | --- | --- |
| `web-ui/` | `npm run dev` | Dev server with hot reload |
| `web-ui/` | `npm run build` | Type-check and build to `dist/` |
| `web-ui/` | `npm run preview` | Serve the production build locally |
| `web-ui/` | `npm run lint` | Run ESLint |
| `sim-lib/` | `wasm-pack build --target web` | Rebuild the WASM package |
| `sim-lib/` | `cargo doc --open` | Browse the Rust API docs |

### Deploying

`npm run build` produces a static site in `web-ui/dist`, which any static host can serve. The build needs Rust, the `wasm32-unknown-unknown` target and `wasm-pack` available before the front-end build:

```bash
cd sim-lib && wasm-pack build --target web
cd ../web-ui && npm ci && npm run build
```

If your host's build image has no Rust toolchain, build in CI and publish the `dist/` folder.

The app initialises [Sentry](https://sentry.io/) for error monitoring in [`web-ui/src/main.tsx`](web-ui/src/main.tsx). If you host your own copy, replace the DSN with your own project or remove it.

## Testing

| Layer | Tooling | Command |
| --- | --- | --- |
| Simulation | `cargo test` integration tests for the simulator and language generator | `cd sim-lib && cargo test` |
| Performance | Criterion benchmarks over polygon sizes and word lengths | `cd sim-lib && cargo bench` |
| UI logic | Vitest: audio engine, mixer, effects, sound sources, helpers | `cd web-ui && npx vitest run` |
| End to end | Playwright on Chromium and Firefox, with `npm run dev` running | `cd web-ui && npx playwright test` |

All 287 front-end unit tests and 10 Rust integration tests currently pass. The coverage targets were 80% line and 90% branch coverage of functional logic, excluding UI rendering (`npx vitest run --coverage`).

Style is enforced by tooling: ESLint (cyclomatic complexity of at most 10, functions of at most 150 lines, required JSDoc, no unused imports) and Clippy `pedantic` with deny-level limits on function length, arguments and complexity. Changes went through merge requests reviewed by at least two other team members.

## Project structure

```text
.
├── sim-lib/                    Rust crate, compiled to WebAssembly
│   ├── src/
│   │   ├── lib.rs              Simulation and SimAPI (wasm-bindgen exports)
│   │   ├── generator.rs        Language generation (unfolding tree)
│   │   ├── common.rs           Ray casting, reflection, convexity checks
│   │   └── structures/         Ball, Polygon, Wedge
│   ├── tests/                  Integration tests
│   └── benches/                Criterion benchmarks
│
├── web-ui/                     React and TypeScript front end
│   ├── src/
│   │   ├── components/         Dashboard, ProjectManager, SharedCanvas, TutorialOverlay
│   │   ├── modules/            Polygon Editor, Sonification, Language
│   │   ├── audio/              Engine, manager, mixer channels, effects, recorder, sources
│   │   ├── helpers/            Polygon, ball and language helpers
│   │   ├── ModuleRegistry.ts   Register new modules here
│   │   └── test/               Vitest unit tests
│   ├── tests/                  Playwright end-to-end tests
│   ├── public/samples/         Default piano sample
│   └── docs/                   Generated TypeDoc API documentation
│
└── docs/
    ├── screenshots/            Images used in this README
    └── ai-usage/               Documentation of AI use and the accessibility report
```

To add a module, write a sidebar component and a main component that reuses `SharedCanvas`, then register it in [`ModuleRegistry.ts`](web-ui/src/ModuleRegistry.ts). New simulation features go in `sim-lib` and are exposed through `SimAPI`.

API docs are generated from source comments: TypeDoc for the front end (pre-built in [`web-ui/docs`](web-ui/docs), open `index.html`) and rustdoc for the engine.

## Accessibility

The target was WCAG 2.2 Level A, with Level AA as the goal. The team's evaluation, using automated scanners and a manual review of every criterion, reports conformance at both levels with two Level AA criteria marked as partially supported. The full report is in [docs/ai-usage](<docs/ai-usage/Sonifying%20Billiards%20Accessibility%20Conformance%20Report%20WCAG%20Edition%20%28VPAT%29.pdf>).

The app offers high-contrast light and dark themes, visual cues such as edge highlighting so that information never depends on sound alone, labelled controls and a guided tutorial.

It was beta-tested by the client's graduate students, who worked through task scenarios and rated usability with the System Usability Scale. Their feedback led to a centred origin, a y-axis pointing up as in maths textbooks, lettered edges, advanced settings collapsed by default, a tutorial for the Sonification module and remote error monitoring.

## Limitations and roadmap

- Language generation supports convex polygons only. The unfolding algorithm assumes convexity, so non-convex polygons can be drawn and simulated but not analysed.
- Generation slows noticeably above roughly 50 edges or word lengths above roughly 100.
- Floating-point error is unavoidable over very long simulations. Treat the results as an exploration aid, not a proof.
- The interface is designed for desktop browsers. Touch gestures work, but mobile is not optimized.

Possible future work:

- Faster language generation and ray casting for large polygons
- Phase-space mapping of languages (position against angle)
- Language generation across every start position, not just one configuration
- Extending the algorithm to non-convex polygons
- More instruments and sound libraries

## Team

Built by five second-year Computer Science students at TU Delft (CSE2000 Software Project, group 14B). Everyone contributed across the stack; the areas below are what each person primarily owned.

| | Primary areas |
| --- | --- |
| Zeyd Belouaer | Point masses in the Polygon Editor: placing, configuring and launching balls. Also polygon editing and bug fixing. |
| Lapo Masiero | Testing strategy and coverage. Co-developed the language-generation logic. Also sonification, refactoring and user studies, and coordinated team meetings. |
| Arnas Misevičius | The Rust simulation engine, including trajectory simulation, and co-developed the language-generation algorithm. Build and deployment pipeline. |
| Lea Romanek | Polygon construction in the editor (shapes, presets, vertices) and the front end of the Language module. Also UI layout. |
| Daniël Voronkov | The Sonification module and audio engine, and the overall UI layout. Also the Language module UI, refactoring and user studies. |

Research, bug fixing, user studies, client and TA meetings and the final report were shared across the team.

## Acknowledgements

- Prof. Jayadev S. Athreya, our client, for the idea, the mathematics and weekly feedback.
- Prof. Albert Power, our coach, and Samuel Bruin, our teaching assistant, for their guidance.
- Prof. Martin Skrodzki, Software Project coordinator.
- The graduate students who beta-tested the app.
- The open-source projects this builds on: [Tone.js](https://tonejs.github.io/), [Konva](https://konvajs.org/), [nalgebra](https://nalgebra.rs/), [wasm-bindgen](https://github.com/rustwasm/wasm-bindgen), [React](https://react.dev/) and [Vite](https://vite.dev/).

Generative AI was used to polish the wording of the final report and to help scaffold some of the front-end unit tests. Those tests were reviewed, rewritten where needed and extended by hand to reach full branch coverage. The related conversations are in [`docs/ai-usage`](docs/ai-usage).

## Further reading

- J. Athreya, P. Hubert, S. Troubetzkoy (2025). Complexity for billiards in regular N-gons. [doi:10.48550/arXiv.2502.17627](https://doi.org/10.48550/arxiv.2502.17627)
- J. Cassaigne, P. Hubert, S. Troubetzkoy (2002). Complexity and growth for polygonal billiards. [doi:10.5802/aif.1903](https://doi.org/10.5802/aif.1903)
- E. Gutkin, S. Tabachnikov (2006). Complexity of piecewise convex transformations in two dimensions, with applications to polygonal billiards on surfaces of constant curvature. [doi:10.17323/1609-4514-2006-6-4-673-701](https://doi.org/10.17323/1609-4514-2006-6-4-673-701)
- S. Serafin et al. (2011). The Sonification Handbook.