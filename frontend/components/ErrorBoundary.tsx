import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected UI error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F6F0] dark:bg-[#07110D]">
          <div className="max-w-md w-full rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
              Unable to Display View
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-medium hover:bg-[#065F46]"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
