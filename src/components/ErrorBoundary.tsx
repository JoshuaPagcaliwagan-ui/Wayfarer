import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable) as { error?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 border border-[#0F292E]/10 shadow-sm text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#D95D39]/10 text-[#D95D39] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="mt-4 text-xl font-semibold text-[#0F292E]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#4A6166] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F292E] text-white text-sm font-medium hover:bg-[#173d44] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Wayfarer
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
