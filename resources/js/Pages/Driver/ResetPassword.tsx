import InputError from "@/Components/InputError";
import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";

function passwordStrength(pwd: string): { score: number; label: string; color: string } {
    if (!pwd) return { score: 0, label: "", color: "bg-slate-700" };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    const labels = ["Weak", "Fair", "Good", "Strong"];
    const colors = ["bg-vivid-red", "bg-amber-400", "bg-sky-400", "bg-emerald-400"];
    return {
        score,
        label: labels[Math.max(score - 1, 0)],
        color: colors[Math.max(score - 1, 0)],
    };
}

export default function DriverResetPassword({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        token: token,
        email: email || "",
        password: "",
        password_confirmation: "",
    });

    const strength = passwordStrength(data.password);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("driver.password.store"), {
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bggray px-4 py-12 font-poppins">
            <Head title="Set New Driver Password - Wright Finder Trans" />

            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-32 -top-32 h-[32rem] w-[32rem] rounded-full bg-vivid-red/10 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 -right-32 h-[36rem] w-[36rem] rounded-full bg-dark-purple/35 blur-3xl"
            />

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
                    <span className="mb-2 inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        Driver Account Verified
                    </span>
                    <h1 className="text-2xl font-black tracking-tight text-white">
                        Set New Driver Password
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-400">
                        Enter a new password to regain access to your Driver Portal
                    </p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label htmlFor="email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Driver Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            name="email"
                            required
                            value={data.email}
                            onChange={(e) => setData("email", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <InputError message={errors.email} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <div>
                        <label htmlFor="password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            New Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                name="password"
                                required
                                autoFocus
                                autoComplete="new-password"
                                placeholder="Minimum 8 characters"
                                value={data.password}
                                onChange={(e) => setData("password", e.target.value)}
                                className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 pr-14 text-sm text-white placeholder-slate-500 focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-xs font-semibold text-slate-400 hover:text-white"
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                        {data.password && (
                            <div className="mt-2 space-y-1">
                                <div className="grid grid-cols-4 gap-1.5">
                                    {[1, 2, 3, 4].map((bar) => (
                                        <div
                                            key={bar}
                                            className={`h-1 rounded-full transition-all ${
                                                strength.score >= bar ? strength.color : "bg-slate-700"
                                            }`}
                                        />
                                    ))}
                                </div>
                                <div className="text-[10px] font-semibold text-slate-400">
                                    Strength: <span className="text-white">{strength.label}</span>
                                </div>
                            </div>
                        )}
                        <InputError message={errors.password} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <div>
                        <label htmlFor="password_confirmation" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Confirm New Password
                        </label>
                        <input
                            id="password_confirmation"
                            type={showPassword ? "text" : "password"}
                            name="password_confirmation"
                            required
                            autoComplete="new-password"
                            placeholder="Re-enter your new password"
                            value={data.password_confirmation}
                            onChange={(e) => setData("password_confirmation", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <InputError message={errors.password_confirmation} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="mt-2 flex w-full items-center justify-center rounded-xl bg-vivid-red px-4 py-3 text-sm font-bold text-white shadow-lg shadow-vivid-red/25 transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {processing ? "Updating Driver Password..." : "Save New Driver Password"}
                    </button>
                </form>

                <div className="mt-6 border-t border-slate-800 pt-4 text-center">
                    <Link href={route("driver.login")} className="text-xs font-medium text-slate-400 hover:text-white transition">
                        &larr; Return to Driver Portal Sign In
                    </Link>
                </div>
            </div>
        </div>
    );
}
