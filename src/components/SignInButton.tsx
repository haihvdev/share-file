"use client";

import { signIn } from "next-auth/react";
import { cn } from "@/lib/utils";

interface SignInButtonProps {
  callbackUrl?: string;
  className?: string;
  children?: React.ReactNode;
  "aria-label"?: string;
}

export function SignInButton({
  callbackUrl = "/",
  className,
  children = "Đăng nhập",
  "aria-label": ariaLabel,
}: SignInButtonProps) {
  return (
    <button
      type="button"
      onClick={() => signIn("keycloak", { callbackUrl })}
      aria-label={ariaLabel}
      className={cn("vb-btn-primary", className)}
    >
      {children}
    </button>
  );
}
