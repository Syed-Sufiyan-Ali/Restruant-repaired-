"use client";

import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = "An unexpected error occurred while connecting to the database.";
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes("permission-denied") || parsed.error?.includes("insufficient permissions")) {
        displayMessage =
          "You do not have permission for this action. If you signed in with email/password, please make sure your email is verified.";
      }
    } catch {
      if (error.message) displayMessage = error.message;
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("FirebaseErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-gray-200 shadow-lg p-8 text-center space-y-4">
            <div className="text-4xl">⚠️</div>
            <h2 className="text-xl font-black text-gray-900">Something went wrong</h2>
            <p className="text-sm text-gray-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.reload();
              }}
              className="bg-red-500 hover:bg-red-600 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
