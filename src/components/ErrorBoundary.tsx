import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('CreatorOps UI Error Boundary caught an exception:', error, errorInfo);
  }

  private handleReset = () => {
    // Data lives on the server, so reloading is all a recovery needs.
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg p-6">
          <div className="w-full max-w-sm space-y-4 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-warn" strokeWidth={1.75} />
            <div>
              <h2 className="display text-[24px] text-ink">This page hit an error</h2>
              <p className="mt-1 text-[13.5px] text-ink-muted">Your data is saved on the server. Reloading usually fixes it.</p>
            </div>
            <button onClick={this.handleReset} className="btn-primary h-9">
              <RefreshCw className="h-4 w-4" />
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
