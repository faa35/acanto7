"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import styles from "./grid.module.scss";
import BlurFade from "../magic-ui/blur-fade";
import { BuildingTile, MoreProjectsTile, NoticeTile, ProjectTile } from "@/components/cards";
import { PROJECTS } from "@/data/projects";
import { BITBUG_NIGHT, PERCH, PIP_HARDHAT, loadPiixpal } from "@/lib/piixpal";

/**
 * /projects, while I'm still uploading my projects: same width and top edge as the home grid.
 *  1. The GitHub strip with my contribution graph, first (that's where everything is for now).
 *  2. Two "under construction" tiles in the project-tile shape: a pixel builder putting up the next
 *     project page, and a "still uploading" notice that links to GitHub.
 *  3. "Already here": every project already uploaded, the same big square tile each (two per row
 *     on desktop, one per row on phones).
 * (Non-technical work lives on /beyond-the-code.)
 * Pip, a little piixpal bird, wears a hard hat here and perches on the frames ([data-perch]); hover
 * the card it's sitting on and it flies to the next or previous card, so you can chase it down.
 * Bitbug, an (amber) piixpal beetle, crawls along the letters of the GitHub title ([data-bug-home]):
 * it hops across the spaces, runs off when your cursor gets close and flips over when poked. A bug
 * on GitHub, the strip's "1 open issue". On the dark theme it switches to a night version whose
 * legs and antennae are light, so its whole body shows.
 */
const ProjectsGrid = () => {
  const [palsReady, setPalsReady] = useState(false);
  const { resolvedTheme } = useTheme();
  const bug = resolvedTheme === "dark" ? BITBUG_NIGHT : "bitbug";

  useEffect(() => {
    let cancelled = false;
    loadPiixpal("pip", "bitbug")
      .then(() => !cancelled && setPalsReady(true))
      .catch((error) => console.error("Could not load piixpal:", error));
    return () => {
      cancelled = true;
    };
  }, []);

  const firstProject = 0.16;

  return (
    <div className={styles.homeWrap}>
      <main className={styles.projects}>
        <div className={`${styles.tile} ${styles.more}`}>
          <BlurFade delay={0.02} yOffset={20} blur="6px">
            <MoreProjectsTile title="On GitHub" meta="Everything so far · 1 open issue" />
          </BlurFade>
        </div>
        <div className={styles.tile}>
          <BlurFade delay={0.07} yOffset={20} blur="6px">
            <BuildingTile />
          </BlurFade>
        </div>
        <div className={styles.tile}>
          <BlurFade delay={0.12} yOffset={20} blur="6px">
            <NoticeTile />
          </BlurFade>
        </div>
        <p className={styles.label}>Already here · {PROJECTS.length} projects</p>
        {PROJECTS.map((p, i) => (
          <div key={p.slug} className={styles.tile}>
            <BlurFade delay={firstProject + i * 0.05} yOffset={20} blur="6px">
              <ProjectTile project={p} />
            </BlurFade>
          </div>
        ))}
      </main>
      {palsReady && (
        <>
          <piix-pal pal={PIP_HARDHAT} on="[data-perch]" do={PERCH} />
          <piix-pal key={bug} pal={bug} on="[data-bug-home]" hue={325} scale={2} />
        </>
      )}
    </div>
  );
};

export default ProjectsGrid;
