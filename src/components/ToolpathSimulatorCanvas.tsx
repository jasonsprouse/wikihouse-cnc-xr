import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  computeToolpathStats,
  extractLaserToolpathSegments,
  extractWoodToolpathSegments,
  TOOLPATH_LAYER_META,
  type ToolpathSegment,
} from '../domain/cam/toolpathSimulator';
import { getPostProcessorSpec, type PostProcessorId } from '../domain/exporters/postProcessors';
import type { LaserNestedSheet } from '../domain/makerspace/types';
import type { NestedSheet, NestingOptions } from '../domain/skylark/types';

export interface ToolpathSimulatorCanvasProps {
  mode: 'WOOD_CNC' | 'LASER';
  woodSheet?: NestedSheet;
  nestingOptions?: NestingOptions;
  laserSheet?: LaserNestedSheet;
  postProcessorId: PostProcessorId;
}

export function ToolpathSimulatorCanvas({
  mode,
  woodSheet,
  nestingOptions,
  laserSheet,
  postProcessorId,
}: ToolpathSimulatorCanvasProps) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [speed, setSpeed] = useState<1 | 5 | 20>(5);
  const [kerfMm, setKerfMm] = useState(0.18);
  const [leadInMm, setLeadInMm] = useState(3.0);

  const lastTimeRef = useRef<number | null>(null);

  const segments = useMemo<ToolpathSegment[]>(() => {
    if (mode === 'WOOD_CNC' && woodSheet && nestingOptions) {
      return extractWoodToolpathSegments(woodSheet, nestingOptions);
    }
    if (mode === 'LASER' && laserSheet) {
      return extractLaserToolpathSegments(laserSheet, kerfMm, leadInMm);
    }
    return [];
  }, [mode, woodSheet, nestingOptions, laserSheet, kerfMm, leadInMm]);

  const stats = useMemo(() => computeToolpathStats(segments), [segments]);
  const postSpec = getPostProcessorSpec(postProcessorId);

  const sheetWidth =
    mode === 'WOOD_CNC'
      ? woodSheet?.sheetWidthMm ?? 2440
      : laserSheet?.sheetWidthMm ?? 2500;
  const sheetHeight =
    mode === 'WOOD_CNC'
      ? woodSheet?.sheetHeightMm ?? 1220
      : laserSheet?.sheetHeightMm ?? 1250;
  const sheetCode =
    mode === 'WOOD_CNC'
      ? woodSheet?.sheetCode ?? 'SH-001'
      : laserSheet?.sheetCode ?? 'LSR-01';

  // Reset playback when sheet changes
  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    lastTimeRef.current = null;
  }, [sheetCode, mode]);

  useEffect(() => {
    if (!playing) {
      lastTimeRef.current = null;
      return;
    }
    let rafId = 0;
    const baseSec = Math.max(8, Math.min(35, stats.estimatedDurationSec / 12));

    const tick = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = Math.min(0.1, (now - lastTimeRef.current) / 1000);
        setProgress((prev) => {
          const next = prev + (dt * speed) / baseSec;
          if (next >= 1) {
            setPlaying(false);
            return 1;
          }
          return next;
        });
      }
      lastTimeRef.current = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, stats.estimatedDurationSec]);

  const activeSegIdx =
    segments.length === 0
      ? 0
      : Math.min(segments.length - 1, Math.floor(progress * segments.length));
  const activeSeg = segments[activeSegIdx];
  const localT =
    segments.length === 0 ? 0 : (progress * segments.length) % 1;

  const headX = activeSeg
    ? activeSeg.x1 + (activeSeg.x2 - activeSeg.x1) * (progress >= 1 ? 1 : localT)
    : 0;
  const headY = activeSeg
    ? activeSeg.y1 + (activeSeg.y2 - activeSeg.y1) * (progress >= 1 ? 1 : localT)
    : 0;
  const headZ = activeSeg ? activeSeg.zMm : 25;

  const completedSegments = useMemo(() => {
    if (segments.length === 0) return [];
    const endIdx = progress >= 1 ? segments.length : activeSegIdx;
    return segments.slice(0, endIdx);
  }, [segments, activeSegIdx, progress]);

  const toSvgY = (yMm: number) => sheetHeight - yMm;

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return `${m}m ${String(s).padStart(2, '0')}s`;
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden p-4">
      {/* Top Transport & Simulator Controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (progress >= 1) setProgress(0);
              setPlaying((p) => !p);
            }}
            disabled={segments.length === 0}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-40 ${
              playing
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
            }`}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : progress >= 1 ? 'Replay' : 'Play Toolpath'}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setProgress(0);
            }}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          {/* Speed Selector 1x / 5x / 20x */}
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[10px]">
            {([1, 5, 20] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`rounded px-2 py-1 font-bold transition ${
                  speed === sp
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          {mode === 'LASER' && (
            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-300">
              <label className="flex items-center gap-1">
                <span>Kerf:</span>
                <input
                  type="number"
                  step={0.02}
                  min={0.08}
                  max={0.5}
                  value={kerfMm}
                  onChange={(e) => setKerfMm(Math.max(0.05, Number(e.target.value) || 0.18))}
                  className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-cyan-300"
                />
                <span>mm</span>
              </label>
              <label className="flex items-center gap-1">
                <span>Lead-In:</span>
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  max={10}
                  value={leadInMm}
                  onChange={(e) => setLeadInMm(Math.max(0.5, Number(e.target.value) || 3))}
                  className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-amber-300"
                />
                <span>mm</span>
              </label>
            </div>
          )}
        </div>

        {/* 0..100% Scrub Slider */}
        <div className="flex min-w-[240px] flex-1 items-center gap-3">
          <input
            type="range"
            aria-label="Toolpath Scrub Progress"
            min={0}
            max={100}
            step={0.5}
            value={+(progress * 100).toFixed(1)}
            onChange={(e) => {
              setPlaying(false);
              setProgress(Number(e.target.value) / 100);
            }}
            className="w-full accent-cyan-400"
          />
          <span className="w-14 text-right font-mono text-xs font-bold text-cyan-300">
            {Math.round(progress * 100)}%
          </span>
        </div>

        <div className="font-mono text-[10px] text-slate-400">
          Post: <span className="font-bold text-amber-300">{postSpec.shortLabel}</span> (
          {postSpec.fileExtension})
        </div>
      </div>

      {/* Main Simulator Grid: Viewport + Layer Order & Live Stats */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 2D Animated Toolpath Viewport */}
        <div className="relative flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#050912] p-3 lg:col-span-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="font-bold text-slate-200">
              {sheetCode} · {mode === 'WOOD_CNC' ? 'WikiHouse 7-Layer CNC Toolpath' : 'Laser Lead-In & Kerf Offset Toolpath'}
            </span>
            <span className="flex items-center gap-2 text-cyan-300">
              <Crosshair className="h-3.5 w-3.5" />
              X {headX.toFixed(1)} · Y {headY.toFixed(1)} · Z {headZ.toFixed(1)} mm
              {activeSeg && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
                  style={{ backgroundColor: activeSeg.color }}
                >
                  {activeSeg.layer}
                </span>
              )}
            </span>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            {segments.length > 0 ? (
              <svg
                viewBox={`-35 -35 ${sheetWidth + 70} ${sheetHeight + 70}`}
                className="max-h-full w-full select-none"
              >
                {/* Sheet Boundary */}
                <rect
                  x={0}
                  y={0}
                  width={sheetWidth}
                  height={sheetHeight}
                  fill="#0b1220"
                  stroke="#ef4444"
                  strokeWidth={4}
                  strokeDasharray="10 6"
                />

                {/* Dimmed Ghost Parts */}
                {mode === 'WOOD_CNC' &&
                  woodSheet?.parts.map((p) => (
                    <rect
                      key={`ghost-${p.part.partUid}`}
                      x={p.xMm}
                      y={sheetHeight - p.yMm - p.placedHeightMm}
                      width={p.placedWidthMm}
                      height={p.placedHeightMm}
                      fill="rgba(215, 178, 124, 0.08)"
                      stroke="#334155"
                      strokeWidth={1.5}
                    />
                  ))}
                {mode === 'LASER' &&
                  laserSheet?.parts.map((p) => (
                    <rect
                      key={`lghost-${p.part.partUid}`}
                      x={p.xMm}
                      y={sheetHeight - p.yMm - p.placedHeightMm}
                      width={p.placedWidthMm}
                      height={p.placedHeightMm}
                      fill="rgba(56, 189, 248, 0.08)"
                      stroke="#334155"
                      strokeWidth={1.5}
                    />
                  ))}

                {/* Full Preview Faint Toolpath Lines */}
                {segments.map((seg) =>
                  seg.motionType === 'RAPID' ? null : (
                    <line
                      key={`plan-${seg.id}`}
                      x1={seg.x1}
                      y1={toSvgY(seg.y1)}
                      x2={seg.x2}
                      y2={toSvgY(seg.y2)}
                      stroke={seg.color}
                      strokeOpacity={0.2}
                      strokeWidth={2}
                    />
                  )
                )}

                {/* Completed Simulated Segments */}
                {completedSegments.map((seg) => {
                  if (seg.motionType === 'RAPID') {
                    return (
                      <line
                        key={seg.id}
                        x1={seg.x1}
                        y1={toSvgY(seg.y1)}
                        x2={seg.x2}
                        y2={toSvgY(seg.y2)}
                        stroke="#64748b"
                        strokeWidth={1.4}
                        strokeDasharray="6 6"
                      />
                    );
                  }
                  if (seg.motionType === 'PLUNGE') {
                    return (
                      <circle
                        key={seg.id}
                        cx={seg.x1}
                        cy={toSvgY(seg.y1)}
                        r={seg.isDogBone ? 6 : 4}
                        fill={seg.color}
                      />
                    );
                  }
                  return (
                    <line
                      key={seg.id}
                      x1={seg.x1}
                      y1={toSvgY(seg.y1)}
                      x2={seg.x2}
                      y2={toSvgY(seg.y2)}
                      stroke={seg.isHoldingTab ? '#facc15' : seg.color}
                      strokeWidth={seg.motionType === 'LEAD_IN' ? 4 : seg.isHoldingTab ? 5.5 : 3.2}
                    />
                  );
                })}

                {/* Active Partially Cut Segment */}
                {activeSeg && progress > 0 && progress < 1 && (
                  <line
                    x1={activeSeg.x1}
                    y1={toSvgY(activeSeg.y1)}
                    x2={headX}
                    y2={toSvgY(headY)}
                    stroke={activeSeg.motionType === 'RAPID' ? '#94a3b8' : '#22d3ee'}
                    strokeWidth={4.5}
                  />
                )}

                {/* Animated Spindle / Laser Head Crosshair */}
                <g transform={`translate(${headX}, ${toSvgY(headY)})`}>
                  <circle
                    r={22}
                    fill="none"
                    stroke={activeSeg?.motionType === 'RAPID' ? '#94a3b8' : '#22d3ee'}
                    strokeWidth={3}
                  />
                  <line x1={-34} y1={0} x2={34} y2={0} stroke="#f8fafc" strokeWidth={2.5} />
                  <line x1={0} y1={-34} x2={0} y2={34} stroke="#f8fafc" strokeWidth={2.5} />
                  <circle
                    r={7}
                    fill={activeSeg?.motionType === 'RAPID' ? '#f59e0b' : '#22d3ee'}
                  />
                </g>
              </svg>
            ) : (
              <div className="text-sm text-slate-500">
                Select a nested sheet to simulate toolpath.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Layer Sequence Legend & Live Telemetry Stats */}
        <div className="flex flex-col space-y-3 overflow-y-auto lg:col-span-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 font-mono text-xs">
            <div>
              <div className="text-[10px] text-slate-400">CUT LENGTH</div>
              <div className="text-base font-bold text-emerald-400">
                {(stats.cutLengthMm / 1000).toFixed(2)} m
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">RAPID TRAVEL</div>
              <div className="text-base font-bold text-slate-300">
                {(stats.rapidLengthMm / 1000).toFixed(2)} m
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">EST. RUNTIME</div>
              <div className="text-base font-bold text-cyan-300">
                {formatDuration(stats.estimatedDurationSec)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">
                {mode === 'WOOD_CNC' ? 'TABS / DOG-BONES' : 'LEAD-INS / KERF'}
              </div>
              <div className="text-base font-bold text-amber-300">
                {mode === 'WOOD_CNC'
                  ? `${stats.holdingTabsCount} / ${stats.dogBonesCount}`
                  : `${stats.leadInCount} / ${kerfMm} mm`}
              </div>
            </div>
          </div>

          <div className="flex-1 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {mode === 'WOOD_CNC'
                ? 'WikiHouse 7-Layer Execution Order'
                : 'Laser Cut & Kerf Offset Sequence'}
            </div>
            <div className="space-y-2">
              {stats.layerBreakdown.map((lb) => {
                const isActiveLayer = activeSeg?.layer === lb.layer && progress > 0 && progress < 1;
                return (
                  <div
                    key={lb.layer}
                    className={`rounded-lg border p-2.5 font-mono text-[11px] transition ${
                      isActiveLayer
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : 'border-slate-800 bg-slate-950/75'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-bold text-slate-100">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: lb.color }}
                        />
                        {lb.label}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {lb.segmentCount} moves
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                      <span>{(lb.cutLengthMm / 1000).toFixed(2)} m cut</span>
                      <span>{lb.durationSec.toFixed(1)} s</span>
                    </div>
                  </div>
                );
              })}

              {mode === 'WOOD_CNC' && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-2.5 font-mono text-[10px] text-amber-200">
                  Yellow bridges on Stage 5 represent 14 mm holding tabs (Z=-3.0 mm) keeping parts locked until final break-out.
                </div>
              )}
              {mode === 'LASER' && (
                <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 p-2.5 font-mono text-[10px] text-cyan-200">
                  Amber lead-ins ({leadInMm} mm) pierce off the cut line; inner holes offset -{kerfMm / 2} mm and outer profiles +{kerfMm / 2} mm.
                </div>
              )}
              {Object.keys(TOOLPATH_LAYER_META).length === 0 && null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
