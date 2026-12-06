"use client";

import Image from "next/image";
import cn from "classnames";
import { FiArrowUpRight } from "react-icons/fi";
import CardWrapper from "./card-wrapper";
import ContributionGraph from "./contribution-graph";
import SendmessageIcon from "@/components/lottie-ui/send-message";
import { useActive } from "@/lib/use-active";
import { GITHUB_REPOS, type Project, type StoryProject } from "@/data/projects";

const MAX_TAGS = 7; // the rest become "+N"

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="whitespace-nowrap border border-[var(--border)] bg-[var(--surface)] px-2 py-[3px] text-[11px] leading-none text-[var(--text)]">
      {children}
    </span>
  );
}

/**
 * One project on /projects (every project gets the same big square tile):
 * the screenshot in a thin frame (muted like the album cover), the name and the tech tags underneath.
 * Hovering brightens the screenshot and plays the paper plane; the whole tile opens the repo.
 */
export default function ProjectTile({ project }: { project: Project }) {
  const { ref, active, handlers } = useActive<HTMLAnchorElement>();
  const shown = project.tags.slice(0, MAX_TAGS);
  const extra = project.tags.length - shown.length;

  return (
    <CardWrapper className="media-card">
      <a
        ref={ref}
        {...handlers}
        href={project.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${project.name} on GitHub`}
        className="flex h-full w-full flex-col gap-5 p-5 [container-type:inline-size] sm:p-6"
      >
        {/* ---------- screenshot (same shape on every tile, so a row always lines up) ---------- */}
        {/* data-perch: Pip (the little bird on the projects page) sits on top of these frames */}
        <div data-perch className="relative aspect-[16/10] w-full shrink-0 border-2 border-[var(--border)] bg-[var(--panel)] p-[4px]">
          <div className="relative h-full w-full overflow-hidden">
            <Image
              src={project.image}
              alt={`${project.name} screenshot`}
              fill
              sizes="(max-width: 699px) 100vw, 50vw"
              className="media-muted object-cover object-top"
            />
          </div>
        </div>

        {/* ---------- name + tags right under the screenshot, plane in the bottom-right corner ---------- */}
        <div className="flex flex-1 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-serif text-[clamp(26px,6cqw,42px)] leading-[1.05] text-[var(--text)]">{project.name}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {shown.map((t) => (
                <Tag key={t}>{t}</Tag>
              ))}
              {extra > 0 && <Tag>+{extra}</Tag>}
            </div>
          </div>
          <span className="shrink-0 self-end">
            <SendmessageIcon lottieName={`ProjectPlane-${project.slug}`} bare active={active} iconClassName="h-8 w-8" />
          </span>
        </div>
      </a>
    </CardWrapper>
  );
}

/**
 * "Beyond the Code" card: full width, cover on the left and the story on the right
 * (stacked on phones). Same frame, muted image, tags and paper plane as the project tiles.
 */
export function StoryTile({ story }: { story: StoryProject }) {
  const { ref, active, handlers } = useActive<HTMLAnchorElement>();

  return (
    <CardWrapper className="media-card">
      <a
        ref={ref}
        {...handlers}
        href={story.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${story.name} (${story.meta})`}
        className="flex h-full w-full flex-col gap-5 p-5 [container-type:inline-size] sm:p-6 min-[700px]:flex-row min-[700px]:gap-8"
      >
        {/* ---------- cover ---------- */}
        <div className="relative aspect-[16/10] w-full shrink-0 self-start border-2 border-[var(--border)] bg-[var(--panel)] p-[4px] min-[700px]:w-[54%]">
          <div className="relative h-full w-full overflow-hidden">
            {/* plain <img>: the cover is hosted by ArcGIS, so it isn't run through next/image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={story.image}
              alt={`${story.name} cover`}
              loading="lazy"
              className="media-muted absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </div>

        {/* ---------- story ---------- */}
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-[12px] uppercase tracking-[0.2em] text-[var(--muted)]">{story.meta}</p>
          <p className="mt-2 font-serif text-[clamp(26px,3.6cqw,40px)] leading-[1.05] text-[var(--text)]">{story.name}</p>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">{story.blurb}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {story.tags.map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
          <span className="mt-auto self-end pt-4">
            <SendmessageIcon lottieName={`StoryPlane-${story.slug}`} bare active={active} iconClassName="h-8 w-8" />
          </span>
        </div>
      </a>
    </CardWrapper>
  );
}

/**
 * A full-width strip linking to everything on GitHub, with the contribution graph. It sits at the top
 * of /projects while the projects are still being uploaded (hence the title and line underneath).
 */
export function MoreProjectsTile({
  title = "More on GitHub",
  meta = "Archive · 1 open issue",
}: {
  title?: string;
  meta?: string;
}) {
  const { ref, active, handlers } = useActive<HTMLAnchorElement>();

  return (
    <CardWrapper>
      <a
        ref={ref}
        {...handlers}
        href={GITHUB_REPOS}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="All my repositories on GitHub"
        // extra room on top: a bug walks along the tops of the title's letters
        className="flex h-full w-full flex-col gap-6 p-5 pt-9 sm:p-6 sm:pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            {/* a bug crawls on this title (Bitbug, added by ProjectsGrid via [data-bug-home]): one open issue */}
            <p data-bug-home className="font-serif text-[32px] leading-none text-[var(--text)] sm:text-[40px]">
              {title}
            </p>
            <p className="mt-2 text-[12px] uppercase tracking-[0.2em] text-[var(--muted)]">{meta}</p>
          </div>
          <span
            className={cn(
              "inline-flex w-fit items-center gap-1 text-[13px] transition-colors duration-300",
              active ? "text-[var(--text)]" : "text-[var(--muted)]"
            )}
          >
            github.com/faa35
            <FiArrowUpRight className={cn("h-4 w-4 transition-transform duration-300", active && "-translate-y-0.5 translate-x-0.5")} />
          </span>
        </div>

        <ContributionGraph />
      </a>
    </CardWrapper>
  );
}
