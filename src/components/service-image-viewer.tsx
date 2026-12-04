import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import type { ServiceTask } from "@/lib/service-progress";

export function ServiceImageViewer({
  task,
  initialIndex,
  onClose,
}: {
  task: ServiceTask;
  initialIndex: number;
  onClose: () => void;
}) {
  const images = task.notes.flatMap((note) => note.images.map((image) => ({ ...image, note })));
  const [index, setIndex] = useState(initialIndex);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const selected = images[index];
  const move = (direction: number) =>
    setIndex((value) => (value + direction + images.length) % images.length);
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key === "ArrowRight") setIndex((value) => (value + 1) % images.length);
      if (event.key === "ArrowLeft")
        setIndex((value) => (value - 1 + images.length) % images.length);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [images.length]);
  if (!selected) return null;
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="image-overlay" />
        <Dialog.Content className="image-viewer" aria-describedby="image-note">
          <header className="viewer-header">
            <div>
              <span className="eyebrow">SERVICE PHOTOS</span>
              <Dialog.Title>{task.title}</Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close image viewer">
                <X />
              </Button>
            </Dialog.Close>
          </header>
          <div className="viewer-body">
            <div
              className="viewer-media"
              onTouchStart={(event) => setTouchStart(event.touches[0]?.clientX ?? null)}
              onTouchEnd={(event) => {
                const end = event.changedTouches[0]?.clientX;
                if (touchStart !== null && end !== undefined && Math.abs(end - touchStart) > 50)
                  move(end < touchStart ? 1 : -1);
              }}
            >
              <img src={selected.url} alt={selected.caption || task.title} />
              {images.length > 1 && (
                <>
                  <Button
                    className="viewer-prev"
                    variant="secondary"
                    size="icon"
                    aria-label="Previous image"
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    className="viewer-next"
                    variant="secondary"
                    size="icon"
                    aria-label="Next image"
                    onClick={() => move(1)}
                  >
                    <ChevronRight />
                  </Button>
                </>
              )}
              <span className="image-counter">
                {index + 1} / {images.length}
              </span>
            </div>
            <aside className="viewer-note">
              <span className="eyebrow">TECHNICIAN UPDATE</span>
              <h3>{selected.note.author || "Your technician"}</h3>
              <Dialog.Description id="image-note">
                {selected.note.text || "No note was added to this image."}
              </Dialog.Description>
              <div className="viewer-thumbnails">
                {images.map((image, i) => (
                  <Button
                    variant="ghost"
                    key={`${image.note.id}-${image.id}`}
                    className={`viewer-thumb ${i === index ? "selected" : ""}`}
                    aria-label={`Show image ${i + 1}`}
                    onClick={() => setIndex(i)}
                  >
                    <img src={image.thumbnailUrl} alt={image.caption || task.title} />
                  </Button>
                ))}
              </div>
            </aside>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
