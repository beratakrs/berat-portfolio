'use client';

import { useEffect, useRef } from 'react';
import { SimulationBridge, useSimStore } from 'app/components/neural-network/controller';
import { InteractionManager, SceneController } from 'app/components/neural-network/scene';

/**
 * Thin React host that mounts the pure Three.js SceneController,
 * analytical InteractionManager, and live SimulationBridge.
 */
export function NeuralCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const controller = new SceneController(container);
    const bridge = new SimulationBridge(controller);
    const interaction = new InteractionManager(controller, {
      onHover: (nodeIdx) => bridge.setHoveredNode(nodeIdx),
      onSelect: (hitIdx) => {
        const current = useSimStore.getState().selectedNode;
        bridge.setSelectedNode(hitIdx !== null && hitIdx === current ? null : hitIdx);
      },
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        bridge.togglePlay();
      } else if (e.code === 'Escape') {
        bridge.setSelectedNode(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      interaction.dispose();
      bridge.dispose();
      controller.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      aria-label="3D Neural Network Visualization Canvas"
    />
  );
}
