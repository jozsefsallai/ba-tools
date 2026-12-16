import { Maximize2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { clamp } from "@/lib/math";
import { cancelLobbyVideo, showLobbyVideo } from "@/lib/memorial-lobby/video";
import { cn } from "@/lib/utils";

const START_POSITION: PopupPosition = {
  right: 0,
  top: 48,
};

type PopupPosition = {
  right: number;
  top: number;
};

type MemorialLobbyVideoPopupProps = {
  subject: string;
  progress: number;
  /** Hidden rather than unmounted, it stays where it was dragged. */
  hidden: boolean;
  showButtonRef: RefObject<HTMLButtonElement | null>;
};

function fitPosition(
  { right, top }: PopupPosition,
  popup: HTMLElement | null,
): PopupPosition {
  const area = popup?.parentElement;

  if (!area) {
    return {
      right,
      top,
    };
  }

  return {
    right: clamp(right, 0, Math.max(0, area.clientWidth - popup.offsetWidth)),
    top: clamp(top, 0, Math.max(0, area.clientHeight - popup.offsetHeight)),
  };
}

export function MemorialLobbyVideoPopup({
  subject,
  progress,
  hidden,
  showButtonRef,
}: MemorialLobbyVideoPopupProps) {
  const t = useTranslations();

  const [position, setPosition] = useState(START_POSITION);

  const popupRef = useRef<HTMLElement>(null);

  const dragOriginRef = useRef<{
    x: number;
    y: number;
  } | null>(null);

  const title = t("tools.students.detail.memorialLobby.video.popupTitle");
  const showLabel = t("tools.students.detail.memorialLobby.video.show");

  useEffect(() => {
    function handleResize() {
      setPosition((current) => fitPosition(current, popupRef.current));
    }

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  function startDrag(event: PointerEvent<HTMLElement>) {
    const onButton =
      event.target instanceof Element && event.target.closest("button");

    if (onButton || event.button !== 0 || !event.isPrimary) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    dragOriginRef.current = {
      x: event.clientX + position.right,
      y: event.clientY - position.top,
    };
  }

  function drag(event: PointerEvent<HTMLElement>) {
    const origin = dragOriginRef.current;

    if (!origin || !event.isPrimary) {
      return;
    }

    setPosition(
      fitPosition(
        {
          right: origin.x - event.clientX,
          top: event.clientY - origin.y,
        },
        popupRef.current,
      ),
    );
  }

  function endDrag() {
    dragOriginRef.current = null;
  }

  return (
    // Below dialogs, whose overlays have to cover it.
    <div
      inert={hidden}
      className={cn(
        "pointer-events-none fixed inset-2 z-40",
        hidden && "invisible",
      )}
    >
      <section
        ref={popupRef}
        aria-label={title}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onLostPointerCapture={endDrag}
        style={position}
        className="bg-background pointer-events-auto animate-in fade-in absolute grid w-72 max-w-full cursor-grab touch-none gap-2 rounded-lg border p-3 shadow-lg select-none active:cursor-grabbing"
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{title}</p>

            <p className="text-muted-foreground truncate text-xs">{subject}</p>
          </div>

          <Button
            ref={showButtonRef}
            variant="ghost"
            size="icon-sm"
            className="-mt-1 -mr-1"
            onClick={showLobbyVideo}
            title={showLabel}
          >
            <Maximize2Icon />

            <span className="sr-only">{showLabel}</span>
          </Button>
        </div>

        <Progress value={progress * 100} aria-label={title} />

        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-xs tabular-nums">
            {t("tools.students.detail.memorialLobby.video.progress", {
              percent: Math.floor(progress * 100),
            })}
          </p>

          <Button variant="outline" size="xs" onClick={cancelLobbyVideo}>
            {t("tools.students.detail.memorialLobby.video.cancel")}
          </Button>
        </div>
      </section>
    </div>
  );
}
