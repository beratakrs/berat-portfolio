"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef } from "react";
import { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { InspectablePartId } from "app/components/engine-3d/types/engine";

interface PartInspectionContextValue {
  activePartId: InspectablePartId | null;
  onHoverPart: (partId: InspectablePartId | null) => void;
  onClickPart: (partId: InspectablePartId) => void;
}

const PartInspectionContext = createContext<PartInspectionContextValue>({
  activePartId: null,
  onHoverPart: () => {},
  onClickPart: () => {},
});

export function PartInspectionProvider({
  activePartId,
  onHoverPart,
  onClickPart,
  children,
}: PartInspectionContextValue & { children: React.ReactNode }) {
  return (
    <PartInspectionContext.Provider value={{ activePartId, onHoverPart, onClickPart }}>
      {children}
    </PartInspectionContext.Provider>
  );
}

interface InteractivePartProps {
  partId: InspectablePartId;
  children: React.ReactNode;
}

const HIGHLIGHT_GOLD = new THREE.Color("#E9C46A");

interface SavedMaterialState {
  emissiveHex: number;
  emissiveIntensity: number;
}

/**
 * Wraps any 3D engine assembly so hovering or clicking highlights its meshes with
 * a warm #E9C46A gold rim/emissive sheen and surfaces its engineering info card.
 */
export function InteractivePart({ partId, children }: InteractivePartProps) {
  const { activePartId, onHoverPart, onClickPart } = useContext(PartInspectionContext);
  const groupRef = useRef<THREE.Group>(null);
  const savedMaterialsRef = useRef<Map<THREE.MeshStandardMaterial, SavedMaterialState>>(
    new Map()
  );
  const isHighlighted = activePartId === partId;

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    if (isHighlighted) {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.userData?.skipPartHighlight) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            const std = m as THREE.MeshStandardMaterial;
            if (
              std &&
              std.emissive &&
              !std.userData?.skipPartHighlight &&
              !std.userData?.isThermalActive
            ) {
              if (!savedMaterialsRef.current.has(std)) {
                savedMaterialsRef.current.set(std, {
                  emissiveHex: std.emissive.getHex(),
                  emissiveIntensity: std.emissiveIntensity ?? 1,
                });
              }
              std.emissive.copy(HIGHLIGHT_GOLD);
              std.emissiveIntensity = 0.44;
            }
          });
        }
      });
    } else if (savedMaterialsRef.current.size > 0) {
      savedMaterialsRef.current.forEach((saved, mat) => {
        mat.emissive.setHex(saved.emissiveHex);
        mat.emissiveIntensity = saved.emissiveIntensity;
      });
      savedMaterialsRef.current.clear();
    }
  }, [isHighlighted, children]);

  useEffect(() => {
    const mapRef = savedMaterialsRef.current;
    return () => {
      mapRef.forEach((saved, mat) => {
        mat.emissive.setHex(saved.emissiveHex);
        mat.emissiveIntensity = saved.emissiveIntensity;
      });
      mapRef.clear();
    };
  }, []);

  const handlePointerOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (typeof document !== "undefined") {
        document.body.style.cursor = "pointer";
      }
      onHoverPart(partId);
    },
    [onHoverPart, partId]
  );

  const handlePointerOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
      onHoverPart(null);
    },
    [onHoverPart]
  );

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onClickPart(partId);
    },
    [onClickPart, partId]
  );

  return (
    <group
      ref={groupRef}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {children}
    </group>
  );
}
