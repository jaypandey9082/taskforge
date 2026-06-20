"use client";

import dynamic from "next/dynamic";

const TaskForgeApp = dynamic(
  () => import("@/components/TaskForgeApp").then((mod) => mod.TaskForgeApp),
  {
    loading: () => (
      <main className="flex min-h-screen items-center justify-center bg-bg px-6 text-textPrimary">
        <div className="rounded-md border border-borderSubtle bg-surface px-5 py-4 text-sm text-textSecondary shadow-panel">
          Loading TaskForge...
        </div>
      </main>
    ),
    ssr: false,
  },
);

export function TaskForgeClient() {
  return <TaskForgeApp />;
}
