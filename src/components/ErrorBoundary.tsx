import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Akshat Jyoti ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Something went wrong while loading this view.';
      let isPermissionIssue = false;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed.error) {
          isPermissionIssue = parsed.error.toLowerCase().includes('permission');
          friendlyMessage = isPermissionIssue
            ? 'Your account session does not have permission for this request. Sign out and sign back in, or return to the storefront.'
            : parsed.error;
        }
      } catch {
        // Non-JSON runtime error
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6EBDA] p-6 text-[#2D1610]">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#D4A64A]/70 bg-[#FBF5E9] p-6 text-center shadow-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A67926]">
              Akshat Jyoti Heritage Store
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#5C141B]">
              {isPermissionIssue ? 'Account Sync Paused' : 'Temporary Storefront Notice'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#6B4D40]">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-md bg-[#6D1B23] px-5 py-2.5 text-sm font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
