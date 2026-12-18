export const MAX_ROLL_FRAMES = 8;
export const ROLL_FRAME_MS = 3200;
export const ROLL_STYLES = Object.freeze([
  { id: "classic", label: "Classic", description: "Swipe through each frame." },
  { id: "echo", label: "Echo", description: "Each memory leaves a smaller image in the next." },
  { id: "cinema", label: "Cinema", description: "Slow, cinematic movement through your photos." },
]);

export function normalizeRollStyle(style) {
  return ROLL_STYLES.some(option => option.id === style) ? style : "classic";
}

export function validateRollFrameCount(count) {
  if (!Number.isInteger(count) || count < 1 || count > MAX_ROLL_FRAMES) {
    throw new Error("Choose between 1 and 8 Roll frames.");
  }
  return count;
}

export function getRollMotionStyle(post) {
  return post?.type === "roll" ? normalizeRollStyle(post.rollStyle) : "classic";
}
