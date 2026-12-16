import Link from "next/link";
import {
  agentPlanSentence,
  buildPagePath,
  planCountLabel,
  relativeDay,
  type AgentPlanRow,
} from "@/lib/agent-plans/present";
import styles from "./kits.module.css";

export interface AgentPlanView extends AgentPlanRow {
  board_name: string;
}

/** "Recently planned with agents". Renders nothing when there are no rows. */
export function AgentPlans({ plans, now }: { plans: ReadonlyArray<AgentPlanView>; now?: Date }) {
  if (plans.length === 0) return null;
  return (
    <section aria-labelledby="agent-plans-heading" data-agent-plans="">
      <div className={styles.sectionHead}>
        <h2 id="agent-plans-heading">Recently planned with agents</h2>
        <p>Anonymous plans made through the Hackshop MCP. Only the board and the answers are kept.</p>
      </div>
      <ol className={styles.plans}>
        {plans.map((plan, index) => {
          const count = planCountLabel(plan.plan_count);
          return (
            <li key={`${plan.device_id}-${plan.last_at}-${index}`} className={styles.plan} data-agent-plan={plan.device_id}>
              <span className={styles.planText}>
                {agentPlanSentence(plan)} →{" "}
                <Link href={buildPagePath(plan.device_id)}>{plan.board_name}</Link>
              </span>
              <span className={styles.planMeta}>
                {relativeDay(plan.last_at, now)}
                {count ? ` · ${count}` : ""}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={styles.plansNote}>
        Never the idea text. Plans show up at least 30 minutes later, and repeats on the same day are counted together.
        See <Link href="/privacy#what-we-collect">privacy</Link>.
      </p>
    </section>
  );
}
