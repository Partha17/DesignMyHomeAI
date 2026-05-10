"use client";

import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { CatalogItem, PlacedItem, Room } from "@/lib/types";
import { polygonCentroid, roomAabb } from "@/lib/geometry";

type ItemPair = { item: PlacedItem; cat: CatalogItem };

type Props = {
  room: Room;
  items: ItemPair[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, xMm: number, yMm: number) => void;
  onMoveEnd: () => void;
};

// Convert mm to scene meters; centre the room around origin.
const M = 1 / 1000;

export function Scene3D({
  room,
  items,
  selectedId,
  onSelect,
  onMove,
  onMoveEnd,
}: Props) {
  const aabb = useMemo(() => roomAabb(room), [room]);
  const centroid = useMemo(() => polygonCentroid(room.polygonMm), [room]);

  // Convert mm world -> scene meters, with room centred at (0,0,0).
  function toScene(xMm: number, yMm: number): [number, number] {
    return [(xMm - centroid.x) * M, (yMm - centroid.y) * M];
  }
  function fromScene(xM: number, zM: number): [number, number] {
    return [xM / M + centroid.x, zM / M + centroid.y];
  }

  // Build floor + wall meshes from polygon.
  const polyShape = useMemo(() => {
    const shape = new THREE.Shape();
    room.polygonMm.forEach((p, i) => {
      const [x, z] = toScene(p.x, p.y);
      if (i === 0) shape.moveTo(x, z);
      else shape.lineTo(x, z);
    });
    shape.closePath();
    return shape;
  }, [room]);

  const wallMeshes = useMemo(() => {
    const h = (room.ceilingHeightMm ?? 3000) * M;
    const t = 0.115;
    const out: { pos: [number, number, number]; size: [number, number, number]; rot: number }[] = [];
    const poly = room.polygonMm;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const [ax, az] = toScene(a.x, a.y);
      const [bx, bz] = toScene(b.x, b.y);
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const cx = (ax + bx) / 2;
      const cz = (az + bz) / 2;
      const angle = Math.atan2(dz, dx);
      out.push({
        pos: [cx, h / 2, cz],
        size: [len, h, t],
        rot: -angle,
      });
    }
    return out;
  }, [room]);

  const camDist = Math.max(aabb.w, aabb.h) * M * 1.1;

  return (
    <Canvas
      shadows
      camera={{ position: [camDist, camDist * 0.9, camDist], fov: 45 }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={["#0e1116"]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[10, 12, 6]}
        intensity={1.0}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <Environment preset="apartment" />

      {/* Floor */}
      <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0}>
        <shapeGeometry args={[polyShape]} />
        <meshStandardMaterial color="#cbb796" roughness={0.95} />
      </mesh>

      {/* Walls */}
      {wallMeshes.map((w, i) => (
        <mesh
          key={i}
          position={w.pos}
          rotation-y={w.rot}
          castShadow
          receiveShadow
        >
          <boxGeometry args={w.size} />
          <meshStandardMaterial
            color="#e6dfd2"
            roughness={0.9}
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Helper grid */}
      <Grid
        args={[40, 40]}
        cellSize={0.5}
        sectionSize={2}
        cellThickness={0.5}
        sectionThickness={1}
        cellColor="#262b34"
        sectionColor="#3a4150"
        fadeDistance={30}
        infiniteGrid
        position-y={0.001}
      />

      {/* Items */}
      {items.map(({ item, cat }) => {
        const [x, z] = toScene(item.positionMm.x, item.positionMm.y);
        const yRot = -(item.rotationDeg * Math.PI) / 180;
        return (
          <DraggableItem
            key={item.id}
            position={[x, 0, z]}
            yRot={yRot}
            width={cat.widthMm * M}
            depth={cat.depthMm * M}
            height={cat.heightMm * M}
            color={item.color ?? cat.defaultColor}
            selected={selectedId === item.id}
            onSelect={() => onSelect(item.id)}
            onDrag={(xM, zM) => {
              const [mmX, mmY] = fromScene(xM, zM);
              onMove(item.id, mmX, mmY);
            }}
            onDragEnd={onMoveEnd}
          />
        );
      })}

      <OrbitControls
        makeDefault
        enableDamping
        target={[0, 0.5, 0]}
        maxPolarAngle={Math.PI / 2 - 0.05}
      />
    </Canvas>
  );
}

function DraggableItem({
  position,
  yRot,
  width,
  depth,
  height,
  color,
  selected,
  onSelect,
  onDrag,
  onDragEnd,
}: {
  position: [number, number, number];
  yRot: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  selected: boolean;
  onSelect: () => void;
  onDrag: (xM: number, zM: number) => void;
  onDragEnd: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const [dragging, setDragging] = useState(false);
  const { gl } = useThree();
  const plane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    [],
  );
  const dragOffset = useRef(new THREE.Vector3());
  const intersection = useRef(new THREE.Vector3());

  function onPointerDown(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    onSelect();
    setDragging(true);
    (e.target as Element)?.setPointerCapture?.(e.pointerId);
    e.ray.intersectPlane(plane, intersection.current);
    dragOffset.current
      .copy(intersection.current)
      .sub(new THREE.Vector3(position[0], 0, position[2]));
    gl.domElement.style.cursor = "grabbing";
  }

  function onPointerMove(e: ThreeEvent<PointerEvent>) {
    if (!dragging) return;
    e.ray.intersectPlane(plane, intersection.current);
    const xM = intersection.current.x - dragOffset.current.x;
    const zM = intersection.current.z - dragOffset.current.z;
    onDrag(xM, zM);
  }

  function onPointerUp(e: ThreeEvent<PointerEvent>) {
    if (!dragging) return;
    setDragging(false);
    (e.target as Element)?.releasePointerCapture?.(e.pointerId);
    gl.domElement.style.cursor = "default";
    onDragEnd();
  }

  return (
    <group
      ref={groupRef}
      position={position}
      rotation-y={yRot}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerOver={() => (gl.domElement.style.cursor = "grab")}
      onPointerOut={() => {
        if (!dragging) gl.domElement.style.cursor = "default";
      }}
    >
      <mesh castShadow receiveShadow position-y={height / 2}>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={color} roughness={0.7} metalness={0.05} />
      </mesh>
      {selected ? (
        <mesh position-y={height + 0.02} rotation-x={-Math.PI / 2}>
          <ringGeometry
            args={[
              Math.max(width, depth) * 0.55,
              Math.max(width, depth) * 0.6,
              48,
            ]}
          />
          <meshBasicMaterial color="#6ea8ff" transparent opacity={0.9} />
        </mesh>
      ) : null}
    </group>
  );
}
