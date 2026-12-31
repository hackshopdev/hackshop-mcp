import type { BuildPlan, BuildPlanStep } from "../build-plan/types";
import type { UsesLocale } from "./analytics";

// Kept separate from the images, sellers and articles. The public project card,
// saved plan and agent handoff all use the same model and project name.
const builds = {
  "fridge-calendar": {
    featured: "seeed-reterminal-e1001",
    projectTitle: { en: "Make a family calendar", ja: "家族のカレンダーを作る" },
    goal: {
      en: "Show the day’s plans on e-paper and check that a changed time reaches the screen.",
      ja: "電子ペーパーに今日の予定と変更を表示します。",
    },
    test: { en: "Check a schedule update", ja: "予定を変更して表示を確かめる" },
    check: {
      en: "On your phone, ask Muse to display “09:00 Park” on the E1001. Change the sample to “10:00 Park”. Check that only the new time remains legible from the fridge door. Leave real calendars disconnected for this test.",
      ja: "スマホからMuseに「09:00 公園」をE1001に表示するよう頼み、「10:00 公園」に変更します。冷蔵庫の前から新しい時刻だけが読めれば完了です。カレンダー連携は不要です。",
    },
  },
  "desk-buddy": {
    featured: "m5stack-cores3",
    projectTitle: { en: "Build a desk buddy you can talk to", ja: "話しかけられる机の相棒を作る" },
    goal: {
      en: "Talk to Muse from your desk and read the reply on the CoreS3.",
      ja: "机の上のCoreS3に話しかけ、Museの返事を画面で読みます。",
    },
    test: { en: "Read a reply from your seat", ja: "椅子に座って返事を読む" },
    check: {
      en: "Put the CoreS3 where you’ll use it. Hold PWR and ask “What is two plus three?” Release it and check that you can read the answer from your seat. This test needs neither live audio nor a moving head.",
      ja: "CoreS3を机に置き、PWRを押しながら「2足す3は？」と聞きます。ボタンを離し、座った位置から答えが読めれば完了です。音声通話や首を動かす機構は不要です。",
    },
  },
  "ai-charm": {
    featured: "waveshare-esp32-s3-touch-amoled-1-75c",
    projectTitle: { en: "Hang your AI on your keys", ja: "丸型AIチャームを自作する" },
    goal: {
      en: "Test a short Muse reply on the round 1.75C display before planning how to carry it.",
      ja: "1.75Cの丸い画面でMuseの返事を読みます。",
    },
    test: { en: "Check the round screen on the desk", ja: "卓上で丸い画面の表示を確かめる" },
    check: {
      en: "Ask Muse to show “Hello” and check that the round screen shows the whole word. A keyring mount is still a concept. The optional stand is for a desk. Plan power and a secure holder separately before carrying it.",
      ja: "Museに「こんにちは」と表示するよう頼み、文字が切れずに読めるか確認します。キーリングへの取り付けは構想段階です。スタンドは卓上用で、携帯には電源と固定具が別途必要です。",
    },
  },
  "muse-stopwatch": {
    featured: "m5stack-stopwatch",
    projectTitle: { en: "Carry Muse in your pocket", ja: "Museをポケットに入れて持ち歩く" },
    goal: {
      en: "Use the StopWatch buttons to ask a question and read the answer on the round screen.",
      ja: "StopWatchのボタンで話しかけ、丸い画面で返事を読みます。",
    },
    test: { en: "Check the StopWatch talk button", ja: "StopWatchの通話ボタンを確かめる" },
    check: {
      en: "On standard Wi-Fi firmware, hold the blue top-right button and ask “What comes after Monday?” Release it and look for “Tuesday” on the screen. Live-call and BLE builds swap the blue and yellow buttons.",
      ja: "標準のWi-Fi版では右上の青ボタンを押しながら「月曜の次は？」と聞きます。離して画面に「火曜」と出るか確認します。通話版とBLE版は青と黄の役割が逆です。",
    },
  },
  "push-to-talk-remote": {
    featured: "m5stack-sticks3",
    projectTitle: { en: "Hold a button to talk to Muse", ja: "ボタンを押してMuseに話しかける" },
    goal: {
      en: "Use the StickS3 as a push-to-talk remote and check that each press starts a new question.",
      ja: "StickS3をリモコンにして、ボタンを押すたびに新しい質問ができるか確かめます。",
    },
    test: { en: "Ask two questions on the StickS3", ja: "StickS3で2回続けて質問する" },
    check: {
      en: "Hold the talk button, ask “What is one plus one?” and release. Look for 2 on the screen. Press again and ask “What is two plus two?” Check that the new answer replaces the first.",
      ja: "ボタンを押しながら「1足す1は？」と聞いて離し、画面に「2」と出るか確認します。もう一度押して「2足す2は？」と聞き、返事が「4」に変われば完了です。",
    },
  },
};

type Slug = keyof typeof builds;
export const STARTABLE_USES: ReadonlySet<string> = new Set(Object.keys(builds));

export function startableUse(slug: Slug) {
  const { projectTitle, featured } = builds[slug];
  return { slug, projectTitle, featured };
}

export function useEditorial(slug: string, locale: UsesLocale) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja/use-cases/" : "/use-cases/";
  if (slug === "old-echo-muse-speaker") return {
    path: prefix + "reuse-an-echo#speaker-test",
    label: ja ? "書き換える前にスピーカーを試す" : "Try the speaker before changing anything",
  };
  if (slug === "morning-printer") return {
    path: prefix + "print-your-calendar#sample",
    label: ja ? "サンプルの予定表で印刷を試す" : "Try a sample day on your printer",
  };
  if (slug === "fridge-calendar") return {
    path: prefix + "calendar-displays",
    label: ja ? "予定表を表示できる端末を比べる" : "Compare ways to display a calendar",
  };
  if (!STARTABLE_USES.has(slug)) return null;
  return {
    path: prefix + "muse-assistant",
    label: ja ? "Museを使える端末を比べる" : "Compare devices for your Muse assistant",
  };
}

/** Source can come from a saved draft. Never turn its contents into a URL. */
export function useBuildForProject(deviceId: string, source?: unknown, locale: UsesLocale = "en") {
  const slug = (Object.keys(builds) as Slug[]).find(key =>
    source === `use_page:${key}` && builds[key].featured === deviceId);
  if (!slug) return null;
  const copy = builds[slug];
  const title = copy.projectTitle[locale];
  const goal = copy.goal[locale];
  const path = `${locale === "ja" ? "/ja" : ""}/uses/${slug}`;
  const url = "https://www.hackshop.dev" + path;
  const trial = locale === "ja" ? "TESTと表示して" : "Show TEST on this device";
  const related = useEditorial(slug, locale)!;
  const step: BuildPlanStep = {
    id: `use-${slug}`,
    title: copy.test[locale],
    why: goal,
    body_md: copy.check[locale],
    commands: [],
    links: [{ label: related.label, url: "https://www.hackshop.dev" + related.path }],
  };
  const brief = [title, url, goal, locale === "ja" ? "設定後の動作確認" : "Check after setup", step.body_md].join("\n");
  return {
    slug, deviceId, source: `use_page:${slug}`, title, goal, path, url, trial, step, brief,
    defaultGoals: Object.values(copy.goal),
  };
}

/** A desk stand is optional on the portable boards. Keep the files and step
 * IDs so existing progress survives a decision to build without one. */
function optionalStand(plan: BuildPlan, locale: UsesLocale) {
  const printed = plan.parts.filter(part => part.kind === "printed");
  if (printed.length !== 1 || printed[0].id !== "printed-desk-stand" || printed[0].required) return null;
  return locale === "ja" ? {
    title: "スタンドを使うか決める",
    detail: "卓上スタンドは任意です。使わないと決めたらここをチェックして先に進めます。使う場合は造形データを確認し、本体が無理なく収まるか試してください。",
    placement: "安定した机の上かスタンドに置き、ケーブルがボタンや画面をふさがないことを確認します。",
  } : {
    title: "Decide whether to use the optional stand",
    detail: "Skip printing and check this box if you’re testing on a desk. If you want a stand, review the files below and test the fit before checking this step.",
    placement: "Set the device on a stable desk or in the stand. Keep the cable clear of the display, buttons and ports.",
  };
}

export function planForUse(plan: BuildPlan, useCase: NonNullable<ReturnType<typeof useBuildForProject>>, locale: UsesLocale) {
  const stand = optionalStand(plan, locale);
  const steps = plan.steps.map(step => {
    if (stand && step.id === "print") return { ...step, title: stand.title, body_md: stand.detail };
    if (stand && step.id === "assemble") return { ...step, body_md: stand.placement };
    return step;
  });
  return {
    ...plan,
    useCase: { ...useCase, stand },
    // Older drafts may already have checked 'try'. That remains distinct
    // from the new, explicit check for the intended result.
    steps: [...steps, useCase.step],
    agent_brief_md: [
      `# ${useCase.brief}`,
      ...(stand ? [`## ${stand.title}\n${stand.detail}\n${stand.placement}`] : []),
      plan.agent_brief_md,
    ].join("\n\n"),
  };
}

export type ProjectBuildPlan = BuildPlan & { useCase?: ReturnType<typeof planForUse>["useCase"] };
