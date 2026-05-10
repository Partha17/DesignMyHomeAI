"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Stage,
  Layer,
  Image as KImage,
  Line,
  Circle,
  Text,
  Group,
} from "react-konva";
import type Konva from "konva";
import { useLiveQuery } from "dexie-react-hooks";
import { db, newId } from "@/lib/db";
import {
  type FloorPlan,
  type Point2D,
  type Project,
  ROOM_TYPE_LABELS,
  type Room,
  type RoomType,
} from "@/lib/types";
import { polygonArea, polygonCentroid } from "@/lib/geometry";
import { formatArea, MM_PER_FOOT } from "@/lib/units";
import { useUi } from "@/lib/store";
import { buildRoomsFromParsed } from "@/lib/floorplan-builder";
import type { ParsedFloorPlan } from "@/lib/parsers/types";

type Tool = "trace" | "calibrate" | "select";

export function FloorplanEditor({ projectId }: { projectId: string }) {
  const project = useLiveQuery(
    () => db().projects.get(projectId) as Promise<Project | undefined>,
    [projectId],
    undefined as Project | undefined,
  );
  const floorPlan = useLiveQuery(
    () =>
      (project?.floorPlanId
        ? db().floorPlans.get(project.floorPlanId)
        : Promise.resolve(undefined)) as Promise<FloorPlan | undefined>,
    [project?.floorPlanId],
    undefined as FloorPlan | undefined,
  );
  const unit = useUi((s) => s.unit);

  const stageRef = useRef<Konva.Stage | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 1000, h: 700 });

  // Pan + zoom (px coords).
  const [scale, setScale] = useState(0.5);
  const [origin, setOrigin] = useState({ x: 100, y: 100 });

  // Editor state
  const [tool, setTool] = useState<Tool>("trace");
  const [draft, setDraft] = useState<Point2D[]>([]);
  const [hover, setHover] = useState<Point2D | null>(null);
  const [pendingRoomType, setPendingRoomType] = useState<RoomType>("living");
  const [calibrate, setCalibrate] = useState<{
    points: Point2D[];
  }>({ points: [] });
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);

  // Resize stage to container
  useEffect(() => {
    function onResize() {
      const el = containerRef.current;
      if (!el) return;
      setSize({ w: el.clientWidth, h: el.clientHeight });
    }
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Load image element when floorPlan.imageDataUrl changes
  useEffect(() => {
    if (!floorPlan?.imageDataUrl) {
      setBgImage(null);
      return;
    }
    const img = new window.Image();
    img.onload = () => setBgImage(img);
    img.src = floorPlan.imageDataUrl;
  }, [floorPlan?.imageDataUrl]);

  // Ensure a floor-plan record exists once a project is loaded
  useEffect(() => {
    async function ensure() {
      if (!project) return;
      if (project.floorPlanId) return;
      const id = newId("fp");
      const fp: FloorPlan = {
        id,
        scaleMmPerPx: 20,
        walls: [],
        openings: [],
        rooms: [],
        updatedAt: Date.now(),
      };
      await db().floorPlans.put(fp);
      await db().projects.put({
        ...project,
        floorPlanId: id,
        updatedAt: Date.now(),
      });
    }
    ensure();
  }, [project]);

  const mmPerPx = floorPlan?.scaleMmPerPx ?? 20;

  // Convert mouse position (stage coords) to world (image px) via inverse pan/zoom.
  function toWorld(p: { x: number; y: number }) {
    return { x: (p.x - origin.x) / scale, y: (p.y - origin.y) / scale };
  }

  function snap(p: Point2D): Point2D {
    const stepPx = 50 / mmPerPx;
    return {
      x: Math.round(p.x / stepPx) * stepPx,
      y: Math.round(p.y / stepPx) * stepPx,
    };
  }

  function onStageClick(e: Konva.KonvaEventObject<MouseEvent>) {
    if (tool === "trace") {
      const pos = stageRef.current?.getPointerPosition();
      if (!pos) return;
      const w = snap(toWorld(pos));
      setDraft((d) => [...d, w]);
    } else if (tool === "calibrate") {
      const pos = stageRef.current?.getPointerPosition();
      if (!pos) return;
      const w = toWorld(pos);
      setCalibrate((c) => {
        if (c.points.length >= 2) return { points: [w] };
        return { points: [...c.points, w] };
      });
    }
  }

  function onMouseMove() {
    const pos = stageRef.current?.getPointerPosition();
    if (!pos) return;
    setHover(toWorld(pos));
  }

  function onWheel(e: Konva.KonvaEventObject<WheelEvent>) {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const direction = e.evt.deltaY > 0 ? 1 : -1;
    const factor = direction > 0 ? 1 / 1.1 : 1.1;
    const newScale = Math.min(8, Math.max(0.05, scale * factor));
    const world = toWorld(pointer);
    const newOrigin = {
      x: pointer.x - world.x * newScale,
      y: pointer.y - world.y * newScale,
    };
    setScale(newScale);
    setOrigin(newOrigin);
  }

  // Keyboard: Enter -> close polygon, Esc -> cancel
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Enter") {
        if (draft.length >= 3) saveRoom(draft, pendingRoomType);
        setDraft([]);
      } else if (e.key === "Escape") {
        setDraft([]);
        setCalibrate({ points: [] });
      } else if (e.key === "Backspace" && tool === "trace") {
        setDraft((d) => d.slice(0, -1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draft, pendingRoomType, tool]);

  async function saveRoom(points: Point2D[], type: RoomType) {
    if (!floorPlan) return;
    // Convert px coords to mm (and round to integer mm)
    const polygonMm = points.map((p) => ({
      x: Math.round(p.x * mmPerPx),
      y: Math.round(p.y * mmPerPx),
    }));
    const room: Room = {
      id: newId("rm"),
      type,
      name: ROOM_TYPE_LABELS[type],
      polygonMm,
      ceilingHeightMm: 3000,
    };
    const next: FloorPlan = {
      ...floorPlan,
      rooms: [...floorPlan.rooms, room],
      updatedAt: Date.now(),
    };
    await db().floorPlans.put(next);
  }

  async function deleteRoom(id: string) {
    if (!floorPlan) return;
    await db().floorPlans.put({
      ...floorPlan,
      rooms: floorPlan.rooms.filter((r) => r.id !== id),
      updatedAt: Date.now(),
    });
  }

  async function uploadImage(file: File) {
    const reader = new FileReader();
    reader.onload = async () => {
      if (!floorPlan) return;
      await db().floorPlans.put({
        ...floorPlan,
        imageDataUrl: reader.result as string,
        updatedAt: Date.now(),
      });
    };
    reader.readAsDataURL(file);
  }

  const [detectStatus, setDetectStatus] = useState<{
    state: "idle" | "running" | "error";
    message?: string;
    provider?: string;
    parsed?: ParsedFloorPlan;
  }>({ state: "idle" });

  async function autoDetectRooms() {
    if (!floorPlan?.imageDataUrl) {
      setDetectStatus({
        state: "error",
        message: "Upload a floor-plan image first.",
      });
      return;
    }
    setDetectStatus({ state: "running" });
    try {
      const res = await fetch("/api/parse-floor-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: floorPlan.imageDataUrl }),
      });
      const json = (await res.json()) as
        | {
            provider: string;
            parsed: ParsedFloorPlan;
          }
        | { error: string };
      if (!res.ok || "error" in json) {
        const msg = "error" in json ? json.error : "Detection failed";
        setDetectStatus({ state: "error", message: msg });
        return;
      }
      const newRooms = buildRoomsFromParsed(json.parsed);
      // Replace the detected rooms; user can manually re-trace if they prefer
      // their own polygons.
      await db().floorPlans.put({
        ...floorPlan,
        rooms: newRooms,
        scaleMmPerPx: floorPlan.scaleMmPerPx,
        updatedAt: Date.now(),
      });
      setDetectStatus({
        state: "idle",
        provider: json.provider,
        parsed: json.parsed,
      });
    } catch (err) {
      setDetectStatus({
        state: "error",
        message: err instanceof Error ? err.message : "Network error",
      });
    }
  }

  async function applyCalibration(realFeet: number) {
    if (!floorPlan || calibrate.points.length !== 2) return;
    const pxDist = Math.hypot(
      calibrate.points[1].x - calibrate.points[0].x,
      calibrate.points[1].y - calibrate.points[0].y,
    );
    if (!pxDist) return;
    const realMm = realFeet * MM_PER_FOOT;
    const newScale = realMm / pxDist;
    await db().floorPlans.put({
      ...floorPlan,
      scaleMmPerPx: newScale,
      updatedAt: Date.now(),
    });
    setCalibrate({ points: [] });
  }

  const draftPoints = useMemo(() => {
    const flat: number[] = [];
    for (const p of draft) flat.push(p.x, p.y);
    if (hover && tool === "trace") flat.push(hover.x, hover.y);
    return flat;
  }, [draft, hover, tool]);

  if (!project || !floorPlan) {
    return <div className="p-6 text-muted">Loading…</div>;
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Sidebar */}
      <aside className="flex w-72 shrink-0 flex-col gap-3 border-r border-border bg-panel/50 p-3 overflow-y-auto">
        <div>
          <div className="label">Tool</div>
          <div className="flex gap-1">
            {(["trace", "calibrate", "select"] as Tool[]).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTool(t);
                  setDraft([]);
                }}
                className={`flex-1 rounded-md border border-border px-2 py-1 text-xs capitalize ${
                  tool === t
                    ? "bg-accent text-bg"
                    : "bg-panel text-muted hover:text-text"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {tool === "trace" ? (
          <div>
            <div className="label">Room type for next polygon</div>
            <select
              className="input"
              value={pendingRoomType}
              onChange={(e) =>
                setPendingRoomType(e.target.value as RoomType)
              }
            >
              {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <div className="mt-2 text-xs text-muted">
              Click points around the room. Enter closes it.
              {draft.length > 0 ? ` (${draft.length} points)` : ""}
            </div>
          </div>
        ) : null}

        {tool === "calibrate" ? (
          <CalibratePanel
            points={calibrate.points}
            mmPerPx={mmPerPx}
            onApply={applyCalibration}
            onClear={() => setCalibrate({ points: [] })}
          />
        ) : null}

        <div>
          <div className="label">Background image (optional)</div>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadImage(f);
            }}
          />
          {floorPlan.imageDataUrl ? (
            <button
              className="btn mt-2 w-full text-xs"
              onClick={() =>
                db().floorPlans.put({
                  ...floorPlan,
                  imageDataUrl: undefined,
                  updatedAt: Date.now(),
                })
              }
            >
              Remove image
            </button>
          ) : null}
        </div>

        <div className="rounded-md border border-accent/40 bg-accent/5 p-2">
          <div className="label">Auto-detect rooms (AI)</div>
          <div className="text-[11px] text-muted mb-2">
            Reads room labels and printed dimensions from your floor-plan
            image and creates rectangle rooms you can nudge.
          </div>
          <button
            onClick={autoDetectRooms}
            disabled={
              !floorPlan.imageDataUrl || detectStatus.state === "running"
            }
            className="btn-primary w-full text-xs"
          >
            {detectStatus.state === "running"
              ? "Detecting…"
              : "Auto-detect rooms from image"}
          </button>
          {detectStatus.state === "error" ? (
            <div className="mt-2 rounded border border-danger/40 bg-danger/10 p-2 text-[11px] text-danger">
              {detectStatus.message}
            </div>
          ) : null}
          {detectStatus.parsed ? (
            <div className="mt-2 text-[11px] text-muted">
              Found {detectStatus.parsed.rooms.length} room
              {detectStatus.parsed.rooms.length === 1 ? "" : "s"} ·
              facing {detectStatus.parsed.facing} · confidence{" "}
              {(detectStatus.parsed.confidence * 100).toFixed(0)}%
              {detectStatus.provider ? ` · via ${detectStatus.provider}` : ""}
            </div>
          ) : null}
        </div>

        <div>
          <div className="label">
            Scale: {mmPerPx.toFixed(2)} mm / px
          </div>
          <div className="text-[11px] text-muted">
            Use the calibrate tool to set this from a known measurement on
            your plan image.
          </div>
        </div>

        <div className="mt-2 border-t border-border pt-2">
          <div className="label">Rooms ({floorPlan.rooms.length})</div>
          <ul className="space-y-1 text-xs">
            {floorPlan.rooms.map((r) => {
              const areaMm2 = polygonArea(r.polygonMm);
              return (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded border border-border bg-panel px-2 py-1"
                >
                  <div>
                    <div>{r.name}</div>
                    <div className="text-muted">
                      {formatArea(areaMm2, unit)}
                    </div>
                  </div>
                  <button
                    className="text-danger hover:underline"
                    onClick={() => deleteRoom(r.id)}
                  >
                    delete
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>

      {/* Canvas */}
      <div ref={containerRef} className="relative flex-1 bg-[#0e1116]">
        <Stage
          ref={stageRef}
          width={size.w}
          height={size.h}
          onClick={onStageClick}
          onMouseMove={onMouseMove}
          onWheel={onWheel}
          className="cursor-crosshair"
        >
          <Layer>
            <Group x={origin.x} y={origin.y} scaleX={scale} scaleY={scale}>
              {bgImage ? (
                <KImage image={bgImage} opacity={0.6} />
              ) : null}

              {/* Saved rooms */}
              {floorPlan.rooms.map((r) => {
                const ptsPx: number[] = [];
                for (const p of r.polygonMm)
                  ptsPx.push(p.x / mmPerPx, p.y / mmPerPx);
                const centroidPx = polygonCentroid(
                  r.polygonMm.map((p) => ({
                    x: p.x / mmPerPx,
                    y: p.y / mmPerPx,
                  })),
                );
                return (
                  <Group key={r.id}>
                    <Line
                      points={ptsPx}
                      closed
                      fill="rgba(110,168,255,0.10)"
                      stroke="#6ea8ff"
                      strokeWidth={2 / scale}
                    />
                    <Text
                      x={centroidPx.x - 60}
                      y={centroidPx.y - 8}
                      width={120}
                      align="center"
                      text={`${r.name}\n${formatArea(polygonArea(r.polygonMm), unit)}`}
                      fontSize={12 / scale}
                      fill="#e6e8ec"
                    />
                  </Group>
                );
              })}

              {/* Draft polygon */}
              {draftPoints.length >= 4 ? (
                <Line
                  points={draftPoints}
                  stroke="#f5a524"
                  strokeWidth={2 / scale}
                  dash={[8 / scale, 6 / scale]}
                />
              ) : null}
              {draft.map((p, i) => (
                <Circle
                  key={i}
                  x={p.x}
                  y={p.y}
                  radius={4 / scale}
                  fill="#f5a524"
                />
              ))}

              {/* Calibration */}
              {calibrate.points.map((p, i) => (
                <Circle
                  key={i}
                  x={p.x}
                  y={p.y}
                  radius={5 / scale}
                  fill="#3ecf8e"
                />
              ))}
              {calibrate.points.length === 2 ? (
                <Line
                  points={[
                    calibrate.points[0].x,
                    calibrate.points[0].y,
                    calibrate.points[1].x,
                    calibrate.points[1].y,
                  ]}
                  stroke="#3ecf8e"
                  strokeWidth={2 / scale}
                />
              ) : null}
            </Group>
          </Layer>
        </Stage>

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-border bg-panel/80 px-2 py-1 text-[11px] text-muted">
          Scroll to zoom · Drag with shift to pan (todo) · scale: {scale.toFixed(2)}x
        </div>
      </div>
    </div>
  );
}

function CalibratePanel({
  points,
  mmPerPx,
  onApply,
  onClear,
}: {
  points: Point2D[];
  mmPerPx: number;
  onApply: (realFeet: number) => void;
  onClear: () => void;
}) {
  const [feet, setFeet] = useState(10);
  const pxDist =
    points.length === 2
      ? Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)
      : 0;

  return (
    <div className="rounded-md border border-border bg-panel p-2">
      <div className="text-xs text-muted">
        Click two points on a known distance (e.g., a labelled wall) and
        type the real length in feet.
      </div>
      <div className="mt-2 text-xs">Points: {points.length}/2</div>
      {points.length === 2 ? (
        <div className="mt-1 text-xs text-muted">
          That line is {(pxDist * mmPerPx).toFixed(0)} mm at the current
          scale.
        </div>
      ) : null}
      <div className="mt-2 flex items-center gap-2">
        <input
          type="number"
          className="input"
          value={feet}
          onChange={(e) => setFeet(Number(e.target.value))}
        />
        <span className="text-xs text-muted">ft</span>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          disabled={points.length !== 2 || feet <= 0}
          onClick={() => onApply(feet)}
          className="btn-primary flex-1 text-xs"
        >
          Apply
        </button>
        <button onClick={onClear} className="btn flex-1 text-xs">
          Clear
        </button>
      </div>
    </div>
  );
}
