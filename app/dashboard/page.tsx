import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

// Arahkan user ke dashboard sesuai role.
export default async function DashboardRedirect() {
  const user = await requireUser();
  redirect(user.role === "dospem" ? "/dospem/dashboard" : "/penulis/dashboard");
}
