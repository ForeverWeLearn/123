import { ArrowLeft, CircleDot, Download, Eraser, Moon, Sun } from 'lucide-react';
import { useAnnotationStore } from '../store/useAnnotationStore';

interface TopHudProps {
  onDownload: () => void;
}

export function TopHud({ onDownload }: TopHudProps) {
  const tool = useAnnotationStore((s) => s.tool);
  const theme = useAnnotationStore((s) => s.theme);
  const setTool = useAnnotationStore((s) => s.setTool);
  const toggleTheme = useAnnotationStore((s) => s.toggleTheme);
  const resetToStart = useAnnotationStore((s) => s.resetToStart);

  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      {/* Left: Back to home */}
      <div className="flex items-center justify-start">
        <button
          type="button"
          onClick={resetToStart}
          aria-label="Quay lại trang chủ"
          title="Quay lại trang chủ"
          className="hud-btn"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} />
        </button>
      </div>

      {/* Center: TOOLS [Annotate mode][Delete mode] */}
      <div className="hud-bar">
        <button
          type="button"
          onClick={() => setTool('annotate')}
          aria-label="Đánh dấu"
          title="Đánh dấu"
          aria-pressed={tool === 'annotate'}
          className={`hud-segment-btn ${tool === 'annotate' ? 'hud-segment-btn-active' : ''}`}
        >
          <CircleDot className="h-4 w-4 shrink-0" strokeWidth={2} />
        </button>

        <div className="hud-divider" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setTool('delete')}
          aria-label="Xóa"
          title="Xóa"
          aria-pressed={tool === 'delete'}
          className={`hud-segment-btn ${tool === 'delete' ? 'hud-segment-btn-active' : ''}`}
        >
          <Eraser className="h-4 w-4 shrink-0" strokeWidth={2} />
        </button>
      </div>

      {/* Right: [Download][Theme switch] */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDownload}
          aria-label="Tải ảnh đã đánh dấu"
          title="Tải ảnh đã đánh dấu"
          className="hud-btn"
        >
          <Download className="h-4 w-4 shrink-0" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
          title={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
          className="hud-btn"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={2} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={2} />
          )}
        </button>
      </div>
    </header>
  );
}
