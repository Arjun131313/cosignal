import type { Instrumentation } from "next";
import { onceOnly, problemFrom, recordProblem } from "./lib/site-problems";

const first = onceOnly();

/** Next.js calls this when a page, action or link fails on the server. Staff see it on /admin/problems. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const problem = problemFrom(error, context);
  if (!first(problem.p_reference, context.renderSource)) return;
  const { createAdminClient } = await import("./lib/supabase/admin");
  await recordProblem(createAdminClient(), problem);
};
