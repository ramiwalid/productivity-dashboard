"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";
import { CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";
import type { CanvasStatus } from "./account";
import { connectCanvas, disconnectCanvas } from "./actions";
import { CanvasSyncButton, useCanvas } from "./canvas-sync";
import { canvasOrigin } from "./address";

/** Connect, check on or disconnect Canvas, with the steps for getting a token. */
export function ConnectCanvas({ status }: { status: CanvasStatus }) {
  const { result, sync } = useCanvas();
  const [replacing, setReplacing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const broken = status.connected && result?.kind === "failed" && result.needsFixing;
  const host = status.origin && new URL(status.origin).host;

  async function disconnect() {
    if (!confirming) return setConfirming(true);
    setLeaving(true);
    try {
      await disconnectCanvas();
      await sync(true);
    } finally {
      setLeaving(false);
      setConfirming(false);
    }
  }

  return (
    <section className="card flex flex-col" aria-labelledby="canvas-heading">
      <div className="px-6 pt-5">
        <h2 id="canvas-heading" className="text-xl font-semibold">
          Canvas
        </h2>
        <p className="mt-1 text-muted">
          Adds your assignments, quizzes and projects to the calendar and checks them off when you
          submit. Nothing is ever changed in Canvas.
        </p>
      </div>

      {status.connected && (
        <div className="mx-6 mt-4 rounded-xl border p-4">
          <p className="flex items-center gap-2.5 text-lg font-semibold">
            {broken ? (
              <TriangleAlert className="size-5 shrink-0 text-danger" aria-hidden />
            ) : (
              <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
            )}
            {broken ? "Canvas needs a new token" : "Connected"}
          </p>
          <p className="mt-1 break-words text-muted">
            {status.name ? `${status.name}, ${host}` : host}
            {status.fromEnv && ". Set up in your .env file."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!broken && <CanvasSyncButton />}
            {!broken && !replacing && (
              <button type="button" className="btn h-11" onClick={() => setReplacing(true)}>
                Replace token
              </button>
            )}
            <button
              type="button"
              className="btn h-11 text-danger"
              disabled={leaving}
              onBlur={() => setConfirming(false)}
              onClick={disconnect}
            >
              {confirming ? "Stop syncing Canvas?" : "Disconnect"}
            </button>
          </div>
          {confirming && (
            <p className="mt-2 text-sm text-muted">
              Everything already in your calendar stays there.
            </p>
          )}
        </div>
      )}

      {(!status.connected || broken || replacing) && (
        <TokenForm
          origin={status.origin}
          onCancel={replacing ? () => setReplacing(false) : undefined}
          onConnected={async () => {
            setReplacing(false);
            await sync(true);
          }}
        />
      )}
      <div className="pb-6" />
    </section>
  );
}

function TokenForm({
  origin,
  onCancel,
  onConnected,
}: {
  origin: string;
  onCancel?: () => void;
  onConnected: () => Promise<void>;
}) {
  const [address, setAddress] = useState(origin);
  const [error, setError] = useState<{ field: "address" | "token"; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const id = useId();
  const settings = canvasOrigin(address);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = String(new FormData(event.currentTarget).get("canvas-token"));
    setPending(true);
    setError(null);
    try {
      const result = await connectCanvas(address, token);
      if (result.ok) await onConnected();
      else setError(result);
    } catch {
      setError({
        field: "token",
        message: "That didn't go through. Check that the app is running, then try again.",
      });
    }
    setPending(false);
  }

  const problem = (field: "address" | "token") =>
    error?.field === field && (
      <p id={`${id}-${field}-error`} role="alert" className="mt-1.5 text-danger">
        {error.message}
      </p>
    );

  return (
    <form noValidate onSubmit={connect} className="mt-5 px-6">
      <ol className="flex flex-col gap-6">
        <Step number={1} title={<label htmlFor={`${id}-address`}>Your school&apos;s Canvas address</label>}>
          <p className="mb-2 text-muted">
            Open Canvas in your browser and copy the link from any page.
          </p>
          <input
            id={`${id}-address`}
            className="field"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://yourschool.instructure.com"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            aria-invalid={error?.field === "address"}
            aria-describedby={error?.field === "address" ? `${id}-address-error` : undefined}
          />
          {problem("address")}
        </Step>

        <Step number={2} title="Generate an access token in Canvas">
          <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">
            <li>
              In Canvas, click your <b>profile picture</b>, then <b>Profile</b>, then{" "}
              <b>Settings</b>.
            </li>
            <li>
              Scroll to the bottom, to <b>Approved Integrations</b>, and click{" "}
              <b>New Access Token</b>.
            </li>
            <li>
              For the purpose, type something like “Dashboard”. If it asks for an expiration date,
              the end of the semester works well.
            </li>
            <li>
              Click <b>Generate Token</b> and copy it right away. Canvas only shows it once.
            </li>
          </ul>
          {settings && (
            <a
              href={`${settings}/profile/settings`}
              target="_blank"
              rel="noreferrer"
              className="btn mt-3 h-11"
            >
              Open my Canvas settings
              <ExternalLink className="size-5" aria-hidden />
            </a>
          )}
        </Step>

        <Step number={3} title={<label htmlFor={`${id}-token`}>Paste the token here</label>}>
          <input
            id={`${id}-token`}
            name="canvas-token"
            type="password"
            className="field"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error?.field === "token"}
            aria-describedby={`${id}-token-help${error?.field === "token" ? ` ${id}-token-error` : ""}`}
          />
          {problem("token")}
          <p id={`${id}-token-help`} className="mt-1.5 text-sm text-muted">
            It works like a password, so don&apos;t share it. It&apos;s stored on this computer and
            only sent to your school&apos;s Canvas.
          </p>
          <div className="mt-4 flex gap-2">
            <button type="submit" className="btn btn-primary h-11" disabled={pending}>
              {pending ? "Connecting…" : "Connect Canvas"}
            </button>
            {onCancel && (
              <button type="button" className="btn h-11" onClick={onCancel}>
                Cancel
              </button>
            )}
          </div>
        </Step>
      </ol>
    </form>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3.5">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-task-soft font-semibold"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 pt-1 font-semibold">{title}</div>
        {children}
      </div>
    </li>
  );
}
