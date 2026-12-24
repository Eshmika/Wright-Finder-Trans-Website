import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link } from "@inertiajs/react";

export default function ComingNext({
    title,
    subtitle,
}: {
    title: string;
    subtitle: string;
    type: string;
}) {
    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900">
                            {title}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
                    </div>
                    <Link
                        href={route("admin.registration.index")}
                        className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                    >
                        &larr; Back to Registration
                    </Link>
                </div>
            }
        >
            <Head title={`${title} - Wright Finder Trans`} />

            <div className="max-w-3xl bg-white border border-gray-200 rounded-3xl p-10 text-center shadow-sm">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-vivid-red/10 text-vivid-red flex items-center justify-center mb-4">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">{title} Workflow</h3>
                <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
                    This dedicated registration workflow is isolated and ready to be configured with its specific fields in the next phase.
                </p>
                <div className="mt-6">
                    <Link
                        href={route("admin.registration.index")}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-dark-blue text-white text-xs font-bold hover:bg-dark-purple transition"
                    >
                        &larr; Choose Another Registration Type
                    </Link>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
