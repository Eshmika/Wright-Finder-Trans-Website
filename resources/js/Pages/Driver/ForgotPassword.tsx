import InputError from "@/Components/InputError";
import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler } from "react";

export default function DriverForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors } = useForm({
        login: "",
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("driver.password.email"));
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bggray px-4 py-12 font-poppins">
            <Head title="Driver Password Reset - Wright Finder Trans" />

            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-32 -top-32 h-[32rem] w-[32rem] rounded-full bg-vivid-red/10 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 -right-32 h-[36rem] w-[36rem] rounded-full bg-dark-purple/35 blur-3xl"
            />

            <Link
                href={route("driver.login")}
                className="fixed left-5 top-5 z-20 inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-slate-700 hover:bg-slate-900/80 hover:text-white"
            >
                <svg className="h-4 w-4 text-vivid-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
                Back to Driver Sign In
            </Link>

            <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-2xl sm:p-10">
                <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-vivid-red to-transparent"
                />

                <div className="mb-7 flex flex-col items-center text-center">
                    <div className="mb-4 flex h-14 w-auto items-center justify-center rounded-2xl bg-white/95 px-5 py-2 shadow-lg">
                        <img
                            src="/storage/images/logo.webp"
                            alt="Wright Finder Trans"
                            className="h-12 w-auto object-contain"
                        />
                    </div>
                    <span className="mb-2 inline-flex items-center rounded-full border border-vivid-red/40 bg-vivid-red/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                        Driver Portal Recovery
                    </span>
                    <h1 className="text-2xl font-black tracking-tight text-white">
                        Forgot Driver Password?
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                        Enter your Driver Username or Email and we&apos;ll email you a secure password reset link.
                    </p>
                </div>

                {status && (
                    <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-center text-xs font-medium text-emerald-300 leading-relaxed">
                        ✓ {status}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-5">
                    <div>
                        <label
                            htmlFor="login"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                        >
                            Driver Username or Email
                        </label>
                        <input
                            id="login"
                            type="text"
                            name="login"
                            required
                            autoFocus
                            value={data.login}
                            placeholder="johnd or driver@example.com"
                            onChange={(e) => setData("login", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <InputError message={errors.login} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="flex w-full items-center justify-center rounded-xl bg-vivid-red px-4 py-3 text-sm font-bold text-white shadow-lg shadow-vivid-red/25 transition hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-vivid-red/50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {processing ? "Sending Reset Link..." : "Send Driver Password Reset Link"}
                    </button>
                </form>

                <div className="mt-6 border-t border-slate-800 pt-5 flex items-center justify-between text-xs">
                    <Link href={route("driver.login")} className="font-semibold text-slate-400 hover:text-white transition">
                        &larr; Driver Sign In
                    </Link>
                    <Link href={route("password.request")} className="font-semibold text-red-400 hover:text-red-300 transition">
                        Admin / Dispatch Reset &rarr;
                    </Link>
                </div>
            </div>
        </div>
    );
}
