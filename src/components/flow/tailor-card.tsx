"use client";

import { monthlyResetNote } from "@/lib/quota-reset"
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowRight,
  Briefcase,
  FileText,
  Sparkles,
} from "lucide-react";
import { summarizeResume } from "@/lib/master-resume";
import { FREE_TAILORS_PER_MONTH, PASS_DAYS, PRICING } from "@/lib/plans";
import {
  runTailor,
  type ApplicationDetailDTO,
  type JobDraft,
  type MasterResumeDTO,
  type Quota,
} from "./api";
import {
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorNote,
  StageList,
} from "./ui";
import { Stitching } from "@/components/ui/tailor";
import { useAdvance } from "./use-advance";
import { InviteOffer } from "./invite-offer";
import { FitSummary, SkillCheck, useFit } from "./skill-check";

const TAILOR_STAGES = [
  { id: "reading", label: "Taking the job's measurements" },
  { id: "rewriting", label: "Cutting your bullets to fit this job" },
  { id: "checking", label: "Checking every seam against your resume" },
  { id: "saving", label: "Pressing and saving" },
];

export function TailorCard({
  master,
  job,
  quota,
  isActiveStep,
  onBack,
  onDone,
  onUpgrade,
  onReplaceResume,
  onMasterSaved,
  previous,
  onOpenPrevious,
}: {
  master: MasterResumeDTO | null;
  job: JobDraft | null;
  quota: Quota | null;
  isActiveStep: boolean;
  onBack: () => void;
  onDone: (
    application: ApplicationDetailDTO,
    tailorsRemaining: number | null,
  ) => void;
  onUpgrade: (reason?: string) => void;
  onReplaceResume: () => void;
  /** The user's last tailor of this job with this resume, if any. */
  previous?: { id: string; createdAt: string } | null;
  onOpenPrevious?: (id: string) => void;
  onMasterSaved: (master: MasterResumeDTO) => void;
}) {
  const { update: updateSession } = useSession();
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [limitHit, setLimitHit] = useState(false);
  const [checking, setChecking] = useState(false);
  const [added, setAdded] = useState(0);
  const running = stage !== null;
  const outOfTailors =
    limitHit || (quota?.remaining === 0 && quota.limit !== null);
  const {
    fit,
    loading: fitLoading,
    failed: fitFailed,
    update: updateFit,
  } = useFit(master, job, isActiveStep && !outOfTailors);
  // Wait for the fit check (a few seconds): the tailor aims at and scores the same list it shows.
  const ready =
    !!master && !!job && !running && !outOfTailors && !checking && !fitLoading;

  const tailor = async () => {
    if (!master || !job) return;
    setError("");
    setStage("reading");
    const result = await runTailor(
      master.id,
      job,
      setStage,
      fit?.keywords,
      fit?.start,
    );
    setStage(null);
    if (!result.ok) {
      if (result.status === 402 || result.upgradeRequired) {
        setLimitHit(true);
        onUpgrade(result.error);
      }
      setError(result.error);
      return;
    }
    onDone(result.result.application, result.result.tailorsRemaining);
    if (result.result.referralDays) {
      toast.success(
        `You and the friend who invited you just got ${result.result.referralDays} days of Pro.`,
      );
      void updateSession();
    }
  };

  // Enter doesn't re-tailor a job already tailored: that takes the button, on purpose.
  useAdvance(isActiveStep && ready && !previous, () => void tailor());

  const s = master ? summarizeResume(master.resume) : null;
  return (
    <Card>
      <CardHeader
        title={checking ? "Fitting check" : "Tailor"}
        subtitle={
          checking
            ? "Tell us what you've really done. The back arrow returns to tailoring."
            : "We rewrite your bullets for this job, using only what's in your resume."
        }
        onBack={
          running ? undefined : checking ? () => setChecking(false) : onBack
        }
      />
      <CardBody className="space-y-5">
        {
          <>
            {/* One resume going to one job: an arrow between, not two cards side by side. */}
            <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
              <div className="rounded-card border border-border bg-surface-raised p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-text-muted">
                  <FileText className="h-3.5 w-3.5" /> Your resume
                </p>
                {s ? (
                  <>
                    <p className="font-semibold text-text">
                      {s.name || master!.title}
                    </p>
                    <p className="text-sm text-text-muted">{s.headline}</p>
                    <p className="mt-1 flex items-center justify-between gap-2 text-xs text-text-muted">
                      <span>
                        {s.roles} {s.roles === 1 ? "role" : "roles"} ·{" "}
                        {s.projects} {s.projects === 1 ? "project" : "projects"}
                      </span>
                      {!running && (
                        <Button
                          variant="text"
                          size="sm"
                          className="-mr-2 h-auto py-0.5 underline underline-offset-4"
                          onClick={onReplaceResume}
                        >
                          Replace
                        </Button>
                      )}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-text-muted">No resume yet</p>
                )}
              </div>
              <div className="flex justify-center text-text-muted" aria-hidden>
                <ArrowDown className="h-5 w-5 sm:hidden" />
                <ArrowRight className="hidden h-5 w-5 sm:block" />
              </div>
              <div className="rounded-card border border-border bg-surface-raised p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-text-muted">
                  <Briefcase className="h-3.5 w-3.5" /> Tailored for this job
                </p>
                {job ? (
                  <>
                    <p className="font-semibold text-text">{job.title}</p>
                    <p className="text-sm text-text-muted">{job.company}</p>
                    {job.location && (
                      <p className="mt-1 text-xs text-text-muted">
                        {job.location}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-text-muted">No job yet</p>
                )}
              </div>
            </div>

            {!running && !outOfTailors && (
              <>
                {added > 0 && (
                  <p
                    className="rounded-input bg-success-tint px-3 py-2 text-sm text-text"
                    role="status"
                  >
                    Added {added} to your resume. The tailor will use{" "}
                    {added === 1 ? "it" : "them"}.
                  </p>
                )}
                {previous && (
                  <div
                    className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface-raised p-4 text-sm"
                    role="status"
                  >
                    <p className="flex-1 text-text">
                      You tailored this job on{" "}
                      {new Date(previous.createdAt).toLocaleDateString(
                        "en-US",
                        { month: "short", day: "numeric" },
                      )}
                      .
                      {quota?.limit === null
                        ? " Open it, or tailor again."
                        : " Open it, or tailor again (uses 1 tailor)."}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpenPrevious?.(previous.id)}
                    >
                      Open it
                    </Button>
                  </div>
                )}
                {checking && master && fit ? (
                  <SkillCheck
                    resumeId={master.id}
                    fit={fit}
                    onClose={() => setChecking(false)}
                    onSaved={(m, coverage, applied) => {
                      onMasterSaved(m);
                      updateFit(coverage);
                      setAdded(applied);
                      setChecking(false);
                    }}
                  />
                ) : (
                  <FitSummary
                    fit={fit}
                    loading={fitLoading}
                    failed={fitFailed}
                    onCheck={() => setChecking(true)}
                  />
                )}
              </>
            )}
          </>
        }

        {checking ? null : running ? (
          <div className="space-y-4 rounded-card border border-border bg-surface-raised p-4">
            <StageList stages={TAILOR_STAGES} current={stage} />
            <Stitching label="Tailoring, from your real experience only" />
          </div>
        ) : outOfTailors ? (
          <div className="space-y-3 rounded-card bg-surface-raised p-4 text-sm">
            <p className="text-text">
              You&apos;ve used all {quota?.limit ?? FREE_TAILORS_PER_MONTH} free
              tailors this month. {monthlyResetNote()} Your resume and past results stay here.
            </p>
            <Button onClick={() => onUpgrade()}>
              <Sparkles className="h-4 w-4" /> Tailor every job with Pro
            </Button>
            <InviteOffer lead="Or get Pro free:" className="pt-1" />
          </div>
        ) : (
          error && <ErrorNote>{error}</ErrorNote>
        )}
      </CardBody>
      <CardFooter>
        <span className="mr-auto text-xs text-text-muted">
          {quota?.limit === null
            ? "Pro: tailor every job you apply to"
            : quota
              ? `${quota.remaining} of ${quota.limit} free tailors left this month`
              : ""}
          {/* After the first free tailor, before the wall: the Pass is cheapest for anyone applying to more than a few jobs. */}
          {quota &&
            quota.limit !== null &&
            quota.remaining !== null &&
            quota.remaining > 0 &&
            quota.remaining < quota.limit && (
              <>
                {". "}
                <button
                  type="button"
                  className="underline hover:text-text"
                  onClick={() =>
                    onUpgrade(
                      `Applying to more than ${quota.limit} jobs? ${PRICING.pass.name}: every job for ${PASS_DAYS} days, ${PRICING.pass.amount} once. Never renews.`,
                    )
                  }
                >
                  Applying to more?
                </button>
              </>
            )}
        </span>
        {/* At the limit the card above already offers Pro: a second, disabled Tailor button is noise. */}
        {!outOfTailors && (
        <Button
          size="lg"
          loading={running}
          disabled={!ready}
          onClick={() => void tailor()}
        >
          <Sparkles className="h-4 w-4" /> {!running && error ? "Try again" : "Tailor"}
        </Button>
        )}
      </CardFooter>
    </Card>
  );
}
