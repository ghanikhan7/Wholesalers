import { redirect } from "next/navigation";
import { CrmShell } from "@/components/crm-shell";
import { getSessionUser } from "@/src/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProtectedCrmLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser();
  if (!user) redirect("/crm/login");
  return <CrmShell user={{ id: user.id, name: user.name, email: user.email, role: user.role }}>{children}</CrmShell>;
}
