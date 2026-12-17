# WikiHouse CNC XR — Unified Microfactory, Modular Robotics & WebXR Certification Platform

[![Live WebXR Demo](https://img.shields.io/badge/LIVE_WEBXR_DEMO-jasonsprouse.github.io%2Fwikihouse--cnc--xr-f59e0b?style=for-the-badge&logo=github)](https://jasonsprouse.github.io/wikihouse-cnc-xr/)
[![GitHub Repository](https://img.shields.io/badge/GITHUB_REPO-jasonsprouse%2Fwikihouse--cnc--xr-0f172a?style=for-the-badge&logo=github)](https://github.com/jasonsprouse/wikihouse-cnc-xr)
[![Certification Manual](https://img.shields.io/badge/BUILD_%26_CERT_MANUAL-CERTIFICATION__AND__BUILDS.md-06b6d4?style=for-the-badge&logo=markdown)](https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md)
[![WikiHouse Open System](https://img.shields.io/badge/WIKIHOUSE-wikihouse.cc-10b981?style=for-the-badge)](https://www.wikihouse.cc/)

`wikihouse-cnc-xr` is a self-contained browser and WebXR microfactory planning, CAD/CAM nesting, modular robotic assembly, safety certification, and shop-floor packet generation application built with React 19, TypeScript, Three.js / React Three Fiber (`@react-three/xr` v6), Zustand, and Vite.

Every parametric cut list, 2.5D CNC router G-code toolpath, laser/plasma toolpath, labeled 2D/1D cut sheet SVG, operational component schematic, SHA-256 credential, and shop-floor fabrication packet runs **100% locally in the browser** with zero connections to external machine controllers or remote services.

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

## Quick Start & Local Development

Requires **Node.js 22+** and **npm**.

```bash
# Install dependencies
npm install

# Start local development server (http://localhost:5173)
npm run dev

# Start HTTPS server (required for WebXR headset testing on LAN)
npm run dev:https

# Run full unit & integration test suite (Vitest)
npm run test

# Type-check and build production bundle (tsc --noEmit && vite build)
npm run build

# Preview production bundle locally
npm run preview
```

---

## Complete Certification & Export Documentation

- **Markdown Manual (GitHub):** [`docs/CERTIFICATION_AND_BUILDS.md`](https://github.com/jasonsprouse/wikihouse-cnc-xr/blob/main/docs/CERTIFICATION_AND_BUILDS.md)
- **Live Interactive Manual (In-App):** https://jasonsprouse.github.io/wikihouse-cnc-xr/?tab=DOCS
