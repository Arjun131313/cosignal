import Link from "next/link";
import { Notice, buttonClass } from "./ui";

export function IntroductionsOff() {
  return (
    <Notice kind="gated" title="Introductions between real members are switched off">
      <p>They stay off until we have written regulatory advice. You can try the whole journey now with fictional people.</p>
      <Link href="/demo/introductions" className={buttonClass("secondary", "sm", "mt-3")}>
        Try the demonstration
      </Link>
    </Notice>
  );
}
