/**
 * jsdom exposes `WebkitAnimation` styles but has no `AnimationEvent`. React reads
 * that as an old WebKit browser and listens for `webkitAnimationEnd`, so
 * `fireEvent.animationEnd` never reaches `onAnimationEnd`. Real browsers have both.
 */
if (typeof window !== 'undefined' && !('AnimationEvent' in window)) {
  Object.defineProperty(window, 'AnimationEvent', {
    configurable: true,
    writable: true,
    value: class AnimationEvent extends Event {},
  });
}
