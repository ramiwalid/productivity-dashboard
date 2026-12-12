"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto mt-16 max-w-md p-6">
      <h1 className="text-lg font-semibold">This page couldn&apos;t load</h1>
      <p className="mt-1 text-sm text-muted">
        Your data is safe. Check that the app is still running in your terminal, then try again.
      </p>
      <p className="mt-3 text-sm break-words text-muted">{error.message}</p>
      <button className="btn btn-primary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
