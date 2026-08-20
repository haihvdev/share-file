"use client";

import { signIn } from "next-auth/react";
import { cn } from "@/lib/utils";

interface SignInButtonProps {
  callbackUrl?: string;
  className?: string;
  children?: React.ReactNode;
}

export function SignInButton({
  callbackUrl = "/",
  className,
  children = "Đăng nhập SSO",
}: SignInButtonProps) {
  return (
    <button
      type="button"
      onClick={() => signIn("keycloak", { callbackUrl })}
      className={cn("vb-btn-primary", className)}
    >
      {children}
    </button>
  );
}
