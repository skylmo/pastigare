"use client";
import { useState } from "react";

// Preserve the user's expanded form when a server refresh changes its contents.
export function PersistentDetails({
  children,
  className,
  initialOpen = false,
}: {
  children: React.ReactNode;
  className?: string;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <details
      className={className}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      {children}
    </details>
  );
}
