import InputError from "@/Components/InputError";
import { Head, useForm } from "@inertiajs/react";
import { FormEventHandler } from "react";

export default function ForcePasswordChange() {
    const { data, setData, post, processing, errors } = useForm({
        password: "",
        password_confirmation: "",
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("password.force-change.update"));
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center bg-bggray px-4 py-12 font-poppins">
            <Head title="Change Temporary Password - Wright Finder Trans" />

            <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl">
                <div className="mb-6 text-center">
                    <div className="mb-4 inline-flex items-center justify-center rounded-2xl bg-white px-5 py-2.5 shadow">
                        <img
                            src="/storage/images/logo.webp"
                            alt="Wright Finder Trans"
                            className="h-12 w-auto object-contain"
                        />
                    </div>
                    <h1 className="text-xl font-black text-white">
                        Change Temporary Password
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-400">
                        Your Admin issued a temporary password. You must set a new personal password before continuing.
                    </p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            New Password (min 8 characters)
                        </label>
                        <input
                            type="password"
                            required
                            minLength={8}
                            value={data.password}
                            onChange={(e) => setData("password", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white focus:border-vivid-red focus:outline-none"
                        />
                        <InputError message={errors.password} className="mt-1 text-xs text-vivid-red" />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Confirm New Password
                        </label>
                        <input
                            type="password"
                            required
                            minLength={8}
                            value={data.password_confirmation}
                            onChange={(e) => setData("password_confirmation", e.target.value)}
                            className="block w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white focus:border-vivid-red focus:outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-xl bg-vivid-red px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-red-600 disabled:opacity-50 transition"
                    >
                        {processing ? "Updating Password..." : "Set New Password & Continue"}
                    </button>
                </form>
            </div>
        </div>
    );
}
