import amberUrl from "../../assets/mascots/amber.webp";
import drakeUrl from "../../assets/mascots/drake.webp";
import golemUrl from "../../assets/mascots/golem.webp";
import jellyUrl from "../../assets/mascots/jelly.webp";
import lunaUrl from "../../assets/mascots/luna.webp";
import pyroUrl from "../../assets/mascots/pyro.webp";
import raptorUrl from "../../assets/mascots/raptor.webp";
import scoutUrl from "../../assets/mascots/scout.webp";
import shadowUrl from "../../assets/mascots/shadow.webp";
import sproutUrl from "../../assets/mascots/sprout.webp";
import twinkleUrl from "../../assets/mascots/twinkle.webp";
import voltUrl from "../../assets/mascots/volt.webp";
import type { MascotId } from "../../types";

/**
 * Artwork of each mascot, imported as modules so Vite fingerprints and bundles it (FR-BP-3).
 * 384 px WebP copies of the originals in `docs/mascots`: three times the largest size
 * on screen, and small enough to be downloaded for offline use.
 */
export const MASCOT_IMAGES: Readonly<Record<MascotId, string>> = {
  volt: voltUrl,
  pyro: pyroUrl,
  luna: lunaUrl,
  scout: scoutUrl,
  twinkle: twinkleUrl,
  shadow: shadowUrl,
  sprout: sproutUrl,
  raptor: raptorUrl,
  jelly: jellyUrl,
  golem: golemUrl,
  drake: drakeUrl,
  amber: amberUrl,
};
