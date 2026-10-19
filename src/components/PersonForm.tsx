"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, Lock, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { savePerson, type SavePersonResult } from "@/lib/actions/people";
import type { PersonFormValues } from "@/lib/domain/team";
import { t } from "@/i18n/pt-BR";

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass aria-invalid:border-wine";
const field = "flex flex-col gap-1.5";
const labelText = "text-sm leading-5 font-medium";
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

const { detail, form } = t.people;
type Problem = keyof typeof form.problems;

function ProblemLine({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm leading-5 text-wine">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  );
}

/**
 * A person's name, phone, email and notes (Secretaria and admin). Without
 * `personId` it is "Adicionar pessoa": a name already registered ("Andrea"
 * and "Andréa") shows "Já existe 'Andréa'" with a link to that person and
 * "Adicionar mesmo assim"; once added, the page opens the new person
 * (`personHref` + its id). With `personId` it saves in place ("Salvo"). `emailLocked`:
 * the email is the person's login and can't change here.
 */
export function PersonForm({
  personId,
  initial,
  emailLocked = false,
  personHref,
  cancelHref,
}: {
  personId: string | null;
  initial: PersonFormValues;
  emailLocked?: boolean;
  /** Where a person opens in Pessoas, before their id (the new one, or a duplicate). */
  personHref: string;
  cancelHref?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [result, setResult] = useState<SavePersonResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const problems = result?.status === "invalid" ? result.problems : [];
  const has = (problem: Problem) => problems.includes(problem);
  const change = (patch: Partial<PersonFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
    setSaved(false);
  };

  const save = (force: boolean) =>
    startTransition(async () => {
      const answer = await savePerson({ ...values, personId, force: force || personId !== null });
      setResult(answer);
      if (answer.status !== "ok") return;
      if (personId === null) router.push(`${personHref}${answer.id}`);
      else setSaved(true);
    });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save(false);
  };

  const describedBy = (name: Problem, hintId?: string) =>
    has(name) ? `${id}-${name}` : hintId;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {personId === null && <p className="text-sm leading-5 text-stone">{form.intro}</p>}
      <div className={field}>
        <label htmlFor={`${id}-name`} className={labelText}>
          {detail.name}
        </label>
        <Input
          id={`${id}-name`}
          required
          maxLength={120}
          autoComplete="off"
          value={values.name}
          onChange={(e) => change({ name: e.target.value })}
          aria-invalid={has("name_required") || undefined}
          aria-describedby={describedBy("name_required")}
          className={control}
        />
        {has("name_required") && (
          <ProblemLine id={`${id}-name_required`} text={form.problems.name_required} />
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className={field}>
          <label htmlFor={`${id}-phone`} className={labelText}>
            {detail.phone} <span className="font-normal text-stone">· {detail.optional}</span>
          </label>
          <Input
            id={`${id}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={40}
            placeholder="(11) 98877-4410"
            value={values.phone}
            onChange={(e) => change({ phone: e.target.value })}
            aria-invalid={has("phone_invalid") || undefined}
            aria-describedby={describedBy("phone_invalid")}
            className={`${control} tabular`}
          />
          {has("phone_invalid") && (
            <ProblemLine id={`${id}-phone_invalid`} text={form.problems.phone_invalid} />
          )}
        </div>
        <div className={field}>
          <label htmlFor={`${id}-email`} className={labelText}>
            {detail.email} <span className="font-normal text-stone">· {detail.optional}</span>
          </label>
          <Input
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="off"
            maxLength={200}
            readOnly={emailLocked}
            value={values.email}
            onChange={(e) => change({ email: e.target.value })}
            aria-invalid={has("email_invalid") || has("email_taken") || undefined}
            aria-describedby={
              has("email_invalid")
                ? `${id}-email_invalid`
                : has("email_taken")
                  ? `${id}-email_taken`
                  : emailLocked
                    ? `${id}-email-locked`
                    : undefined
            }
            className={`${control} read-only:bg-paper-sunk read-only:text-stone`}
          />
          {emailLocked && (
            <p id={`${id}-email-locked`} className="flex items-start gap-1.5 text-xs leading-4 text-stone">
              <Lock aria-hidden className="size-3.5 shrink-0" />
              {detail.emailIsLogin}
            </p>
          )}
          {has("email_invalid") && (
            <ProblemLine id={`${id}-email_invalid`} text={form.problems.email_invalid} />
          )}
          {has("email_taken") && (
            <ProblemLine id={`${id}-email_taken`} text={form.problems.email_taken} />
          )}
        </div>
      </div>
      <div className={field}>
        <label htmlFor={`${id}-notes`} className={labelText}>
          {detail.notes} <span className="font-normal text-stone">· {detail.optional}</span>
        </label>
        <textarea
          id={`${id}-notes`}
          rows={2}
          maxLength={1000}
          value={values.notes}
          onChange={(e) => change({ notes: e.target.value })}
          className={`${control} py-2 leading-[22px]`}
        />
      </div>

      {result?.status === "duplicate" && (
        <div
          role="alert"
          className="flex animate-fade-down flex-col gap-2 rounded-[8px] bg-amber-tint px-3 py-3 text-sm leading-5 text-amber"
        >
          {result.matches.map((match) => (
            <p key={match.id} className="flex flex-wrap items-center gap-x-2 font-medium">
              <TriangleAlert aria-hidden className="size-4 shrink-0" />
              {form.duplicate(match.name)}
              <Link
                href={`${personHref}${match.id}`}
                className="text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
              >
                {form.see}
              </Link>
            </p>
          ))}
          <p className="text-ink">{form.duplicateHint}</p>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => save(true)}
            className={`${secondary} self-start`}
          >
            {form.addAnyway}
          </Button>
        </div>
      )}
      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          disabled={pending}
          className="h-11 px-5 text-[15px]"
        >
          {pending ? detail.saving : personId === null ? t.people.add : detail.save}
        </Button>
        {cancelHref && (
          <Link
            href={cancelHref}
            className="inline-flex min-h-11 items-center px-2 text-[15px] font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
          >
            {form.cancel}
          </Link>
        )}
        {saved && (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm text-olive">
            <CircleCheck aria-hidden className="size-4 animate-pop" />
            {detail.saved}
          </span>
        )}
      </div>
    </form>
  );
}
