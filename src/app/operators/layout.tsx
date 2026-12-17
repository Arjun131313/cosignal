import { MemberShell } from "@/components/member-shell";

export default function OperatorsLayout({ children }: LayoutProps<"/operators">) {
  return <MemberShell>{children}</MemberShell>;
}
