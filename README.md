# WikiHouse CNC XR — Unified Microfactory, Modular Robotics & WebXR Certification Platform

[![Live WebXR Demo](https://img.shields.io/badge/LIVE_WEBXR_DEMO-jasonsprouse.github.io%2Fwikihouse--cnc--xr-f59e0b?style=for-the-badge&logo=github)](https://jasonsprouse.github.io/wikihouse-cnc-xr/)
[![GitHub Repository](https://img.shields.io/badge/GITHUB_REPO-jasonsprouse%2Fwikihouse--cnc--xr-0f172a?style=for-the-badge&logo=github)](https://github.com/jasonsprouse/wikihouse-cnc-xr)
[![Certification Manual](https://img.shields.io/badge/BUILD_%26_CERT_MANUAL-CERTIFICATION__AND__BUILDS.md-06b6d4?style=for-the-badge&logo=markdown)](https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md)
[![WikiHouse Open System](https://img.shields.io/badge/WIKIHOUSE-wikihouse.cc-10b981?style=for-the-badge)](https://www.wikihouse.cc/)

`wikihouse-cnc-xr` is a self-contained browser and WebXR microfactory planning, CAD/CAM nesting, modular robotic assembly, safety certification, and shop-floor packet generation platform built with React 19, TypeScript, Three.js / React Three Fiber (`@react-three/xr` v6), Zustand, and Vite.

Every parametric cut list, 2.5D CNC router G-code toolpath, laser/plasma toolpath, labeled 2D/1D cut sheet SVG, operational component schematic, live project circuit/state diagram, SHA-256 credential, and shop-floor fabrication packet runs **100% locally in the browser** with zero connections to external machine controllers or remote services.

---

## Quick Start & How to Use the Software

### Option A — Launch Live in Your Browser or VR Headset (Zero Install)
- **Open directly:** https://jasonsprouse.github.io/wikihouse-cnc-xr/
- Works on **Desktop Chrome / Edge / Firefox** and directly inside **Meta Quest Browser** or **Apple Vision Pro Safari** (click **Enter VR** or **Enter AR/MR** in Tab `06 WebXR Build & Cert`).

### Option B — Run Locally (Requires Node.js 22+)
```bash
git clone https://github.com/jasonsprouse/wikihouse-cnc-xr.git
cd wikihouse-cnc-xr
npm install

# Desktop local dev server (http://localhost:5173)
npm run dev

# HTTPS dev server (required for WebXR VR headsets over LAN)
npm run dev:https

# Verify unit/integration tests and production build
npm run test
npm run build
```

### 8-Step Operator Walkthrough
1. **`01 Community Plan`** — Choose one of **5 WikiHouse sizes** (`WH-XXXS` → `WH-L`) or a multi-house community preset, click any house in 3D to edit spans/roofs/materials, and inspect internal cassettes with **X-Ray**.
2. **`02 Modular Robots`** — Choose one of **5 modular robot designs** (`RBT-01` → `RBT-05`), scrub **Exploded View**, and toggle **Battery-Only (`$3,200`)** vs **H₂-Hybrid (`$8,780`)** for the welded ASTM A706 rebar 4-DOF arm robot dog.
3. **`03 Makerspace & Stock`** — Verify NFPA 51B hot-work separation (≥ 11 m wood-to-weld distance, fire-rated partition, separate dust & spark extraction, ESD bench, ISO test-cell interlock) and check off all **3 raw stock staging lots**.
4. **`04 Cut Lists & Packets`** — Inspect all 5 shop disciplines (Wood CNC, Laser, Welding/Rebar, Machining, Robot COTS/H₂ BOM) and download metric G-code (`.nc`), labeled cut sheets (`.svg`), R12 DXFs, BOM CSVs, and Shop-Floor Packets (`.md` / `.json`).
5. **`05 Component Diagrams`** — Explore all **7 interactive engineering schematics** with clickable callouts, engineering specs, safety gates, and `.svg` downloads.
6. **`06 WebXR Build & Cert`** — Follow the **FORGE-01 Instructor NPC** and the in-world **3D/VR Holographic Circuit & State-Machine Board** across **Bays 1–8**. Inside a VR headset, point your controller/hand ray at the board's bottom tactile pads (`WH %`, `RBT %`, `ALL %`, `VIEW: % / FSM`, `NEXT >`).
7. **Live Project Circuit % & Certification State-Change Diagram (Desktop Web + VR/XR)** — Track granular `0%–100%` completion and live certification state transitions for every WikiHouse and modular robot build from the top ribbon (`WH %`, `RBT %`, `Circuit`, `State FSM`), inside Tab `07`, or directly inside any 3D/VR headset bay (see full Web + VR/XR breakdown below).
8. **`07 Credentials` & `08 Docs`** — Sign and offline-verify SHA-256 certificates and Robot Build Passports, and read the full in-app certification manual.

---

## How Virtual Training & Certification Works

Before an operator touches live CNC routers, Class 4 lasers, MIG/TIG welders, 48V LiFePO₄ battery buses, autonomous robot test cells, or 300-bar hydrogen fuel-cell systems, they complete guided **Training Mode** and **Proctored Exam Mode** across all **8 virtual shop bays**.

### Passing Standard & Zero-Tolerance Safety Traps
- **Pass Threshold:** Every bay requires **≥ 85% score** AND **0 critical safety faults**.
- **Planted Real-World Safety Traps:** Each bay actively injects realistic shop hazards and measurement traps. Triggering an unsafe shortcut or missing a defect transitions the build into **`S3_SAFETY_LOCKOUT`** until the operator remediates the hazard and resets cleanly:

| Bay | Certification Station | Mandatory Safety Traps & Verification Checks |
| :--- | :--- | :--- |
| **Bay 1** | **NFPA 51B Hot-Work Zoning** | ≥ 11 m wood-to-weld separation, 2-hr fire-rated wall, separate wood-dust & metal-spark ducts, ESD bench, ISO test-cell interlock |
| **Bay 2** | **2.5D Wood CNC Routing** | Reject loose-gloves entanglement trap, spoilboard/vacuum seal, collet torque, 7-layer Skylark DXF CAM audit, vacuum-leak & chatter recovery, ±0.25 mm Caliper QA |
| **Bay 3** | **MIG/TIG Structural Welding** | Welding PPE, curtain closed, wood dust cleared, 19–22 V / 14–18 L/min shielding gas window, gas-starvation & burn-through recovery, weld QA |
| **Bay 4** | **Fiber / CO₂ Laser Cutting** | Laser goggles, lid interlock, **reject planted PVC vinyl chlorine-gas trap**, fume extraction & assist gas, flare recovery, kerf QA |
| **Bay 5** | **CNC Mill & Engine Lathe** | **Remove chuck key before spindle start**, reject loose-gloves trap, flood coolant on 4140 steel, overload recovery, ±0.05 mm micrometer QA |
| **Bay 6** | **ESD Robot Assembly Bench** | ESD strap & mat grounded, **remove metal jewelry before 48V work**, 28 N·m hub torque audit, 50 Ω pre-charge resistor, 60 Ω CAN-FD termination, reject planted 0.4 MΩ pinched-harness insulation trap |
| **Bay 7** | **ISO 3691-4 / 15066 Test Cell** | Light-curtain gate closed, 3-position dead-man switch, speed ≤ 1.2 m/s, pedestrian-cone / wheel-stall / CAN-watchdog fault drills, stopping distance ≤ 0.50 m |
| **Bay 8** | **ASTM A706 Rebar + H₂ + 4-DOF Arm** | **Reject brittle ASTM A615 rebar** (require ASTM A706), **reject solid roof over H₂ bay** (enforce open-top ventilation), verify **independent STM32/ESP32 hardware loop** cuts NC H₂ solenoid & 48V 100A contactor on H₂ leak, stack over-temp, and dual-channel E-stop while bypassing ROS 2 OS |

### Certification State-Change Machine (Per House & Per Robot Build)

Every WikiHouse structure (`WH-XXXS`–`WH-L`) and modular robot (`RBT-01`–`RBT-05`) runs its own deterministic certification state machine, rendered live on both Desktop SVG and the VR Headset 3D Board:

```mermaid
stateDiagram-v2
    [*] --> S0_DESIGN_LOCKED
    S0_DESIGN_LOCKED --> S1_STOCK_STAGED : 0 spec errors
    S1_STOCK_STAGED --> S2_SHOP_FABRICATION : stock 100%
    S2_SHOP_FABRICATION --> S4_ASSEMBLY_TEST_QA : fab >= 85%
    S4_ASSEMBLY_TEST_QA --> S5_READY_TO_SIGN : QA & test pass
    S5_READY_TO_SIGN --> S6_CREDENTIAL_VERIFIED : sign SHA-256

    S2_SHOP_FABRICATION --> S3_SAFETY_LOCKOUT : safety trap / fault
    S4_ASSEMBLY_TEST_QA --> S3_SAFETY_LOCKOUT : A615 / Solid Roof / H2 Leak / E-Stop
    S3_SAFETY_LOCKOUT --> S2_SHOP_FABRICATION : remediate & reset
    S6_CREDENTIAL_VERIFIED --> [*]
```

---

## Live Project Circuit % & Certification State-Change Diagrams (Desktop Web + VR/XR)

Both diagrams are live, stateful, and synchronized in real time between **Desktop Web** (`src/components/ProjectCircuitDiagram.tsx`) and **3D / WebXR Headsets** (`src/scenes/ProjectCircuitBoard3D.tsx` + `src/domain/workflow/circuitBoardHitTest.ts`):

### 1. Project Circuit Task & Completion % Diagram (`src/domain/workflow/projectCircuit.ts`)
- **Per-Project Circuit Computation:** Evaluates 7 live circuit nodes arranged around a central **radial `0%–100%` completion gauge** for:
  - **WikiHouse Build (`WIKIHOUSE`)**: `1. DESIGN` (Skylark layout & zero span errors) → `2. STOCK` (wood & metal staging) → `3. BAY 1 ZONE` (NFPA 51B) → `4. BAY 2 CNC` (7-layer CAM & ±0.25 mm caliper QA) → `5. BAY 3/4` (steel hold-downs & welding) → `6. PACKETS` (G-code & cut-sheet exports) → `7. CERT VC` (SHA-256 House Builder Credential).
  - **Modular Robot Build (`ROBOT`)**: Dynamically adapts to the active robot's chassis material and powertrain: `1. SPEC/BOM` → `2. STOCK` (material-matched stock + electronics/H₂ kit) → `3. FAB BAYS` (`Wood CNC + Laser + Machining` for Birch Ply DIY; `Welding + Laser + Machining` for ASTM A706 Rebar Truss) → `4. BAY 6 ESD` → `5. BAY 7 TEST` → `6. BAY 8 H2` (for `RBT-05` Rebar H₂ Robot Dog) or `BAY 1 ZONE` → `7. PASSPORT` (SHA-256 Robot Build Passport).
  - **Combined Microfactory (`COMBINED`)**: Tracks all 7 unified stages across all 8 certification bays.
- **LED & Trace Semantics:**
  - **Emerald Green (`VERIFIED`):** Node at `100%`; outgoing circuit trace energizes solid green.
  - **Amber (`ACTIVE / NEXT`):** Current frontier task needing operator action.
  - **Crimson Red (`SAFETY TRAP`):** Active safety violation or planted trap (structural span error, ASTM A615 brittle rebar, solid H₂ roof enclosure, H₂ leak / stack over-temp / E-stop cutoff).
  - **Slate (`QUEUED`):** Downstream task waiting for earlier gates.

### 2. Certification State-Change Diagram (`src/domain/workflow/certificationStateMachine.ts`)
- Tracks each house and robot build across **7 explicit finite states** (`S0_DESIGN_LOCKED`, `S1_STOCK_STAGED`, `S2_SHOP_FABRICATION`, `S3_SAFETY_LOCKOUT`, `S4_ASSEMBLY_TEST_QA`, `S5_READY_TO_SIGN`, `S6_CREDENTIAL_VERIFIED`) with directed guard arrows (`0 spec errors`, `stock 100%`, `fab >= 85%`, `QA & test pass`, `sign SHA-256`, `trap / fault`, `A615 / H2 / E-stop`, `remediate & reset`).
- When any critical fault or trap fires (for example, switching Bay 8 to `ASTM_A615_TRAP` or `SOLID_ROOF_TRAP`, or injecting an STM32 H₂ leak/E-stop fault), the diagram immediately branches into **`S3_SAFETY_LOCKOUT`** with a red lockout banner and one-click remediation path.

### 3. How It Works on Desktop Web
- **Always-Visible Top Ribbon Triggers:** Live mini radial gauges (`WH-M 22%`, `RBT-05 14%`), plus one-click **`Circuit`** and **`State FSM`** buttons open the interactive drawer from any of the 8 tabs.
- **Inline 5-House / 5-Robot Switcher:** Switch between all 5 WikiHouse designs, all 5 Modular Robot designs, and **Battery-Only (`$3,200`)** vs **H₂-Hybrid (`$8,780`)** directly inside the diagram drawer or Tab `07 Credentials` and watch nodes, percentages, and states recompute immediately.
- **Direct Click-to-Station Navigation & SVG Export:** Click any circuit node or FSM state box to jump directly to its tab or WebXR certification bay, or click **Export SVG** to download a crisp vector schematic (`.svg`) locally.

### 4. How It Works Inside VR / XR Headsets (Quest, Vision Pro, PCVR)
- **Native Pure-WebGL `1280×720` `CanvasTexture`:** Built with zero `@react-three/drei <Html>` DOM portals so every circuit trace, completion gauge, and state transition renders crisply inside native WebXR headset sessions across all 4 3D scenes (Community Plan, Robot Configurator, Makerspace Facility, and all 8 Certification Bays in Tab `06`).
- **Automatic Eye-Level VR Floating Arc:** When clicking **Enter VR** or **Enter AR/MR** in Tab `06`, `VrSpatialCircuitBoard` detects the active WebXR session (`useXR`) and floats the holographic console cleanly in the operator's front-left peripheral arc at comfortable eye height (`1.48 m`).
- **Direct VR Raycast Hover & Node Triggering:** Point your VR controller laser or hand ray directly at **any of the 7 Circuit task pads or 7 FSM state boxes** on the 3D screen (`hitTestCircuitBoardUv`) to see a live hover halo and spec preview, then pull the trigger to act **without ever exiting VR**:
  - **Bay Nodes (`Bay 1`–`Bay 8`):** Seamlessly teleports/switches to that WebXR certification bay inside the active VR session.
  - **Stock Node (`STOCK` / `S1`):** Stages the next unloaded raw stock lot directly inside VR and updates the circuit percentage immediately.
  - **Credential Node (`CERT VC` / `PASSPORT` / `S5`):** Signs and issues the SHA-256 credentials & Robot Build Passport right inside VR, advancing the state machine to **`S6_CREDENTIAL_VERIFIED`**.
- **5 Tactile 3D Keypad Pads Below the Screen:** Trigger **`WH %`**, **`RBT %`**, **`ALL %`** (switch project scope, synced with Desktop), **`VIEW: %` / `VIEW: FSM`** (flip between Circuit % and State-Change FSM), or **`NEXT >`** (advance straight to the next incomplete task).

### Verifiable Credentials & Digital Identity Path
Upon completing the required bays with ≥ 85% and 0 critical safety faults, Tab `07 Credentials` signs and exports **three offline-verifiable SHA-256 credential schemas** (with built-in tamper detection in the Offline Verifier):
1. **`wikihouse-cnc-cert/1.0`** — Certified WikiHouse Skylark CNC Operator Certificate
2. **`wikihouse-makerspace-master/1.0`** — 8-Bay Multi-Discipline Microfactory Master Credential
3. **`wikihouse-modular-robot-passport/1.0`** — Modular Robot Build Passport (SVG + signed JSON capturing chassis material, Battery-Only vs H₂-Hybrid mode, ASTM A706 / Open-Top ventilation compliance, stopping distance, and BMS delta)

> **Verified Identity Roadmap:** These deterministic credential payloads are structured to bridge directly into person-bound **W3C Ed25519 Verifiable Credentials** and `did:gfp:*` Digital Identities (e.g., inside `goodfaith-nx`) to certify operators who have completed virtual house-building and robotics training.

---

## Live Production Links

- **Primary Production WebXR App:** https://jasonsprouse.github.io/wikihouse-cnc-xr/
- **GitHub Repository:** https://github.com/jasonsprouse/wikihouse-cnc-xr
- **Complete Build & Certification Manual:** https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md
- **GitHub Pages CI/CD Workflow:** https://github.com/jasonsprouse/wikihouse-cnc-xr/actions/workflows/deploy-pages.yml
- **WikiHouse Open Building System:** https://www.wikihouse.cc/

### Direct Workspace & Stage Deep Links (01–08)

| Tab | Workspace | Live Link |
| :--- | :--- | :--- |
| **01** | **Community Plan (5 WikiHouse Designs)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=COMMUNITY |
| **02** | **Modular Robots (5 Robot Designs + 3D Configurator)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=ROBOT_DESIGN |
| **03** | **Makerspace Facility Planner & Stock Staging (NFPA 51B)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=MAKERSPACE |
| **04** | **Cut Lists, G-Code Toolpaths & Shop-Floor Packets** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST |
| **04a** | └─ Wood CNC Nested Cut Sheets & `.nc` Toolpaths | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=WOOD_CNC |
| **04b** | └─ Fiber/CO₂ Laser Steel & Acrylic Sheets | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=LASER |
| **04c** | └─ Welding & ASTM A706 Rebar Truss Cut Lists | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=WELDING |
| **04d** | └─ CNC Mill & Engine Lathe Turning Travelers | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=MACHINING |
| **04e** | └─ Robot COTS & Hybrid H₂ Powertrain BOM | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CUTLIST&discipline=ROBOT_COTS |
| **05** | **Operational Component Design Diagrams (7 Interactive SVGs)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS |
| **06** | **WebXR Build & Certification Lab (All 8 Bays)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB |
| **07** | **Verifiable SHA-256 Credentials & Robot Build Passport** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=CERTIFICATE |
| **08** | **In-App Certification & Build Documentation Manual** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DOCS |

### Direct WebXR Certification Bay Deep Links (All 8 Bays)

| Bay | Certification Station | Live Link |
| :--- | :--- | :--- |
| **Bay 1** | **NFPA 51B Hot-Work & Spatial Safety Zoning** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=ZONING_SAFETY |
| **Bay 2** | **2.5D Wood CNC Routing (7-Layer Skylark CAM)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=WOOD_CNC |
| **Bay 3** | **MIG/TIG Structural Steel Welding** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=WELDING |
| **Bay 4** | **Fiber / CO₂ Laser Cutting** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=LASER |
| **Bay 5** | **CNC Mill & Engine Lathe Machining** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=MACHINING |
| **Bay 6** | **ESD Modular Robot Assembly Bench** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=ROBOT_ASSEMBLY |
| **Bay 7** | **ISO 3691-4 / 15066 Autonomous Robot Test Cell** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=ROBOT_TESTING |
| **Bay 8 (H₂)** | **ASTM A706 Rebar + H₂-Electric Hybrid + 4-DOF Arm (`$8,780`)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=REBAR_H2_ARM&robot=RBT_REBAR_H2_ARM&powertrain=H2_HYBRID |
| **Bay 8 (Batt)** | **ASTM A706 Rebar + 4-DOF Arm Battery-Only Mode (`$3,200`)** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=XR_CNC_LAB&bay=REBAR_H2_ARM&robot=RBT_REBAR_H2_ARM&powertrain=BATTERY_ONLY |

### Live Project Circuit % & Certification State-Change (FSM) Deep Links (Desktop + VR Headset)

| View | Scope | Live Link |
| :--- | :--- | :--- |
| **Circuit %** | **WikiHouse Build Circuit & Completion %** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=WIKIHOUSE&view=CIRCUIT |
| **Circuit %** | **Modular Robot Build Circuit & Completion %** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=ROBOT&view=CIRCUIT&robot=RBT_REBAR_H2_ARM |
| **Circuit %** | **Combined 8-Bay Microfactory Circuit %** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=COMBINED&view=CIRCUIT |
| **State FSM** | **WikiHouse Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=WIKIHOUSE&view=STATE_MACHINE |
| **State FSM** | **Rebar H₂ Robot Dog Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=ROBOT&view=STATE_MACHINE&robot=RBT_REBAR_H2_ARM |
| **State FSM** | **DIY Birch Quadruped Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=ROBOT&view=STATE_MACHINE&robot=RBT_BIRCH_DOG |
| **State FSM** | **Combined Microfactory Certification State-Change Diagram** | https://jasonsprouse.github.io/wikihouse-cnc-xr/?circuit=COMBINED&view=STATE_MACHINE |

---

## Unified 7-Stage Production & Certification Workflow

Any active WikiHouse structure and modular robot configuration (including the welded ASTM A706 rebar H₂-electric 4-DOF arm robot dog) progresses through one shared, deterministic 7-stage pipeline (`src/domain/workflow/unifiedPipeline.ts`):

1. **Stage 1 — Stock Loading (`STOCK_LOADING`)**: Load and verify 18 mm Spruce Ply / OSB3 sheets, 4 mm & 1/4" (6.35 mm) mild steel plates, 6 mm cast acrylic, 6 m SHS / #4 ASTM A706 rebar bars, 3 m 4140/6061 bars, and robot electronics/H₂ hardware.
2. **Stage 2 — Cutting (`CUTTING`)**: Certify **Bay 1** Hot-Work & Spatial Zoning, **Bay 2** 2.5D Wood CNC Routing (7-layer CAM order), and **Bay 4** Fiber/CO₂ Laser Cutting.
3. **Stage 3 — Welding & Machining (`WELDING_MACHINING`)**: Certify **Bay 3** MIG/TIG Structural Welding and **Bay 5** CNC Mill & Engine Lathe Machining.
4. **Stage 4 — VR/WebXR Assembly (`VR_ASSEMBLY`)**: Certify **Bay 6** ESD Robot Assembly Bench (28 N·m hub torque, 50 Ω 48V pre-charge, 60 Ω CAN-FD, ≥ 10 MΩ insulation QA).
5. **Stage 5 — Testing & Rebar/H₂ Safety (`TESTING`)**: Certify **Bay 7** ISO 3691-4 / 15066 Test Cell and **Bay 8** ASTM A706 Rebar + 4-DOF Arm + STM32/ESP32 H₂ Safety Loop.
6. **Stage 6 — Certification (`CERTIFICATION`)**: Sign and offline-verify SHA-256 credentials (`wikihouse-cnc-cert/1.0`, `wikihouse-makerspace-master/1.0`, `wikihouse-modular-robot-passport/1.0`).
7. **Stage 7 — Shop Packets (`SHOP_PACKETS`)**: Export metric G-code (`.nc`), labeled cut sheets (`.svg`), R12 DXFs (`.dxf`), BOM/Traveler CSVs, and full Shop-Floor Fabrication Packets (`.md` / `.json`).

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

Available interactively inside the **05 Component Diagrams** view (`src/domain/diagrams/componentDiagrams.ts`) with clickable callouts, engineering specs, safety gates, and `.svg` downloads:

1. **WikiHouse Skylark Cassette & Bowtie System** (`WIKIHOUSE_CASSETTE`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=WIKIHOUSE_CASSETTE)
2. **Structural Chassis & ASTM A706 Rebar Space-Frame** (`CHASSIS_REBAR_TRUSS`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=CHASSIS_REBAR_TRUSS)
3. **Drive Base, Suspension & 4× 1000W BLDC + VESC** (`DRIVE_BASE_VESC`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=DRIVE_BASE_VESC)
4. **4-DOF Rebar-Truss Manipulator & Joints** (`MANIPULATOR_4DOF_ARM`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=MANIPULATOR_4DOF_ARM)
5. **Hybrid H₂-Electric PEM Powertrain & Fuel Delivery** (`H2_PEM_POWERTRAIN`) — [Open Live Diagram (H₂ Hybrid)](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=H2_PEM_POWERTRAIN&powertrain=H2_HYBRID) · [Battery-Only](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=H2_PEM_POWERTRAIN&powertrain=BATTERY_ONLY)
6. **Compute & ROS 2 MoveIt 2 / CAN-FD Control Stack** (`COMPUTE_ROS2_CONTROL`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=COMPUTE_ROS2_CONTROL)
7. **Independent STM32/ESP32 Hardware Safety Loop** (`SAFETY_LOOP_STM32`) — [Open Live Diagram](https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DIAGRAMS&diagram=SAFETY_LOOP_STM32)

---

## ASTM A706 Rebar + Hybrid H₂-Electric + 4-DOF Arm Module

- **Chassis & 4-DOF Manipulator**: ~60 ft (18.3 m) of #4 (12 mm, `0.994 kg/m`) low-alloy weldable **ASTM A706** rebar space-frame + 1/4" (`6.35 mm`) laser/plasma-cut mild steel arm gussets, 150 mm slewing ring bearing + pillow blocks + worm-gear slew motor with encoder, 2× 24V/48V 1500N–3000N feedback linear actuators, Grade 8 clevis pins, and ISO 9409-1 modular quick-change wrist plate.
- **Battery-Only vs H₂-Hybrid Drop-In**:
  - **Battery-Only Test Build (`$3,200 USD`)**: Validates frame, 4× 48V 1000W BLDC + VESC drives, 4-DOF arm, ROS 2 MoveIt 2 / Nav2, STM32/ESP32 safety loop, and 48V 25Ah LiFePO₄ buffer pack.
  - **Full H₂-Electric Hybrid (`$8,780 USD`, `+$5,580`)**: Drops in the 1.5 kW nominal air-cooled PEM fuel cell stack + controller, 6.8L–9L 300-bar Type III/IV carbon-composite cylinder, dual-stage ~0.5 bar regulator + 12V/24V NC solenoid shutoff valve, and bidirectional 48V buck/boost + 12V/5V DC-DC converters.
- **Mandatory Safety Traps & OS-Bypass Hardware Loop**:
  1. Reject standard **ASTM A615** rebar; require weldable **ASTM A706**.
  2. Reject any **solid enclosed roof** over the fuel-cell bay; enforce **Open-Top Ventilated** natural upward hydrogen venting.
  3. Verify the **STM32/ESP32 hardware safety loop** cuts both the **12V/24V NC H₂ solenoid valve** and **48V 100A main contactor** on H₂ leak, stack over-temp, and dual-channel E-stop while bypassing the main ROS 2 OS.

---

## Complete Certification & Export Documentation

- **Markdown Manual (GitHub):** [`docs/CERTIFICATION_AND_BUILDS.md`](https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md)
- **Live Interactive Manual (In-App):** https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DOCS
