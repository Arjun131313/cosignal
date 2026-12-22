import type { Instrumentation } from "next";

/** Next.js calls this when a page, action or link fails on the server. Staff see it on /admin/problems. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const [{ createAdminClient }, { problemFrom, recordProblem }] = await Promise.all([import("./lib/supabase/admin"), import("./lib/site-problems")]);
  await recordProblem(createAdminClient(), problemFrom(error, context));
};
