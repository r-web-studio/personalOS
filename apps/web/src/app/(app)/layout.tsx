import { redirect } from "next/navigation";
import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/shell/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { name: true, email: true },
  });
  if (!user) redirect("/login");

  return <AppShell user={user}>{children}</AppShell>;
}
