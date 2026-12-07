import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Camera, RefreshCw, Upload } from 'lucide-react';
import { useAnnotationStore } from '../store/useAnnotationStore';
import { loadImageFromFile, loadImageFromSrc } from '../utils/imageLoader';

export function CameraView() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasError, setHasError] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const setScreen = useAnnotationStore((s) => s.setScreen);
  const openImageInWorkspace = useAnnotationStore((s) => s.openImageInWorkspace);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    setHasError(false);
    setIsReady(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setHasError(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsReady(true);
      }
    } catch {
      setHasError(true);
    }
  }, [facingMode, stopStream]);

  useEffect(() => {
    void startCamera();
    return () => stopStream();
  }, [startCamera, stopStream]);

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = video.videoWidth;
    captureCanvas.height = video.videoHeight;
    const ctx = captureCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
    const dataUrl = captureCanvas.toDataURL('image/png');
    stopStream();

    const loaded = await loadImageFromSrc(dataUrl, 'camera-capture.png');
    openImageInWorkspace(loaded, window.innerWidth, window.innerHeight);
  };

  const handleFallbackFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    stopStream();
    try {
      const loaded = await loadImageFromFile(file);
      openImageInWorkspace(loaded, window.innerWidth, window.innerHeight);
    } catch {
      // Ignore invalid files
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-canvas">
      <video
        ref={videoRef}
        playsInline
        muted
        className="h-full w-full bg-black object-contain"
      />

      {hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background p-6">
          <p className="text-sm text-muted">Không thể truy cập máy ảnh</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => void startCamera()}
              className="camera-action-btn bg-surface-elevated text-foreground hover:bg-surface-hover"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={2} />
              <span>Thử lại</span>
            </button>
            <button
              type="button"
              onClick={() => fallbackInputRef.current?.click()}
              className="camera-action-btn bg-accent text-accent-foreground hover:opacity-85"
            >
              <Upload className="h-4 w-4" strokeWidth={2} />
              <span>Chọn ảnh</span>
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              stopStream();
              setScreen('start');
            }}
            aria-label="Quay lại trang chủ"
            title="Quay lại trang chủ"
            className="hud-btn"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
            }
            aria-label="Đổi máy ảnh"
            title="Đổi máy ảnh"
            className="hud-btn"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        {!hasError && (
          <div className="flex items-center justify-center pb-2">
            <button
              type="button"
              disabled={!isReady}
              onClick={() => void handleCapture()}
              aria-label="Chụp ảnh"
              title="Chụp ảnh"
              className="camera-shutter-btn"
            >
              <Camera className="h-6 w-6" strokeWidth={2} />
            </button>
          </div>
        )}
      </div>

      <input
        ref={fallbackInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFallbackFile}
        className="hidden"
        aria-hidden="true"
      />
    </div>
  );
}
