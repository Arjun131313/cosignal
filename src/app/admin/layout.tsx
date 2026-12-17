import { MemberShell } from "@/components/member-shell";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <MemberShell>{children}</MemberShell>;
}
