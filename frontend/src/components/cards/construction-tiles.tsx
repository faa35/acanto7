"use client";

import cn from "classnames";
import { FiArrowUpRight } from "react-icons/fi";
import CardWrapper from "./card-wrapper";
import ConstructionScene from "./construction-scene";
import { Tag } from "./project-tile";
import SendmessageIcon from "@/components/lottie-ui/send-message";
import { useActive } from "@/lib/use-active";
import { GITHUB_REPOS, PROJECTS } from "@/data/projects";

/**
 * The two "under construction" tiles at the top of /projects, shaped exactly like the project tiles
 * (a frame on top, a name and tags underneath), with caution tape across the top:
 *  - BuildingTile: a little pixel builder putting up the next project page (construction-scene.tsx).
 *  - NoticeTile: a pixel notice board ("still uploading") that links to my GitHub.
 * Both frames are perches ([data-perch]), so Pip, in his hard hat, can come and supervise.
 */

function CautionTape() {
  return (
    <span
      aria-hidden
      className="media-muted absolute inset-x-0 top-0 z-[1] h-[6px] bg-[repeating-linear-gradient(-45deg,#d4a843_0_8px,#2f2a35_8px_16px)]"
    />
  );
}

/** The screenshot-shaped frame both tiles use (same as a project tile's). */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div data-perch className="relative aspect-[16/10] w-full shrink-0 border-2 border-[var(--border)] bg-[var(--panel)] p-[4px]">
      <div className="relative h-full w-full overflow-hidden">{children}</div>
    </div>
  );
}

export function BuildingTile() {
  return (
    <CardWrapper className="media-card">
      <CautionTape />
      <div className="flex h-full w-full flex-col gap-5 p-5 [container-type:inline-size] sm:p-6">
        <Frame>
          <ConstructionScene />
        </Frame>
        <div className="min-w-0">
          <p className="font-serif text-[clamp(26px,6cqw,42px)] leading-[1.05] text-[var(--text)]">Under construction</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["Uploading projects", "Writing READMEs", "Taking screenshots"].map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
        </div>
      </div>
    </CardWrapper>
  );
}

/** "Still uploading" on a little sign, with a beacon and a progress bar that never quite finishes. */
function UploadSign() {
  return (
    <div className="absolute inset-0 flex items-end justify-center [container-type:size]">
      {/* the ground */}
      <span className="absolute inset-x-0 bottom-[3cqh] h-[2px] bg-[var(--border-strong)]" />
      <div className="relative mb-[3cqh] flex w-[68cqw] flex-col items-center">
        {/* beacon */}
        <span className="upload-beacon mb-[-2px] h-[4.5cqw] w-[4.5cqw] border-2 border-[#17121f] bg-[#ff7a2f]" />
        {/* the board */}
        <div className="w-full border-[3px] border-[#17121f] bg-[var(--surface)]">
          <span className="block h-[3.4cqw] bg-[repeating-linear-gradient(-45deg,#d4a843_0_6px,#2f2a35_6px_12px)]" />
          <div className="flex flex-col items-center gap-[2.4cqw] px-[4cqw] py-[3.6cqw]">
            <p className="text-center font-pixel text-[clamp(11px,6.2cqw,30px)] uppercase leading-[1.1] text-[var(--text)]">
              Still
              <br />
              uploading
            </p>
            {/* progress: fills up to "almost", then starts over */}
            <div className="relative flex w-full gap-[1cqw]" aria-hidden>
              <span className="upload-fill absolute inset-y-0 left-0 bg-[#d4a843]" />
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className="relative h-[3.2cqw] flex-1 border-2 border-[var(--border-strong)]" />
              ))}
            </div>
            <p className="font-pixel text-[clamp(8px,2.8cqw,14px)] uppercase tracking-wider text-[var(--muted)]">
              {PROJECTS.length} up · more on the way
            </p>
          </div>
        </div>
        {/* posts */}
        <div className="flex w-[70%] justify-between">
          <span className="h-[9cqh] w-[2.2cqw] border-x-2 border-[#17121f] bg-[#a0673a]" />
          <span className="h-[9cqh] w-[2.2cqw] border-x-2 border-[#17121f] bg-[#a0673a]" />
        </div>
      </div>
    </div>
  );
}

export function NoticeTile() {
  const { ref, active, handlers } = useActive<HTMLAnchorElement>();

  return (
    <CardWrapper className="media-card">
      <CautionTape />
      <a
        ref={ref}
        {...handlers}
        href={GITHUB_REPOS}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="More projects on the way: see everything on my GitHub"
        className="flex h-full w-full flex-col gap-5 p-5 [container-type:inline-size] sm:p-6"
      >
        <Frame>
          <UploadSign />
        </Frame>
        <div className="flex flex-1 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-serif text-[clamp(26px,6cqw,42px)] leading-[1.05] text-[var(--text)]">More projects on the way</p>
            <p className="mt-2 text-[14px] leading-snug text-[var(--muted)]">
              I&apos;m still uploading the projects I&apos;ve built so far. Until they&apos;re all here, have a look at my{" "}
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 underline-offset-2 transition-colors duration-300",
                  active ? "text-[var(--text)] underline" : "text-[var(--text)]"
                )}
              >
                GitHub
                <FiArrowUpRight className={cn("h-3.5 w-3.5 transition-transform duration-300", active && "-translate-y-0.5 translate-x-0.5")} />
              </span>
            </p>
          </div>
          <span className="shrink-0 self-end">
            <SendmessageIcon lottieName="ProjectPlane-notice" bare active={active} iconClassName="h-8 w-8" />
          </span>
        </div>
      </a>
    </CardWrapper>
  );
}
