import { FirstCheck } from "@/components/FirstCheck";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { notFound } from "next/navigation";
import { BuildExperience } from "@/components/BuildExperience";
import { SeeInside } from "@/components/exploded/SeeInside";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { MakeThis } from "@/components/uses/MakeThis";
import { boardPath } from "@/lib/board-slugs";
import {
  allBuildDeviceIds,
  buildPlanForDevice,
} from "@/lib/build-plan-data";
import { getBoardModel } from "@/lib/models/boards";
import { pageMetadata } from "@/lib/page-metadata";
import {
  buildGuideDescription,
  buildGuideJsonLd,
  buildGuideTitle,
  jsonForScript,
} from "@/lib/seo-schema";
import { difficultyFor } from "@/lib/ui/difficulty";

export const dynamic = "force-static";

export function generateStaticParams() {
  return allBuildDeviceIds().map((deviceId) => ({ deviceId }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ deviceId: string }>;
}) {
  const { deviceId } = await params;
  const plan = buildPlanForDevice(deviceId);
  if (!plan) return {};
  return pageMetadata(
    buildGuideTitle(plan),
    buildGuideDescription(plan),
    `/build/${deviceId}`,
  );
}

export default async function BuildPage({
  params,
}: {
  params: Promise<{ deviceId: string }>;
}) {
  const { deviceId } = await params;
  const plan = buildPlanForDevice(deviceId);
  if (!plan) notFound();
  const boardHref = boardPath(deviceId);
  const has3dModel = Boolean(getBoardModel(deviceId));
  const description = buildGuideDescription(plan);
  const jsonLd = buildGuideJsonLd({ plan, boardHref, description });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }}
      />
      <BuildExperience
        plan={plan}
        firstCheck={<FirstCheck id={deviceId} locale="en" />}
        difficulty={difficultyFor(deviceId)}
        boardHref={boardHref}
        has3dModel={has3dModel}
        seeInside={<SeeInside deviceId={plan.device_id} name={plan.name} />}
        guides={<RelatedGuides locale="en" from="build" device={plan.device_id} />}
        makeThis={<>
          <MakeThis deviceIds={[plan.device_id]} locale="en" surface="build_page" />
          <DeviceUsesLinks deviceIds={[plan.device_id]} locale="en" />
        </>}
      />
    </>
  );
}
