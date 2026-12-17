import { MemberShell } from "@/components/member-shell";

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return <MemberShell>{children}</MemberShell>;
}
