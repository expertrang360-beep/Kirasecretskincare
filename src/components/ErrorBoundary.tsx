import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected storefront display error occurred.',
    };
  }

  componentDidCatch(error: unknown): void {
    console.error('Storefront UI boundary caught error:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-[#E6DFD5] rounded-xl p-8 text-center space-y-5">
          <p className="text-xs uppercase tracking-[0.18em] text-[#7C5C3E]">Kira Secret Skincare</p>
          <h1 className="font-display text-3xl text-[#1C1917]">Something went wrong</h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            {this.state.message || 'We encountered a temporary issue rendering this page.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.history.pushState({}, '', '/');
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] text-xs font-medium rounded-md hover:bg-[#332E2A]"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }
}
