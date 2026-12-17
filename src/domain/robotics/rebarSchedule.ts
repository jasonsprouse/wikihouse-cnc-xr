export interface RebarCutItem {
  id: string;
  partUid: string;
  memberName: string;
  subsystem: 'CHASSIS_FRAME' | 'DIAGONAL_TRUSS' | 'ARM_4DOF' | 'WHEEL_LEG' | 'H2_ROLL_CAGE';
  barLengthMm: number;
  qty: number;
  totalLengthMm: number;
  miterLeftDeg: number;
  miterRightDeg: number;
  bendAngleDeg: number;
  bendRadiusMm: number; // >= 48 mm (4d for #4 / 12 mm ASTM A706 per AWS D1.4 / ACI 318)
  stockBarIndex: number; // 1-based 6,000 mm stock bar
  notes: string;
}

export interface RebarTackStep {
  step: number;
  nodePair: string;
  zone:
    | 'LEFT_FRONT'
    | 'RIGHT_REAR'
    | 'RIGHT_FRONT'
    | 'LEFT_REAR'
    | 'CROSS_A'
    | 'CROSS_B'
    | 'TURRET_FWD'
    | 'H2_CAGE_AFT';
  weldPass: string;
  diagonalCheckNote: string;
  preHeatInterpassNote: string;
}

export interface RebarCutBendSchedule {
  designId: string;
  designCode: string;
  designName: string;
  materialGrade: string;
  rejectedGradeNote: string;
  unitWeightKgPerM: number;
  totalBars6m: number;
  totalLengthM: number;
  totalMassKg: number;
  minBendRadiusMm: number;
  preHeatNotes: string[];
  cuts: RebarCutItem[];
  tackSequence: RebarTackStep[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function deriveRebarCutBendSequence(
  designId = 'RBT_REBAR_H2_ARM'
): RebarCutBendSchedule {
  const isRbt05 = designId === 'RBT_REBAR_H2_ARM';

  const rawCuts: Array<Omit<RebarCutItem, 'totalLengthMm' | 'stockBarIndex'>> = [
    {
      id: 'RBR-01',
      partUid: 'RBT-WLD-RAIL',
      memberName: 'Upper & Lower Longitudinal Chassis Chords (Nose Taper)',
      subsystem: 'CHASSIS_FRAME',
      barLengthMm: 1080,
      qty: 4,
      miterLeftDeg: 45,
      miterRightDeg: 45,
      bendAngleDeg: 32,
      bendRadiusMm: 48,
      notes: 'Bend nose taper cold around 96 mm pin (R = 48 mm min 4d); never flame-heat bend.',
    },
    {
      id: 'RBR-02',
      partUid: 'RBT-WLD-XBAR',
      memberName: 'Transverse Cross-Chords & Battery / H2 Cradle Rails',
      subsystem: 'CHASSIS_FRAME',
      barLengthMm: 480,
      qty: 4,
      miterLeftDeg: 0,
      miterRightDeg: 0,
      bendAngleDeg: 0,
      bendRadiusMm: 48,
      notes: 'Square-cut ends; seat flush inside 18 mm CNC birch assembly fixture jig.',
    },
    {
      id: 'RBR-03',
      partUid: 'RBT-RBR-DIAG',
      memberName: 'Warren Space-Frame Shear Diagonal Lacing Struts',
      subsystem: 'DIAGONAL_TRUSS',
      barLengthMm: 520,
      qty: 8,
      miterLeftDeg: 38,
      miterRightDeg: 38,
      bendAngleDeg: 0,
      bendRadiusMm: 48,
      notes: 'Parallel 38° cold-saw miters; wire-brush mill scale 25 mm back from weld toes.',
    },
    {
      id: 'RBR-04',
      partUid: 'RBT-RBR-ARM',
      memberName: '4-DOF Manipulator Boom & Forearm Truss Chords',
      subsystem: 'ARM_4DOF',
      barLengthMm: 620,
      qty: 4,
      miterLeftDeg: 22.5,
      miterRightDeg: 22.5,
      bendAngleDeg: 18,
      bendRadiusMm: 52,
      notes: 'Pairs with 1/4" (6.35 mm) laser-cut steel clevis lugs & 150 mm slewing ring plate.',
    },
    {
      id: 'RBR-05',
      partUid: 'RBT-RBR-LEG',
      memberName: 'Wheel-Legged Quadruped Thigh & Shin Truss Links',
      subsystem: 'WHEEL_LEG',
      barLengthMm: 460,
      qty: 6,
      miterLeftDeg: 30,
      miterRightDeg: 30,
      bendAngleDeg: 24,
      bendRadiusMm: 48,
      notes: 'Verify symmetrical 24° knee kickout on left/right fixture pins before tacking.',
    },
    {
      id: 'RBR-06',
      partUid: 'RBT-RBR-H2BAY',
      memberName: 'Open-Top Dorsal H2 PEM Guard Rails (Ventilated Cage)',
      subsystem: 'H2_ROLL_CAGE',
      barLengthMm: 580,
      qty: 4,
      miterLeftDeg: 45,
      miterRightDeg: 45,
      bendAngleDeg: 90,
      bendRadiusMm: 54,
      notes: '90° mandrel bend (R = 54 mm); top bay MUST remain open for natural H2 venting.',
    },
  ];

  // Deterministic 1D First-Fit packing across 6,000 mm #4 ASTM A706 stock bars (3 mm saw kerf)
  const barCursors: number[] = [0];
  const cuts: RebarCutItem[] = rawCuts.map((c) => {
    const totalLengthMm = c.barLengthMm * c.qty;
    let assignedBarIdx = 1;
    // Assign group to the first 6000 mm bar with room for at least the first piece, or advance
    const needed = c.barLengthMm * c.qty + Math.max(0, c.qty - 1) * 3;
    let placed = false;
    for (let bi = 0; bi < barCursors.length; bi++) {
      const kerf = barCursors[bi] > 0 ? 3 : 0;
      if (barCursors[bi] + kerf + needed <= 6000) {
        barCursors[bi] += kerf + needed;
        assignedBarIdx = bi + 1;
        placed = true;
        break;
      }
    }
    if (!placed) {
      barCursors.push(needed);
      assignedBarIdx = barCursors.length;
    }
    return {
      ...c,
      totalLengthMm,
      stockBarIndex: assignedBarIdx,
    };
  });

  const totalLengthMm = cuts.reduce((s, c) => s + c.totalLengthMm, 0);
  const totalLengthM = +(totalLengthMm / 1000).toFixed(2);
  const unitWeightKgPerM = 0.994; // #4 (12 mm) deformed rebar standard mass
  const totalMassKg = +(totalLengthM * unitWeightKgPerM).toFixed(2);

  const tackSequence: RebarTackStep[] = [
    {
      step: 1,
      nodePair: 'N1-LF (Front-Left Lower Chord -> Front X-Bar)',
      zone: 'LEFT_FRONT',
      weldPass: '15 mm MIG tack (ER70S-6, 19.5V)',
      diagonalCheckNote: 'Clamp to CNC birch jig datum pin A1 before striking arc.',
      preHeatInterpassNote: 'AWS D1.4: Ambient >= 10 °C dry steel; zero moisture/oil on bar ribs.',
    },
    {
      step: 2,
      nodePair: 'N4-RR (Rear-Right Lower Chord -> Rear X-Bar)',
      zone: 'RIGHT_REAR',
      weldPass: '15 mm MIG tack (Diagonal opposing corner)',
      diagonalCheckNote: 'Counteracts thermal pull from Step 1 across base plane.',
      preHeatInterpassNote: 'Allow 20 s air cool; keep interpass temp <= 150 °C.',
    },
    {
      step: 3,
      nodePair: 'N2-RF (Front-Right Lower Chord -> Front X-Bar)',
      zone: 'RIGHT_FRONT',
      weldPass: '15 mm MIG tack (ER70S-6, 19.5V)',
      diagonalCheckNote: 'Measure base diagonals LF->RR vs RF->RL (must match <= 1.5 mm).',
      preHeatInterpassNote: 'Verify Ar/CO2 82/18 shielding flow at 16 L/min.',
    },
    {
      step: 4,
      nodePair: 'N3-LR (Rear-Left Lower Chord -> Rear X-Bar)',
      zone: 'LEFT_REAR',
      weldPass: '15 mm MIG tack (Closes lower rectangular datum)',
      diagonalCheckNote: 'Re-check twist with machinist level across all 4 corner gussets.',
      preHeatInterpassNote: 'Interpass temp <= 150 °C; inspect tack toes for zero undercut.',
    },
    {
      step: 5,
      nodePair: 'N5-DIAG-A (Left-Front -> Mid-Right Upper Warren Diagonal)',
      zone: 'CROSS_A',
      weldPass: '20 mm alternating fillet tacks at 1/4" steel gusset node',
      diagonalCheckNote: 'Tack top chord first, then bottom gusset node to equalize shrinkage.',
      preHeatInterpassNote: '6.35 mm gusset plate absorbs more heat: +0.5V arc bias on plate side.',
    },
    {
      step: 6,
      nodePair: 'N6-DIAG-B (Right-Front -> Mid-Left Upper Warren Diagonal)',
      zone: 'CROSS_B',
      weldPass: '20 mm alternating fillet tacks (Balances Step 5)',
      diagonalCheckNote: 'Check chassis torsion flatness <= 1.0 mm on fixture bed.',
      preHeatInterpassNote: 'Wait 45 s between opposite flank passes to prevent bow.',
    },
    {
      step: 7,
      nodePair: 'N7-TURRET (150 mm Slewing-Ring Base Plate -> Front Truss Nodes)',
      zone: 'TURRET_FWD',
      weldPass: '4× staggered 25 mm root tacks at 90° quadrants (12/6/3/9 o’clock)',
      diagonalCheckNote: 'Verify turret ring mounting face perpendicular <= 0.5° to chassis.',
      preHeatInterpassNote: 'Preheat 6.35 mm plate + A706 bar junction to ~40 °C if shop < 15 °C.',
    },
    {
      step: 8,
      nodePair: 'N8-H2-CAGE (Open-Top Dorsal H2 PEM Roll-Cage -> Aft Upper Nodes)',
      zone: 'H2_CAGE_AFT',
      weldPass: '20 mm TIG/MIG tacks leaving dorsal top 100% unobstructed',
      diagonalCheckNote: 'Final all-frame squareness & clearance check for 1.5 kW PEM stack.',
      preHeatInterpassNote: 'Let frame cool naturally to < 60 °C inside jig before unclamping.',
    },
  ];

  return {
    designId,
    designCode: isRbt05 ? 'RBT-05' : designId,
    designName: isRbt05
      ? 'Welded Rebar Space-Frame H2 4-DOF Robot Dog'
      : `Modular Rebar Truss Schedule (${designId})`,
    materialGrade: '#4 (12 mm) ASTM A706 Low-Alloy Weldable Rebar',
    rejectedGradeNote:
      'CRITICAL: Reject ASTM A615 standard rebar (high carbon equivalent -> brittle HAZ cracking). Use AWS D1.4 weldable ASTM A706 only.',
    unitWeightKgPerM,
    totalBars6m: barCursors.length,
    totalLengthM,
    totalMassKg,
    minBendRadiusMm: 48,
    preHeatNotes: [
      'AWS D1.4 Compliance: Use only mill-certified #4 (12 mm) ASTM A706 low-alloy weldable rebar (CE <= 0.55%).',
      'Minimum Cold-Bend Radius: 4d = 48 mm (96 mm bending mandrel pin). Never heat rebar with oxy-fuel torch to bend.',
      'Pre-Heat & Interpass: Dry bar >= 10 °C ambient (40 °C gentle preheat on 6.35 mm gusset junctions if shop < 15 °C); max interpass 150 °C.',
      'Filler & Shielding: ER70S-6 0.8 mm solid wire w/ 82% Ar / 18% CO2 @ 16 L/min (or E7018 low-hydrogen SMAW).',
      'Distortion Control: Execute alternating diagonal tack sequence 1 -> 8 inside CNC birch fixture jig; allow natural air cool before unclamping.',
    ],
    cuts,
    tackSequence,
  };
}

export function renderRebarScheduleMarkdown(seq: RebarCutBendSchedule): string {
  const lines: string[] = [
    `# ${seq.designCode} Rebar Cut, Bend & Balanced Tack-Weld Schedule`,
    '',
    `- **Design:** ${seq.designName} (\`${seq.designId}\`)`,
    `- **Material:** ${seq.materialGrade} (${seq.unitWeightKgPerM} kg/m)`,
    `- **Stock Requirement:** ${seq.totalBars6m} × 6,000 mm bars | Total Cut Length: **${seq.totalLengthM} m** (${seq.totalMassKg} kg)`,
    `- **Minimum Bend Radius (4d):** >= ${seq.minBendRadiusMm} mm`,
    `- **Safety Gate:** ${seq.rejectedGradeNote}`,
    '',
    '## 1. Cut & Bend Schedule',
    '',
    '| ID | Member | Qty | Bar Len (mm) | Miter L/R | Bend Angle | Bend Radius | Stock Bar | Notes |',
    '|---|---|---:|---:|---|---:|---:|---:|---|',
    ...seq.cuts.map(
      (c) =>
        `| ${c.id} | ${c.memberName} | ${c.qty} | ${c.barLengthMm} | ${c.miterLeftDeg}° / ${c.miterRightDeg}° | ${c.bendAngleDeg}° | ${c.bendRadiusMm} mm | #${c.stockBarIndex} | ${c.notes} |`
    ),
    '',
    '## 2. Balanced Alternating Diagonal Tack-Weld Sequence (1..8)',
    '',
    '| Step | Zone | Node Pair | Weld Pass | Distortion / Squareness Check | Pre-Heat & Interpass |',
    '|---:|---|---|---|---|---|',
    ...seq.tackSequence.map(
      (t) =>
        `| ${t.step} | ${t.zone} | ${t.nodePair} | ${t.weldPass} | ${t.diagonalCheckNote} | ${t.preHeatInterpassNote} |`
    ),
    '',
    '## 3. AWS D1.4 Pre-Heat & Interpass Guidance',
    '',
    ...seq.preHeatNotes.map((n) => `- ${n}`),
  ];

  return lines.join('\n') + '\n';
}

export function renderRebarScheduleSvg(seq: RebarCutBendSchedule): string {
  const width = 1040;
  const height = 600;

  const bendRows = seq.cuts
    .map((c, idx) => {
      const y = 112 + idx * 54;
      const barPx = Math.min(340, Math.round((c.barLengthMm / 1100) * 320));
      const x0 = 260;
      const bendOffset = c.bendAngleDeg > 0 ? Math.min(26, Math.round((c.bendAngleDeg / 90) * 26)) : 0;
      const pathD =
        bendOffset > 0
          ? `M ${x0} ${y + 18} L ${x0 + barPx - 64} ${y + 18} Q ${x0 + barPx - 36} ${y + 18} ${x0 + barPx - 12} ${y + 18 - bendOffset}`
          : `M ${x0} ${y + 18} L ${x0 + barPx} ${y + 18}`;

      return `<g>
        <rect x="28" y="${y}" width="640" height="44" rx="6" fill="#0f172a" stroke="#334155"/>
        <text x="42" y="${y + 18}" fill="#f97316" font-family="monospace" font-size="11" font-weight="700">${escapeXml(c.id)} (×${c.qty}) · ${c.barLengthMm} mm</text>
        <text x="42" y="${y + 34}" fill="#94a3b8" font-family="monospace" font-size="9">${escapeXml(c.memberName.slice(0, 34))}</text>
        <path d="${pathD}" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
        <text x="${x0 + barPx + 14}" y="${y + 17}" fill="#e2e8f0" font-family="monospace" font-size="10">Miter ${c.miterLeftDeg}°/${c.miterRightDeg}° · Bend ${c.bendAngleDeg}°</text>
        <text x="${x0 + barPx + 14}" y="${y + 32}" fill="#38bdf8" font-family="monospace" font-size="9">R=${c.bendRadiusMm} mm · Bar #${c.stockBarIndex}</text>
      </g>`;
    })
    .join('\n');

  // Balanced Tack-Weld Sequence schematic (Right pane)
  const nodes: Array<{ step: number; x: number; y: number; label: string }> = [
    { step: 1, x: 745, y: 170, label: '1 LF' },
    { step: 2, x: 965, y: 310, label: '2 RR' },
    { step: 3, x: 965, y: 170, label: '3 RF' },
    { step: 4, x: 745, y: 310, label: '4 LR' },
    { step: 5, x: 805, y: 240, label: '5 DIAG-A' },
    { step: 6, x: 905, y: 240, label: '6 DIAG-B' },
    { step: 7, x: 855, y: 135, label: '7 TURRET' },
    { step: 8, x: 855, y: 350, label: '8 H2-BAY' },
  ];

  const tackMarkup = nodes
    .map(
      (n) => `<g>
        <circle cx="${n.x}" cy="${n.y}" r="14" fill="#020617" stroke="#22d3ee" stroke-width="2"/>
        <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="10" font-weight="700">${n.step}</text>
        <text x="${n.x}" y="${n.y + 26}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="8">${escapeXml(n.label)}</text>
      </g>`
    )
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#020617"/>
  <rect x="14" y="14" width="${width - 28}" height="${height - 28}" rx="12" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <text x="30" y="44" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="18" font-weight="800">${escapeXml(seq.designCode)} · #4 (12 mm) ASTM A706 Rebar Cut, Bend &amp; Tack-Weld Sequence</text>
  <text x="30" y="66" fill="#f97316" font-family="monospace" font-size="11" font-weight="700">Total ${seq.totalLengthM} m (${seq.totalMassKg} kg) · ${seq.totalBars6m}× 6,000 mm Bars · Min Bend Radius R &gt;= ${seq.minBendRadiusMm} mm (4d)</text>
  <text x="30" y="96" fill="#94a3b8" font-family="monospace" font-size="11" font-weight="700">BAR CUT &amp; MANDREL BEND SCHEDULE</text>
  ${bendRows}
  <rect x="690" y="96" width="320" height="310" rx="8" fill="#0f172a" stroke="#334155"/>
  <text x="850" y="116" text-anchor="middle" fill="#22d3ee" font-family="monospace" font-size="11" font-weight="700">BALANCED TACK-WELD ORDER (1..8)</text>
  <rect x="745" y="170" width="220" height="140" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="6 4"/>
  <line x1="745" y1="170" x2="965" y2="310" stroke="#f97316" stroke-width="1.5" stroke-dasharray="4 4"/>
  <line x1="965" y1="170" x2="745" y2="310" stroke="#f97316" stroke-width="1.5" stroke-dasharray="4 4"/>
  ${tackMarkup}
  <rect x="28" y="454" width="982" height="114" rx="8" fill="#0f172a" stroke="#475569"/>
  <text x="44" y="476" fill="#facc15" font-family="monospace" font-size="11" font-weight="700">AWS D1.4 WELDING &amp; THERMAL DISTORTION NOTES</text>
  <text x="44" y="498" fill="#cbd5e1" font-family="monospace" font-size="10">1. Reject ASTM A615 (brittle HAZ cracking). Verify ASTM A706 mill stamp before cutting.</text>
  <text x="44" y="518" fill="#cbd5e1" font-family="monospace" font-size="10">2. Cold bend only around 96 mm mandrel (R &gt;= 48 mm). Preheat 6.35 mm gusset nodes to 40 C if shop &lt; 15 C.</text>
  <text x="44" y="538" fill="#cbd5e1" font-family="monospace" font-size="10">3. Alternating diagonal tack order 1-&gt;2-&gt;3-&gt;4-&gt;5-&gt;6-&gt;7-&gt;8 inside birch jig; max interpass 150 C.</text>
  <text x="44" y="558" fill="#10b981" font-family="monospace" font-size="10">4. Keep dorsal H2 fuel-cell roll cage OPEN-TOP (no solid shroud) for natural 1.2 m/s upward H2 venting.</text>
</svg>`;
}
