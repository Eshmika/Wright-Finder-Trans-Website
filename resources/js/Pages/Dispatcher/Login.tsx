import InputError from "@/Components/InputError";
import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";

export default function DispatcherLogin({ status }: { status?: string }) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        login: "",
        password: "",
        remember: false as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("dispatcher.login.store"), {
            onFinish: () => reset("password"),
        });
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bggray px-4 py-12 font-poppins">
            <Head title="Dispatcher Portal Sign In - Wright Finder Trans" />

            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-32 -top-32 h-[32rem] w-[32rem] rounded-full bg-vivid-red/10 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 -right-32 h-[36rem] w-[36rem] rounded-full bg-dark-purple/35 blur-3xl"
            />

            <Link
                href="/"
                className="fixed left-5 top-5 z-20 inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-slate-700 hover:bg-slate-900/80 hover:text-white"
            >
                <svg className="h-4 w-4 text-vivid-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
                Back to Showroom
            </Link>

            <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-2xl sm:p-10">
                <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-vivid-red to-transparent"
                />

                <div className="mb-7 flex flex-col items-center text-center">
                    <div className="mb-4 flex h-16 w-auto items-center justify-center rounded-2xl bg-white/95 px-5 py-2.5 shadow-lg">
                        <img
                            src="/storage/images/logo.webp"
                            alt="Wright Finder Trans"
                            className="h-14 w-auto object-contain"
                        />
                    </div>
                    <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                        Dedicated Dispatcher Account
                    </span>
                    <h1 className="text-2xl font-black tracking-tight text-white">
                        Dispatcher Portal Sign In
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-400">
                        Sign in with your Dispatcher username or email &amp; password from your WFT invitation email
                    </p>
                </div>

                {status && (
                    <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-center text-xs font-medium text-emerald-400">
                        {status}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-5">
                    <div>
                        <label htmlFor="login" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Dispatcher Username or Email
                        </label>
                        <input
                            id="login"
                            type="text"
                            name="login"
                            value={data.login}
                            autoComplete="username"
                            autoFocus
                            placeholder="taylors or dispatcher@example.com"
                            onChange={(e) => setData("login", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <InputError message={errors.login} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <div>
                        <label htmlFor="password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                name="password"
                                value={data.password}
                                autoComplete="current-password"
                                placeholder="••••••••"
                                onChange={(e) => setData("password", e.target.value)}
                                className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 pr-14 text-sm text-white placeholder-slate-500 transition focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-xs font-semibold text-slate-400 hover:text-white"
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                        <InputError message={errors.password} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <div className="flex items-center justify-between">
                        <label className="inline-flex cursor-pointer items-center gap-2.5">
                            <input
                                type="checkbox"
                                name="remember"
                                checked={data.remember}
                                onChange={(e) => setData("remember", e.target.checked)}
                                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-vivid-red focus:ring-vivid-red/40 focus:ring-offset-0"
                            />
                            <span className="text-xs font-medium text-slate-300">Remember me</span>
                        </label>

                        <Link
                            href={route("dispatcher.password.request")}
                            className="text-xs font-semibold text-red-400 transition hover:text-red-300 hover:underline"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="flex w-full items-center justify-center rounded-xl bg-vivid-red px-4 py-3 text-sm font-bold text-white shadow-lg shadow-vivid-red/25 transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {processing ? "Signing in..." : "Sign In to Dispatcher Portal"}
                    </button>
                </form>

                <div className="mt-6 border-t border-slate-800 pt-5 flex items-center justify-between text-xs">
                    <Link href={route("login")} className="font-medium text-slate-400 hover:text-white transition">
                        &larr; Admin Portal
                    </Link>
                    <Link href={route("driver.login")} className="font-semibold text-red-400 hover:text-red-300 transition">
                        Driver Portal &rarr;
                    </Link>
                </div>
            </div>
        </div>
    );
}
