export function setupJoystick(
  element: HTMLElement,
  knob: HTMLElement,
  onMove: (x: number, y: number) => void,
): () => void {
  let pointerId: number | null = null;

  const update = (event: PointerEvent): void => {
    const rect = element.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const max = rect.width / 2 - 26;
    const length = Math.hypot(dx, dy);
    if (length > max && length > 0) {
      dx = (dx / length) * max;
      dy = (dy / length) * max;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const normalizedX = dx / max;
    const normalizedY = dy / max;
    const deadZone = 0.12;
    onMove(
      Math.abs(normalizedX) < deadZone ? 0 : normalizedX,
      Math.abs(normalizedY) < deadZone ? 0 : -normalizedY,
    );
  };

  const down = (event: PointerEvent): void => {
    pointerId = event.pointerId;
    element.setPointerCapture(event.pointerId);
    update(event);
    event.preventDefault();
    event.stopPropagation();
  };

  const move = (event: PointerEvent): void => {
    if (pointerId !== event.pointerId) return;
    update(event);
    event.preventDefault();
    event.stopPropagation();
  };

  const up = (event: PointerEvent): void => {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    element.releasePointerCapture?.(event.pointerId);
    knob.style.transform = "translate(0, 0)";
    onMove(0, 0);
    event.preventDefault();
    event.stopPropagation();
  };

  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", up);

  return () => {
    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", up);
    element.removeEventListener("pointercancel", up);
  };
}
