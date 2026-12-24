import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('Meridian UI error:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white dark:bg-black text-[#1A1A1A] dark:text-[#F2F2F2] flex items-center justify-center p-6">
          <div className="max-w-sm text-center space-y-3">
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="text-sm text-[#6B6B6B] dark:text-[#A0A0A6]">
              This screen ran into an unexpected error. Reload to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ig-btn-blue"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
