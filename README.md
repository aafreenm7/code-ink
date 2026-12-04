# CODE INK


https://code-ink.antideploy.app/


CODE INK turns code from selected public GitHub repositories into an ASCII-style portrait. Explore the code behind the artwork, preview a developer portfolio, and export the portrait or portfolio as local files.

## Features

- **A split, responsive homepage hero.** On desktop, the title, description, and call to action sit on the left beside a code-portrait demo. On mobile, the copy and call to action appear before the demo.
- **A subtle hero cursor effect.** A low-contrast field of glyphs shifts gently near the pointer and settles back. It sits behind the title, does not intercept clicks or text selection, and disables its movement when reduced motion is preferred.
- **A clearly labeled sample portrait.** The homepage demo uses built-in example snippets and a sample image. It is illustrative and is not generated from a visitor's GitHub repositories.
- **GitHub repository selection.** Enter a username or profile URL, load public repositories, and choose one or more to use.
- **Code-based portrait generation.** Upload a portrait image and generate an ASCII portrait using source lines from the selected repositories. Adjust detail, character size, brightness, contrast, ink color, and background color.
- **Source inspection.** Hover over, click, tap, or keyboard-navigate the generated portrait to inspect its mapped repository, file, language, line number, snippet, and GitHub source link.
- **Independent portrait cursor movement.** The generated portrait's characters move near the pointer and settle back. This is separate from the decorative hero background effect.
- **Portrait animation.** Play, pause, and reset wave, ripple, or code-flow motion; adjust speed and intensity.
- **Portfolio preview.** Review the generated portrait, selected repositories, descriptions, and listed languages.
- **Local exports.** Save a PNG, export an animated GIF, export a browser-supported video, or download a self-contained HTML portfolio. CODE INK does not publish or host a portfolio for you.

## Screenshots and demo

No screenshots or hosted demo are currently included in this repository.

TODO: Add desktop and mobile homepage screenshots, plus an example of a generated portrait with its source details.

## Tech stack

- JavaScript and JSX with React 18 and React DOM
- Vite 5 for local development and production builds
- CSS for layout and styling
- Canvas 2D for portrait rendering and pointer-reactive glyph effects
- The GitHub REST API and GitHub's raw-content host for public repository and source data
- `gifenc` in a Web Worker for animated GIF output
- Browser `MediaRecorder` and canvas capture APIs for video output when supported

## Prerequisites

- Node.js 18.x, or Node.js 20.0.0 and newer (Vite 5's declared engine range; Node.js 19 is excluded)
- npm
- An internet connection to retrieve public GitHub repositories and source files
- A modern browser with Canvas 2D support; GIF and video exports additionally depend on the browser APIs described under [Export options](#export-options)

No GitHub token is required for public repositories. Unauthenticated GitHub API requests are subject to rate limits.

## Installation and local setup

Run these commands from the project root:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite in your terminal.

To create and locally preview a production build:

```sh
npm run build
npm run preview
```

The available package scripts are `dev`, `build`, and `preview`. There is currently no test or lint script in `package.json`.

## How to use CODE INK

1. In **Choose your work**, enter a GitHub username or profile URL and select **Find repos**.
2. Select one or more public repositories, then choose **Load source**.
3. In **Make it yours**, upload a portrait image and select **Generate portrait**.
4. Explore the generated portrait. Point at, click, or tap a code region to inspect its source; focus the portrait and use the arrow keys to navigate regions and Enter or Space to select one.
5. In **Animate the portrait**, choose a motion style and adjust speed or intensity. Use Play/Pause and Reset as needed. The generated portrait's cursor-driven movement can be disabled independently with its checkbox.
6. In **Preview & export**, preview the portfolio or download the files you need.

The hero's sample portrait is only an illustration. The user-generated portrait appears in the creation workspace after repositories and an image have been selected.

## Export options

- **PNG:** saves the current generated portrait as `code-ink.png`.
- **GIF:** exports a repeating animation using the selected motion style and a duration of 2-5 seconds. GIF encoding requires Web Worker support.
- **Video:** records a finite animation using the browser's supported canvas-recording format. CODE INK prefers WebM and may use MP4 when that is the supported format. Video export requires `MediaRecorder` and canvas `captureStream()` support; the app disables the option when no supported format is detected.
- **HTML portfolio:** downloads a self-contained `code-ink-portfolio.html` file with the portrait, source mappings, and selected repository information. It can be opened locally, but it is not a hosted page or permanent share URL.

Animated exports offer Standard and High output sizes. GIF and video availability and the resulting video format depend on browser support.

## Known limitations

- Only public GitHub repositories are available; there is no sign-in flow for private repositories.
- Unauthenticated GitHub API rate limits can prevent repository or source loading. The app displays an error when this happens.
- Source extraction is bounded to at most four supported source files and 2,500 selected lines per repository. It skips common generated/vendor paths and recognizes JavaScript, TypeScript, Python, C/C++, Java, HTML, CSS, R, Go, Rust, C#, PHP, Ruby, Swift, Kotlin, Dart, Shell, and SQL extensions.
- The hero portrait is a built-in illustration made from example snippets, not a live preview of the visitor's work.
- GIF and video exports rely on browser capabilities; video format support varies between browsers.
- Exports are local downloads. Public hosting, account storage, and shareable hosted URLs are not implemented.

## Contributing

There is no project-specific contribution guide yet. For a local change, install dependencies with `npm ci` and verify the production build with `npm run build`. Include a concise description of the change and any browser checks performed when proposing it.

TODO: Add contribution and pull-request guidelines if the project needs a formal process.

## License

TODO: Choose a license and add a root-level `LICENSE` file. No license terms are currently declared in this repository.
