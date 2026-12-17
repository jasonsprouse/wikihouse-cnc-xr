import type { PowertrainMode } from '../robotics/types';

export type OperationalDiagramId =
  | 'WIKIHOUSE_CASSETTE'
  | 'CHASSIS_REBAR_TRUSS'
  | 'DRIVE_BASE_VESC'
  | 'MANIPULATOR_4DOF_ARM'
  | 'H2_PEM_POWERTRAIN'
  | 'COMPUTE_ROS2_CONTROL'
  | 'SAFETY_LOOP_STM32';

export interface DiagramCallout {
  id: string;
  label: string;
  spec: string;
  xPct: number;
  yPct: number;
}

export interface OperationalDiagramSpec {
  id: OperationalDiagramId;
  title: string;
  subsystem: string;
  summary: string;
  keySpecs: string[];
  safetyGates: string[];
  callouts: DiagramCallout[];
  svgMarkup: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapSvg(title: string, subtitle: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 500" width="920" height="500">
  <defs>
    <pattern id="bpGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" stroke-width="0.7"/>
    </pattern>
    <marker id="arrowCyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
    <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/>
    </marker>
    <marker id="arrowRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444"/>
    </marker>
    <marker id="arrowGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981"/>
    </marker>
  </defs>
  <rect width="920" height="500" rx="14" fill="#020617"/>
  <rect x="12" y="12" width="896" height="476" rx="10" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <rect x="16" y="54" width="888" height="430" fill="url(#bpGrid)" opacity="0.65"/>
  <rect x="12" y="12" width="896" height="42" rx="10" fill="#0f172a"/>
  <text x="28" y="38" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="16" font-weight="800">${escapeXml(title)}</text>
  <text x="892" y="38" text-anchor="end" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">${escapeXml(subtitle)}</text>
  ${body}
</svg>`;
}

const WIKIHOUSE_CASSETTE_SVG = wrapSvg(
  '01 · WikiHouse Skylark 200 / 250 Cassette & Bowtie System',
  '2440×1220×18 MM PLYWOOD · 600 MM GRID · ±0.25 MM',
  `
  <!-- Cassette Cross-Section -->
  <rect x="75" y="125" width="330" height="230" rx="4" fill="#451a03" fill-opacity="0.45" stroke="#d97706" stroke-width="2.5"/>
  <rect x="93" y="143" width="294" height="194" fill="#0f172a" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="6 4"/>
  <!-- 200 / 250 mm Ribs -->
  <rect x="75" y="125" width="18" height="230" fill="#d97706" fill-opacity="0.7" stroke="#fbbf24"/>
  <rect x="387" y="125" width="18" height="230" fill="#d97706" fill-opacity="0.7" stroke="#fbbf24"/>
  <rect x="231" y="143" width="18" height="194" fill="#b45309" fill-opacity="0.7" stroke="#fbbf24"/>
  <!-- Ø130 mm MVHR Duct Port -->
  <circle cx="162" cy="240" r="42" fill="#020617" stroke="#06b6d4" stroke-width="2.5"/>
  <circle cx="162" cy="240" r="34" fill="none" stroke="#06b6d4" stroke-width="1" stroke-dasharray="4 3"/>
  <text x="162" y="236" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="11" font-weight="700">Ø130 mm</text>
  <text x="162" y="251" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">MVHR DUCT</text>

  <!-- Bowtie Key Detail -->
  <path d="M 520 135 L 590 135 L 570 165 L 590 195 L 520 195 L 540 165 Z" fill="#f59e0b" fill-opacity="0.3" stroke="#fbbf24" stroke-width="2.5"/>
  <text x="555" y="170" text-anchor="middle" fill="#fef3c7" font-family="monospace" font-size="11" font-weight="800">BOWTIE</text>
  <rect x="505" y="220" width="190" height="44" rx="6" fill="#0f172a" stroke="#06b6d4" stroke-width="1.8"/>
  <text x="600" y="240" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="12" font-weight="700">Slot: 18.25 ±0.25 mm</text>
  <text x="600" y="256" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">12.5 mm Dog-Bone Reliefs</text>

  <!-- Sole-Plate & 4 mm Steel Hold-Down -->
  <rect x="75" y="372" width="330" height="24" fill="#78350f" stroke="#f59e0b" stroke-width="2"/>
  <text x="240" y="388" text-anchor="middle" fill="#fef3c7" font-family="monospace" font-size="11" font-weight="700">PRESSURE-TREATED SOLE PLATE &amp; 4 MM S275 HOLD-DOWN</text>
  <path d="M 55 340 L 95 340 L 95 396 L 70 396 L 70 365 L 55 365 Z" fill="#475569" stroke="#38bdf8" stroke-width="2"/>

  <!-- 7-Layer DXF Sequence Box -->
  <rect x="490" y="285" width="380" height="165" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="508" y="308" fill="#f59e0b" font-family="monospace" font-size="11" font-weight="700">7-LAYER CNC CAM SEQUENCE (18.3 MM CUT-THROUGH)</text>
  <text x="508" y="328" fill="#eab308" font-family="monospace" font-size="11">1 · 1_ANYTOOL_1MMDEEP_LABELS (V-Bit / Tip)</text>
  <text x="508" y="346" fill="#f97316" font-family="monospace" font-size="11">2 · 2_ANYTOOL_1MMDEEP_SCREWMARKS (1 mm)</text>
  <text x="508" y="364" fill="#22c55e" font-family="monospace" font-size="11">3 · 5_ANYTOOL_HALF_MILL_9MM_INSIDE (9 mm)</text>
  <text x="508" y="382" fill="#06b6d4" font-family="monospace" font-size="11">4 · 3_ANYTOOL_CUTTHROUGH_INSIDE (18.3 mm)</text>
  <text x="508" y="400" fill="#3b82f6" font-family="monospace" font-size="11">5 · 4_ANYTOOL_CUTTHROUGH_OUTSIDE (LAST!)</text>
  <text x="508" y="422" fill="#ef4444" font-family="monospace" font-size="10">SUPPRESS: DONOTCUT &amp; 0_SHEET_SPRUCEPLY_2440X1220X18</text>

  <!-- Dimension lines -->
  <line x1="75" y1="100" x2="405" y2="100" stroke="#38bdf8" stroke-width="1.5" marker-start="url(#arrowCyan)" marker-end="url(#arrowCyan)"/>
  <text x="240" y="92" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="12" font-weight="700">600 mm STANDARD GRID MODULE</text>
  <line x1="435" y1="125" x2="435" y2="355" stroke="#f59e0b" stroke-width="1.5" marker-start="url(#arrowAmber)" marker-end="url(#arrowAmber)"/>
  <text x="445" y="244" fill="#fbbf24" font-family="monospace" font-size="11" font-weight="700">200 / 250 mm</text>
  <text x="445" y="260" fill="#94a3b8" font-family="monospace" font-size="10">CASSETTE DEPTH</text>

  <!-- Callout Markers -->
  <circle cx="93" cy="143" r="12" fill="#f59e0b"/><text x="93" y="147" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="162" cy="198" r="12" fill="#06b6d4"/><text x="162" y="202" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="555" cy="135" r="12" fill="#eab308"/><text x="555" y="139" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="70" cy="365" r="12" fill="#38bdf8"/><text x="70" y="369" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
);

const CHASSIS_REBAR_TRUSS_SVG = wrapSvg(
  '02 · Structural Chassis & #4 ASTM A706 Rebar Space-Frame',
  '980×560 MM · ~60 FT (18.3 M) #4 REBAR · 1/4" GUSSETS',
  `
  <!-- Side Space-Frame Warren Truss -->
  <line x1="110" y1="190" x2="660" y2="190" stroke="#94a3b8" stroke-width="5"/>
  <line x1="130" y1="305" x2="640" y2="305" stroke="#94a3b8" stroke-width="5"/>
  <!-- Vertical & Warren Diagonals -->
  <line x1="110" y1="190" x2="130" y2="305" stroke="#64748b" stroke-width="4"/>
  <line x1="130" y1="305" x2="225" y2="190" stroke="#64748b" stroke-width="3.5"/>
  <line x1="225" y1="190" x2="310" y2="305" stroke="#64748b" stroke-width="3.5"/>
  <line x1="310" y1="305" x2="400" y2="190" stroke="#64748b" stroke-width="3.5"/>
  <line x1="400" y1="190" x2="485" y2="305" stroke="#64748b" stroke-width="3.5"/>
  <line x1="485" y1="305" x2="575" y2="190" stroke="#64748b" stroke-width="3.5"/>
  <line x1="575" y1="190" x2="640" y2="305" stroke="#64748b" stroke-width="3.5"/>
  <line x1="660" y1="190" x2="640" y2="305" stroke="#64748b" stroke-width="4"/>

  <!-- 1/4" (6.35 mm) Mild Steel Gusset Node Plates -->
  <polygon points="100,180 140,180 125,215 100,205" fill="#f97316" fill-opacity="0.7" stroke="#fdba74" stroke-width="2"/>
  <polygon points="205,180 245,180 235,215 215,215" fill="#f97316" fill-opacity="0.7" stroke="#fdba74" stroke-width="2"/>
  <polygon points="555,180 595,180 585,215 565,215" fill="#f97316" fill-opacity="0.7" stroke="#fdba74" stroke-width="2"/>
  <polygon points="640,180 672,180 668,215 645,215" fill="#f97316" fill-opacity="0.7" stroke="#fdba74" stroke-width="2"/>

  <!-- Open-Top Dorsal Fuel-Cell Bay (NO SOLID ROOF!) -->
  <rect x="275" y="108" width="235" height="78" rx="6" fill="#0ea5e9" fill-opacity="0.14" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 4"/>
  <line x1="275" y1="108" x2="275" y2="190" stroke="#94a3b8" stroke-width="4"/>
  <line x1="510" y1="108" x2="510" y2="190" stroke="#94a3b8" stroke-width="4"/>
  <text x="392" y="142" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="11" font-weight="800">OPEN-TOP DORSAL H2 BAY</text>
  <text x="392" y="159" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="10">NATURAL BUOYANCY VENTING (NO ROOF)</text>
  <line x1="352" y1="104" x2="352" y2="76" stroke="#10b981" stroke-width="2" marker-end="url(#arrowGreen)"/>
  <line x1="392" y1="104" x2="392" y2="72" stroke="#10b981" stroke-width="2" marker-end="url(#arrowGreen)"/>
  <line x1="432" y1="104" x2="432" y2="76" stroke="#10b981" stroke-width="2" marker-end="url(#arrowGreen)"/>

  <!-- Front Slewing-Ring Turret Mount -->
  <rect x="120" y="155" width="95" height="32" rx="4" fill="#334155" stroke="#38bdf8" stroke-width="2"/>
  <text x="167" y="175" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10" font-weight="700">150MM SLEW BASE</text>

  <!-- Wheel-Legged Truss Struts -->
  <line x1="160" y1="305" x2="120" y2="390" stroke="#94a3b8" stroke-width="4"/>
  <line x1="120" y1="390" x2="165" y2="435" stroke="#cbd5e1" stroke-width="4"/>
  <circle cx="165" cy="435" r="28" fill="#0f172a" stroke="#f59e0b" stroke-width="4"/>
  <line x1="590" y1="305" x2="630" y2="390" stroke="#94a3b8" stroke-width="4"/>
  <line x1="630" y1="390" x2="585" y2="435" stroke="#cbd5e1" stroke-width="4"/>
  <circle cx="585" cy="435" r="28" fill="#0f172a" stroke="#f59e0b" stroke-width="4"/>

  <!-- Rebar Grade Comparison Card -->
  <rect x="695" y="95" width="190" height="215" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="710" y="120" fill="#10b981" font-family="monospace" font-size="11" font-weight="800">PASS: ASTM A706</text>
  <text x="710" y="138" fill="#cbd5e1" font-family="monospace" font-size="10">• Low-alloy weldable</text>
  <text x="710" y="153" fill="#cbd5e1" font-family="monospace" font-size="10">• Ceq ≤ 0.55% (AWS D1.4)</text>
  <text x="710" y="168" fill="#cbd5e1" font-family="monospace" font-size="10">• 0.994 kg/m (#4, 12mm)</text>
  <text x="710" y="183" fill="#cbd5e1" font-family="monospace" font-size="10">• ~60 ft (18.3 m) truss</text>
  <line x1="710" y1="198" x2="870" y2="198" stroke="#334155"/>
  <text x="710" y="218" fill="#ef4444" font-family="monospace" font-size="11" font-weight="800">REJECT: ASTM A615</text>
  <text x="710" y="236" fill="#fca5a5" font-family="monospace" font-size="10">• Uncontrolled carbon</text>
  <text x="710" y="251" fill="#fca5a5" font-family="monospace" font-size="10">• Brittle HAZ cracking</text>
  <text x="710" y="266" fill="#fca5a5" font-family="monospace" font-size="10">  under 4-DOF arm load</text>

  <!-- Dimensions -->
  <line x1="110" y1="340" x2="660" y2="340" stroke="#38bdf8" stroke-width="1.5" marker-start="url(#arrowCyan)" marker-end="url(#arrowCyan)"/>
  <text x="385" y="360" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="12" font-weight="700">CHASSIS LENGTH: 980 mm × WIDTH: 560 mm</text>

  <!-- Callouts -->
  <circle cx="355" cy="190" r="12" fill="#94a3b8"/><text x="355" y="194" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="122" cy="198" r="12" fill="#f97316"/><text x="122" y="202" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="480" cy="130" r="12" fill="#10b981"/><text x="480" y="134" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="165" cy="435" r="12" fill="#f59e0b"/><text x="165" y="439" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
);

const DRIVE_BASE_VESC_SVG = wrapSvg(
  '03 · Drive Base, Wheel-Leg Suspension & 4× 1000W BLDC + VESC',
  '48V BUS · 4× 1000W BLDC · 4× VESC CAN-FD · Ø20 H7 HUBS',
  `
  <!-- Left & Right Skid-Steer / Wheel-Legged Rails -->
  <rect x="85" y="120" width="330" height="270" rx="10" fill="#0f172a" stroke="#475569" stroke-width="2"/>
  <text x="250" y="146" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11" font-weight="700">4-CORNER BLDC DRIVE &amp; VESC TOP VIEW</text>

  <!-- 4 Wheel Motors -->
  <rect x="48" y="160" width="44" height="72" rx="6" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
  <rect x="48" y="286" width="44" height="72" rx="6" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
  <rect x="408" y="160" width="44" height="72" rx="6" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
  <rect x="408" y="286" width="44" height="72" rx="6" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
  <text x="70" y="200" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10" font-weight="800">FL 1kW</text>
  <text x="70" y="326" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10" font-weight="800">RL 1kW</text>
  <text x="430" y="200" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10" font-weight="800">FR 1kW</text>
  <text x="430" y="326" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10" font-weight="800">RR 1kW</text>

  <!-- 4140 Keyed Axles & Ø20 H7 Bearing Hubs -->
  <line x1="92" y1="196" x2="145" y2="196" stroke="#38bdf8" stroke-width="5"/>
  <line x1="92" y1="322" x2="145" y2="322" stroke="#38bdf8" stroke-width="5"/>
  <line x1="355" y1="196" x2="408" y2="196" stroke="#38bdf8" stroke-width="5"/>
  <line x1="355" y1="322" x2="408" y2="322" stroke="#38bdf8" stroke-width="5"/>

  <!-- 4x VESC ESCs inside Chassis -->
  <rect x="145" y="170" width="82" height="50" rx="6" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
  <rect x="145" y="296" width="82" height="50" rx="6" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
  <rect x="273" y="170" width="82" height="50" rx="6" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
  <rect x="273" y="296" width="82" height="50" rx="6" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
  <text x="186" y="199" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10" font-weight="700">VESC #1</text>
  <text x="186" y="325" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10" font-weight="700">VESC #3</text>
  <text x="314" y="199" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10" font-weight="700">VESC #2</text>
  <text x="314" y="325" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10" font-weight="700">VESC #4</text>

  <!-- Central 48V Bus & CAN-FD Backbone -->
  <line x1="250" y1="158" x2="250" y2="372" stroke="#f59e0b" stroke-width="3"/>
  <line x1="238" y1="196" x2="262" y2="196" stroke="#38bdf8" stroke-width="2"/>
  <line x1="238" y1="322" x2="262" y2="322" stroke="#38bdf8" stroke-width="2"/>
  <rect x="208" y="236" width="84" height="40" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
  <text x="250" y="254" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10" font-weight="800">48V + CAN-FD</text>
  <text x="250" y="268" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="9">60 Ω TERMINATED</text>

  <!-- Right Spec Breakdown -->
  <rect x="495" y="105" width="385" height="335" rx="10" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="515" y="135" fill="#f59e0b" font-family="monospace" font-size="12" font-weight="800">DRIVETRAIN &amp; SUSPENSION ARCHITECTURE</text>
  <text x="515" y="165" fill="#e2e8f0" font-family="monospace" font-size="11">• Motors: 4× 48V 1000W BLDC Hub / Geared</text>
  <text x="515" y="187" fill="#e2e8f0" font-family="monospace" font-size="11">• Controllers: 4× VESC FOC ESCs w/ Regen</text>
  <text x="515" y="209" fill="#e2e8f0" font-family="monospace" font-size="11">• Axles: 4140 Alloy Steel Ø20 h6 Keyed</text>
  <text x="515" y="231" fill="#e2e8f0" font-family="monospace" font-size="11">• Bearing Housings: 6061-T6 Ø20 H7 Bore</text>
  <text x="515" y="253" fill="#e2e8f0" font-family="monospace" font-size="11">• Hub Bolt Torque Spec: 28 ±2 N·m</text>
  <text x="515" y="275" fill="#e2e8f0" font-family="monospace" font-size="11">• Kinematics: Skid-Steer / Wheel-Legged</text>
  <line x1="515" y1="295" x2="860" y2="295" stroke="#334155"/>
  <text x="515" y="320" fill="#10b981" font-family="monospace" font-size="11" font-weight="700">ISO 3691-4 / IEC 60204-1 COMPLIANCE</text>
  <text x="515" y="342" fill="#cbd5e1" font-family="monospace" font-size="11">• Max Collaborative Speed: ≤ 1.2 m/s</text>
  <text x="515" y="364" fill="#cbd5e1" font-family="monospace" font-size="11">• Protective Stop Distance: ≤ 0.50 m</text>
  <text x="515" y="386" fill="#cbd5e1" font-family="monospace" font-size="11">• Watchdog Brake Lock: &lt; 250 ms timeout</text>
  <text x="515" y="408" fill="#cbd5e1" font-family="monospace" font-size="11">• Pre-Charge: 50 Ω Resistor + 100A Contactor</text>

  <!-- Callouts -->
  <circle cx="70" cy="160" r="12" fill="#f59e0b"/><text x="70" y="164" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="186" cy="170" r="12" fill="#10b981"/><text x="186" y="174" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="118" cy="196" r="12" fill="#38bdf8"/><text x="118" y="200" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="250" cy="236" r="12" fill="#eab308"/><text x="250" y="240" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
);

const MANIPULATOR_4DOF_ARM_SVG = wrapSvg(
  '04 · 4-DOF Rebar-Truss Manipulator, Slewing Turret & ISO 9409-1 Wrist',
  '150 MM SLEWING RING · 2× 1500N–3000N ACTUATORS · GRADE 8 PINS',
  `
  <!-- Base Slewing Ring Turret (DOF 1) -->
  <rect x="130" y="370" width="160" height="28" rx="4" fill="#334155" stroke="#38bdf8" stroke-width="2.5"/>
  <rect x="150" y="344" width="120" height="26" rx="4" fill="#475569" stroke="#f59e0b" stroke-width="2"/>
  <text x="210" y="361" text-anchor="middle" fill="#fef3c7" font-family="monospace" font-size="10" font-weight="800">150MM SLEWING RING</text>
  <rect x="85" y="350" width="58" height="38" rx="4" fill="#1e293b" stroke="#10b981" stroke-width="2"/>
  <text x="114" y="367" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="9" font-weight="700">WORM</text>
  <text x="114" y="379" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="9">ENC</text>

  <!-- Triangular Rebar Boom (DOF 2) -->
  <line x1="185" y1="344" x2="270" y2="145" stroke="#94a3b8" stroke-width="5"/>
  <line x1="235" y1="344" x2="300" y2="165" stroke="#94a3b8" stroke-width="5"/>
  <line x1="185" y1="344" x2="300" y2="165" stroke="#64748b" stroke-width="3"/>
  <line x1="235" y1="344" x2="270" y2="145" stroke="#64748b" stroke-width="3"/>
  <!-- 1/4" Steel Shoulder & Elbow Gussets -->
  <polygon points="175,320 245,320 240,348 180,348" fill="#f97316" fill-opacity="0.7" stroke="#fdba74" stroke-width="2"/>
  <polygon points="255,135 315,135 310,175 260,175" fill="#f97316" fill-opacity="0.7" stroke="#fdba74" stroke-width="2"/>

  <!-- Boom Linear Actuator (1500N-3000N) -->
  <line x1="245" y1="330" x2="292" y2="225" stroke="#38bdf8" stroke-width="8"/>
  <line x1="292" y1="225" x2="306" y2="195" stroke="#e2e8f0" stroke-width="4"/>
  <text x="320" y="265" fill="#38bdf8" font-family="monospace" font-size="10" font-weight="700">ACTUATOR #1 (3000N)</text>

  <!-- Rebar Forearm Truss (DOF 3) -->
  <line x1="285" y1="150" x2="520" y2="175" stroke="#94a3b8" stroke-width="5"/>
  <line x1="285" y1="175" x2="515" y2="200" stroke="#94a3b8" stroke-width="4.5"/>
  <line x1="340" y1="156" x2="400" y2="188" stroke="#64748b" stroke-width="3"/>
  <line x1="400" y1="188" x2="465" y2="168" stroke="#64748b" stroke-width="3"/>
  <!-- Forearm Linear Actuator -->
  <line x1="265" y1="138" x2="385" y2="152" stroke="#10b981" stroke-width="7"/>
  <line x1="385" y1="152" x2="435" y2="160" stroke="#e2e8f0" stroke-width="3.5"/>
  <text x="355" y="122" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10" font-weight="700">ACTUATOR #2 (1500N–2500N)</text>

  <!-- ISO 9409-1 Wrist & Parallel Claw (DOF 4) -->
  <rect x="515" y="165" width="32" height="46" rx="4" fill="#475569" stroke="#38bdf8" stroke-width="2.5"/>
  <path d="M 547 172 L 605 156 L 628 174 L 598 182 L 547 182 Z" fill="#cbd5e1" stroke="#f59e0b" stroke-width="2"/>
  <path d="M 547 204 L 605 220 L 628 202 L 598 194 L 547 194 Z" fill="#cbd5e1" stroke="#f59e0b" stroke-width="2"/>
  <text x="565" y="246" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="10" font-weight="700">ISO 9409-1 PLATE</text>
  <text x="565" y="261" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10">+ PARALLEL CLAW</text>

  <!-- Right Kinematics & Hardware Box -->
  <rect x="650" y="95" width="235" height="350" rx="10" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="668" y="124" fill="#f59e0b" font-family="monospace" font-size="12" font-weight="800">4-DOF MANIPULATOR SPECS</text>
  <text x="668" y="154" fill="#e2e8f0" font-family="monospace" font-size="11">DOF 1 · Base Slew (±170°)</text>
  <text x="668" y="172" fill="#94a3b8" font-family="monospace" font-size="10">150mm slewing ring + pillow</text>
  <text x="668" y="187" fill="#94a3b8" font-family="monospace" font-size="10">blocks + worm gear w/ encoder</text>
  <text x="668" y="216" fill="#e2e8f0" font-family="monospace" font-size="11">DOF 2 · Shoulder Boom</text>
  <text x="668" y="234" fill="#94a3b8" font-family="monospace" font-size="10">24V/48V 3000N feedback actuator</text>
  <text x="668" y="263" fill="#e2e8f0" font-family="monospace" font-size="11">DOF 3 · Forearm Reach</text>
  <text x="668" y="281" fill="#94a3b8" font-family="monospace" font-size="10">24V/48V 1500N–2500N actuator</text>
  <text x="668" y="310" fill="#e2e8f0" font-family="monospace" font-size="11">DOF 4 · Wrist &amp; Tool Plate</text>
  <text x="668" y="328" fill="#94a3b8" font-family="monospace" font-size="10">ISO 9409-1 modular quick-swap</text>
  <line x1="668" y1="348" x2="868" y2="348" stroke="#334155"/>
  <text x="668" y="372" fill="#f97316" font-family="monospace" font-size="11" font-weight="700">STRUCTURAL FASTENERS</text>
  <text x="668" y="392" fill="#cbd5e1" font-family="monospace" font-size="10">• 1/4" (6.35mm) steel gussets</text>
  <text x="668" y="408" fill="#cbd5e1" font-family="monospace" font-size="10">• Grade 8 bolts &amp; clevis pins</text>
  <text x="668" y="424" fill="#cbd5e1" font-family="monospace" font-size="10">• #4 ASTM A706 truss links</text>

  <!-- Callouts -->
  <circle cx="210" cy="344" r="12" fill="#f59e0b"/><text x="210" y="348" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="285" cy="155" r="12" fill="#f97316"/><text x="285" y="159" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="270" cy="275" r="12" fill="#38bdf8"/><text x="270" y="279" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="531" cy="165" r="12" fill="#10b981"/><text x="531" y="169" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
);

function buildH2PowertrainSvg(powertrainMode: PowertrainMode): string {
  const isH2 = powertrainMode === 'H2_HYBRID';
  const h2Opacity = isH2 ? '1.0' : '0.32';
  const h2Stroke = isH2 ? '#38bdf8' : '#475569';
  const h2Dash = isH2 ? 'none' : '6 4';
  const modeBanner = isH2
    ? 'ACTIVE MODE: H2-ELECTRIC HYBRID (~$8,780 USD) · 1.5 kW PEM + 300-BAR TANK'
    : 'ACTIVE MODE: BATTERY-ONLY TEST BUILD (~$3,200 USD) · H2 DROP-IN STAGED';
  const modeColor = isH2 ? '#10b981' : '#f59e0b';

  return wrapSvg(
    '05 · Hybrid H2-Electric PEM Powertrain & Fuel Delivery',
    modeBanner,
    `
  <rect x="28" y="68" width="864" height="30" rx="6" fill="#0f172a" stroke="${modeColor}" stroke-width="1.5"/>
  <text x="460" y="88" text-anchor="middle" fill="${modeColor}" font-family="monospace" font-size="12" font-weight="800">${modeBanner}</text>

  <!-- H2 Cylinder & Fuel Delivery Path (highlighted in H2_HYBRID) -->
  <g opacity="${h2Opacity}">
    <rect x="44" y="128" width="175" height="92" rx="22" fill="#0c4a6e" fill-opacity="0.45" stroke="${h2Stroke}" stroke-width="2.5" stroke-dasharray="${h2Dash}"/>
    <text x="131" y="165" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="800">6.8L–9L 300-BAR</text>
    <text x="131" y="184" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="10">TYPE III/IV H2 TANK</text>
    <text x="131" y="201" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">TPRD + Manual Valve</text>

    <line x1="219" y1="174" x2="275" y2="174" stroke="${h2Stroke}" stroke-width="3" marker-end="url(#arrowCyan)"/>

    <rect x="278" y="132" width="165" height="84" rx="8" fill="#0f172a" stroke="${h2Stroke}" stroke-width="2" stroke-dasharray="${h2Dash}"/>
    <text x="360" y="160" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="800">DUAL-STAGE REG</text>
    <text x="360" y="177" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="10">300 bar → ~0.5 bar</text>
    <text x="360" y="196" text-anchor="middle" fill="#ef4444" font-family="monospace" font-size="10" font-weight="700">+ 12V/24V NC SOLENOID</text>

    <line x1="443" y1="174" x2="500" y2="174" stroke="${h2Stroke}" stroke-width="3" marker-end="url(#arrowCyan)"/>

    <!-- Open-Top Dorsal PEM Stack -->
    <rect x="504" y="114" width="210" height="114" rx="8" fill="#064e3b" fill-opacity="0.4" stroke="#10b981" stroke-width="2.5" stroke-dasharray="${h2Dash}"/>
    <text x="609" y="142" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="800">1.5 kW PEM STACK</text>
    <text x="609" y="160" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10">Air-Cooled Open-Cathode</text>
    <text x="609" y="178" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="10">Open-Top Dorsal Bay Vent</text>
    <text x="609" y="197" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">Stack Temp + Highest-Pt H2 Sensor</text>

    <!-- Bidirectional 48V Buck/Boost -->
    <line x1="609" y1="228" x2="609" y2="282" stroke="#10b981" stroke-width="3" marker-end="url(#arrowGreen)"/>
    <rect x="504" y="285" width="210" height="68" rx="8" fill="#0f172a" stroke="#10b981" stroke-width="2" stroke-dasharray="${h2Dash}"/>
    <text x="609" y="313" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="11" font-weight="800">48V BUCK/BOOST + DC-DC</text>
    <text x="609" y="332" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10">PEM Bus ↔ 48V + 24V/12V/5V Rails</text>
  </g>

  <!-- 48V 25Ah LiFePO4 Buffer Pack (ALWAYS ACTIVE in both modes) -->
  <rect x="44" y="282" width="398" height="88" rx="10" fill="#78350f" fill-opacity="0.45" stroke="#f59e0b" stroke-width="3"/>
  <text x="243" y="312" text-anchor="middle" fill="#fef3c7" font-family="monospace" font-size="13" font-weight="800">48V 25Ah LiFePO4 BUFFER PACK + SMART BMS</text>
  <text x="243" y="332" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11">Active in BATTERY-ONLY ($3,200) &amp; H2-HYBRID ($8,780) · ΔV &lt; 30 mV</text>
  <text x="243" y="352" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10">50 Ω Pre-Charge + 48V 100A Main Safety Contactor</text>

  <line x1="442" y1="326" x2="500" y2="326" stroke="#f59e0b" stroke-width="3" marker-end="url(#arrowAmber)"/>

  <!-- Main 48V Power Distribution Bus -->
  <rect x="745" y="130" width="145" height="240" rx="10" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <text x="817" y="158" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11" font-weight="800">48V LOAD BUS</text>
  <text x="817" y="188" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">4× 1000W BLDC</text>
  <text x="817" y="204" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">+ 4× VESC ESCs</text>
  <line x1="762" y1="220" x2="872" y2="220" stroke="#334155"/>
  <text x="817" y="242" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">4-DOF Arm</text>
  <text x="817" y="258" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">24V/48V Actuators</text>
  <line x1="762" y1="274" x2="872" y2="274" stroke="#334155"/>
  <text x="817" y="296" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="10">12V/5V Rails</text>
  <text x="817" y="312" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">ROS 2 + STM32</text>
  <line x1="714" y1="319" x2="742" y2="319" stroke="#10b981" stroke-width="3" marker-end="url(#arrowGreen)"/>

  <!-- Bottom Note -->
  <rect x="44" y="395" width="846" height="66" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="64" y="421" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">MODULAR DROP-IN ARCHITECTURE:</text>
  <text x="64" y="443" fill="#cbd5e1" font-family="monospace" font-size="11">Validate chassis, 4-DOF arm, VESC traction &amp; ROS 2 on Battery-Only ($3,200), then bolt in H2 PEM module (+$5,580 -> $8,780) with zero frame rework.</text>

  <!-- Callouts -->
  <circle cx="131" cy="128" r="12" fill="#38bdf8"/><text x="131" y="132" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="360" cy="132" r="12" fill="#ef4444"/><text x="360" y="136" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="609" cy="114" r="12" fill="#10b981"/><text x="609" y="118" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="243" cy="282" r="12" fill="#f59e0b"/><text x="243" y="286" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
  );
}

const COMPUTE_ROS2_CONTROL_SVG = wrapSvg(
  '06 · Compute, Perception & ROS 2 MoveIt 2 / CAN-FD Control Stack',
  'RPI 5 (8GB) / JETSON ORIN NANO · ROS 2 · CAN-FD 60 Ω',
  `
  <!-- Main Compute Node -->
  <rect x="65" y="110" width="290" height="175" rx="10" fill="#0c4a6e" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2.5"/>
  <text x="210" y="142" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="800">ROS 2 COMPUTE NODE</text>
  <text x="210" y="162" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="11">Raspberry Pi 5 (8GB) / Jetson Orin Nano</text>
  <rect x="85" y="180" width="250" height="86" rx="6" fill="#0f172a" stroke="#334155"/>
  <text x="210" y="202" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="11" font-weight="700">• MoveIt 2 (4-DOF Arm IK/FK)</text>
  <text x="210" y="222" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">• Nav2 SLAM + Costmap Avoidance</text>
  <text x="210" y="242" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11" font-weight="700">• Telemetry &amp; CAN-FD Heartbeat</text>

  <!-- Perception Inputs -->
  <rect x="65" y="325" width="290" height="120" rx="10" fill="#0f172a" stroke="#a855f7" stroke-width="2"/>
  <text x="210" y="352" text-anchor="middle" fill="#d8b4fe" font-family="monospace" font-size="12" font-weight="800">PERCEPTION &amp; SAFETY SENSORS</text>
  <text x="210" y="376" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">• 360° Safety LiDAR (1.8m Warn / 0.6m Stop)</text>
  <text x="210" y="398" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">• RGB-D Stereo Depth Camera (Arm Eye)</text>
  <text x="210" y="420" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">• 9-DOF IMU + Quadrature Wheel/Slew Enc</text>
  <line x1="210" y1="325" x2="210" y2="288" stroke="#a855f7" stroke-width="2.5" marker-end="url(#arrowCyan)"/>

  <!-- CAN-FD Bus Spine -->
  <line x1="355" y1="196" x2="545" y2="196" stroke="#f59e0b" stroke-width="4" marker-end="url(#arrowAmber)"/>
  <rect x="395" y="160" width="120" height="28" rx="4" fill="#0f172a" stroke="#f59e0b"/>
  <text x="455" y="178" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10" font-weight="800">CAN-FD (60 Ω)</text>

  <!-- Right Actuation Targets -->
  <rect x="550" y="108" width="320" height="100" rx="10" fill="#064e3b" fill-opacity="0.4" stroke="#10b981" stroke-width="2"/>
  <text x="710" y="136" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="12" font-weight="800">4× VESC FOC TRACTION BUS</text>
  <text x="710" y="158" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">4× 48V 1000W BLDC Motors (FL/FR/RL/RR)</text>
  <text x="710" y="178" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">Closed-loop ERPM &amp; Regen Torque Control</text>

  <rect x="550" y="228" width="320" height="100" rx="10" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
  <text x="710" y="256" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="12" font-weight="800">4-DOF ARM CAN / H-BRIDGE NODE</text>
  <text x="710" y="278" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">Worm-Gear Slew + 2× Linear Actuators</text>
  <text x="710" y="298" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">Potentiometer / Hall &amp; Encoder Feedback</text>
  <line x1="455" y1="196" x2="455" y2="278" stroke="#38bdf8" stroke-width="2.5"/>
  <line x1="455" y1="278" x2="546" y2="278" stroke="#38bdf8" stroke-width="2.5" marker-end="url(#arrowCyan)"/>

  <!-- Isolation Boundary to Safety Loop -->
  <rect x="550" y="348" width="320" height="96" rx="10" fill="#450a0a" fill-opacity="0.4" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="710" y="376" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="11" font-weight="800">READ-ONLY TELEMETRY TO SAFETY MCU</text>
  <text x="710" y="398" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">ROS 2 receives fault status &amp; watchdog state</text>
  <text x="710" y="418" text-anchor="middle" fill="#ef4444" font-family="monospace" font-size="10" font-weight="700">ROS 2 CANNOT OVERRIDE STM32/ESP32 CUTOFF</text>

  <!-- Callouts -->
  <circle cx="210" cy="110" r="12" fill="#38bdf8"/><text x="210" y="114" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="455" cy="160" r="12" fill="#f59e0b"/><text x="455" y="164" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="710" cy="108" r="12" fill="#10b981"/><text x="710" y="112" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="210" cy="325" r="12" fill="#a855f7"/><text x="210" y="329" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
);

const SAFETY_LOOP_STM32_SVG = wrapSvg(
  '07 · Independent STM32/ESP32 Hardware Safety Loop (OS-Bypassing)',
  'ISO 13849-1 PL d · CUTS H2 NC SOLENOID + 48V 100A CONTACTOR',
  `
  <!-- Left 3 Fault Inputs -->
  <rect x="44" y="105" width="245" height="86" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
  <text x="166" y="133" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="11" font-weight="800">1. HIGHEST-POINT H2 SENSOR</text>
  <text x="166" y="154" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">Catalytic / MEMS at Dorsal Apex</text>
  <text x="166" y="172" text-anchor="middle" fill="#ef4444" font-family="monospace" font-size="10">Trip Threshold: ≥ 1.0% LEL H2</text>

  <rect x="44" y="212" width="245" height="86" rx="8" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <text x="166" y="240" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11" font-weight="800">2. PEM STACK TEMP PROBE</text>
  <text x="166" y="261" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">Dual NTC Thermistor on Cathode</text>
  <text x="166" y="279" text-anchor="middle" fill="#ef4444" font-family="monospace" font-size="10">Trip Threshold: &gt; 72 °C Over-Temp</text>

  <rect x="44" y="319" width="245" height="86" rx="8" fill="#450a0a" fill-opacity="0.55" stroke="#ef4444" stroke-width="2.5"/>
  <text x="166" y="347" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="11" font-weight="800">3. DUAL-CHANNEL E-STOP</text>
  <text x="166" y="368" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">Mushroom Twist-Release NC Pair</text>
  <text x="166" y="386" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="10">Immediate Hardwired Latch</text>

  <line x1="289" y1="148" x2="365" y2="235" stroke="#38bdf8" stroke-width="2.5" marker-end="url(#arrowRed)"/>
  <line x1="289" y1="255" x2="365" y2="255" stroke="#f59e0b" stroke-width="2.5" marker-end="url(#arrowRed)"/>
  <line x1="289" y1="362" x2="365" y2="275" stroke="#ef4444" stroke-width="2.5" marker-end="url(#arrowRed)"/>

  <!-- Center STM32 / ESP32 Safety MCU + Hardware Latch -->
  <rect x="370" y="160" width="210" height="190" rx="12" fill="#1e293b" stroke="#ef4444" stroke-width="3"/>
  <text x="475" y="194" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="800">STM32 / ESP32</text>
  <text x="475" y="214" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="11" font-weight="700">INDEPENDENT SAFETY MCU</text>
  <rect x="388" y="232" width="174" height="58" rx="6" fill="#020617" stroke="#ef4444"/>
  <text x="475" y="256" text-anchor="middle" fill="#ef4444" font-family="monospace" font-size="11" font-weight="800">HARDWIRED LATCH</text>
  <text x="475" y="274" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="9">BYPASSES MAIN ROS 2 OS</text>
  <text x="475" y="316" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="10">Response Latency: &lt; 10 ms</text>
  <text x="475" y="334" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">Manual Reset Required After Trip</text>

  <!-- Right Dual Cutoffs -->
  <line x1="580" y1="212" x2="645" y2="178" stroke="#ef4444" stroke-width="3" marker-end="url(#arrowRed)"/>
  <line x1="580" y1="296" x2="645" y2="330" stroke="#ef4444" stroke-width="3" marker-end="url(#arrowRed)"/>

  <rect x="650" y="115" width="235" height="120" rx="10" fill="#0f172a" stroke="#ef4444" stroke-width="2.5"/>
  <text x="767" y="148" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="12" font-weight="800">12V/24V NC H2 SOLENOID</text>
  <text x="767" y="172" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">Normally-Closed Shutoff Valve</text>
  <text x="767" y="194" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="10">De-energized = FAIL-CLOSED</text>
  <text x="767" y="214" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">Halts H2 flow upstream of PEM stack</text>

  <rect x="650" y="275" width="235" height="120" rx="10" fill="#0f172a" stroke="#f59e0b" stroke-width="2.5"/>
  <text x="767" y="308" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="800">48V 100A MAIN CONTACTOR</text>
  <text x="767" y="332" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="11">High-Current DC Isolation Relay</text>
  <text x="767" y="354" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="10">Opens 48V Bus to Drive &amp; Arm</text>
  <text x="767" y="374" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">Independent of RPi5 / Jetson OS</text>

  <!-- ROS 2 Bypass Callout Banner -->
  <rect x="44" y="422" width="841" height="44" rx="8" fill="#0f172a" stroke="#334155"/>
  <text x="464" y="449" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="11" font-weight="700">FAIL-SAFE RULE: Even if Raspberry Pi 5 / Jetson ROS 2 hangs or crashes, STM32/ESP32 cuts BOTH H2 NC Solenoid &amp; 48V 100A Contactor.</text>

  <!-- Callouts -->
  <circle cx="44" cy="105" r="12" fill="#38bdf8"/><text x="44" y="109" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">1</text>
  <circle cx="475" cy="160" r="12" fill="#ef4444"/><text x="475" y="164" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">2</text>
  <circle cx="767" cy="115" r="12" fill="#ef4444"/><text x="767" y="119" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">3</text>
  <circle cx="767" cy="275" r="12" fill="#f59e0b"/><text x="767" y="279" text-anchor="middle" fill="#020617" font-family="monospace" font-size="11" font-weight="800">4</text>
`
);

export const OPERATIONAL_DIAGRAMS: OperationalDiagramSpec[] = [
  {
    id: 'WIKIHOUSE_CASSETTE',
    title: 'WikiHouse Skylark Cassette & Bowtie System',
    subsystem: 'Timber Structure (18 mm Spruce Ply / OSB3)',
    summary:
      'Insulated 200 mm / 250 mm modular structural cassettes on a 600 mm grid locked together with 18.25 ±0.25 mm bowtie keys, Ø130 mm MVHR floor service ducts, and 4 mm laser-cut S275 sole-plate hold-downs.',
    keySpecs: [
      'Sheet Stock: 2440 × 1220 × 18 mm EN 636-2 Spruce Ply or OSB3',
      'Bowtie Slot Tolerance: 18.25 ± 0.25 mm (12.5 mm dog-bone corner reliefs)',
      'Skylark 200: 1-storey XXXS/XS/S (U = 0.18 W/m²K); Skylark 250: 1–2 storey XS–L (U = 0.14 W/m²K)',
      '7-Layer CAM Sequence: Labels -> Screw Marks -> 9 mm Pockets -> Inside Cut -> Outside Cut LAST',
    ],
    safetyGates: [
      'Suppress DONOTCUT and 0_SHEET_SPRUCEPLY_2440X1220X18 before toolpath export',
      'Verify vacuum hold-down <= -0.75 bar and compression bit collet torque',
      'Reject loose cloth gloves near 16,000 RPM spindle',
    ],
    callouts: [
      { id: 'c1', label: '18 mm Cassette Ribs', spec: '200 mm / 250 mm depth on 600 mm structural grid', xPct: 10, yPct: 29 },
      { id: 'c2', label: 'Ø130 mm MVHR Duct', spec: 'Skylark 250 floor cassette service penetration', xPct: 18, yPct: 40 },
      { id: 'c3', label: 'Bowtie Key & Slot', spec: '18.25 ±0.25 mm friction fit + 6 mm acrylic QA gauge', xPct: 60, yPct: 27 },
      { id: 'c4', label: '4 mm S275 Hold-Down', spec: 'Fiber-laser blank + welded 50×6 stiffener to sole plate', xPct: 8, yPct: 73 },
    ],
    svgMarkup: WIKIHOUSE_CASSETTE_SVG,
  },
  {
    id: 'CHASSIS_REBAR_TRUSS',
    title: 'Structural Chassis & ASTM A706 Rebar Space-Frame',
    subsystem: 'Welded Space-Frame & Open-Top Dorsal Bay',
    summary:
      'Welded #4 (12 mm) ASTM A706 low-alloy rebar Warren-truss quadruped chassis (~60 ft / 18.3 m) with 1/4" (6.35 mm) mild steel laser/plasma gusset nodes and an open-top ventilated dorsal H2 bay.',
    keySpecs: [
      'Rebar Spec: #4 (12 mm) ASTM A706 weldable low-alloy rebar (0.994 kg/m, ~60 ft / 18.3 m)',
      'Node Gussets: 1/4" (6.35 mm) laser/plasma-cut mild steel plates',
      'Envelope: 980 × 560 × 460 mm deck height · 85 kg payload capacity',
      'Dorsal Bay: Open-top roll-bar cage allowing natural upward H2 venting',
    ],
    safetyGates: [
      'TRAP CHECK: Reject ASTM A615 standard rebar (high carbon causes brittle HAZ weld cracks)',
      'TRAP CHECK: Reject solid enclosed roof over PEM bay (traps rising H2 gas)',
      'Maintain NFPA 51B 11 m hot-work separation or 2-hr firewall from wood dust',
    ],
    callouts: [
      { id: 'c1', label: '#4 ASTM A706 Chords', spec: '12 mm weldable rebar (Ceq <= 0.55%, AWS D1.4)', xPct: 39, yPct: 38 },
      { id: 'c2', label: '1/4" Gusset Nodes', spec: '6.35 mm mild steel plates joining turret & legs', xPct: 13, yPct: 40 },
      { id: 'c3', label: 'Open-Top H2 Bay', spec: 'Unobstructed upward buoyancy vent path (no solid roof)', xPct: 52, yPct: 26 },
      { id: 'c4', label: 'Wheel-Legged Struts', spec: 'Articulated rebar truss legs with 4140 pivot axles', xPct: 18, yPct: 87 },
    ],
    svgMarkup: CHASSIS_REBAR_TRUSS_SVG,
  },
  {
    id: 'DRIVE_BASE_VESC',
    title: 'Drive Base, Suspension & 4× 1000W BLDC + VESC',
    subsystem: 'Traction Drivetrain & Precision Axles',
    summary:
      'Four-corner 48V 1000W brushless drive motors paired with 4× VESC FOC ESCs on a 60 Ω CAN-FD bus, 4140 keyed drive axles, and CNC-bored Ø20 H7 aluminum bearing housings.',
    keySpecs: [
      'Drive Motors: 4× 48V 1000W BLDC hub / planetary geared drives (240 mm wheels)',
      'Controllers: 4× VESC ESCs with FOC, 14-bit encoders & regenerative braking',
      'Machined Axles & Hubs: 4140 Ø20 h6 keyed axles + 6061-T6 Ø20 H7 bearing housings',
      'Fastener Torque Spec: 28 ± 2 N·m calibrated hub retention',
    ],
    safetyGates: [
      'Verify 28 N·m wheel hub torque (catch 14 N·m under-torqued hub trap)',
      'Verify 60.0 Ω CAN-FD termination (both 120 Ω bus terminators installed)',
      'ISO 3691-4 / IEC 60204-1: <= 1.2 m/s collaborative speed & <= 0.50 m stop distance',
    ],
    callouts: [
      { id: 'c1', label: '4× 48V 1000W BLDC', spec: 'Skid-steer / wheel-legged high-torque traction motors', xPct: 8, yPct: 32 },
      { id: 'c2', label: '4× VESC FOC ESCs', spec: 'CAN-FD closed-loop current & ERPM controllers', xPct: 20, yPct: 34 },
      { id: 'c3', label: '4140 Axles & H7 Hubs', spec: 'Lathe-turned 4140 shafts + CNC-bored 6061 housings', xPct: 13, yPct: 39 },
      { id: 'c4', label: '48V & CAN-FD Spine', spec: 'Dual 120 Ω terminated bus (60 Ω nominal) + STO relay', xPct: 27, yPct: 47 },
    ],
    svgMarkup: DRIVE_BASE_VESC_SVG,
  },
  {
    id: 'MANIPULATOR_4DOF_ARM',
    title: '4-DOF Rebar-Truss Manipulator & Joints',
    subsystem: 'Slewing Turret, Linear Actuators & ISO 9409-1 Wrist',
    summary:
      'Front-mounted 4-DOF manipulator fabricated from #4 ASTM A706 rebar truss links and 1/4" mild steel gussets on a 150 mm slewing ring bearing, driven by worm-gear slew and 24V/48V feedback linear actuators.',
    keySpecs: [
      'Base Slew: 150 mm crossed-roller slewing ring + pillow blocks + worm-gear w/ encoder',
      'Boom / Forearm Actuation: 2× 24V/48V 1500N–3000N heavy-duty feedback linear actuators',
      'Joint Hardware: 1/4" (6.35 mm) steel gussets + Grade 8 fasteners & clevis pins',
      'End-Effector Interface: ISO 9409-1 modular quick-change wrist + parallel gripper',
    ],
    safetyGates: [
      'Verify Grade 8 clevis pins & retaining clips on all actuator lugs',
      'Verify worm-gear slew encoder zeroing and MoveIt 2 joint soft-limits',
      'Enforce ISO/TS 15066 force/current STO cutoff (> 140 N / > 28 A)',
    ],
    callouts: [
      { id: 'c1', label: '150 mm Slewing Ring', spec: 'Turret bearing + pillow blocks + worm-gear encoder', xPct: 23, yPct: 69 },
      { id: 'c2', label: '1/4" Steel Gussets', spec: 'Laser/plasma-cut clevis plates + Grade 8 pins', xPct: 31, yPct: 31 },
      { id: 'c3', label: '1500N–3000N Actuators', spec: '24V/48V feedback linear actuators on boom & forearm', xPct: 29, yPct: 55 },
      { id: 'c4', label: 'ISO 9409-1 Wrist', spec: 'Modular quick-change flange & parallel claw', xPct: 58, yPct: 33 },
    ],
    svgMarkup: MANIPULATOR_4DOF_ARM_SVG,
  },
  {
    id: 'H2_PEM_POWERTRAIN',
    title: 'Hybrid H2-Electric PEM Powertrain & Fuel Delivery',
    subsystem: '48V LiFePO4 Buffer <-> 1.5 kW Air-Cooled PEM Drop-In',
    summary:
      'Dual-mode powertrain supporting both the initial Battery-Only test build (~$3,200 USD) and the drop-in 1.5 kW air-cooled PEM hydrogen-electric hybrid build (~$8,780 USD) with 300-bar storage and NC safety shutoff.',
    keySpecs: [
      'Battery-Only Mode (~$3,200): 48V 25Ah LiFePO4 buffer pack + Smart BMS (< 30 mV ΔV)',
      'H2-Hybrid Drop-In (~$8,780): +1.5 kW nominal air-cooled PEM stack + controller (+$5,580)',
      'H2 Storage & Regulation: 6.8L–9L 300-bar Type III/IV tank -> dual-stage ~0.5 bar regulator + 12V/24V NC solenoid',
      'Power Conditioning: Bidirectional 48V buck/boost + 12V/5V DC-DC converters',
    ],
    safetyGates: [
      'Open-Top Bay Ventilation MANDATORY (no solid roof trapping rising H2)',
      '12V/24V NC solenoid shutoff valve MUST fail closed on fault or power loss',
      '50 Ω pre-charge resistor & >= 10 MΩ harness insulation resistance required',
    ],
    callouts: [
      { id: 'c1', label: '300-bar H2 Cylinder', spec: '6.8L–9L Type III/IV carbon-composite tank + TPRD', xPct: 14, yPct: 26 },
      { id: 'c2', label: 'Regulator & NC Solenoid', spec: 'Dual-stage ~0.5 bar + fail-closed 12V/24V shutoff', xPct: 39, yPct: 26 },
      { id: 'c3', label: '1.5 kW Air-Cooled PEM', spec: 'Open-top dorsal bay with highest-point H2 sensor', xPct: 66, yPct: 23 },
      { id: 'c4', label: '48V 25Ah LiFePO4 Buffer', spec: 'Standalone test pack & peak transient buffer', xPct: 26, yPct: 56 },
    ],
    svgMarkup: buildH2PowertrainSvg('H2_HYBRID'),
  },
  {
    id: 'COMPUTE_ROS2_CONTROL',
    title: 'Compute & ROS 2 MoveIt 2 / CAN-FD Control Stack',
    subsystem: 'Edge Autonomy, Manipulation & Bus Telemetry',
    summary:
      'Raspberry Pi 5 (8GB) or NVIDIA Jetson Orin Nano running ROS 2 MoveIt 2 for 4-DOF arm planning and Nav2 for autonomous field mobility over a 60 Ω CAN-FD bus.',
    keySpecs: [
      'Compute: Raspberry Pi 5 (8GB) or NVIDIA Jetson Orin Nano running ROS 2',
      'Software Stack: MoveIt 2 kinematics, Nav2 SLAM, VESC CAN driver & H-bridge loop',
      'Sensors: 360° safety-rated LiDAR (1.8m warn / 0.6m stop), depth camera & 9-DOF IMU',
      'Fieldbus: CAN-FD with 2× 120 Ω terminators (60.0 Ω) + < 250 ms heartbeat watchdog',
    ],
    safetyGates: [
      'Watchdog timeout > 250 ms engages fail-safe electromechanical brakes',
      'ROS 2 runs purely supervisory — cannot bypass STM32/ESP32 hardware safety cutoff',
    ],
    callouts: [
      { id: 'c1', label: 'ROS 2 Compute Node', spec: 'RPi 5 (8GB) / Jetson Orin Nano running MoveIt 2 & Nav2', xPct: 23, yPct: 22 },
      { id: 'c2', label: 'CAN-FD 60 Ω Bus', spec: 'Dual 120 Ω terminators + < 250 ms watchdog', xPct: 49, yPct: 32 },
      { id: 'c3', label: 'VESC & Arm Drivers', spec: '4× VESC traction ESCs + CAN/H-bridge arm loop', xPct: 77, yPct: 22 },
      { id: 'c4', label: 'LiDAR / Depth / IMU', spec: 'ISO 3691-4 dual-zone scanner + RGB-D + 9-DOF IMU', xPct: 23, yPct: 65 },
    ],
    svgMarkup: COMPUTE_ROS2_CONTROL_SVG,
  },
  {
    id: 'SAFETY_LOOP_STM32',
    title: 'Independent STM32/ESP32 Hardware Safety Loop',
    subsystem: 'OS-Bypassing Safety Interlock & Fault Cutoff',
    summary:
      'Dedicated STM32/ESP32 safety microcontroller wired directly to the highest-point H2 leak sensor, PEM stack temperature probe, and dual-channel E-stop switch — cutting both the NC solenoid and 48V 100A contactor while bypassing ROS 2.',
    keySpecs: [
      'Safety MCU: Dedicated STM32 / ESP32 (completely independent of Raspberry Pi / Jetson OS)',
      'Monitored Inputs: Highest-point catalytic/MEMS H2 sensor, stack NTC temp, dual-ch E-stop',
      'Hardwired Outputs: 12V/24V NC H2 solenoid shutoff + 48V 100A main battery contactor',
      'Cutoff Latency: < 10 ms latched hardware trip with manual reset',
    ],
    safetyGates: [
      'MANDATORY TEST 1: H2 leak injection cuts NC solenoid + 48V 100A contactor',
      'MANDATORY TEST 2: PEM stack over-temp cuts NC solenoid + 48V 100A contactor',
      'MANDATORY TEST 3: Dual-channel mushroom E-stop operates regardless of ROS 2 OS state',
    ],
    callouts: [
      { id: 'c1', label: 'Highest-Pt H2 Sensor', spec: 'Mounted at dorsal apex; trips >= 1.0% LEL H2', xPct: 5, yPct: 21 },
      { id: 'c2', label: 'STM32/ESP32 Safety MCU', spec: 'Hardware-latched cutoff bypassing main ROS 2 OS', xPct: 52, yPct: 32 },
      { id: 'c3', label: '12V/24V NC Solenoid', spec: 'Fail-closed hydrogen valve shuts upstream of PEM', xPct: 83, yPct: 23 },
      { id: 'c4', label: '48V 100A Contactor', spec: 'Isolates high-current 48V traction & arm bus', xPct: 83, yPct: 55 },
    ],
    svgMarkup: SAFETY_LOOP_STM32_SVG,
  },
];

export function getOperationalDiagramSvg(
  id: OperationalDiagramId,
  powertrainMode: PowertrainMode
): string {
  if (id === 'H2_PEM_POWERTRAIN') {
    return buildH2PowertrainSvg(powertrainMode);
  }
  const found = OPERATIONAL_DIAGRAMS.find((d) => d.id === id);
  return found ? found.svgMarkup : OPERATIONAL_DIAGRAMS[0].svgMarkup;
}
