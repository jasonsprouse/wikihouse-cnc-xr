import { useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  BookOpen,
  Cpu,
  Download,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  getOperationalDiagramSvg,
  OPERATIONAL_DIAGRAMS,
} from '../domain/diagrams/componentDiagrams';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { useAppStore } from '../state/useAppStore';

export function ComponentDiagramsView() {
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setRebarH2PowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const selectedId = useAppStore((s) => s.activeDiagramId);
  const setSelectedId = useAppStore((s) => s.setActiveDiagramId);

  const [selectedCalloutId, setSelectedCalloutId] = useState<string | null>(null);

  const spec =
    OPERATIONAL_DIAGRAMS.find((d) => d.id === selectedId) ?? OPERATIONAL_DIAGRAMS[0];
  const svgMarkup = getOperationalDiagramSvg(spec.id, powertrainMode);
  const activeCallout =
    spec.callouts.find((c) => c.id === selectedCalloutId) ?? spec.callouts[0];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-950">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-5 py-3">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            05 · Operational Component Design Diagrams ({OPERATIONAL_DIAGRAMS.length} Engineering Schematics)
          </div>
          <h2 className="font-display text-lg font-bold text-slate-100">
            {spec.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Synced Powertrain Toggle */}
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setRebarH2PowertrainMode('BATTERY_ONLY')}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                powertrainMode === 'BATTERY_ONLY'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Battery-Only ($3,200)
            </button>
            <button
              type="button"
              onClick={() => setRebarH2PowertrainMode('H2_HYBRID')}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                powertrainMode === 'H2_HYBRID'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              H2-Hybrid ($8,780)
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              triggerBrowserDownload(
                `${spec.id.toLowerCase()}-schematic.svg`,
                svgMarkup,
                'image/svg+xml'
              )
            }
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            Download Schematic (.svg)
          </button>

          <button
            type="button"
            onClick={() => openBayInXrLab('REBAR_H2_ARM')}
            className="flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-orange-400"
          >
            <Wrench className="h-3.5 w-3.5" />
            Open Bay 8 Rebar/H2 VR
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left: Diagram Selector List */}
        <aside className="flex flex-col border-r border-slate-800 bg-slate-950/80 p-3 lg:col-span-3 overflow-y-auto space-y-1.5">
          {OPERATIONAL_DIAGRAMS.map((d, idx) => {
            const active = d.id === spec.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelectedId(d.id);
                  setSelectedCalloutId(null);
                }}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-mono text-[10px] font-bold text-cyan-400">
                  DIAGRAM 0{idx + 1} · {d.id}
                </div>
                <div className="mt-0.5 text-xs font-bold">{d.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{d.subsystem}</div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setActiveTab('DOCS')}
            className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-200"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Open Full Build &amp; Cert Manual
          </button>
        </aside>

        {/* Center: Interactive Schematic + Callout Pins */}
        <div className="flex flex-col overflow-y-auto border-r border-slate-800 p-4 lg:col-span-6">
          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#020617] shadow-2xl">
            <div
              className="w-full [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
            {/* Interactive Callout Overlay Pins */}
            {spec.callouts.map((c, idx) => {
              const active = activeCallout?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCalloutId(c.id)}
                  style={{ left: `${c.xPct}%`, top: `${c.yPct}%` }}
                  title={`${c.label}: ${c.spec}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold shadow-lg transition ${
                    active
                      ? 'border-white bg-amber-400 text-slate-950 scale-110'
                      : 'border-cyan-400/70 bg-slate-950/90 text-cyan-200 hover:bg-cyan-500 hover:text-slate-950'
                  }`}
                >
                  #{idx + 1} {c.label}
                </button>
              );
            })}
          </div>

          {/* Active Callout Inspector */}
          {activeCallout && (
            <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-950/20 p-3">
              <div className="font-mono text-[10px] font-bold uppercase text-amber-400">
                Selected Callout Detail
              </div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">{activeCallout.label}</div>
              <div className="mt-0.5 text-xs text-slate-300">{activeCallout.spec}</div>
            </div>
          )}

          {/* Callout Quick Selector Badges */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {spec.callouts.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCalloutId(c.id)}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                  activeCallout?.id === c.id
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                }`}
              >
                {idx + 1}. {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Engineering Specs & Safety Gates */}
        <div className="flex flex-col space-y-4 overflow-y-auto p-4 lg:col-span-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="mb-1 font-mono text-[10px] font-bold uppercase text-cyan-400">
              Subsystem Architecture
            </div>
            <p className="text-xs leading-relaxed text-slate-300">{spec.summary}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-emerald-400">
              <Cpu className="h-3.5 w-3.5" />
              Key Engineering Specifications
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200">
              {spec.keySpecs.map((item) => (
                <li
                  key={item}
                  className="rounded border border-slate-800/80 bg-slate-950/70 px-2.5 py-1.5 font-mono text-[11px]"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-red-500/35 bg-red-950/20 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-red-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              Mandatory Certification &amp; Safety Gates
            </div>
            <ul className="space-y-1.5 text-xs text-red-100">
              {spec.safetyGates.map((gate) => (
                <li
                  key={gate}
                  className="rounded border border-red-500/30 bg-slate-950/80 px-2.5 py-1.5 text-[11px]"
                >
                  {gate}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[11px] text-slate-400">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-200">
              <BatteryCharging className="h-3.5 w-3.5 text-amber-400" />
              Synced Powertrain State
            </div>
            Active mode:{' '}
            <strong className="text-amber-300">
              {powertrainMode === 'H2_HYBRID'
                ? 'H2-Electric Hybrid ($8,780 USD)'
                : 'Battery-Only Test Build ($3,200 USD)'}
            </strong>
            . Toggling here updates Bay 8, BOM panels, and exported Shop-Floor Packets.
          </div>
        </div>
      </div>
    </div>
  );
}
