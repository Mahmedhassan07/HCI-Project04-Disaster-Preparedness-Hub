# AegisHub — Disaster Preparedness Information Hub (Project 04)

**Course:** Human-Computer Interaction & Computer Graphics (5th Semester)  
**Project Brief:** Project 04 — Disaster Preparedness Information Hub (Complex Computing Problem)  
**Student:** Ahmed Hassan (ID: 64009)  

---

## 1. Overview & Simulation Notice
**AegisHub** is an offline-resilient, accessible disaster preparedness and safety communication prototype.  
> **ETHICAL & SAFETY NOTICE (Part C.7):** All alerts, shelters, and telemetry streams in this application use **fictional synthetic scenario data**. This prototype does not connect to live municipal emergency systems and must not be used for real-life emergencies.

---

## 2. Folder Structure (Part J.2 Submission Standard)
```text
HCI_Proj04_64009_AhmedHassan/
├── README.md                  # Setup, run instructions, architecture & AI disclosure
├── source/                    # Complete runnable web prototype
│   ├── index.html             # Semantic HTML5 + ARIA landmarks & layout
│   ├── styles.css             # WCAG 2.2 AA/AAA tokens, RTL Urdu & responsive CSS
│   ├── engine.js              # Alert Prioritisation Engine, sanitizer & 12 unit tests
│   └── app.js                 # State controller, localStorage & 2D Canvas Radar
├── data/                      # Synthetic data generation & schema (Part C.2)
│   └── generate_data.js       # Standalone Node/Browser synthetic dataset generator (119 records)
├── report/                    # Project report (PDF/DOCX)
├── hurdle-log/                # Running Hurdle Log, Week 12 impact analysis & Break-it responses
├── evidence/                  # Usability test sheets, SUS calculations, WCAG audit screenshots
└── slides/                    # Presentation deck & backup demo recording
```

---

## 3. Setup & How to Run

### Option A: Direct Browser Launch (Zero Setup Required)
1. Navigate to the `source/` folder.
2. Double-click `index.html` to open it in any modern browser (Chrome, Edge, Firefox, or Safari).
3. On first launch, the engine automatically generates **119 synthetic records** and persists them in `localStorage`.

### Option B: VS Code Live Server
1. Open the project folder in **Visual Studio Code**.
2. Right-click `source/index.html` and select **"Open with Live Server"**.

---

## 4. How to Run Automated Tests & Verify CCP Hurdles
1. Open the **CCP Engine & Tests** tab in the top navigation bar.
2. Click **"Run All 12 Unit Tests"** to execute automated assertions covering:
   - `T01–T03`: Severity ranking (`CRITICAL > WARNING > ADVISORY`), expiry pruning, and duplicate suppression.
   - `T04–T05`: XSS hostile input sanitization (Card E6) and malformed batch recovery (Card E2).
   - `T06–T12`: Synthetic dataset volume ($\ge 100$ records), bilingual Urdu fields, and accessibility filtering.
3. Use the top **Simulation Control Bar** to test:
   - **Online / Offline Toggle (Card E1):** Simulates connectivity loss, serves cached alerts, and queues outbound community reports until reconnected.
   - **High Contrast & Large Text (Card D6):** Enforces WCAG AAA contrast and 120% root font scaling.
   - **اردو / RTL Switch (Card D4) & Week 12 Stress Button:** Tests right-to-left layout mirroring and 3x longer bilingual alert text without clipping the #1 required action.
   - **Role Switcher:** Switch between *Resident*, *Emergency Coordinator* (unlocks alert broadcasting, report promotion, and Undo), and *Accessibility User*.

---

## 5. System Architecture & Data Flow
* **Presentation Layer (`index.html`, `styles.css`):** Implements semantic landmarks, skip links, `aria-live` regions, and responsive grids (`360px` mobile to `1280px` desktop).
* **Core Logic Engine (`engine.js`):** Stateless `DisasterEngine` class performing alert triage, validation, sanitization, and unit testing.
* **Controller & Graphics (`app.js`):** Manages `AppState`, serializes state to `localStorage` (`aegis_hub_state_v1`), and renders the interactive HTML5 `<canvas>` Shelter Radar using 2D affine transforms (`translate`, `scale`) alongside a synchronized WCAG HTML table alternative.

---

## 6. Known Limitations
* Browser `localStorage` is capped at ~5 MB and is browser-specific; a production deployment would migrate to IndexedDB with a registered Service Worker and authenticated government push endpoints.
* Radar coordinates use a simulated polar grid centered on the user's sector rather than live GPS hardware sensors.

---

## 7. Tool & AI Disclosure (Part C.1)
* **Tools & Assets:** Visual Studio Code, Chrome DevTools, Google Fonts (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`, `Noto Nastaliq Urdu`), Phosphor Icons Web CDN.
* **AI Assistance Log:** Gemini was used to scaffold initial HTML/CSS/JS boilerplate, structure the automated test assertions, and organize documentation templates. All engine rules, accessibility refinements, and dataset parameters were reviewed, modified, and verified by the student.