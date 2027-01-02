import Link from "next/link";
import styles from "@/app/(en)/muse/muse.module.css";
import { CardList } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import ui from "@/components/ui.module.css";
import { deviceNameFor } from "@/lib/build-plan-data";
import { hasImage } from "@/lib/image-sources";
import { japaneseCopy } from "@/lib/japanese/template-copy";
import { TEMPLATES, VIABILITY_LABELS } from "@/lib/templates";

const ideas = TEMPLATES.filter((template) => template.category === "agents");

export function MuseIdeas({ locale }: { locale: "ja" | "en" }) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const heading = ja ? "Muse で何を作る？" : "Gadget ideas";
  const save = ja ? "製作手順を保存" : "Save board plan";
  return (
    <section className={catalogue.section} aria-labelledby="templates">
      <div className={catalogue.head}>
        <h2 id="templates">{heading}</h2>
        <p>
          {ja ? "手元にボードがなくても、" : "No board yet? "}
          <Link href={prefix + "/use-cases/muse-assistant#reply-desk"}>
            {ja ? "機器ごとのやり取りの例を試せます。" : "Try sample requests and replies on different devices."}
          </Link>
        </p>
      </div>
      <CardList label={heading} locale={locale} first={3} cards={ideas.map((template) => {
        const local = ja ? japaneseCopy(template.slug) : undefined;
        const { title, blurb } = local ?? template;
        const id = template.device_id;
        const name = id && deviceNameFor(id);
        return (
          <article className={catalogue.card} key={template.slug} data-muse-idea={template.slug}>
            {id && name ? (
              <Link href={prefix + "/build/" + id} prefetch={false} data-plan-preview="muse_template"
                aria-label={ja ? name + " の製作手順" : "Preview the plan for " + name}>
                <ProductTile deviceId={id} name={name} hasPhoto={hasImage(id)}
                  className={catalogue.thumb} alt="" sizes="92px" />
              </Link>
            ) : <span className={catalogue.thumb} />}
            <div className={catalogue.body}>
              <h3 className={catalogue.title}>
                <Link href={prefix + "/templates#" + template.slug}>{title}</Link>
              </h3>
              <p className={catalogue.meta}>{VIABILITY_LABELS[locale][template.viability]}</p>
            </div>
            <p className={styles.blurb}>{blurb}</p>
            {id && (
              <div className={catalogue.cardButtons}>
                <StartBuildButton className={ui.btnSecondary} deviceId={id}
                  locale={locale} projectName={title} source="muse_template"
                  templateTranslation={ja ? template.prompt : japaneseCopy(template.slug)?.plan?.idea}
                  idea={local?.plan?.idea ?? template.prompt} label={save}
                  busyLabel={ja ? "保存中…" : "Saving…"} accessibleLabel={save + " · " + title} />
              </div>
            )}
          </article>
        );
      })} />
      <div className={catalogue.links}>
        <Link href={prefix + "/templates#agents"}>{ja ? "予算や難易度を見比べる" : "Compare costs and difficulty"} →</Link>
      </div>
    </section>
  );
}
