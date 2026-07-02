import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8">
      <p className="text-lg text-slate-700 dark:text-slate-300">Page not found.</p>
      <Link
        href="/"
        className="text-sm font-medium text-voltify underline-offset-4 hover:underline"
      >
        Back to signature generator
      </Link>
    </div>
  );
}
