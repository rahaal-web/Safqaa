import React from 'react';
import { SafqahHandshakeTagIcon } from './BrandLogo';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedError: { error?: string; operationType?: string; path?: string } | null = null;
      try {
        parsedError = JSON.parse(this.state.errorMessage);
      } catch {
        parsedError = null;
      }

      const isAr =
        typeof document !== 'undefined' && document.documentElement.lang === 'ar';

      return (
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--bg-card)] rounded-3xl p-8 shadow-sm border border-[var(--border-color)] text-center space-y-5">
            <div className="flex justify-center">
              <SafqahHandshakeTagIcon className="w-12 h-auto" />
            </div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              {isAr ? 'حدث خطأ غير متوقع' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed break-words">
              {parsedError?.error
                ? `Database operation (${parsedError.operationType || 'request'} on ${parsedError.path || 'resource'}) failed: ${parsedError.error}`
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 px-6 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] font-bold text-sm hover:bg-[var(--btn-ink-hover)] transition-colors cursor-pointer"
            >
              {isAr ? 'إعادة تحميل المتجر' : 'Reload Storefront'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
