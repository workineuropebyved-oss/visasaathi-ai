export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] w-full items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  )
}
