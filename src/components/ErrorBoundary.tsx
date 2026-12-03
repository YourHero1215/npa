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

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing North Pole scores.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed.error) {
          friendly = `Database ${parsed.operationType || 'sync'} issue: ${parsed.error}`;
        }
      } catch {
        friendly = this.state.message;
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#EAF5FC]">
          <div className="max-w-md w-full santa-card rounded-3xl p-8 text-center shadow-xl">
            <h1 className="font-display text-2xl font-bold text-[#D92B2B] mb-2">
              Workshop Hiccup
            </h1>
            <p className="text-sm text-[#476085] mb-6 break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="h-11 px-6 rounded-xl bg-[#0B7AD1] text-white font-bold text-sm cursor-pointer hover:brightness-110 transition-all"
            >
              Return to Arcade
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
