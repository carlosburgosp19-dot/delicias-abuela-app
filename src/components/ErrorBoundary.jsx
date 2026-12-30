import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary capturó un error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0A09] text-[#F6F2EA] p-6 text-center">
          <div className="max-w-sm">
            <h2 className="font-display font-bold text-[#F6F2EA] text-xl mb-2">Error al cargar la página</h2>
            <p className="text-[#B8B0A4] text-sm mb-4">
              Ocurrió un error inesperado. Recarga la página para continuar.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-2.5 rounded-lg hover:bg-[#C6863E] transition-colors"
            >
              Recargar página
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
