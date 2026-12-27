import { Component, type ReactNode } from 'react';

export default class ErrorBoundary extends Component<{ children: ReactNode; onReset?: () => void }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert">
        <p>此模块暂时无法显示。</p>
        <button className="action" onClick={() => {
          this.props.onReset?.();
          this.setState({ failed: false });
        }}>重试</button>
      </div>
    );
  }
}
