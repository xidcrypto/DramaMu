import type { Metadata } from "next";
import { AdminPanel } from "@/components/admin/AdminPanel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ruang Kendali", robots: { index: false, follow: false } };

export default function JhodyPage() { return <AdminPanel />; }
