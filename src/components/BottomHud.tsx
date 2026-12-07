import { useMemo } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  GROUP_RADIUS_STEP_RATIO,
  MAX_GROUP_COUNT,
  MAX_GROUP_RADIUS_RATIO,
  MIN_GROUP_RADIUS_RATIO,
  ZOOM_STEP,
} from '../constants/canvas';
import { useAnnotationStore } from '../store/useAnnotationStore';
import { buildGroupCountMap } from '../utils/canvasRenderer';
import { SquareSlider } from './SquareSlider';

export function BottomHud() {
  const groups = useAnnotationStore((s) => s.groups);
  const activeGroupId = useAnnotationStore((s) => s.activeGroupId);
  const circles = useAnnotationStore((s) => s.circles);
  const transform = useAnnotationStore((s) => s.transform);

  const selectGroup = useAnnotationStore((s) => s.selectGroup);
  const addGroup = useAnnotationStore((s) => s.addGroup);
  const deleteActiveGroup = useAnnotationStore((s) => s.deleteActiveGroup);
  const setActiveGroupRadiusRatio = useAnnotationStore((s) => s.setActiveGroupRadiusRatio);
  const zoomByFactor = useAnnotationStore((s) => s.zoomByFactor);
  const resetZoom = useAnnotationStore((s) => s.resetZoom);

  const groupCounts = useMemo(() => buildGroupCountMap(circles), [circles]);
  const zoomPercent = Math.round(transform.scale * 100);

  return (
    <footer className="grid grid-cols-[1fr_auto_1fr] items-center justify-between gap-2">
      {/* Left spacer: [] */}
      <div className="block" aria-hidden="true" />

      {/* Center: GROUPS - [[Group color][Total][inline radius slider]] + [+] + [X] */}
      <div className="hud-bar flex-wrap justify-center min-w-0 max-w-full no-scrollbar">
        {groups.map((group, idx) => {
          const total = groupCounts.get(group.id) ?? 0;
          const isActive = group.id === activeGroupId;
          return (
            <div
              key={group.id}
              className={`hud-group-item ${isActive ? 'hud-group-item-active' : ''}`}
            >
              <button
                type="button"
                onClick={() => selectGroup(group.id)}
                aria-label={`Nhóm ${idx + 1}: ${total}`}
                aria-pressed={isActive}
                className="hud-group-btn"
              >
                <span
                  className="hud-group-swatch"
                  style={{ backgroundColor: group.color }}
                  aria-hidden="true"
                />
                <span>{total}</span>
              </button>

              {isActive && (
                <SquareSlider
                  min={MIN_GROUP_RADIUS_RATIO}
                  max={MAX_GROUP_RADIUS_RATIO}
                  step={GROUP_RADIUS_STEP_RATIO}
                  value={group.radiusRatio}
                  onChange={setActiveGroupRadiusRatio}
                  ariaLabel="Bán kính vòng tròn của nhóm"
                />
              )}
            </div>
          );
        })}

        {groups.length < MAX_GROUP_COUNT && (
          <button
            type="button"
            onClick={addGroup}
            aria-label="Thêm nhóm mới"
            className="hud-segment-btn"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        )}

        <button
          type="button"
          onClick={deleteActiveGroup}
          disabled={groups.length <= 1}
          aria-label="Xóa nhóm đang chọn"
          className="hud-segment-btn"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>

      {/* Right: ZOOM - [Zoom out][Zoom percent](click to reset)[Zoom in] */}
      <div className="hud-bar shrink-0 hidden sm:flex sm:justify-self-end">
        <button
          type="button"
          onClick={() => zoomByFactor(1 / ZOOM_STEP, window.innerWidth, window.innerHeight)}
          aria-label="Thu nhỏ"
          className="hud-segment-btn"
        >
          <Minus className="h-4 w-4" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={() => resetZoom(window.innerWidth, window.innerHeight)}
          aria-label="Đặt lại thu phóng"
          className="hud-zoom-readout"
        >
          {zoomPercent}%
        </button>

        <button
          type="button"
          onClick={() => zoomByFactor(ZOOM_STEP, window.innerWidth, window.innerHeight)}
          aria-label="Phóng to"
          className="hud-segment-btn"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
    </footer>
  );
}
