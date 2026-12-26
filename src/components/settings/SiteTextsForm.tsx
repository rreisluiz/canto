"use client";

import { useId, useState } from "react";
import { CircleCheck, ExternalLink } from "lucide-react";
import { ErrorText, Field, LinkButton, Mark, SectionTitle } from "@/components/kit";
import { StateBar } from "@/components/StateBar";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { saveSiteTexts } from "@/lib/actions/site-texts";
import type { SiteTextKey, SiteTexts } from "@/lib/domain/site-texts";
import { t } from "@/i18n/pt-BR";

const copy = t.siteTexts;

/** Every text a visitor reads outside the Canto Diário, edited without touching code. */
export function SiteTextsForm({ texts }: { texts: SiteTexts }) {
  const id = useId();
  const [values, setValues] = useState(texts);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const set = (key: SiteTextKey, value: string) => {
    setValues((now) => ({ ...now, [key]: value }));
    setSaved(false);
    setDirty(true);
  };
  const line = (key: SiteTextKey, label: string, hint?: string) => (
    <Field label={label} htmlFor={`${id}-${key}`} hint={hint}>
      <Input
        id={`${id}-${key}`}
        maxLength={300}
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </Field>
  );
  const long = (key: SiteTextKey, label: string) => (
    <Field label={label} htmlFor={`${id}-${key}`}>
      <textarea
        id={`${id}-${key}`}
        rows={3}
        maxLength={1000}
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
        className={fieldClass}
      />
    </Field>
  );

  return (
    <form
      className="flex max-w-4xl flex-col gap-10"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveSiteTexts(values), () => {
          setSaved(true);
          setDirty(false);
        });
      }}
    >
      <StateBar
        state="published"
        title={t.state.site.published}
        detail={t.state.site.hint}
        mode={t.state.modes.editing}
        save={pending ? "saving" : error ? "failed" : dirty ? "dirty" : "saved"}
      />
      <section>
        <SectionTitle className="mb-3">{copy.about}</SectionTitle>
        <div className="grid gap-5 md:grid-cols-2">
          {line("about_title", copy.aboutTitle)}
          {line("about_intro", copy.aboutIntro)}
        </div>
        <div className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2">
          {([1, 2, 3, 4] as const).map((n) => (
            <fieldset key={n} className="flex flex-col gap-3 border-t border-line pt-4">
              <legend className="float-left font-extrabold">{copy.part(n)}</legend>
              {line(`about_${n}_title`, copy.partTitle)}
              {long(`about_${n}`, copy.partText)}
            </fieldset>
          ))}
        </div>
      </section>
      <section className="border-t border-line pt-7">
        <SectionTitle className="mb-1">{copy.place}</SectionTitle>
        <p className="mb-4 text-soft">{copy.placeHint}</p>
        <div className="grid gap-5 md:grid-cols-2">
          {line("service_time", copy.serviceTime, copy.serviceTimeHint)}
          {line("instagram", copy.instagram, copy.instagramHint)}
          {line("address", copy.address, copy.addressHint)}
          {line("map_url", copy.mapUrl, copy.mapHint)}
        </div>
      </section>
      <section className="border-t border-line pt-7">
        <SectionTitle className="mb-3">{copy.diary}</SectionTitle>
        <div className="grid gap-5 md:grid-cols-2">
          {line("diary_intro", copy.diaryIntro)}
          {line("slogan", copy.slogan, copy.sloganHint)}
        </div>
        <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={values.comments_open === "sim"}
            onChange={(e) => set("comments_open", e.target.checked ? "sim" : "")}
            className="mt-1 size-5 shrink-0 accent-primary"
          />
          <span>
            {copy.commentsOpen}
            <span className="block text-sm text-soft">{copy.commentsHint}</span>
          </span>
        </label>
      </section>
      <div className="border-t-2 border-primary pt-5">
        {error && (
          <div className="mb-4">
            <ErrorText>{error}</ErrorText>
          </div>
        )}
        <div role="status" className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending ? t.kit.saving : t.kit.save}
          </Button>
          <LinkButton href="/agenda" target="_blank">
            {copy.see}
            <ExternalLink aria-hidden />
          </LinkButton>
          {saved && (
            <Mark tone="ok" icon={CircleCheck}>
              {copy.saved}
            </Mark>
          )}
        </div>
      </div>
    </form>
  );
}
