import React, { Component, ReactNode, Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Loader2 } from 'lucide-react';

function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.warn('Canvas 3D Error Caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="w-full h-full min-h-[200px] flex flex-col items-center justify-center p-6 bg-slate-950/80 border border-emerald-500/20 rounded-2xl text-center">
          <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-2">
            <span className="text-emerald-400 font-mono text-sm font-bold">2D</span>
          </div>
          <p className="text-slate-300 text-xs font-semibold">3D WebGL Fallback Active</p>
          <p className="text-slate-500 text-[11px] mt-1 max-w-xs">
            Operating in lightweight fallback mode while keeping all sustainability controls accessible.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

interface CanvasContainerProps {
  children: ReactNode;
  className?: string;
  camera?: any;
  shadows?: boolean;
  fallbackText?: string;
  staticFallback?: ReactNode;
}

export function CanvasLoadingFallback({ text = 'Loading 3D Scene...' }: { text?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-sm z-10">
      <Loader2 className="w-7 h-7 text-emerald-400 animate-spin mb-2" />
      <span className="text-[11px] uppercase tracking-widest text-emerald-400/80 font-mono">
        {text}
      </span>
    </div>
  );
}

export default function CanvasContainer({
  children,
  className = 'w-full h-full relative',
  camera = { position: [0, 0, 5], fov: 50 },
  shadows = false,
  fallbackText,
  staticFallback,
}: CanvasContainerProps) {
  const webglAvailable = useMemo(() => checkWebGLSupport(), []);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!webglAvailable) {
    return (
      <div className={className}>
        {staticFallback || (
          <div className="w-full h-full min-h-[180px] flex flex-col items-center justify-center p-4 bg-slate-950/90 border border-emerald-500/20 rounded-2xl text-center">
            <span className="text-emerald-400 font-mono text-xs font-bold mb-1">2D Compatibility View</span>
            <span className="text-slate-400 text-[11px]">WebGL is unavailable on this device.</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={staticFallback}>
        <Suspense fallback={<CanvasLoadingFallback text={fallbackText} />}>
          <Canvas
            camera={camera}
            shadows={shadows}
            dpr={prefersReducedMotion ? 1 : [1, 1.75]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            {children}
          </Canvas>
        </Suspense>
      </CanvasErrorBoundary>
    </div>
  );
}
