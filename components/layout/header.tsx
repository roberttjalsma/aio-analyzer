"use client";

import { UserButton } from "@clerk/nextjs";
import { EnvironmentBadge } from "./environment-badge";

export function Header() {
  return (
    <header className="flex h-14 items-center justify-between border-b px-6">
      <div />
      <div className="flex items-center gap-4">
        <EnvironmentBadge />
        <UserButton afterSignOutUrl="/sign-in" />
      </div>
    </header>
  );
}
