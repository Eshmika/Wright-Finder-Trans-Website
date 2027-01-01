import InputError from "@/Components/InputError";
import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";

export default function Login({
    status,
}: {
    status?: string;
    canResetPassword?: boolean;
}) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        email: "",
        password: "",
        remember: false as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route("login"), {
            onFinish: () => reset("password"),
        });
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bggray px-4 py-12 font-poppins">
            <Head title="Portal Sign In" />

            {/* Ambient Radial Glow Blurs */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-32 -top-32 h-[32rem] w-[32rem] rounded-full bg-vivid-red/10 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 -right-32 h-[36rem] w-[36rem] rounded-full bg-dark-purple/35 blur-3xl"
            />

            {/* Top-Left Navigation */}
            <Link
                href="/"
                className="fixed left-5 top-5 z-20 inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-slate-700 hover:bg-slate-900/80 hover:text-white"
            >
                <svg
                    className="h-4 w-4 text-vivid-red"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
                    />
                </svg>
                Back to Showroom
            </Link>

            {/* Centered Glassmorphic Card */}
            <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-2xl sm:p-10">
                {/* 1px Horizontal Vivid-Red Gradient Accent Line */}
                <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-vivid-red to-transparent"
                />

                {/* Header */}
                <div className="mb-8 flex flex-col items-center text-center">
                    <div className="mb-5 flex h-16 w-auto items-center justify-center rounded-2xl bg-white/95 px-5 py-2.5 shadow-lg">
                        <img
                            src="/storage/images/logo.webp"
                            alt="Wright Finder Trans"
                            className="h-16 w-auto object-contain"
                        />
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-white">
                        Portal Sign In
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-400">
                        Enter your credentials to access your account
                    </p>
                </div>

                {status && (
                    <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-center text-xs font-medium text-emerald-400">
                        {status}
                    </div>
                )}

                {/* Form */}
                <form onSubmit={submit} className="space-y-5">
                    <div>
                        <label
                            htmlFor="email"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                        >
                            Email Address or Username
                        </label>
                        <input
                            id="email"
                            type="text"
                            name="email"
                            value={data.email}
                            autoComplete="username"
                            autoFocus
                            placeholder="name@wrightfindertrans.com or username"
                            onChange={(e) => setData("email", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <InputError
                            message={errors.email}
                            className="mt-1.5 text-xs text-vivid-red"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                        >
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
                                onChange={(e) =>
                                    setData("password", e.target.value)
                                }
                                className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 pr-11 text-sm text-white placeholder-slate-500 transition focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={
                                    showPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition hover:text-white"
                            >
                                {showPassword ? (
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={1.8}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                                        />
                                    </svg>
                                ) : (
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={1.8}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                                        />
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                        />
                                    </svg>
                                )}
                            </button>
                        </div>
                        <InputError
                            message={errors.password}
                            className="mt-1.5 text-xs text-vivid-red"
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <label className="inline-flex cursor-pointer items-center gap-2.5">
                            <input
                                type="checkbox"
                                name="remember"
                                checked={data.remember}
                                onChange={(e) =>
                                    setData("remember", e.target.checked)
                                }
                                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-vivid-red focus:ring-vivid-red/40 focus:ring-offset-0"
                            />
                            <span className="text-xs font-medium text-slate-300">
                                Remember me
                            </span>
                        </label>

                        <Link
                            href={route("password.request")}
                            className="text-xs font-semibold text-red-400 transition hover:text-red-300 hover:underline"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="flex w-full items-center justify-center rounded-xl bg-vivid-red px-4 py-3 text-sm font-bold text-white shadow-lg shadow-vivid-red/25 transition hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-vivid-red/50 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {processing ? "Signing in..." : "Sign In"}
                    </button>
                </form>

                <div className="mt-6 border-t border-slate-800 pt-5 space-y-2.5 text-center">
                    <Link
                        href={route("driver.login")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-vivid-red/60 hover:bg-slate-800 hover:text-white w-full"
                    >
                        <span>Are you a Driver?</span>
                        <span className="font-bold text-red-400">
                            Sign in to Driver Portal &rarr;
                        </span>
                    </Link>
                    <Link
                        href={route("dispatcher.login")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-violet-400/60 hover:bg-slate-800 hover:text-white w-full"
                    >
                        <span>Are you a Dispatcher?</span>
                        <span className="font-bold text-violet-300">
                            Sign in to Dispatcher Portal &rarr;
                        </span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
