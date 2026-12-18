import React, { useMemo, useEffect } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

interface WorldAnnotationProps {
  title: string;
  subtitle: string;
  lines: string[];
  anchor: [number, number, number];
  offset?: [number, number, number];
  accent?: string;
  visible?: boolean;
  onClose?: () => void;
}

/**
 * Pure 3D world-space annotation panel rendered as a high-DPI CanvasTexture sprite
 * with a thin leader line. Because it lives inside WebGL world space, BOTH left-eye
 * and right-eye stereo cameras render it accurately with consistent parallax—never
 * stretching a single flat HTML overlay across both eyes.
 */
export const WorldSpaceAnnotation: React.FC<WorldAnnotationProps> = ({
  title,
  subtitle,
  lines,
  anchor,
  offset = [1.05, 0.35, 0.2],
  accent = '#086B68',
  visible = true,
}) => {
  const panelPos: [number, number, number] = [
    anchor[0] + offset[0],
    anchor[1] + offset[1],
    anchor[2] + offset[2],
  ];

  const texture = useMemo(() => {
    const w = 640;
    const h = 250;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    // Dark translucent card with thin crisp border
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(12, 24, 33, 0.92)';
    const r = 16;
    ctx.beginPath();
    ctx.moveTo(r, 4);
    ctx.lineTo(w - r, 4);
    ctx.quadraticCurveTo(w - 4, 4, w - 4, r);
    ctx.lineTo(w - 4, h - r);
    ctx.quadraticCurveTo(w - 4, h - 4, w - r, h - 4);
    ctx.lineTo(r, h - 4);
    ctx.quadraticCurveTo(4, h - 4, 4, h - r);
    ctx.lineTo(4, r);
    ctx.quadraticCurveTo(4, 4, r, 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(141, 163, 176, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent strip
    ctx.fillStyle = accent;
    ctx.fillRect(4, 24, 6, h - 48);

    // Subtitle
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#8BC3C7';
    ctx.fillText(subtitle.toUpperCase(), 28, 46);

    // Title
    ctx.font = '700 32px Manrope, Inter, sans-serif';
    ctx.fillStyle = '#F6F7F8';
    ctx.fillText(title, 28, 86);

    // Divider
    ctx.strokeStyle = 'rgba(223, 229, 231, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, 102);
    ctx.lineTo(w - 28, 102);
    ctx.stroke();

    // Body lines (max 3 concise lines)
    ctx.font = '400 22px Inter, sans-serif';
    ctx.fillStyle = '#D6E0E4';
    lines.slice(0, 3).forEach((ln, idx) => {
      const clipped = ln.length > 52 ? `${ln.slice(0, 50)}…` : ln;
      ctx.fillText(clipped, 28, 140 + idx * 34);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, [title, subtitle, lines, accent]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  if (!visible) return null;

  return (
    <group>
      {/* Anchor pin */}
      <mesh position={anchor}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial color={accent} />
      </mesh>

      {/* Thin leader line */}
      <Line
        points={[anchor, panelPos]}
        color={accent}
        lineWidth={1.3}
        transparent
        opacity={0.8}
      />

      {/* World-space billboard sprite */}
      <sprite position={panelPos} scale={[1.45, 0.57, 1]}>
        <spriteMaterial map={texture} transparent depthTest={false} />
      </sprite>
    </group>
  );
};
