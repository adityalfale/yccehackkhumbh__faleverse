import React from 'react';
import { AlertCircle } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected 3D rendering error.' };
  }

  componentDidCatch(error: Error) {
    // Keep visible in DevTools console for debugging
    console.error('[BioScope 3D Viewer Error]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-immerse-bg text-slate-200 space-y-3">
          <AlertCircle className="w-9 h-9 text-clinical" />
          <h3 className="font-heading font-bold text-base">3D Scene Failed to Render</h3>
          <p className="text-xs text-immerse-muted max-w-md font-mono break-words">
            {this.state.message}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            Retry Viewer
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
