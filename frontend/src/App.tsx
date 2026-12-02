import { APP_NAME } from './config'

export default function App() {
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="rounded-card border border-line bg-surface p-8 text-center">
        <span className="inline-block rounded-full border border-line px-3 py-1 text-xs text-muted">
          ● Scaffold ready
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          {APP_NAME}
          <span className="block text-muted">live polls, coming soon.</span>
        </h1>
      </div>
    </main>
  )
}
