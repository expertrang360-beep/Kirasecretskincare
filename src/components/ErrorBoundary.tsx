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
      <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#141210] text-[#1C1917] dark:text-[#F3EFE9] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-8 text-center space-y-5">
          <p className="text-xs uppercase tracking-[0.18em] text-[#7C5C3E] dark:text-[#C8A47E]">
            Kira Secret Skincare
          </p>
          <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">Something went wrong</h1>
          <p className="text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            {this.state.message || 'We encountered a temporary issue rendering this page.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
              }}
              className="px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="px-5 py-2.5 border border-[#1C1917] dark:border-[#D6CFC5] text-[#1C1917] dark:text-[#F3EFE9] text-xs font-medium rounded-md hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] transition-colors"
            >
              Return to Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}

