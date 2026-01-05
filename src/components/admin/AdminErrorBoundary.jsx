import React from "react";

export default class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("AdminErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-state" style={{ padding: 16 }}>
          <div style={{ fontWeight: 600 }}>Something went wrong in Admin</div>
          <div className="error-meta">{this.state.error?.message || "Unknown error"}</div>
        </div>
      );
    }
    return this.props.children;
  }
}
