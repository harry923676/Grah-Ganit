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
        <div className="min-h-screen flex items-center justify-center bg-[#FBF9F5] dark:bg-[#11100E] text-[#1C1917] dark:text-[#F2EDE4] p-6">
          <div className="max-w-md w-full p-6 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/70 dark:bg-[#1A1815] space-y-4">
            <h1 className="font-serif text-2xl font-semibold">Workspace Recovery</h1>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] leading-relaxed">
              GrahaGanita encountered an unexpected error while syncing or rendering data. Your local astronomical engine remains unaffected.
            </p>
            <div className="p-2.5 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-white/70 dark:bg-[#141210] font-mono text-xs break-all max-h-32 overflow-y-auto">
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
