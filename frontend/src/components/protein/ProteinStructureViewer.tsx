import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Move,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { ProteinColorScheme, ProteinRepresentation } from '../../types/protein';
import { getPlddtHex } from '../../utils/proteinColoring';

interface ViewerLike {
  addModel: (data: string, format: string) => unknown;
  removeAllModels: () => void;
  removeAllSurfaces: () => void;
  removeAllLabels: () => void;
  setStyle: (sel: Record<string, unknown>, style: Record<string, unknown>) => void;
  addSurface: (
    type: unknown,
    style: Record<string, unknown>,
    atomsel?: Record<string, unknown>,
  ) => unknown;
  setBackgroundColor: (color: string, alpha?: number) => void;
  zoomTo: (sel?: Record<string, unknown>, animationDuration?: number, fixedPath?: boolean) => void;
  center: (sel?: Record<string, unknown>, animationDuration?: number) => void;
  zoom: (factor: number, animationDuration?: number) => void;
  resize: () => void;
  render: () => void;
  clear: () => void;
}

interface ThreeDMolModuleLike {
  createViewer: (element: HTMLElement, config?: Record<string, unknown>) => ViewerLike;
  SurfaceType?: {
    VDW?: unknown;
    SAS?: unknown;
    MS?: unknown;
  };
  default?: {
    createViewer?: (element: HTMLElement, config?: Record<string, unknown>) => ViewerLike;
    SurfaceType?: {
      VDW?: unknown;
      SAS?: unknown;
      MS?: unknown;
    };
  };
}

export interface ProteinStructureViewerProps {
  pdbData: string | null;
  structureKey?: string | null;
  representation: ProteinRepresentation;
  colorScheme: ProteinColorScheme;
  confidenceAllowed?: boolean;
  heightClass?: string;
  onViewerError?: (message: string) => void;
  onReady?: () => void;
}

function resolveColorSpec(
  scheme: ProteinColorScheme,
  confidenceAllowed: boolean,
): Record<string, unknown> {
  // Never color experimental or unknown-provenance B-factors as pLDDT confidence
  const effective: ProteinColorScheme =
    scheme === 'confidence' && !confidenceAllowed ? 'rainbow' : scheme;

  if (effective === 'confidence') {
    return {
      colorfunc: (atom: { b?: number }) => getPlddtHex(atom?.b),
    };
  }
  if (effective === 'rainbow') return { color: 'spectrum' };
  if (effective === 'secondary') return { colorscheme: 'ssPyMol' };
  if (effective === 'chain') return { colorscheme: 'chain' };
  return { colorscheme: 'default' }; // Element (CPK/Jmol)
}

function applyRepresentation(
  viewer: ViewerLike,
  mod: ThreeDMolModuleLike,
  representation: ProteinRepresentation,
  colorScheme: ProteinColorScheme,
  confidenceAllowed: boolean,
): void {
  const colorSpec = resolveColorSpec(colorScheme, confidenceAllowed);
  const surfaceColorSpec =
    colorScheme === 'rainbow'
      ? { colorscheme: 'default', opacity: 0.86 }
      : { ...colorSpec, opacity: 0.86 };

  viewer.removeAllSurfaces();
  viewer.setStyle({}, {});

  if (representation === 'cartoon') {
    viewer.setStyle(
      {},
      {
        cartoon: {
          ...colorSpec,
          thickness: 0.36,
        },
      },
    );
    // Display non-water HETATM ligands subtly as sticks when present
    viewer.setStyle(
      { hetflag: true, invert: false },
      { stick: { radius: 0.14, colorscheme: 'default' } },
    );
    viewer.setStyle({ resn: ['HOH', 'WAT'] }, {});
  } else if (representation === 'stick') {
    viewer.setStyle(
      {},
      {
        stick: {
          radius: 0.15,
          ...colorSpec,
        },
      },
    );
  } else if (representation === 'sphere') {
    viewer.setStyle(
      {},
      {
        sphere: {
          scale: 0.88,
          ...colorSpec,
        },
      },
    );
  } else if (representation === 'surface') {
    viewer.setStyle(
      { hetflag: false },
      {
        cartoon: {
          ...colorSpec,
          thickness: 0.26,
        },
      },
    );
    const sasType = mod.SurfaceType?.SAS ?? mod.default?.SurfaceType?.SAS ?? 2;
    viewer.addSurface(sasType, surfaceColorSpec, { resn: ['HOH', 'WAT'], invert: true });
  }

  viewer.render();
}

/**
 * Fits the loaded protein comfortably inside the viewport with visual padding so
 * larger multi-domain or surface-rendered structures are never clipped at edges.
 */
function fitStructureToViewport(
  viewer: ViewerLike,
  representation: ProteinRepresentation,
  animate = false,
): void {
  const padFactor = representation === 'surface' || representation === 'sphere' ? 0.72 : 0.78;
  const dur = animate ? 220 : 0;
  viewer.resize();
  viewer.center({}, 0);
  viewer.zoomTo({}, dur);
  viewer.zoom(padFactor, dur);
  viewer.render();
}

export const ProteinStructureViewer: React.FC<ProteinStructureViewerProps> = ({
  pdbData,
  structureKey,
  representation,
  colorScheme,
  confidenceAllowed = false,
  heightClass = 'h-[450px] sm:h-[520px] lg:h-[560px]',
  onViewerError,
  onReady,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ViewerLike | null>(null);
  const modRef = useRef<ThreeDMolModuleLike | null>(null);
  const hasModelRef = useRef(false);
  const representationRef = useRef<ProteinRepresentation>(representation);

  representationRef.current = representation;

  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Initialize 3Dmol.js viewer once and release WebGL context strictly on unmount
  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return undefined;

    const setup = async () => {
      try {
        setInitializing(true);
        setInitError(null);
        const imported = (await import('3dmol')) as unknown as ThreeDMolModuleLike;
        if (cancelled) return;

        const createViewer = imported.createViewer ?? imported.default?.createViewer;
        if (typeof createViewer !== 'function') {
          throw new Error('3Dmol.js createViewer API was not found in the loaded module.');
        }

        host.innerHTML = '';
        const viewer = createViewer(host, {
          backgroundColor: '#0B1720',
          antialias: true,
          disableFog: false,
        });
        viewer.setBackgroundColor('#0B1720', 1);

        modRef.current = imported;
        viewerRef.current = viewer;
        setInitializing(false);
        onReady?.();
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? `3Dmol.js viewer initialization failed: ${err.message}`
            : 'Unable to initialize WebGL molecular viewer.';
        setInitError(msg);
        setInitializing(false);
        onViewerError?.(msg);
      }
    };

    setup();

    // Responsive canvas sizing without overriding user camera rotation/zoom
    const ro = new ResizeObserver(() => {
      if (viewerRef.current) {
        try {
          viewerRef.current.resize();
          viewerRef.current.render();
        } catch {
          // ignore resize errors during teardown
        }
      }
    });
    ro.observe(host);

    return () => {
      cancelled = true;
      ro.disconnect();
      const v = viewerRef.current;
      viewerRef.current = null;
      hasModelRef.current = false;
      if (v) {
        try {
          v.removeAllSurfaces();
          v.removeAllLabels();
          v.removeAllModels();
          v.clear();
        } catch {
          // ignore cleanup exceptions
        }
      }
      if (host) {
        const canvases = host.querySelectorAll('canvas');
        canvases.forEach((canvas) => {
          try {
            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
            gl?.getExtension('WEBGL_lose_context')?.loseContext();
          } catch {
            // ignore context release errors
          }
        });
        host.innerHTML = '';
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load actual PDB coordinates and auto-fit camera ONLY when structure changes
  useEffect(() => {
    const viewer = viewerRef.current;
    const mod = modRef.current;
    if (!viewer || !mod || initializing) return;

    let raf1 = 0;
    let raf2 = 0;

    try {
      setInitError(null);
      viewer.removeAllSurfaces();
      viewer.removeAllLabels();
      viewer.removeAllModels();
      hasModelRef.current = false;

      if (!pdbData) {
        viewer.render();
        return undefined;
      }

      viewer.addModel(pdbData, 'pdb');
      hasModelRef.current = true;
      applyRepresentation(viewer, mod, representation, colorScheme, confidenceAllowed);

      // Wait two animation frames so responsive layout & WebGL viewport bounds are finalized
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          if (viewerRef.current && hasModelRef.current) {
            fitStructureToViewport(viewerRef.current, representationRef.current, false);
          }
        });
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? `Failed to parse or render PDB coordinates: ${err.message}`
          : 'Failed to render PDB structure.';
      setInitError(msg);
      onViewerError?.(msg);
    }

    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
    // Intentionally omit representation/colorScheme so user zoom & rotation are preserved on style changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdbData, structureKey, initializing]);

  // Re-apply style & color scheme without resetting user-controlled rotation or zoom
  useEffect(() => {
    const viewer = viewerRef.current;
    const mod = modRef.current;
    if (!viewer || !mod || !hasModelRef.current) return;
    try {
      applyRepresentation(viewer, mod, representation, colorScheme, confidenceAllowed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to apply visualization style.';
      onViewerError?.(msg);
    }
  }, [representation, colorScheme, confidenceAllowed, onViewerError]);

  // Refit cleanly on fullscreen enter & exit
  useEffect(() => {
    const onFsChange = () => {
      const entered = document.fullscreenElement === wrapperRef.current;
      setIsFullscreen(entered);
      window.setTimeout(() => {
        if (viewerRef.current && hasModelRef.current) {
          try {
            fitStructureToViewport(viewerRef.current, representationRef.current, false);
          } catch {
            // ignore
          }
        }
      }, 120);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleReset = useCallback(() => {
    if (!viewerRef.current || !hasModelRef.current) return;
    fitStructureToViewport(viewerRef.current, representationRef.current, true);
  }, []);

  const handleZoom = useCallback((factor: number) => {
    if (!viewerRef.current || !hasModelRef.current) return;
    viewerRef.current.zoom(factor, 140);
    viewerRef.current.render();
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen API unavailable in this context
    }
  }, []);

  const effectiveColorLabel =
    colorScheme === 'confidence' && !confidenceAllowed ? 'rainbow' : colorScheme;

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${
        isFullscreen
          ? 'h-screen rounded-none border-0'
          : `${heightClass} rounded-lg border border-[#1a3340]`
      } bg-[#0B1720] overflow-hidden select-none`}
      data-testid="protein-structure-viewer"
    >
      {/* 3Dmol WebGL Host */}
      <div
        ref={hostRef}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D protein structure canvas"
      />

      {/* Initializing Overlay */}
      {initializing && !initError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1720] text-[#b4cad4] gap-2 text-xs font-mono">
          <Loader2 className="w-5 h-5 animate-spin text-[#20A69B]" />
          <span>Initializing 3Dmol.js WebGL viewer...</span>
        </div>
      )}

      {/* Initialization Error Overlay */}
      {initError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1720] px-6 text-center gap-2">
          <AlertCircle className="w-7 h-7 text-[#C95252]" />
          <div className="text-sm font-heading font-semibold text-white">Viewer Unavailable</div>
          <p className="text-xs text-[#9eb8c0] max-w-md">{initError}</p>
        </div>
      )}

      {/* Waiting State */}
      {!initializing && !initError && !pdbData && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1720]/90 px-6 text-center gap-2 text-xs text-[#8eaab5] pointer-events-none">
          <span>Select a demonstration structure or import a local .pdb file.</span>
        </div>
      )}

      {/* Camera Control Overlay */}
      {!initializing && !initError && pdbData && (
        <>
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-md bg-[#071117]/88 border border-[#243d4d] p-1 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => handleZoom(1.25)}
              className="p-1.5 rounded text-[#c5d7de] hover:text-white hover:bg-[#162b38] transition-colors"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(0.8)}
              className="p-1.5 rounded text-[#c5d7de] hover:text-white hover:bg-[#162b38] transition-colors"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="p-1.5 rounded text-[#c5d7de] hover:text-white hover:bg-[#162b38] transition-colors"
              title="Reset & refit camera"
              aria-label="Reset camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-1.5 rounded text-[#c5d7de] hover:text-white hover:bg-[#162b38] transition-colors"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="absolute bottom-2.5 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#9bb3bf] pointer-events-none">
            <span className="inline-flex items-center gap-1.5 bg-[#071117]/82 border border-[#1d3442] px-2 py-0.5 rounded">
              <Move className="w-3 h-3 text-[#20A69B]" />
              Drag rotate · Scroll/Pinch zoom · Right-drag or Shift+drag pan
            </span>
            <span className="bg-[#071117]/82 border border-[#1d3442] px-2 py-0.5 rounded uppercase">
              {representation} · {effectiveColorLabel === 'confidence' ? 'pLDDT confidence' : effectiveColorLabel}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
