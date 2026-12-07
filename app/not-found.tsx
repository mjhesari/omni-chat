import Link from "next/link";
import { Network } from "lucide-react";

export default function NotFound() {
  return (
    <main className="standalone-state">
      <Network size={32} aria-hidden="true" />
      <p className="eyebrow" dir="ltr">404 · OMNIDESK</p>
      <h1>این صفحه پیدا نشد</h1>
      <p>برای ادامه، به محیط کاری برگردید.</p>
      <Link href="/chat" className="primary-link">بازگشت به محیط کاری</Link>
    </main>
  );
}
