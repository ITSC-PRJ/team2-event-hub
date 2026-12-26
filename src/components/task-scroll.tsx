import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  label: string;
  className: string;
  onOverflow?: (value: boolean) => void;
};

// Keep native wheel, touch, keyboard and scrollbar dragging. On systems with
// auto-hiding overlay scrollbars, also show a slim position indicator.
export function TaskScroll({ children, label, className, onOverflow }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const pane = viewport.current!;
    const thumb = marker.current!;
    function measure() {
      const range = pane.scrollHeight - pane.clientHeight;
      const scrollable = range > 1;
      onOverflow?.(scrollable);
      pane.tabIndex = scrollable ? 0 : -1;
      thumb.hidden = !scrollable || pane.offsetWidth > pane.clientWidth;
      pane.onscroll = null;
      if (thumb.hidden) return;
      const height = Math.max(28, pane.clientHeight ** 2 / pane.scrollHeight);
      thumb.style.height = height + "px";
      const travel = pane.clientHeight - height;
      const move = () => {
        thumb.style.transform =
          "translateY(" + Math.min(travel, Math.max(0, (pane.scrollTop / range) * travel)) + "px)";
      };
      move();
      pane.onscroll = move;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(pane);
    observer.observe(content.current!);
    return () => {
      observer.disconnect();
      pane.onscroll = null;
    };
  }, [onOverflow]);

  return (
    <div className={"taskFrame " + className}>
      <div ref={viewport} className="taskScroll" role="region" aria-label={label}>
        <div ref={content} className="taskContent">
          {children}
        </div>
      </div>
      <span ref={marker} className="scrollMarker" aria-hidden="true" hidden />
    </div>
  );
}
