"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, LockKeyhole } from "@/components/icons";
import { AppearancePicker } from "@/components/appearance-picker";
import { DocumentIcon } from "@/components/document-icon";
import { useSiteSettings } from "@/components/site-provider";

export default function LoginForm({ initialError = "" }: { initialError?: string }) {
  const router = useRouter();
  const site = useSiteSettings();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "登录失败，请检查邮箱和密码");
      router.push("/admin");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "暂时无法登录，请稍后重试");
      setPending(false);
    }
  }

  return (
    <main className="admin-login">
      <nav className="login-navigation" aria-label="登录页导航">
        <Link href="/" className="login-back"><ArrowLeft size={17} /> 返回文档站</Link>
        <AppearancePicker />
      </nav>
      <div className="login-card">
        <div className="login-identity">
          <span className="brand-mark" aria-hidden="true"><DocumentIcon icon={site.icon} size={23} weight="bold" /></span>
          <span>{site.title}</span>
        </div>
        <h1>登录工作台</h1>
        <form method="post" action="/api/auth/login" onSubmit={submit}>
          <label htmlFor="email">邮箱地址</label>
          <input suppressHydrationWarning id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={pending} />
          <label htmlFor="password">密码</label>
          <input suppressHydrationWarning id="password" name="password" type="password" autoComplete="current-password" required disabled={pending} />
          {error && <div className="admin-inline-error" role="alert">{error}</div>}
          <button className="admin-button admin-button-primary" type="submit" disabled={pending}>
            {pending ? <LoaderCircle className="admin-spin" size={17} /> : <LockKeyhole size={16} />}
            {pending ? "正在登录…" : "进入工作台"}
          </button>
        </form>
      </div>
    </main>
  );
}
