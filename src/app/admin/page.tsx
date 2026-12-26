import { redirect } from "next/navigation";

// Admin entry is intentionally unlisted. The real panel lives at /jhody.
export default function AdminRedirect() {
  redirect("/jhody");
}
