import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, RotateCcw, Trash2, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageCropModalProps {
  open: boolean;
  initialPortrait?: string;
  title?: string;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
}

const PREVIEW_SIZE = 280;
const OUTPUT_SIZE = 256;

export function ImageCropModal({
  open,
  initialPortrait,
  title = 'Upload & Crop Portrait',
  onClose,
  onSave,
}: ImageCropModalProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [imgObj, setImgObj] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setImgSrc(initialPortrait || null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [open, initialPortrait]);

  useEffect(() => {
    if (!imgSrc) {
      setImgObj(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setImgObj(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.src = imgSrc;
  }, [imgSrc]);

  // Draw live preview onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    ctx.fillStyle = '#120d0a';
    ctx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    if (!imgObj) return;

    const baseScale = Math.max(PREVIEW_SIZE / imgObj.width, PREVIEW_SIZE / imgObj.height);
    const scale = baseScale * zoom;
    const drawW = imgObj.width * scale;
    const drawH = imgObj.height * scale;

    const maxPanX = Math.max(0, (drawW - PREVIEW_SIZE) / 2);
    const maxPanY = Math.max(0, (drawH - PREVIEW_SIZE) / 2);
    const clampedX = Math.max(-maxPanX, Math.min(maxPanX, offset.x));
    const clampedY = Math.max(-maxPanY, Math.min(maxPanY, offset.y));

    const drawX = (PREVIEW_SIZE - drawW) / 2 + clampedX;
    const drawY = (PREVIEW_SIZE - drawH) / 2 + clampedY;

    ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);
  }, [imgObj, zoom, offset]);

  if (!open) return null;

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImgSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const clampOffset = (nextX: number, nextY: number, z: number) => {
    if (!imgObj) return { x: 0, y: 0 };
    const baseScale = Math.max(PREVIEW_SIZE / imgObj.width, PREVIEW_SIZE / imgObj.height);
    const scale = baseScale * z;
    const drawW = imgObj.width * scale;
    const drawH = imgObj.height * scale;
    const maxPanX = Math.max(0, (drawW - PREVIEW_SIZE) / 2);
    const maxPanY = Math.max(0, (drawH - PREVIEW_SIZE) / 2);
    return {
      x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
      y: Math.max(-maxPanY, Math.min(maxPanY, nextY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imgObj) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy, zoom));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!imgObj) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    const nextZoom = Math.max(1, Math.min(3.5, Number((zoom + delta).toFixed(2))));
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handleCropAndSave = () => {
    if (!imgObj) {
      onSave('');
      onClose();
      return;
    }
    const outCanvas = document.createElement('canvas');
    outCanvas.width = OUTPUT_SIZE;
    outCanvas.height = OUTPUT_SIZE;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    const baseScale = Math.max(PREVIEW_SIZE / imgObj.width, PREVIEW_SIZE / imgObj.height);
    const scale = baseScale * zoom;
    const ratio = OUTPUT_SIZE / PREVIEW_SIZE;

    const drawW = imgObj.width * scale * ratio;
    const drawH = imgObj.height * scale * ratio;
    const clamped = clampOffset(offset.x, offset.y, zoom);
    const drawX = (OUTPUT_SIZE - drawW) / 2 + clamped.x * ratio;
    const drawY = (OUTPUT_SIZE - drawH) / 2 + clamped.y * ratio;

    ctx.fillStyle = '#120d0a';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);

    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.85);
    onSave(dataUrl);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="dnd-panel w-full max-w-md rounded-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-3.5">
          <h3 className="font-dnd flex items-center gap-2 text-lg font-bold text-[#f7eedb]">
            <ImagePlus className="h-5 w-5 text-amber-400" />
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Upload / Drop Zone */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="dnd-btn-gold inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold"
            >
              <Upload className="h-3.5 w-3.5" />
              Choose Image File
            </button>

            {imgSrc && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImgSrc(null);
                    setImgObj(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/60 px-2.5 py-1.5 text-xs text-red-200 hover:bg-red-900/60"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {/* Interactive Crop Canvas */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            className="relative mx-auto flex items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-500/45 bg-[#120d0a]"
            style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
          >
            {imgObj ? (
              <>
                <canvas
                  ref={canvasRef}
                  width={PREVIEW_SIZE}
                  height={PREVIEW_SIZE}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onWheel={handleWheel}
                  className={`touch-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                />
                {/* Framing guide ring */}
                <div className="pointer-events-none absolute inset-2 rounded-xl border border-dashed border-amber-300/40" />
              </>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-stone-400 hover:text-amber-200"
              >
                <Upload className="h-8 w-8 text-amber-500/50" />
                <span>Click or drop a PNG / JPG / WebP image here to crop</span>
              </button>
            )}
          </div>

          {imgObj && (
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 text-xs text-stone-400">
                <ZoomOut className="h-4 w-4 text-stone-400" />
                <input
                  type="range"
                  min={1}
                  max={3.5}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => {
                    const nextZ = Number(e.target.value);
                    setZoom(nextZ);
                    setOffset((prev) => clampOffset(prev.x, prev.y, nextZ));
                  }}
                  className="flex-1 accent-amber-500"
                />
                <ZoomIn className="h-4 w-4 text-amber-400" />
                <span className="w-10 text-right font-mono text-amber-300">{zoom.toFixed(1)}×</span>
              </div>
              <p className="text-center text-[11px] text-stone-500">
                Drag image to pan • Scroll or slide to zoom
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-amber-500/15 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-stone-800 px-4 py-2 text-sm text-stone-300 hover:bg-stone-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCropAndSave}
              className="dnd-btn-gold inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-bold"
            >
              <Check className="h-4 w-4" />
              {imgObj ? 'Apply Portrait' : 'Clear Portrait'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
