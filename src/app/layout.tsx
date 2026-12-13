import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import { Suspense } from "react";
import { EditorProvider } from "@/components/editor-provider";
import { RefreshOnNewDay } from "@/components/refresh-on-new-day";
import { TopBar } from "@/components/top-bar";
import { getContexts } from "@/db/queries";
import { CanvasNotice, CanvasProvider } from "@/features/canvas/canvas-sync";
import { CONTEXT_LIST_ID } from "@/features/tasks/task-form";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Dashboard" },
  description: "Deadlines, calendar and job applications in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrument.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <CanvasProvider>
          <EditorProvider>
            <TopBar />
            {/* A column, so each page can stretch its main panel to the bottom of the window. */}
            <main className="flex w-full flex-1 flex-col gap-5 px-4 pt-5 pb-28 md:px-8 lg:py-6">
              <CanvasNotice />
              {children}
            </main>
          </EditorProvider>
        </CanvasProvider>
        <RefreshOnNewDay />
        <Suspense fallback={null}>
          <ContextList />
        </Suspense>
      </body>
    </html>
  );
}

/** Suggestions for the "Course or project" field. */
async function ContextList() {
  const contexts = await getContexts();
  return (
    <datalist id={CONTEXT_LIST_ID}>
      {contexts.map((context) => (
        <option key={context} value={context} />
      ))}
    </datalist>
  );
}
