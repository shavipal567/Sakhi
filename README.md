# Sakhi — Women's Health & Wellness Companion

A responsive browser-based women's health learning and tracking application with an optional AI backend.

## Included features

- Overview dashboard and interactive charts
- Physical health tracker with selectable ratings **and** manual numerical entry
- Symptom tags, custom symptoms, notes, sleep, hydration and activity fields
- Mental wellness check-ins, journaling and breathing exercise
- Period date calendar and cycle history
- Interactive dimensional-style, labelled anatomy explorer: reproductive system, vulva/external anatomy, breast anatomy, pelvic floor and endocrine system
- PDF text extraction and image OCR (JPG/PNG/WEBP)
- Optional AI-assisted report explanation and conversational assistant
- Browser speech input and read-aloud (where supported)
- JSON export, print/export report, local data deletion and settings
- Responsive desktop/mobile navigation

## Run locally

Requirements: Node.js 18+.

```bash
npm install
cp .env.example .env
# Add your API key to .env only if you want AI features.
npm start
```

Open http://localhost:3000.

Without an API key, local tracking, diagrams, charts, browser document extraction, basic offline educational answers and browser voice features remain available. AI endpoints return a clear configuration message.

## Security and privacy notes

- Never put an API key in `app.js`, `index.html`, or any frontend environment variable.
- The optional server reads `OPENAI_API_KEY` from its environment.
- The app stores tracker data in browser `localStorage`. This is convenient but is **not encrypted** and is accessible to anyone who can use the same browser profile. Do not use a shared/public device for sensitive entries.
- Report text is processed locally for extraction. It is sent to the configured AI backend only after the user selects **Explain with AI**. That backend then sends it to the configured AI provider. Avoid uploading documents containing unnecessary identifiers.
- Configure `ALLOWED_ORIGIN` before exposing the backend publicly. Add authentication, rate limits, HTTPS, abuse protection and a privacy policy before production use.
- This is an educational/wellness companion, not a medical device, diagnosis or substitute for professional care.

## Anatomy model

The reproductive anatomy lab uses a custom Three.js viewer with the bundled 4 MB `public/models/reproductive.glb` model from [OrganUI Female Reproductive](https://github.com/organui/uterus-3d). It provides orbit rotation, zoom, named structure selection, a searchable anatomy index, view presets, hide/restore and guided learning controls. The model is served locally from this project; Three.js modules are loaded from jsDelivr, so an internet connection is required for 3D rendering.

The underlying model is adapted from the HuBMAP Human Reference Atlas 3D Reference Object Library (Visible Human Female), licensed CC BY 4.0. OrganUI application code is MIT licensed. The model includes uterus, cervix, vagina, uterine tubes, ovaries, ligaments, selected uterine vessels and a urinary bladder. It does **not** include the bony pelvis, rectum, ureters, ovarian vessels, vulva or pelvic floor. The uterus is shown as outer surfaces rather than separate endometrium and myometrium layers. Some paired structures are selected as a group. The source project notes that expert anatomical review is pending; this is an educational model, not a diagnostic or clinical tool.

Sakhi's explanatory text is a plain-language educational summary and should be checked against qualified anatomy/clinical references before formal teaching or clinical use.

## Voice support

Speech recognition and speech synthesis depend on browser/device support, microphone permissions and language packs. Recent Chromium browsers generally provide the broadest support. A text input is always available as a fallback.

## Deploy

You can deploy the static frontend to a static host, but AI features require the Express backend to be deployed separately with its environment variables configured. Do not expose the API key in a static website.


## Sakhi anatomy integration
The Sakhi Anatomy Explorer now uses the actual `public/models/reproductive.glb` model and structure mapping from the user-supplied OrganUI Female Reproductive repository. The bundled 4.0 MB model contains 27 selectable anatomical structures built from 45 named mesh nodes. It is loaded locally by Sakhi; the 3D renderer uses Three.js from jsDelivr, so a network connection is still required for the renderer libraries, but the model file itself is included in this project. Structure descriptions and model notes are derived from the supplied repository's `src/anatomy.ts`; structure-to-mesh mapping is derived from its model manifest. Attribution and CC BY 4.0 terms are retained in the interface and `public/models/ATTRIBUTION.md`. The model does not include pelvic bones, vulva or pelvic floor and is not a clinical diagnostic tool.


## Run Sakhi
1. Extract the ZIP.
2. Open a terminal in the extracted `sakhi` folder.
3. Run `npm install` once, then `npm start`.
4. Open `http://localhost:3000` and select **Anatomy explorer**.

The anatomy GLB is bundled at `public/models/reproductive.glb` and served locally by the existing Express static server. Three.js and its OrbitControls/GLTFLoader modules are loaded from jsDelivr at runtime. Therefore, the model file itself is local, but the 3D rendering libraries require an internet connection.

## Source and accuracy
The integrated viewer and 3D asset are taken from the user-provided `organui/uterus-3d` source archive. Its structure catalogue, mesh IDs, descriptions and notes are retained in `public/models/structures.json`; the upstream model manifest and attribution are retained alongside the GLB. The source project states that expert anatomical review is pending. The model shows 27 selectable structures (45 named mesh nodes), including uterus, cervix, vagina, both tubes, ovaries, fimbriae, ligaments, uterine vessels and bladder. It does not contain pelvic bones, vulva or pelvic floor.


## Anatomy explorer: OrganUI OrganViewer integration
The anatomy explorer is now based on the actual OrganUI `OrganViewer` and `Uterus` model definitions supplied by the user in `organui-master.zip`. The viewer ports the upstream engine's model validation, 27-structure mesh matching, surface-point camera fitting (80% frame fill), named Anterior/Superior/Left lateral views, OrbitControls, solid-over-ghost mesh picking, selected-structure emissive highlighting, and the original ghost colour blend toward the stage tone. The upstream TypeScript sources are retained under `reference/organui/` for traceability.

The 4.0 MB GLB is bundled locally at `public/models/reproductive.glb`; structure IDs, groups, colours and descriptions are taken from the upstream `uterus.tsx` component. The default view and initial hidden structures (broad ligament and bladder) follow that component. Three.js 0.186.1 and its OrbitControls/GLTFLoader modules are loaded from jsDelivr using an import map, so internet access is needed for the renderer libraries but not for the model file.

The model has 27 selectable structures: uterine regions, cervix, vagina, uterine tubes and their named regions, ovaries, supporting ligaments, uterine arteries and veins, and urinary bladder. It does not contain pelvic bones, vulva or pelvic-floor muscles. The upstream repository states expert anatomical review is pending. Use for education only, not diagnosis. Preserve the HuBMAP Human Reference Atlas CC BY 4.0 attribution in the anatomy interface and `public/models/ATTRIBUTION.md`.

## Run locally
Extract the ZIP, open a terminal in the `sakhi` folder, run `npm install`, then `npm start`, and visit `http://localhost:3000`. Do not open `index.html` directly from the file system; the local server is required to serve the GLB and metadata files.


## Personal health pattern insights

The analytics view includes local, descriptive summaries of recent physical and mental check-ins, such as frequently logged symptoms and average recorded sleep. When enough entries are available, it may display a cautious comparison of symptom logging on lower-sleep versus other logged days. This is simple rule-based analysis of the user's own browser-stored entries; it does not train or run a machine-learning model, diagnose conditions, predict illness, or establish causation. Insights are limited by the completeness and consistency of user-entered data.
