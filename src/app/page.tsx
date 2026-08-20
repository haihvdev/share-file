import Link from "next/link";
import { auth } from "@/lib/auth";
import { SignInButton } from "@/components/SignInButton";

export default async function HomePage() {
  const session = await auth();

  return (
    <div>
      <section className="mb-10 sm:mb-14">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">
          Chia sẻ tài liệu
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
          Share File
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7 dark:text-slate-300">
          Hệ thống chia sẻ tài liệu qua S3 với phân quyền công khai / nội bộ,
          đăng nhập SSO Keycloak, quản lý kho tài liệu và liên kết tùy chỉnh.
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <article className="vb-card">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
            Tài liệu công khai
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Xem và tải tài liệu không cần đăng nhập.
          </p>
          <Link href="/public" className="vb-btn-secondary mt-4 inline-flex text-sm">
            Xem tài liệu
          </Link>
        </article>

        <article className="vb-card">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
            Tài liệu nội bộ
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Cần đăng nhập SSO và được cấp quyền nội bộ.
          </p>
          {session?.user ? (
            <Link href="/internal" className="vb-btn-primary mt-4 inline-flex text-sm">
              Vào kho nội bộ
            </Link>
          ) : (
            <SignInButton
              callbackUrl="/internal"
              className="mt-4 inline-flex text-sm"
            />
          )}
        </article>

        <article className="vb-card sm:col-span-2 lg:col-span-1">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
            Quản trị
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Tạo kho, upload tài liệu, tạo link chia sẻ tùy chỉnh.
          </p>
          {session?.user ? (
            <Link href="/admin" className="vb-btn-primary mt-4 inline-flex text-sm">
              Bảng quản lý
            </Link>
          ) : (
            <SignInButton
              callbackUrl="/admin"
              className="vb-btn-secondary mt-4 inline-flex text-sm"
            >
              Đăng nhập để quản lý
            </SignInButton>
          )}
        </article>
      </section>
    </div>
  );
}
