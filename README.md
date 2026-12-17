# WikiHouse CNC XR — Unified Microfactory, Modular Robotics & WebXR Certification Platform

[![Live WebXR Demo](https://img.shields.io/badge/LIVE_WEBXR_DEMO-jasonsprouse.github.io%2Fwikihouse--cnc--xr-f59e0b?style=for-the-badge&logo=github)](https://jasonsprouse.github.io/wikihouse-cnc-xr/)
[![GitHub Repository](https://img.shields.io/badge/GITHUB_REPO-jasonsprouse%2Fwikihouse--cnc--xr-0f172a?style=for-the-badge&logo=github)](https://github.com/jasonsprouse/wikihouse-cnc-xr)
[![Certification Manual](https://img.shields.io/badge/BUILD_%26_CERT_MANUAL-CERTIFICATION__AND__BUILDS.md-06b6d4?style=for-the-badge&logo=markdown)](https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md)
[![WikiHouse Open System](https://img.shields.io/badge/WIKIHOUSE-wikihouse.cc-10b981?style=for-the-badge)](https://www.wikihouse.cc/)

`wikihouse-cnc-xr` is a capstone **Good Faith Paradigm** browser and WebXR virtual training, CAD/CAM nesting, modular fabrication, and verifiable certification platform built to scale toward **1,000,000 certified builders and robotics operators** worldwide.

Organized into composable **Machines → Houses → Robots → Future Applications** tracks, every parametric cut list, 2D CAM toolpath simulation, 5-controller post-processed G-code export, unified `USD`/`EUR` Master BOM, interactive component schematic, live project circuit/state diagram, `Ed25519Signature2020` W3C Verifiable Credential, QR shop badge, and `did:gfp:item:*` Build Passport runs **100% locally in the browser and native WebXR headsets** (zero `<Html>` DOM portals; code-split `497 kB` entry chunk).

---

## Quick Start

### Option A — Launch Live in Your Browser or VR Headset (Zero Install)
1. **Open the live app:** https://jasonsprouse.github.io/wikihouse-cnc-xr/
2. **New users (3 minutes):** Click **Start Guided Build** in the top bar to walk step-by-step through your first house (`WH-XXXS`) or robot (`RBT-03` / `RBT-05`) without needing to learn every menu upfront.
3. **VR / AR Headsets (Meta Quest / Apple Vision Pro / PCVR):** Open the link in your headset browser, jump into **Certify → WebXR Build & Cert**, and click **Enter VR** or **Enter AR/MR**. Turn on **FORGE-01 Voice** for hands-free spoken step narration and tactile shop audio cues.

### Option B — Run Locally (Requires Node.js 22+)
```bash
git clone https://github.com/jasonsprouse/wikihouse-cnc-xr.git
cd wikihouse-cnc-xr
npm install

# Desktop local dev server (http://localhost:5173)
npm run dev

# HTTPS dev server (required for WebXR VR headsets over LAN)
npm run dev:https

# Verify all 94 unit & integration tests and production build
npm run test
npm run build
```

### Slim 4-Workspace Navigation (`Plan · Fabricate · Certify · Verify`)
| Workspace | What You Do Here |
| :--- | :--- |
| **1. Plan** | Pick your **Section (`Machines` / `Houses` / `Robots`)**, choose among **5 WikiHouse sizes** (`WH-XXXS`–`WH-L`) and **5 Modular Robots** (`RBT-01`–`RBT-05`), toggle **Battery-Only (`$3,200`)** vs **H₂-Hybrid (`$8,780`)**, and inspect the **Unified `USD`/`EUR` Master BOM** with bidirectional 3D part highlighting. |
| **2. Fabricate** | Stage raw stock in the NFPA 51B Makerspace, run the **2D 7-layer CAM & laser toolpath simulator**, pick a controller post-processor (`GRBL/LinuxCNC`, `Mach3/4`, `ShopBot`, `Centroid`, `LightBurn`), print the **`RBT-05` `#4` ASTM A706 Rebar Cut/Bend & Tack-Weld Schedule**, walk the **Animated 6-Step Sub-Assembly Manual**, and inspect **7 Interactive Component Schematics**. |
| **3. Certify** | Train & test across all **9 Virtual / WebXR Bays** with linear single-step HUDs, 3D pulsing highlight halos, recessed angled control consoles, virtual inspection tools (caliper, multimeter, torque wrench), `< 4000 ms` timed E-stop reflex drills, and Bay 8 live 4-DOF arm kinematics & CoG tip-over telemetry. |
| **4. Verify** | Switch from **Training Mode (`PRACTICE ONLY`)** to **Proctored Exam Mode**, complete **Stage A (Virtual Exam)** + **Stage B (Local Shop Proctor Checkoff)**, mint **W3C `Ed25519Signature2020` Verifiable Credentials** bound to `did:gfp:*`, export scannable **ISO/IEC 18004 QR Shop Badges**, and issue **`did:gfp:item:*` Build Passports**. |

---

## Certification Path Explainers (`Machines → Houses → Robots → Future Applications`)

Instead of forcing every volunteer or technician through one monolithic course, training is sectioned into **foundational machine badges** that you earn once and compose across any **product application track** (`src/domain/tracks/trackRegistry.ts`):

```mermaid
flowchart LR
    subgraph M["1. MACHINES (Foundational Badges — Earn Once)"]
        M1["MCH-01 · Bay 1\nNFPA 51B Zoning"]
        M2["MCH-02 · Bay 2\nWood CNC Router"]
        M3["MCH-03 · Bay 3\nMIG/TIG Welding"]
        M4["MCH-04 · Bay 4\nFiber / CO2 Laser"]
        M5["MCH-05 · Bay 5\nCNC Mill & Lathe"]
    end

    subgraph A["2. APPLICATION & ROLE CERTIFICATION TRACKS"]
        T1["HOUSES · TRK-WH-01\nWikiHouse Timber CNC & Raising\n(Bays 1 + 2 + Bay 9 Raising)"]
        T2["MACHINES · TRK-MS-02\nMakerspace Metal Fabrication\n(Bays 1 + 3 + 4 + 5)"]
        T3["ROBOTS · TRK-RB-03\nModular Robot Tech — Battery-Only\n(Bays 1 + Chassis + 6 + 7)"]
        T4["ROBOTS · TRK-H2-04\nHybrid H2 & 4-DOF Rebar Specialist\n(All 8 Bays)"]
        TF["FUTURE · registerApplicationTrack()\nMicro-Mobility · Health Huts · Agri-Rigs"]
    end

    subgraph V["3. VERIFIABLE CREDENTIALS & PASSPORTS"]
        VC["W3C Ed25519 VC (did:gfp:*)\n+ QR Badge + Proctor Stage B"]
        IP["did:gfp:item:* Build Passport\n(Salted Merkle Disclosure)"]
    end

    M1 & M2 --> T1
    M1 & M3 & M4 & M5 --> T2
    M1 & M2 & M3 & M4 & M5 --> T3
    M1 & M2 & M3 & M4 & M5 --> T4
    M1 -.-> TF
    T1 & T3 & T4 --> VC & IP
    T2 --> VC
```

### Path 1 — Machines (Foundational Equipment Training & Metal Fab Track)
- **Who it is for:** Shop stewards, makerspace operators, and anyone earning core tool authorizations before building structures or robots.
- **Launch:** https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=MACHINES&track=TRACK_MAKERSPACE_METAL_FAB
- **5 Reusable Machine Badges (`MCH-01`–`MCH-05`):**
  1. `MCH-01` (**Bay 1 · NFPA 51B Zoning**): ≥ 11 m wood-to-weld separation, fire-rated wall, separate dust & spark extraction, 400V load headroom, ESD & ISO interlocks.
  2. `MCH-02` (**Bay 2 · 3-Axis Wood CNC**): Vacuum hold-down, loose-gloves trap rejection, 7-layer Skylark CAM audit (outside perimeter last), vacuum/chatter recovery, `18.25 ± 0.25 mm` caliper QA.
  3. `MCH-03` (**Bay 3 · MIG/TIG Welding**): FR PPE, weld curtain & dust isolation, Ar/CO₂ flow window, burn-through recovery, `6.0 ± 0.5 mm` fillet weld QA.
  4. `MCH-04` (**Bay 4 · Fiber & CO₂ Laser**): OD6+ eyewear, **PVC vinyl chlorine-gas trap rejection**, fume extraction, flare-up E-stop, `0.18 ± 0.05 mm` kerf QA.
  5. `MCH-05` (**Bay 5 · CNC Mill & Engine Lathe**): **Chuck-key removal before spindle start**, loose-gloves rejection, flood coolant on 4140 steel, `20.00 ± 0.05 mm` H7 micrometer QA.
- **Standalone Credential:** **`TRK-MS-02`** — *Makerspace Metal Fabrication Operator* (`VR-CERT-MS-METAL-08`, Bays `1 + 3 + 4 + 5`).

### Path 2 — Houses (WikiHouse Skylark Timber CNC & Raising Track)
- **Who it is for:** Community homebuilders and timber framers — does **not** require welding, robotics, or hydrogen certification.
- **Launch:** https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=HOUSES&track=TRACK_WIKIHOUSE_TIMBER_RAISING
- **Step-by-Step Path:**
  1. Select one of **5 WikiHouse sizes** (`WH-XXXS` Micro Studio through `WH-L` Courtyard Pavilion) and inspect the unified `USD`/`EUR` Master BOM & fastener schedule.
  2. Simulate the 7-layer Skylark CAM sequence in the **2D Toolpath Player** and export post-processed G-code (`.nc`) & labeled cut sheets (`.svg`).
  3. Pass **Bay 1 (Zoning)** → **Bay 2 (Wood CNC)** → **Bay 9 (WikiHouse Skylark Cassette Raising: bowtie locking, cassette squaring, sole-plate hold-downs, diagonal plumb QA)**.
  4. Pass **Proctored Exam Mode** (randomized caliper & diagonal-plumb samples, ≥ 85%, 0 critical faults) → mint **`TRK-WH-01`** (*WikiHouse Timber CNC & Raising Operator*, `VR-CERT-WH-TIMBER-07`) + `did:gfp:item:*` **House Build Passport**.

### Path 3 — Robots (Modular Robotics & Hybrid H₂ 4-DOF Arm Tracks)
- **Who it is for:** Makerspace robotics technicians, autonomous field-fleet builders, and hydrogen-electric powertrain specialists.
- **Path 3A — Battery-Only Track (`TRK-RB-03`, `$3,200` starter path):**
  - **Launch:** https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=ROBOTS&track=TRACK_ROBOT_TECH_BATTERY&powertrain=BATTERY_ONLY
  - Configure `RBT-01`–`RBT-04` or `RBT-05` in Battery-Only mode → walk the **Animated 6-Step Sub-Assembly Manual** → earn chassis-matched Machine Badges → pass **Bay 6 (ESD Bench: remove metal jewelry trap, 28 N·m hub torque, 50 Ω pre-charge, 60 Ω CAN-FD, ≥ 10 MΩ insulation QA)** → pass **Bay 7 (ISO 3691-4 / 15066 Test Cell: dead-man switch, ≤ 1.2 m/s speed cap, `< 4000 ms` E-stop reflex drill, ≤ 0.50 m stop distance)** → mint **`TRK-RB-03`** (*Modular Robot Technician — Battery-Only*, `VR-CERT-RBT-BATT-09`) + `did:gfp:item:*` **Robot Build Passport**.
- **Path 3B — Hybrid H₂ & 4-DOF Rebar Track (`TRK-H2-04`, `$8,780` full hybrid path):**
  - **Launch:** https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=ROBOTS&track=TRACK_HYBRID_H2_REBAR_ARM&robot=RBT_REBAR_H2_ARM&powertrain=H2_HYBRID
  - Print the **`#4` ASTM A706 Rebar Cut/Bend & 1–8 Balanced Tack-Weld Schedule** → complete Bays 1–7 → pass **Bay 8 (Rebar + 4-DOF Arm + H₂ Safety Loop)**: reject brittle **ASTM A615** rebar, enforce **Open-Top Ventilated** H₂ bay (reject solid roof enclosure), test live **4-DOF arm kinematics & CoG tip-over stability**, and prove the independent **STM32/ESP32 OS-bypass safety loop** cuts both the NC H₂ solenoid valve and 48V 100A contactor on H₂ leak, stack over-temp, and latched dual-channel E-stop → mint **`TRK-H2-04`** (*Hybrid H₂-Electric & 4-DOF Rebar Specialist*, `VR-CERT-RBT-H2-10`) + **Robot Build Passport**.

### Path 4 — Expanding to Future Applications (`registerApplicationTrack`)
- Any new Good Faith Paradigm hardware vertical (**Micro-Mobility e-Motos**, **Near-Self-Care Health Huts**, **Permaculture Agri-Rigs**, **Solar/Carbon Drawdown Hardware**) registers cleanly via `registerApplicationTrack(spec)` in [`src/domain/tracks/trackRegistry.ts`](src/domain/tracks/trackRegistry.ts), declaring its `requiredMachineBadges`, custom `stations`, `credentialTrackId`, and `supportsItemPassport` flag — inheriting the entire machine-badge, proctored-exam, QR-badge, and W3C VC infrastructure automatically.

---

## How Proctored Certification, Two-Stage Sign-Off & W3C Ed25519 VCs Work

| Requirement | Enforcement Behavior |
| :--- | :--- |
| **Training vs. Proctored Mode** | Training Mode issues clearly watermarked **`PRACTICE ONLY`** records. Earning a **`PROCTORED_CERTIFIED`** credential requires passing all required track bays in **Proctored Exam Mode**. |
| **Randomized Metrology & Timed Drills** | Proctored Exam Mode generates randomized pass/fail caliper, weld fillet, laser kerf, H7 bore, insulation resistance, stopping distance, and House Raising diagonal-plumb samples (`proctoredGating.ts`) plus **`< 4000 ms`** E-stop reflex drills (`timedDrills.ts`). |
| **Passing Threshold** | Every required bay must achieve **≥ 85% score** AND **0 critical safety faults**. Any active safety violation branches the state machine into **`S3_SAFETY_LOCKOUT`** until remediated. |
| **Two-Stage Sign-Off** | **Stage A:** Virtual VR/XR Proctored Exam passed & signed → **Stage B:** Local Shop Proctor records live-equipment counter-signature (`ProctorCheckoffPanel.tsx`) to unlock physical machine access. |
| **W3C Ed25519 VCs & `did:gfp:*` (`goodfaith-nx`)** | Binds credentials to Auth0 + Plaid IDV Sybil-deduplicated `did:gfp:*` identities with `Ed25519Signature2020` canonical JSON signatures (`w3cCredentialService.ts`), exports scannable **ISO/IEC 18004 QR Shop Badges** with 12-month recertification expiry (`qrSvg.ts`), mints **`did:gfp:item:*` Build Passports** with Salted Merkle Selective Disclosure (`itemPassportService.ts`), and integrates with `goodfaith-nx` HITL labor shift gating (`hitlLaborGate.ts`). |

---

## Live Project Circuit % & Certification State-Change Diagrams (Desktop Web + VR/XR)

Every active WikiHouse build (`WH-XXXS`–`WH-L`), Modular Robot build (`RBT-01`–`RBT-05`), and Combined Microfactory build displays two real-time synchronized diagrams across both **Desktop Web** (`src/components/ProjectCircuitDiagram.tsx`) and **3D / WebXR Headsets** (`src/scenes/ProjectCircuitBoard3D.tsx`):

```mermaid
stateDiagram-v2
    [*] --> S0_DESIGN_LOCKED
    S0_DESIGN_LOCKED --> S1_STOCK_STAGED : 0 spec errors
    S1_STOCK_STAGED --> S2_SHOP_FABRICATION : stock 100%
    S2_SHOP_FABRICATION --> S4_ASSEMBLY_TEST_QA : fab >= 85%
    S4_ASSEMBLY_TEST_QA --> S5_READY_TO_SIGN : QA & test pass
    S5_READY_TO_SIGN --> S6_CREDENTIAL_VERIFIED : sign W3C VC / SHA-256

    S2_SHOP_FABRICATION --> S3_SAFETY_LOCKOUT : safety trap / fault
    S4_ASSEMBLY_TEST_QA --> S3_SAFETY_LOCKOUT : A615 / Solid Roof / H2 Leak / E-Stop
    S3_SAFETY_LOCKOUT --> S2_SHOP_FABRICATION : remediate & reset
    S6_CREDENTIAL_VERIFIED --> [*]
```

- **Desktop Web:** Click **`WH %`**, **`RBT %`**, **`Circuit`**, or **`State FSM`** in the top bar (or open Tab `07 Credentials`) to compare all 5 houses & 5 robots inline, inspect live `0%–100%` node rings, click any node/state to jump directly to that station, remediate active `S3_SAFETY_LOCKOUT` traps, or export `.svg`.
- **VR / XR Headsets:** Rendered via pure Three.js `1280×720` `CanvasTexture` (zero `<Html>` portals). Entering VR/AR floats the holographic console at eye height (`1.48 m`) in your front-left arc. Point your VR controller/hand ray at **any of the 7 Circuit nodes or 7 FSM state boxes** (`hitTestCircuitBoardUv`) to hover-preview and trigger actions **without exiting VR** (switch bays, stage raw stock lots, or sign credentials), or tap the 5 tactile keypad pads (`WH %`, `RBT %`, `ALL %`, `VIEW: % / FSM`, `NEXT >`).

---

## Live Production Deep Links

- **Primary Production WebXR App:** https://jasonsprouse.github.io/wikihouse-cnc-xr/
- **GitHub Repository:** https://github.com/jasonsprouse/wikihouse-cnc-xr
- **Complete Build & Certification Manual:** https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md
- **GitHub Pages CI/CD Workflow:** https://github.com/jasonsprouse/wikihouse-cnc-xr/actions/workflows/deploy-pages.yml
- **WikiHouse Open Building System:** https://www.wikihouse.cc/

### Direct Section & Certification Track Links

| Section / Track | Code | Live Link |
| :--- | :--- | :--- |
| **Machines Section (Foundational Badges `MCH-01`–`MCH-05`)** | `MACHINES` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=MACHINES |
| **Houses Section (WikiHouse Skylark Track)** | `HOUSES` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=HOUSES |
| **Robots Section (Modular Robotics & H₂ Tracks)** | `ROBOTS` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=ROBOTS |
| **Track 1 — WikiHouse Timber CNC & Raising Operator** | `TRK-WH-01` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=HOUSES&track=TRACK_WIKIHOUSE_TIMBER_RAISING |
| **Track 2 — Makerspace Metal Fabrication Operator** | `TRK-MS-02` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=MACHINES&track=TRACK_MAKERSPACE_METAL_FAB |
| **Track 3 — Modular Robot Technician (Battery-Only)** | `TRK-RB-03` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=ROBOTS&track=TRACK_ROBOT_TECH_BATTERY&powertrain=BATTERY_ONLY |
| **Track 4 — Hybrid H₂-Electric & 4-DOF Rebar Specialist** | `TRK-H2-04` | https://jasonsprouse.github.io/wikihouse-cnc-xr/?section=ROBOTS&track=TRACK_HYBRID_H2_REBAR_ARM&robot=RBT_REBAR_H2_ARM&powertrain=H2_HYBRID |

### Direct Workspace Tab Links (01–08)

| Tab | Workspace | Live Link |
| :--- | :--- | :--- |
| **01** | **Community Plan (5 WikiHouse Designs)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY |
| **02** | **Modular Robots (5 Robot Designs + Sub-Assembly Manual)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN |
| **03** | **Makerspace Facility Planner & Stock Staging (NFPA 51B)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=MAKERSPACE |
| **04** | **Cut Lists, 2D CAM Simulator, Post-Processors & Master BOM** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST |
| **04a** | └─ Wood CNC Nested Sheets & Post-Processed `.nc` Toolpaths | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=WOOD_CNC |
| **04b** | └─ Fiber/CO₂ Laser Steel & Acrylic Sheets | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=LASER |
| **04c** | └─ Welding & `#4` ASTM A706 Rebar Cut/Bend Schedule | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=WELDING |
| **04d** | └─ CNC Mill & Engine Lathe Turning Travelers | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=MACHINING |
| **04e** | └─ Unified `USD`/`EUR` Master BOM & H₂ Powertrain Kit | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=ROBOT_COTS |
| **05** | **Operational Component Design Diagrams (7 Interactive SVGs)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS |
| **06** | **WebXR Build & Certification Lab (All 9 Bays)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB |
| **07** | **W3C Ed25519 Credentials, QR Badges, Proctor Sign-Off & Passports** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CERTIFICATE |
| **08** | **In-App Certification & Build Documentation Manual** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DOCS |

### Direct WebXR Certification Bay Links (All 9 Bays)

| Bay | Certification Station | Live Link |
| :--- | :--- | :--- |
| **Bay 1** | **NFPA 51B Hot-Work & Spatial Safety Zoning** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=ZONING_SAFETY |
| **Bay 2** | **2.5D Wood CNC Routing (7-Layer Skylark CAM)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=WOOD_CNC |
| **Bay 3** | **MIG/TIG Structural Steel Welding & AWS D1.4** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=WELDING |
| **Bay 4** | **Fiber / CO₂ Laser Cutting** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=LASER |
| **Bay 5** | **CNC Mill & Engine Lathe Machining** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=MACHINING |
| **Bay 6** | **ESD Modular Robot Assembly Bench** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=ROBOT_ASSEMBLY |
| **Bay 7** | **ISO 3691-4 / 15066 Autonomous Robot Test Cell** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=ROBOT_TESTING |
| **Bay 8 (H₂)** | **ASTM A706 Rebar + H₂ Hybrid + 4-DOF Arm (`$8,780`)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=REBAR_H2_ARM&robot=RBT_REBAR_H2_ARM&powertrain=H2_HYBRID |
| **Bay 8 (Batt)** | **ASTM A706 Rebar + 4-DOF Arm Battery-Only (`$3,200`)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=REBAR_H2_ARM&robot=RBT_REBAR_H2_ARM&powertrain=BATTERY_ONLY |
| **Bay 9** | **WikiHouse Skylark Cassette Raising & Plumb QA** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=HOUSE_RAISING |

### Live Project Circuit % & Certification State-Change (FSM) Deep Links

| View | Scope | Live Link |
| :--- | :--- | :--- |
| **Circuit %** | **WikiHouse Build Circuit & Completion %** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=WIKIHOUSE&view=CIRCUIT |
| **Circuit %** | **Modular Robot Build Circuit & Completion %** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=ROBOT&view=CIRCUIT&robot=RBT_REBAR_H2_ARM |
| **Circuit %** | **Combined Microfactory Circuit %** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=COMBINED&view=CIRCUIT |
| **State FSM** | **WikiHouse Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=WIKIHOUSE&view=STATE_MACHINE |
| **State FSM** | **Rebar H₂ Robot Dog Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=ROBOT&view=STATE_MACHINE&robot=RBT_REBAR_H2_ARM |
| **State FSM** | **DIY Birch Quadruped Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=ROBOT&view=STATE_MACHINE&robot=RBT_BIRCH_DOG |
| **State FSM** | **Combined Microfactory Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=COMBINED&view=STATE_MACHINE |

---

## Five WikiHouse Structure Designs & Sizes

| Code | Design Name | Size & Footprint | Series | Roof | Material | Live Launch |
|---|---|---|---|---|---|---|
| `WH-XXXS` | Skylark 200 Micro Studio | XXXS · 2.4 m × 3.6 m (8.6 m²) | `SKYLARK_200` (1F) | `FLAT_1_80` | `SPRUCE_PLY_18` | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY&house=WH_MICRO_STUDIO_XXXS) |
| `WH-XS` | Skylark 200 Microfactory Workshop | XS · 3.6 m × 4.8 m (17.3 m²) | `SKYLARK_200` (1F) | `PITCHED_10` | `OSB3_18` | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY&house=WH_WORKSHOP_XS) |
| `WH-S` | Skylark 250 Accessible Bungalow | S · 4.2 m × 6.0 m (25.2 m²) | `SKYLARK_250` (1F) | `GABLE_42` | `SPRUCE_PLY_18` | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY&house=WH_BUNGALOW_S) |
| `WH-M` | Skylark 250 2-Storey Townhouse | M · 4.8 m × 7.2 m × 2F (69.1 m²) | `SKYLARK_250` (2F) | `GABLE_42` | `SPRUCE_PLY_18` | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY&house=WH_TOWNHOUSE_M) |
| `WH-L` | Skylark 250 Courtyard Pavilion | L · 5.4 m × 8.4 m × 2F (90.7 m²) | `SKYLARK_250` (2F) | `PITCHED_10` | `SPRUCE_PLY_18` | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY&house=WH_COURTYARD_L) |

---

## Five Modular Robot Designs & Sizes

| Code | Design Name | Size & Payload | Chassis Material | Powertrain Modes | Live Launch |
|---|---|---|---|---|---|
| `RBT-01` | Compact Omni Indoor Cobot | XS · 640 × 520 mm · 60 kg | `ALUMINUM_COMPOSITE` | 48V 25Ah LiFePO₄ | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN&robot=RBT_OMNI_COBOT) |
| `RBT-02` | 4WD Utility Field Rover | M · 860 × 620 mm · 120 kg | `HYBRID_WOOD_STEEL` | 48V 40Ah LiFePO₄ | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN&robot=RBT_ROVER_4WD) |
| `RBT-03` | DIY Birch Wheel-Legged Quadruped | S · 780 × 460 mm · 45 kg | `BIRCH_PLY_DIY` | 48V 20Ah LiFePO₄ | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN&robot=RBT_BIRCH_DOG) |
| `RBT-04` | 6WD Heavy Corridor Cargo Mule | XL · 1180 × 760 mm · 250 kg | `HYBRID_WOOD_STEEL` | 48V 80Ah LiFePO₄ | [Open in 3D](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN&robot=RBT_HEAVY_MULE) |
| `RBT-05` | Welded Rebar Space-Frame H₂ 4-DOF Robot Dog | L · 980 × 560 mm · 85 kg | `ASTM_A706_REBAR_TRUSS` | **Battery-Only (`$3,200`)** / **H₂-Hybrid (`$8,780`)** | [H₂-Hybrid](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN&robot=RBT_REBAR_H2_ARM&powertrain=H2_HYBRID) · [Battery-Only](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN&robot=RBT_REBAR_H2_ARM&powertrain=BATTERY_ONLY) |

---

## Seven Operational Component Design Diagrams

Available interactively inside **Fabricate → Component Diagrams** (`src/domain/diagrams/componentDiagrams.ts`) with clickable callouts, engineering specs, safety gates, and `.svg` downloads:

1. **WikiHouse Skylark Cassette & Bowtie System** (`WIKIHOUSE_CASSETTE`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=WIKIHOUSE_CASSETTE)
2. **Structural Chassis & ASTM A706 Rebar Space-Frame** (`CHASSIS_REBAR_TRUSS`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=CHASSIS_REBAR_TRUSS)
3. **Drive Base, Suspension & 4× 1000W BLDC + VESC** (`DRIVE_BASE_VESC`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=DRIVE_BASE_VESC)
4. **4-DOF Rebar-Truss Manipulator & Joints** (`MANIPULATOR_4DOF_ARM`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=MANIPULATOR_4DOF_ARM)
5. **Hybrid H₂-Electric PEM Powertrain & Fuel Delivery** (`H2_PEM_POWERTRAIN`) — [Open Live Diagram (H₂ Hybrid)](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=H2_PEM_POWERTRAIN&powertrain=H2_HYBRID) · [Battery-Only](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=H2_PEM_POWERTRAIN&powertrain=BATTERY_ONLY)
6. **Compute & ROS 2 MoveIt 2 / CAN-FD Control Stack** (`COMPUTE_ROS2_CONTROL`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=COMPUTE_ROS2_CONTROL)
7. **Independent STM32/ESP32 Hardware Safety Loop** (`SAFETY_LOOP_STM32`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=SAFETY_LOOP_STM32)

---

## Complete Certification & Export Documentation

- **Markdown Manual (GitHub):** [`docs/CERTIFICATION_AND_BUILDS.md`](https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md)
- **Live Interactive Manual (In-App):** https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DOCS
