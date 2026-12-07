import { useRef, type ChangeEvent } from 'react';
import { Camera, Upload } from 'lucide-react';
import { useAnnotationStore } from '../store/useAnnotationStore';
import { loadImageFromFile } from '../utils/imageLoader';

export function StartScreen() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const setScreen = useAnnotationStore((s) => s.setScreen);
  const openImageInWorkspace = useAnnotationStore((s) => s.openImageInWorkspace);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const loaded = await loadImageFromFile(file);
      openImageInWorkspace(loaded, window.innerWidth, window.innerHeight);
    } catch {
      // Ignore invalid files
    }
  };

  return (
    <main className="relative flex h-full w-full items-center justify-center overflow-hidden bg-background p-6">
      <img
        src="assets/imgs/background.jpg"
        alt=""
        referrerPolicy="no-referrer"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-xs"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={() => setScreen('camera')}
          aria-label="Chụp ảnh"
          className="start-primary-btn"
        >
          <Camera className="h-16 w-16 sm:h-20 sm:w-20" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="start-secondary-btn"
        >
          <Upload className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>Tải ảnh lên</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />
      </div>
    </main>
  );
}
