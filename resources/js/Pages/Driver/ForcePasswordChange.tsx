import InputError from "@/Components/InputError";
import { Head, Link, useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";

interface Props {
    driverName: string;
    username: string;
}

export default function ForcePasswordChange({ driverName, username }: Props) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        username: username || "",
        password: "",
        password_confirmation: "",
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("driver.password.force-change.update"), {
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bggray px-4 py-12 font-poppins">
            <Head title="Change Temporary Password - Driver Portal" />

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

                <div className="mb-6 flex flex-col items-center text-center">
                    <div className="mb-4 flex h-14 w-auto items-center justify-center rounded-2xl bg-white/95 px-5 py-2 shadow-lg">
                        <img
                            src="/storage/images/logo.webp"
                            alt="Wright Finder Trans"
                            className="h-12 w-auto object-contain"
                        />
                    </div>
                    <span className="mb-2 inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        First-Login Security Step
                    </span>
                    <h1 className="text-xl font-black tracking-tight text-white">
                        Set Your Personal Password
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-300">
                        Welcome, <strong className="text-white">{driverName}</strong> (@{username})
                    </p>
                </div>

                <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 leading-relaxed">
                    You signed in with a temporary password issued by Wright Finder Trans Admin. For your security, please set a new personal password (at least 8 characters) before entering the Driver Portal.
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="username"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                        >
                            Driver Username (Optional — Keep or Customize)
                        </label>
                        <input
                            id="username"
                            type="text"
                            value={data.username}
                            placeholder="e.g. johnd"
                            onChange={(e) => setData("username", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <p className="mt-1 text-[11px] text-slate-400">
                            You can keep your auto-assigned username or create your own.
                        </p>
                        <InputError message={errors.username} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                        >
                            New Password *
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                required
                                autoFocus
                                value={data.password}
                                placeholder="Minimum 8 characters"
                                onChange={(e) => setData("password", e.target.value)}
                                className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 pr-11 text-sm text-white placeholder-slate-500 focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-xs font-semibold text-slate-400 hover:text-white"
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                        <InputError message={errors.password} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <div>
                        <label
                            htmlFor="password_confirmation"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                        >
                            Confirm New Password *
                        </label>
                        <input
                            id="password_confirmation"
                            type={showPassword ? "text" : "password"}
                            required
                            value={data.password_confirmation}
                            placeholder="Re-enter your new password"
                            onChange={(e) => setData("password_confirmation", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-vivid-red focus:outline-none focus:ring-2 focus:ring-vivid-red/40"
                        />
                        <InputError message={errors.password_confirmation} className="mt-1.5 text-xs text-vivid-red" />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="flex w-full items-center justify-center rounded-xl bg-vivid-red px-4 py-3 text-sm font-bold text-white shadow-lg shadow-vivid-red/25 transition hover:bg-red-600 disabled:opacity-60"
                    >
                        {processing ? "Saving Password..." : "Save New Password & Enter Driver Portal"}
                    </button>
                </form>

                <div className="mt-5 border-t border-slate-800 pt-4 text-center">
                    <Link
                        href={route("driver.logout")}
                        method="post"
                        as="button"
                        className="text-xs font-medium text-slate-400 hover:text-white underline"
                    >
                        Sign out instead
                    </Link>
                </div>
            </div>
        </div>
    );
}
