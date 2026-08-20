import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";

interface LoginPageProps {
  searchParams: Promise<{ callbackUrl?: string }>;
}

/** Không hiển thị UI — chuyển thẳng sang Keycloak SSO */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  const params = await searchParams;
  const callbackUrl = params.callbackUrl ?? "/";

  if (session?.user) redirect(callbackUrl);

  await signIn("keycloak", { redirectTo: callbackUrl });
}
