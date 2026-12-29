import { Component } from 'react';
import { report } from '../errorReports.js';

/** If a page breaks while drawing, this shows a way out instead of a blank screen, and sends the error to be fixed. */
export default class PageError extends Component {
  constructor(props) {
    super(props);
    this.state = { broken: false };
  }

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.PROD) report(error?.message, error?.stack);
  }

  // Going to another page gives it a fresh try.
  componentDidUpdate(before) {
    if (this.state.broken && before.at !== this.props.at) this.setState({ broken: false });
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="page page-error" role="alert">
        <h1 className="title small">This page tore</h1>
        <p className="muted">Something on it couldn’t be shown. It’s been reported so it can be fixed.</p>
        <div className="button-row">
          <button type="button" className="button" onClick={() => window.location.reload()}>Reload the page</button>
          <a href="/" className="button ghost">Back to the start</a>
        </div>
      </div>
    );
  }
}
