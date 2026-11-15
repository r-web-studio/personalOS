export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface">
            <span className="text-sm font-semibold text-accent">OS</span>
          </div>
          <h1 className="text-lg font-semibold tracking-tight">Personal OS</h1>
          <p className="mt-1 text-sm text-muted">Your life, organized.</p>
        </div>
        {children}
      </div>
    </div>
  );
}
