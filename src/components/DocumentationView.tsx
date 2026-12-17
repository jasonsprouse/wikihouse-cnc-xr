import { useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Building2,
  Cpu,
  Download,
  Layers,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { OPERATIONAL_DIAGRAMS } from '../domain/diagrams/componentDiagrams';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import {
  CERTIFICATION_STATIONS,
  generateCertificationManualMarkdown,
} from '../domain/exporters/shopPacketExporter';
import { getRebarH2BomSummary } from '../domain/robotics/rebarH2Engine';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../domain/skylark/presets';
import { useAppStore } from '../state/useAppStore';

type DocSectionId =
  | 'ALL'
  | 'PIPELINE'
  | 'CIRCUIT_FSM'
  | 'CERT_BAYS'
  | 'DESIGNS'
  | 'REBAR_H2'
  | 'DIAGRAMS';

export function DocumentationView() {
  const [section, setSection] = useState<DocSectionId>('ALL');
  const [search, setSearch] = useState('');

  const getUnifiedWorkflow = useAppStore((s) => s.getUnifiedWorkflow);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const selectWikihouseDesign = useAppStore((s) => s.selectWikihouseDesign);
  const selectRobotDesign = useAppStore((s) => s.selectRobotDesign);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const setActiveCircuitScope = useAppStore((s) => s.setActiveCircuitScope);
  const setCircuitViewMode = useAppStore((s) => s.setCircuitViewMode);
  const setShowCircuitOverlay = useAppStore((s) => s.setShowCircuitOverlay);

  const workflow = getUnifiedWorkflow();
  const batteryBom = useMemo(() => getRebarH2BomSummary('BATTERY_ONLY'), []);
  const h2Bom = useMemo(() => getRebarH2BomSummary('H2_HYBRID'), []);

  const q = search.trim().toLowerCase();
  const matches = (text: string) => !q || text.toLowerCase().includes(q);

  const handleDownloadManual = () => {
    const md = generateCertificationManualMarkdown();
    triggerBrowserDownload(
      'wikihouse-robot-certification-manual.md',
      md,
      'text/markdown'
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-950">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-5 py-3">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
            08 · Complete Build &amp; Certification Documentation
          </div>
          <h2 className="font-display text-lg font-bold text-slate-100">
            Unified Production Manual, 8-Bay Safety Gates &amp; 5+5 Design Reference
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bays, traps, designs, BOM..."
              className="w-60 rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('DIAGRAMS')}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Layers className="h-3.5 w-3.5" />
            Component Diagrams
          </button>

          <button
            type="button"
            onClick={handleDownloadManual}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Download className="h-3.5 w-3.5" />
            Download Complete Manual (.md)
          </button>
        </div>
      </div>

      {/* Section Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 bg-slate-900/50 px-5 py-2">
        {(
          [
            { id: 'ALL', label: 'All Documentation' },
            { id: 'PIPELINE', label: '1. 7-Stage Pipeline' },
            { id: 'CIRCUIT_FSM', label: '2. Circuit % & State FSM (Web + VR)' },
            { id: 'CERT_BAYS', label: '3. All 8 Certification Bays' },
            { id: 'DESIGNS', label: '4. 5 WikiHouse + 5 Robot Designs' },
            { id: 'REBAR_H2', label: '5. Rebar / H2 / 4-DOF Arm & BOM' },
            { id: 'DIAGRAMS', label: '6. Component Schematics Index' },
          ] as Array<{ id: DocSectionId; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`rounded-md border px-3 py-1 text-xs font-semibold transition ${
              section === tab.id
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable Manual Body */}
      <div className="flex-1 overflow-y-auto p-5">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* 1. Unified 7-Stage Pipeline */}
          {(section === 'ALL' || section === 'CIRCUIT_FSM') && (
            <section className="rounded-xl border border-cyan-500/35 bg-slate-900/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-base font-bold text-slate-100">
                    Project Circuit % &amp; Certification State-Change Machine (Desktop Web + VR/XR)
                  </h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCircuitScope('WIKIHOUSE');
                      setCircuitViewMode('CIRCUIT');
                      setShowCircuitOverlay(true);
                    }}
                    className="rounded-md border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                  >
                    Open WikiHouse Circuit %
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCircuitScope('ROBOT');
                      setCircuitViewMode('STATE_MACHINE');
                      setShowCircuitOverlay(true);
                    }}
                    className="rounded-md border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    Open Robot State FSM
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs text-slate-300">
                <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3 space-y-1.5">
                  <div className="font-mono text-[11px] font-bold text-amber-300">
                    DESKTOP WEB — INTERACTIVE CIRCUIT % &amp; STATE FSM
                  </div>
                  <p>
                    Click <strong>WH %</strong>, <strong>RBT %</strong>, <strong>Circuit</strong>, or{' '}
                    <strong>State FSM</strong> in the top pipeline ribbon (or open Tab 07 Credentials)
                    to view live 0–100% completion rings and the 7-state finite state machine (
                    <code>S0_DESIGN_LOCKED → S1_STOCK_STAGED → S2_SHOP_FABRICATION → S4_ASSEMBLY_TEST_QA → S5_READY_TO_SIGN → S6_CREDENTIAL_VERIFIED</code>
                    , with live <code>S3_SAFETY_LOCKOUT</code> trap branching).
                  </p>
                  <p>
                    Use the inline House/Robot/Powertrain switcher to compare all 5 WikiHouse sizes
                    and all 5 modular robots, click any SVG node to jump straight to its station, or
                    export either diagram as <code>.svg</code>.
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3 space-y-1.5">
                  <div className="font-mono text-[11px] font-bold text-cyan-300">
                    VR / XR HEADSETS — PURE THREE.JS CANVASTEXTURE CONSOLE
                  </div>
                  <p>
                    Rendered natively via high-DPI <code>1280×720</code> Three.js{' '}
                    <code>CanvasTexture</code> (zero DOM <code>&lt;Html&gt;</code> portals) inside
                    Community Plan, Robot Configurator, Makerspace Facility, and all 8 WebXR Bays.
                    Entering VR/AR automatically floats the board at eye height (<code>1.48 m</code>)
                    in the operator&apos;s front-left peripheral arc.
                  </p>
                  <p>
                    Point your VR controller or hand ray directly at any of the 7 Circuit nodes or 7
                    FSM state boxes to hover-inspect and trigger actions without exiting VR (switch
                    bays, stage raw stock lots, or sign SHA-256 credentials), or tap the 5 bottom
                    keypad pads (<code>WH %</code>, <code>RBT %</code>, <code>ALL %</code>,{' '}
                    <code>VIEW: %/FSM</code>, <code>NEXT &gt;</code>).
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* 1. Unified 7-Stage Pipeline */}
          {(section === 'ALL' || section === 'PIPELINE') && (
            <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-amber-400" />
                  <h3 className="text-base font-bold text-slate-100">
                    1. Unified 7-Stage Build &amp; Certification Workflow
                  </h3>
                </div>
                <span className="font-mono text-xs text-cyan-300">
                  Live Progress: {workflow.completedCount}/{workflow.stages.length} stages
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-4">
                {workflow.stages
                  .filter((st) => matches(`${st.label} ${st.summary} ${st.nextActionLabel}`))
                  .map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        if (st.targetBay) {
                          openBayInXrLab(st.targetBay);
                        } else {
                          setActiveTab(st.targetTab);
                        }
                      }}
                      className={`rounded-lg border p-3 text-left transition hover:brightness-110 ${
                        st.completed
                          ? 'border-emerald-500/50 bg-emerald-950/25'
                          : 'border-slate-800 bg-slate-950/80'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="font-bold text-amber-400">STAGE {st.step}</span>
                        <span
                          className={
                            st.completed ? 'font-bold text-emerald-400' : 'text-slate-400'
                          }
                        >
                          {st.completed ? 'COMPLETED' : st.ready ? 'READY' : 'QUEUED'}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-100">{st.label}</div>
                      <div className="mt-1 text-[11px] text-slate-400">{st.summary}</div>
                    </button>
                  ))}
              </div>
            </section>
          )}

          {/* 2. All 8 Certification Bays */}
          {(section === 'ALL' || section === 'CERT_BAYS') && (
            <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <h3 className="text-base font-bold text-slate-100">
                  2. All 8 WebXR Certification Stations (Safety Traps, Gates &amp; Pass/Fail Rules)
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {CERTIFICATION_STATIONS.filter((st) =>
                  matches(
                    `${st.title} ${st.scope} ${st.passingGate} ${st.safetyTraps.join(' ')} ${st.passFailCriteria.join(' ')}`
                  )
                ).map((st) => (
                  <div
                    key={st.bayId}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] font-bold text-cyan-400">
                          STATION {st.bayNumber} · {st.bayId}
                        </div>
                        <h4 className="text-sm font-bold text-slate-100">{st.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => openBayInXrLab(st.bayId as never)}
                        className="shrink-0 rounded border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        Open Bay →
                      </button>
                    </div>
                    <p className="text-xs text-slate-300">{st.scope}</p>
                    <div className="rounded border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-1 font-mono text-[10px] text-emerald-200">
                      Passing Gate: {st.passingGate}
                    </div>
                    <div>
                      <div className="mb-1 flex items-center gap-1 font-mono text-[10px] font-bold text-red-400">
                        <ShieldAlert className="h-3 w-3" /> Safety Traps
                      </div>
                      <ul className="space-y-1 text-[11px] text-red-200/90">
                        {st.safetyTraps.map((t) => (
                          <li key={t}>• {t}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="mb-1 font-mono text-[10px] font-bold text-cyan-400">
                        Pass / Fail Criteria
                      </div>
                      <ul className="space-y-1 text-[11px] text-slate-300">
                        {st.passFailCriteria.map((c) => (
                          <li key={c}>✓ {c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3. 5 WikiHouse + 5 Modular Robot Designs */}
          {(section === 'ALL' || section === 'DESIGNS') && (
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* 5 WikiHouse Designs */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-amber-400" />
                  <h3 className="text-base font-bold text-slate-100">
                    5 WikiHouse Designs &amp; Sizes
                  </h3>
                </div>
                {WIKIHOUSE_DESIGNS.filter((d) =>
                  matches(`${d.code} ${d.name} ${d.sizeLabel} ${d.summary}`)
                ).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/80 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-amber-400">
                          {d.code}
                        </span>{' '}
                        <span className="text-xs font-bold text-slate-100">{d.name}</span>
                        <div className="font-mono text-[10px] text-cyan-300">{d.sizeLabel}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          selectWikihouseDesign(d.id);
                          setActiveTab('COMMUNITY');
                        }}
                        className="rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        Load Plan
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{d.summary}</p>
                  </div>
                ))}
              </div>

              {/* 5 Modular Robot Designs */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-base font-bold text-slate-100">
                    5 Modular Robot Designs &amp; Sizes
                  </h3>
                </div>
                {ROBOT_DESIGNS.filter((r) =>
                  matches(`${r.code} ${r.name} ${r.sizeLabel} ${r.summary}`)
                ).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/80 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-cyan-400">
                          {r.code}
                        </span>{' '}
                        <span className="text-xs font-bold text-slate-100">{r.name}</span>
                        <div className="font-mono text-[10px] text-emerald-300">{r.sizeLabel}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          selectRobotDesign(r.id);
                          setActiveTab('ROBOT_DESIGN');
                        }}
                        className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        Load Robot
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{r.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Rebar Space-Frame + H2-Hybrid + 4-DOF Arm BOM & Safety Architecture */}
          {(section === 'ALL' || section === 'REBAR_H2') && (
            <section className="rounded-xl border border-orange-500/35 bg-slate-900/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-orange-400" />
                  <h3 className="text-base font-bold text-slate-100">
                    4. Welded ASTM A706 Rebar + 4-DOF Arm + H2-Electric Hybrid BOM &amp; Safety Architecture
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-300">
                  Active Mode: {powertrainMode} (Battery-Only ${batteryBom.batteryOnlyUsd.toLocaleString()} ·
                  H2-Hybrid ${h2Bom.h2HybridUsd.toLocaleString()})
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <div className="font-mono text-[10px] font-bold uppercase text-orange-400">
                    Frame &amp; 4-DOF Manipulator
                  </div>
                  <p className="mt-1 text-slate-300">
                    ~60 ft #4 (12 mm) low-alloy weldable <strong>ASTM A706</strong> rebar space-frame
                    + 1/4&quot; (6.35 mm) mild steel gussets, 150 mm slewing ring, pillow blocks,
                    worm-gear slew w/ encoder, 2× 24V/48V 1500N–3000N feedback actuators, Grade 8
                    clevis pins, and ISO 9409-1 quick-change wrist.
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <div className="font-mono text-[10px] font-bold uppercase text-emerald-400">
                    Battery-Only vs H2 Drop-In
                  </div>
                  <p className="mt-1 text-slate-300">
                    Validate drive/arm/ROS 2 on the <strong>${batteryBom.batteryOnlyUsd.toLocaleString()}</strong>{' '}
                    48V 25Ah LiFePO4 test build, then bolt in the <strong>+${h2Bom.h2DropInDeltaUsd.toLocaleString()}</strong>{' '}
                    1.5 kW air-cooled PEM stack, 6.8L–9L 300-bar tank, dual-stage ~0.5 bar regulator,
                    12V/24V NC solenoid &amp; bidirectional 48V buck/boost for{' '}
                    <strong>${h2Bom.h2HybridUsd.toLocaleString()}</strong>.
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <div className="font-mono text-[10px] font-bold uppercase text-red-400">
                    STM32/ESP32 Hardware Safety Loop
                  </div>
                  <p className="mt-1 text-slate-300">
                    OS-bypassing STM32/ESP32 monitors highest-point H2 leak sensor, PEM stack
                    temperature, and dual-channel mushroom E-stop to immediately cut BOTH the 12V/24V
                    NC H2 solenoid valve and 48V 100A main contactor independently of RPi 5 / Jetson
                    ROS 2.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2">Subsystem</th>
                      <th className="px-3 py-2">Component</th>
                      <th className="px-3 py-2 text-center">Battery-Only</th>
                      <th className="px-3 py-2 text-center">H2-Hybrid</th>
                      <th className="px-3 py-2 text-right">USD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {h2Bom.items
                      .filter((i) => matches(`${i.sku} ${i.subsystem} ${i.name} ${i.spec}`))
                      .map((item) => (
                        <tr key={item.sku} className="bg-slate-950/50">
                          <td className="px-3 py-2 font-mono text-[11px] text-cyan-300">
                            {item.sku}
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] text-slate-400">
                            {item.subsystem}
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-100">{item.name}</div>
                            <div className="text-[11px] text-slate-400">{item.spec}</div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono">
                            {item.includedInBatteryOnly ? '✓' : '—'}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-emerald-300">
                            {item.includedInH2Hybrid ? '✓' : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-amber-300">
                            ${item.lineTotalUsd.toLocaleString('en-US')}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 5. Component Diagrams Index */}
          {(section === 'ALL' || section === 'DIAGRAMS') && (
            <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-base font-bold text-slate-100">
                    5. Seven Operational Component Design Diagrams
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('DIAGRAMS')}
                  className="rounded border border-cyan-500/50 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Open Interactive Diagrams Tab →
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {OPERATIONAL_DIAGRAMS.filter((d) =>
                  matches(`${d.id} ${d.title} ${d.subsystem} ${d.summary}`)
                ).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/80 p-3"
                  >
                    <div className="font-mono text-[10px] font-bold text-cyan-400">{d.id}</div>
                    <div className="text-xs font-bold text-slate-100">{d.title}</div>
                    <p className="mt-1 text-[11px] text-slate-400">{d.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
