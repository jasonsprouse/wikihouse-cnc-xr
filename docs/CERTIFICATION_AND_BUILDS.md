# Complete Certification Manual & Build Reference — `wikihouse-cnc-xr`

This document is the canonical engineering and certification manual for **WikiHouse CNC XR**, detailing the unified 7-stage fabrication workflow, all 5 WikiHouse designs, all 5 modular robot designs, all 7 operational component diagrams, the ASTM A706 Rebar + Hybrid H2-Electric + 4-DOF Arm baseline architecture, and all 8 WebXR certification bays with exact pass/fail criteria.

---

## 1. Unified 7-Stage Production & Certification Workflow

All WikiHouse structures and modular robots share one deterministic state machine (`src/domain/workflow/unifiedPipeline.ts`):

| Stage | ID | Target View / Bays | Completion Gate |
|---|---|---|---|
| **1** | `STOCK_LOADING` | `03 Facility & Stock` | `woodSheetsLoaded`, `metalStockLoaded`, and `robotHardwareStaged` checked |
| **2** | `CUTTING` | `06 WebXR Lab` -> Bays 1, 2, 4 | `ZONING_SAFETY`, `WOOD_CNC`, and `LASER` badges passed (`>= 85%`, `0` critical faults) |
| **3** | `WELDING_MACHINING` | `06 WebXR Lab` -> Bays 3, 5 | `WELDING` and `MACHINING` badges passed (`>= 85%`, `0` critical faults) |
| **4** | `VR_ASSEMBLY` | `06 WebXR Lab` -> Bay 6 | `ROBOT_ASSEMBLY` badge passed (`>= 85%`, `0` critical faults) |
| **5** | `TESTING` | `06 WebXR Lab` -> Bays 7, 8 | `ROBOT_TESTING` and `REBAR_H2_ARM` badges passed (`>= 85%`, `0` critical faults) |
| **6** | `CERTIFICATION` | `07 Credentials & Passport` | All `8/8` bay badges passed + SHA-256 credentials issued |
| **7** | `SHOP_PACKETS` | `04 Cut Lists & Packets` | Local G-code (`.nc`), Cut Sheets (`.svg`), DXFs, CSVs & Shop-Floor Packet downloaded |

---

## 2. Five WikiHouse Designs & Sizes (`WIKIHOUSE_DESIGNS`)

All 5 designs use standard `2440 × 1220 × 18 mm` sheet stock on a `600 mm` structural grid with `18.25 ± 0.25 mm` bowtie slots and `12.5 mm` dog-bone corner reliefs, and pass `validateBuildingConfig` with 0 structural errors.

1. **`WH_MICRO_STUDIO_XXXS` (`WH-XXXS`) — Skylark 200 Micro Studio**
   - Size: `XXXS · 2.4 m × 3.6 m (8.6 m²)` · 6 bays · 1 storey · `2400 mm` wall · `FLAT_1_80` · `SPRUCE_PLY_18`
2. **`WH_WORKSHOP_XS` (`WH-XS`) — Skylark 200 Microfactory Workshop**
   - Size: `XS · 3.6 m × 4.8 m (17.3 m²)` · 8 bays · 1 storey · `2700 mm` wall · `PITCHED_10` · `OSB3_18`
3. **`WH_BUNGALOW_S` (`WH-S`) — Skylark 250 Accessible Bungalow**
   - Size: `S · 4.2 m × 6.0 m (25.2 m²)` · 10 bays · 1 storey · `2400 mm` wall · `GABLE_42` · `SPRUCE_PLY_18` · Ø130 mm MVHR floor ports
4. **`WH_TOWNHOUSE_M` (`WH-M`) — Skylark 250 2-Storey Townhouse**
   - Size: `M · 4.8 m × 7.2 m × 2F (69.1 m²)` · 12 bays · 2 storeys · `2400 mm` wall · `GABLE_42` · `SPRUCE_PLY_18` · steel stair stringers
5. **`WH_COURTYARD_L` (`WH-L`) — Skylark 250 Courtyard Pavilion**
   - Size: `L · 5.4 m × 8.4 m × 2F (90.7 m²)` · 14 bays · 2 storeys · `2400 mm` wall · `PITCHED_10` · `SPRUCE_PLY_18`

Community multi-building plans (`COMMUNITY_PRESETS`) also span 5 presets: `meadowbrook-courtyard`, `cohousing-cluster`, `cert-test-chassis`, `nordic-micro-village`, and `civic-courtyard-l-campus`.

---

## 3. Five Modular Robot Designs & Sizes (`ROBOT_DESIGNS`)

1. **`RBT_OMNI_COBOT` (`RBT-01`) — Compact Omni Indoor Cobot**
   - Size: `XS · 640 × 520 mm · 60 kg payload` · `OMNI_COBOT_BASE` + `NEAR_SELF_CARE_KIOSK` · `ALUMINUM_COMPOSITE`
2. **`RBT_ROVER_4WD` (`RBT-02`) — 4WD Utility Field Rover**
   - Size: `M · 860 × 620 mm · 120 kg payload` · `ROVER_4WD` + `PERMACULTURE_AGRI_RIG` · `HYBRID_WOOD_STEEL`
3. **`RBT_BIRCH_DOG` (`RBT-03`) — DIY Birch Wheel-Legged Quadruped**
   - Size: `S · 780 × 460 mm · 45 kg payload` · `QUADRUPED_WHEEL_DOG` + `SIDEWALK_DELIVERY_POD` · `BIRCH_PLY_DIY`
4. **`RBT_HEAVY_MULE` (`RBT-04`) — 6WD Heavy Corridor Cargo Mule**
   - Size: `XL · 1180 × 760 mm · 250 kg payload` · `HEAVY_MULE` + `CLEANUP_SWEEPER_UVC` · `HYBRID_WOOD_STEEL`
5. **`RBT_REBAR_H2_ARM` (`RBT-05`) — Welded Rebar Space-Frame H2 4-DOF Robot Dog**
   - Size: `L · 980 × 560 mm · 85 kg payload` · `REBAR_H2_QUADRUPED_ARM` + `REBAR_4DOF_ARM` · `ASTM_A706_REBAR_TRUSS` · supports both `BATTERY_ONLY` (`$3,200`) and `H2_HYBRID` (`$8,780`).

---

## 4. Seven Operational Component Design Diagrams

1. **`WIKIHOUSE_CASSETTE`**: 200/250 mm cassette ribs, 600 mm grid, 18.25 ± 0.25 mm bowtie slots with 12.5 mm dog-bones, Ø130 mm MVHR floor service ducts, 4 mm S275 sole-plate hold-downs, and 7-layer CAM order.
2. **`CHASSIS_REBAR_TRUSS`**: ~60 ft (18.3 m) of #4 (12 mm, `0.994 kg/m`) ASTM A706 low-alloy weldable rebar Warren truss, 1/4" (`6.35 mm`) mild steel gusset nodes, open-top dorsal H2 bay, and A615 rejection criteria.
3. **`DRIVE_BASE_VESC`**: 4× 48V 1000W BLDC hub/geared motors, 4× VESC FOC ESCs on 60 Ω CAN-FD, 4140 Ø20 h6 keyed axles, 6061-T6 Ø20 H7 bearing housings, and `28 ± 2 N·m` hub torque spec.
4. **`MANIPULATOR_4DOF_ARM`**: 150 mm crossed-roller slewing ring + pillow blocks + worm-gear slew motor w/ encoder, triangular rebar boom & forearm, 2× 24V/48V 1500N–3000N feedback linear actuators, Grade 8 fasteners/clevis pins, and ISO 9409-1 quick-change wrist.
5. **`H2_PEM_POWERTRAIN`**: Synced toggle diagram between Battery-Only (`$3,200`, 48V 25Ah LiFePO₄ + Smart BMS) and H2-Hybrid (`$8,780`, adding 1.5 kW air-cooled PEM stack, 6.8L–9L 300-bar Type III/IV H2 tank, dual-stage ~0.5 bar regulator + 12V/24V NC solenoid, and bidirectional 48V buck/boost + 12V/5V DC-DC).
6. **`COMPUTE_ROS2_CONTROL`**: Raspberry Pi 5 (8GB) / NVIDIA Jetson Orin Nano running ROS 2 MoveIt 2 + Nav2, 360° safety LiDAR (`1.8 m` warn / `0.6 m` stop), RGB-D depth camera, 9-DOF IMU, CAN-FD (`60 Ω`, `< 250 ms` watchdog), and read-only safety boundary.
7. **`SAFETY_LOOP_STM32`**: Dedicated STM32/ESP32 hardware safety loop bypassing the main ROS 2 OS, monitoring highest-point H2 leak sensor (`>= 1.0% LEL`), PEM stack thermistor (`> 72 °C`), and dual-channel E-stop mushroom switch to cut both the **12V/24V NC H2 solenoid valve** and **48V 100A main contactor**.

---

## 5. Welded Rebar Space-Frame + H2-Electric + 4-DOF Arm USD BOM

| SKU | Subsystem | Component | Battery-Only (`$3,200`) | H2-Hybrid (`$8,780`) | Unit USD |
|---|---|---|---|---|---|
| `RBR-A706-60FT` | `FRAME_REBAR` | #4 (12 mm) ASTM A706 Weldable Steel Rebar (~60 ft / 18.3 m) | Included | Included | $95 |
| `STL-635-GUSSET` | `FRAME_REBAR` | 1/4" (6.35 mm) Mild Steel Laser/Plasma-Cut Arm Gussets & Plates | Included | Included | $165 |
| `ARM-SLEW-150` | `MANIPULATOR_4DOF` | 150 mm Slewing Ring + Pillow Blocks + Worm-Gear Slew w/ Encoder | Included | Included | $310 |
| `ARM-ACT-ISO9409` | `MANIPULATOR_4DOF` | 24V/48V Feedback Linear Actuators (2× 1500N–3000N) + Grade 8 Pins + ISO 9409-1 Plate | Included | Included | $440 |
| `DRV-BLDC-VESC4X` | `DRIVETRAIN_VESC` | 4× 48V 1000W BLDC Motors + 4× VESC ESCs + CAN/H-Bridge Arm Drivers | Included | Included | $1,180 |
| `CMP-ROS2-EDGE` | `COMPUTE_ROS2` | Raspberry Pi 5 (8GB) / Jetson Orin Nano ROS 2 + LiDAR/IMU/Depth | Included | Included | $420 |
| `SAF-STM32-LOOP` | `SAFETY_LOOP` | STM32/ESP32 Hardware Safety Loop + H2/Temp Sensors + Dual-Ch E-Stop + 48V 100A Contactor | Included | Included | $170 |
| `PWR-48V25AH-LFP` | `BATTERY_BUFFER` | 48V 25Ah LiFePO₄ Buffer Pack + Smart BMS | Included | Included | $420 |
| `H2-PEM-1500W` | `H2_PEM_DROPIN` | 1.5 kW Nominal Air-Cooled PEM Fuel Cell Stack + Controller | — | Included | $3,650 |
| `H2-TANK-300BAR` | `H2_PEM_DROPIN` | 6.8L–9L 300-bar Type III/IV Carbon-Composite H2 Cylinder | — | Included | $1,280 |
| `H2-REG-NCSOL` | `H2_PEM_DROPIN` | Dual-Stage ~0.5 bar Regulator + 12V/24V NC Solenoid + SS Lines | — | Included | $410 |
| `H2-DCDC-48V` | `H2_PEM_DROPIN` | Bidirectional 48V Buck/Boost + 12V/5V DC-DC Converters | — | Included | $240 |

---

## 6. Complete 8-Bay Certification Specification (Gates, Traps & Pass/Fail Rules)

Master Credential & Robot Build Passport issuance requires **all 8/8 bays passing (`>= 85%` AND `0` critical safety faults)**.

### Bay 1 — `ZONING_SAFETY` (Makerspace Hot-Work & Spatial Zoning)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`, `facilityReadyForCertification === true`
- **Traps**: `NFPA_51B_HOTWORK_VIOLATION` (< 11.0 m Wood-to-Weld without 2-hr wall), `COMBUSTIBLE_DUST_EXPLOSION` (shared dust/spark ducts), `THREE_PHASE_OVERLOAD` (diversified kVA > 400V supply), `NO_FIRE_SUPPRESSION`
- **Points (100)**: Hot-work separation/firewall (25), isolated dust vs spark extraction (25), 400V 3-phase headroom (20), fire stations & ANSI eyewash (15), main 400V LOTO (15).

### Bay 2 — `WOOD_CNC` (2.5D Wood CNC Router)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`, Proctored Exam complete
- **Traps**: Loose fabric gloves near 16,000 RPM spindle, unapproved 3 mm/V-bit for 18.3 mm cut-through, vacuum pressure drop (`> -0.75 bar`), seeded CAM defects (inside vs outside cut side, missing 12.5 mm dog-bones, reference/boundary layer cuts, outside profile cut before inside).
- **Points (100)**: M1 Setup (25) + M2 7-Layer CAM Audit (25) + M3 Live Cut, Fault Drills & `18.25 ± 0.25 mm` Bowtie Caliper QA (30) + M4 Exam Gate (20).

### Bay 3 — `WELDING` (MIG/TIG Structural Welding)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`
- **Traps**: Shielding gas starvation (`< 12 L/min` porosity), voltage burn-through (`> 23.0 V`), planted `4.6 mm` undersized fillet vs `6.0 ± 0.5 mm` spec (`FAIL`).
- **Points (100)**: PPE helmet/jacket/gloves (20), curtain & dust clear (15), ground clamp & `14–18 L/min` Ar/CO₂ (15), weld complete (15), gas-loss & burn-through drills (24), fillet QA rejection (11).

### Bay 4 — `LASER` (Fiber & CO₂ Laser Cutting)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`
- **Traps**: `PVC_VINYL_TRAP` (lethal HCl gas), optical flare-up (`LASER_FLARE_UP`), kerf QA `0.19 mm` vs `0.18 ± 0.05 mm` (`PASS`).
- **Points (100)**: OD goggles & closed lid (20), PVC hazard rejected (20), fume extractor + assist gas + focus (20), cut complete (15), flare-up drill (15), kerf QA (10).

### Bay 5 — `MACHINING` (CNC Mill & Engine Lathe)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`
- **Traps**: Chuck key left seated in 3-jaw chuck, loose fabric gloves near rotating spindle, dry cut / `Vc > 140 m/min` tool overload, planted `20.09 mm` bore vs `20.00 ± 0.05 mm` H7 spec (`FAIL`).
- **Points (100)**: Glasses/no-gloves/guard (20), chuck key removed & clamped (20), flood coolant ON & edge-finder zeroed (15), cycle complete (15), overload drill (15), micrometer QA rejection (15).

### Bay 6 — `ROBOT_ASSEMBLY` (ESD Modular Robot Assembly & 48V Wiring)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`
- **Traps**: Conductive watch/metal jewelry near 48V LiFePO₄ bus, planted `14 N·m` under-torqued wheel hub vs `28 ± 2 N·m` spec, bypassing `50 Ω` pre-charge resistor, open `120 Ω` CAN-FD bus (requires `60.0 Ω`), planted `0.4 MΩ` pinched harness vs `>= 10.0 MΩ` spec (`FAIL`).
- **Points (100)**: ESD & jewelry removal (15), chassis jig & CNC deck (12), 4140 axles & `26–30 N·m` hub torque (15), laser gussets/ISO plate & payload lock (13), 50 Ω pre-charge & polarity (15), 60 Ω CAN-FD & dual-ch E-stop (10), 5A bench smoke test (10), 0.4 MΩ QA rejection (10).

### Bay 7 — `ROBOT_TESTING` (ISO 3691-4 / ISO/TS 15066 Test Cell)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`
- **Traps**: `0.6 m` LiDAR protective stop intrusion (`~28%`), `34.8 A / 162 N` over-current & force jam (`~58%`, `> 140 N` limit), `380 ms` CAN-FD watchdog dropout (`~82%`, `> 250 ms` limit), stopping distance QA `0.41 m <= 0.50 m` (`PASS`).
- **Points (100)**: Gate/curtain/wireless E-stop/dead-man switch (20), IMU/encoders/LiDAR cones/BMS `< 30 mV` delta (20), commissioning run complete (15), all 3 fault drills (35), stopping distance QA (10).

### Bay 8 — `REBAR_H2_ARM` (ASTM A706 Rebar, 4-DOF Arm & H2 Hybrid Safety)
- **Passing Gate**: `score >= 85`, `criticalFaults === 0`, `rebarGradeSelected === 'ASTM_A706_WELDABLE'`, `fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'`
- **Traps**:
  1. `ASTM_A615_TRAP`: Must reject A615 and select low-alloy weldable **ASTM A706** (`+15 pts`).
  2. `SOLID_ROOF_TRAP`: Must reject solid enclosed roof and enforce **Open-Top Ventilated** PEM bay (`+15 pts`).
  3. STM32/ESP32 OS-Bypass Drills: Must inject & verify **H2 leak cutoff**, **stack over-temp cutoff**, and **dual-channel E-stop** cutting both the **12V/24V NC H2 solenoid** and **48V 100A contactor** (`+20 pts`).
- **Points (100)**: A706 selection (15) + Open-Top bay (15) + Truss/4-DOF Arm/VESC/ROS 2 fabrication (25) + Highest-pt H2 sensor & regulator/NC solenoid (15) + STM32/ESP32 cutoff drills (20) + Final QA PASS (10).

---

## 7. G-Code Sequencing & Shop-Floor Export Standards

- **Wood CNC Router (`generateWoodCncGcode`)**: Metric (`G21`), absolute (`G90`), XY plane (`G17`), spindle CW (`M3 S16000`), strict 5-stage layer sequence (`1_LABELS` -> `2_SCREWMARKS` -> `5_HALF_MILL_9MM` -> `3_INSIDE` -> `4_OUTSIDE_LAST`) cutting `18.3 mm` (`18.0 mm` ply + `0.3 mm` spoilboard penetration), reference/sheet-boundary layers strictly suppressed, closing with `M5`, `G28`, `M30`.
- **Fiber / CO₂ Laser & Plasma (`generateLaserGcode`)**: Metric (`G21`, `G90`, `G17`), `M3`/`M5` pierce/cut cycles for internal fastener/clevis holes followed by outer perimeters across `4 mm` steel, `1/4" (6.35 mm)` steel arm gussets, and `6 mm` cast acrylic.
- **Labeled Cut Sheets (`generateLabeledCutSheetSvg`)**: High-contrast blueprint SVGs with part UIDs, metric dimensions, and scale bars for 2D wood, 2D metal/acrylic, and 1D `6 m` / `3 m` linear bar stock.
- **Shop-Floor Packets (`generateShopFloorPacketMarkdown`, `generateShopFloorPacketJson`)**: Self-contained fabrication & certification work orders synced to the active WikiHouse design, active Robot design, `powertrainMode` (`BATTERY_ONLY` vs `H2_HYBRID`), Stock Loading checklist, cut lists, and 8-bay certification status.


---

## 6. Per-Project Circuit Task % & Certification State-Change Machine (Desktop Web + VR/XR)

Every active WikiHouse build (`WH-XXXS` through `WH-L`) and Modular Robot build (`RBT-01` through `RBT-05`, including Battery-Only `$3,200` and H2-Hybrid `$8,780`) computes both a live **Circuit Task & Completion % Diagram** (`src/domain/workflow/projectCircuit.ts`) and a **Certification State-Change Machine (FSM)** (`src/domain/workflow/certificationStateMachine.ts`), synchronized in real time across Desktop Web and WebXR VR/AR headsets.

### 6.1 Finite State Machine States & Guard Transitions

| State Code | State ID | Entry / Guard Condition | Failure / Lockout Path |
| :--- | :--- | :--- | :--- |
| `S0` | `S0_DESIGN_LOCKED` | Active WikiHouse or Robot design selected (`0` structural span errors) | Structural span error triggers `S3_SAFETY_LOCKOUT` |
| `S1` | `S1_STOCK_STAGED` | Required raw stock lots staged (`woodSheetsLoaded`, `metalStockLoaded`, `robotHardwareStaged`) | Incomplete staging blocks progression to `S2` |
| `S2` | `S2_SHOP_FABRICATION` | Cutting, Welding, Laser & Machining bays for the active material path (`>= 85%`, `0` critical faults) | Any safety trap (loose gloves, PVC vinyl, chuck key, gas starvation) trips `S3_SAFETY_LOCKOUT` |
| `FAULT` | `S3_SAFETY_LOCKOUT` | Active critical fault or planted safety trap (ASTM A615 brittle rebar, solid H2 roof enclosure, H2 leak, stack over-temp, dual-channel E-stop) | Remediate trap & reset returns cleanly to `S2_SHOP_FABRICATION` |
| `S4` | `S4_ASSEMBLY_TEST_QA` | WikiHouse Caliper QA & Shop Packets; Robot Bay 6 ESD Bench, Bay 7 ISO 3691-4 Test Cell, and Bay 8 ASTM A706/H2 Loop | Any ESD jewelry/pinched harness/H2/E-stop fault trips `S3_SAFETY_LOCKOUT` |
| `S5` | `S5_READY_TO_SIGN` | All required gates `100%` (`>= 85%` bay score + `0` critical safety faults) | Ready to sign SHA-256 credentials |
| `CERT` | `S6_CREDENTIAL_VERIFIED` | Verifiable SHA-256 Operator Certificate, Master Credential, or Robot Build Passport signed & verified | Terminal certified state (exportable JSON/SVG proof) |

### 6.2 Desktop Web & VR/XR Headset Functional Controls

- **Desktop Web (`ProjectCircuitDiagram.tsx`):** Accessible from any tab via the top ribbon (`WH %`, `RBT %`, `Circuit`, `State FSM`), embedded in Tab `07 Credentials`, and deep-linkable via `?circuit=WIKIHOUSE|ROBOT|COMBINED&view=CIRCUIT|STATE_MACHINE`. Includes an inline 5-House / 5-Robot / Powertrain switcher, clickable SVG nodes that jump straight to their target tab/bay, red lockout banners, and local `.svg` exports.
- **VR / XR Headsets (`ProjectCircuitBoard3D.tsx` & `circuitBoardHitTest.ts`):** Pure Three.js `1280x720` `CanvasTexture` (zero `<Html>` portals) mounted across all 4 3D scenes and floated at eye height (`1.48 m`) in the operator's front-left peripheral arc during active WebXR sessions (`useXR`). Supports **full UV raycast hover & trigger on all 7 Circuit nodes and 7 FSM state boxes** (switching WebXR bays, staging stock lots, and signing SHA-256 credentials directly inside VR without exiting the headset) plus 5 tactile 3D keypad buttons (`WH %`, `RBT %`, `ALL %`, `VIEW: % / FSM`, `NEXT >`).
