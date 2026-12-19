import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  label: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class SceneErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.label}] 3D scene crash:`, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-950 p-6 font-mono text-xs text-slate-300">
          <div className="max-w-lg rounded-lg border border-amber-500/40 bg-slate-900 p-4">
            <div className="font-semibold text-amber-300">
              {this.props.label} failed to initialize
            </div>
            <p className="mt-2 break-words text-slate-400">
              {this.state.error.message || 'WebGL context could not be created.'}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="mt-3 rounded border border-slate-700 px-3 py-1 text-slate-200 hover:bg-slate-800"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
