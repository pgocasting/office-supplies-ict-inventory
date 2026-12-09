import { Component, type ReactNode } from 'react'
import { ErrorState } from './states'

/** Catches a crashing page so the sidebar and header keep working. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown }

  static getDerivedStateFromError(error: unknown) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          title="This page ran into a problem"
          error={this.state.error}
          onRetry={() => this.setState({ error: null })}
          className="mt-10"
        />
      )
    }
    return this.props.children
  }
}
