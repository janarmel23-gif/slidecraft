import { create } from 'zustand';
import { SlidePlayer } from './player';
import { getCurrentSlide, useEditor } from '../store/editorStore';
import type { AnimationStep } from '../model/types';

/** Plays animations right on the editor canvas, then restores it. */
export const usePreview = create<{ playing: boolean }>(() => ({ playing: false }));

let active: SlidePlayer | null = null;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function stopPreview() {
  active?.reset();
  active = null;
  usePreview.setState({ playing: false });
}

async function run(steps: AnimationStep[], clickGapMs: number) {
  stopPreview();
  const st = useEditor.getState();
  const slide = getCurrentSlide(st);
  const root = document.querySelector<HTMLElement>('.sc-canvas-slide');
  if (!st.deck || !slide || !root) return;
  const player = new SlidePlayer(root, { ...slide, timeline: steps }, st.deck.size).prepare();
  active = player;
  usePreview.setState({ playing: true });
  while (player.hasNext && active === player) {
    await player.playNext();
    if (player.hasNext) await wait(clickGapMs);
  }
  await wait(500);
  if (active === player) stopPreview();
}

/** Play the whole slide, running click groups one after another. */
export function previewSlide() {
  const st = useEditor.getState();
  const slide = getCurrentSlide(st);
  if (!slide?.timeline.length) return;
  st.setEditing(null);
  void run(slide.timeline, 350);
}

/** Play just these steps immediately (used when picking an effect). */
export function previewSteps(steps: AnimationStep[]) {
  if (!steps.length) return;
  void run(
    steps.map((s, i) => ({ ...s, trigger: i === 0 ? 'afterPrev' : 'withPrev', delayMs: 0 })),
    0,
  );
}
