"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CircleAlert, Eye, LoaderCircle } from "@/components/icons";
import { EyeSlash } from "@phosphor-icons/react/dist/ssr";
import { DocumentStack } from "../document-stack";
import { Brand } from "../brand";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { AppearancePicker } from "@/components/appearance-picker";

export default function LoginForm({ initialError = "", origin }: { initialError?: string; origin?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError);
  const [wrongAddress, setWrongAddress] = useState(false);

  useEffect(() => {
    setWrongAddress(!!origin && location.origin !== origin);
  }, [origin]);

  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  function checkCaps(event: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState("CapsLock"));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (origin && location.origin !== origin) {
      setWrongAddress(true);
      return;
    }
    const form = new FormData(event.currentTarget);
    setPending(true);
    setVisible(false);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (response.status === 403) throw new Error("无法确认登录来源，请在浏览器新标签页中直接打开登录页。");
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
        <Brand />
        <AppearancePicker />
      </nav>
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-card">
          <DocumentStack />
          <h1 id="login-title">登录工作台</h1>
          {wrongAddress ? <div className="login-address" role="alert">
            <p>当前网址与工作台配置不一致，请从以下地址登录。</p>
            <a className="text-link" href={origin + "/login"} rel="noreferrer">{origin}/login <ArrowRight size={16} /></a>
          </div> : <form method="post" action="/api/auth/login" onSubmit={submit} onInput={() => setError("")}>
            <label htmlFor="email">邮箱地址</label>
            <div className="login-field">
              <Input className="border-0 p-0 shadow-none focus-visible:ring-0" suppressHydrationWarning id="email" name="email" type="email" placeholder="name@example.com" autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={pending} />
            </div>
            <label htmlFor="password">密码</label>
            <div className="login-field">
              <Input className="border-0 p-0 shadow-none focus-visible:ring-0" suppressHydrationWarning id="password" name="password" type={visible ? "text" : "password"} placeholder="请输入密码" autoComplete="current-password" autoCapitalize="none" spellCheck={false}
                onKeyDown={checkCaps} onKeyUp={checkCaps} onBlur={() => setCapsLock(false)} required disabled={pending} />
              <button type="button" className="admin-icon-button" aria-label={visible ? "隐藏密码" : "显示密码"} disabled={pending}
                onMouseDown={event => event.preventDefault()} onClick={() => setVisible(value => !value)}>
                {visible ? <EyeSlash size={19} aria-hidden="true" /> : <Eye size={19} weight="regular" />}
              </button>
            </div>
            {capsLock && <small role="status">大写锁定已开启</small>}
            {error && <div className="admin-inline-error" role="alert"><CircleAlert size={17} />{error}</div>}
            <Button className="login-submit" type="submit" disabled={pending}>
              {pending ? <>正在登录… <LoaderCircle className="admin-spin" size={17} /></> : "进入工作台"}
            </Button>
          </form>}
          <Link href="/" className="login-back"><ArrowLeft size={15} />返回文档站</Link>
        </div>
      </section>
    </main>
  );
}
