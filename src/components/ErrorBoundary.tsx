import React from 'react';
import { LiquidButton } from './ui/button.tsx';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('GrahaGanita ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center gg-ambient-bg text-zinc-900 dark:text-zinc-100 p-6">
          <div className="max-w-md w-full p-6 rounded-[22px] gg-glass-panel space-y-4">
            <h1 className="font-serif text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Workspace Recovery</h1>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              GrahaGanita encountered an unexpected error while syncing or rendering data. Your local astronomical engine remains unaffected.
            </p>
            <div className="p-2.5 rounded-[12px] gg-data-well font-mono text-xs text-zinc-800 dark:text-zinc-200 break-all max-h-32 overflow-y-auto">
              {this.state.message}
            </div>
            <LiquidButton
              type="button"
              variant="primary"
              size="default"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              Reload Workstation
            </LiquidButton>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
