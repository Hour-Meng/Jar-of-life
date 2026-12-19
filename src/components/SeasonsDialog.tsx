import { memo, useMemo } from 'react';
import { Calendar, Clock, Globe, RotateCcw, Sparkles } from 'lucide-react';
import { MONTHLY_BASELINES, WORLD_EVENTS } from '../calendar/worldEvents';
import type { SeasonAtmosphere } from '../types/jar';
import { EventCardArtwork } from './EventCardArtwork';
import { NativeDialog } from './NativeDialog';

interface SeasonsDialogProps {
  open: boolean;
  onClose: () => void;
  year: number;
  activeAtmosphere: SeasonAtmosphere;
  previewEventId: string | null;
  simulatedDateTime: string | null;
  onSelectPreviewEvent: (eventId: string | null) => void;
  onSimulateDateTime: (isoLocal: string | null) => void;
}

export const SeasonsDialog = memo(function SeasonsDialog({
  open,
  onClose,
  year,
  activeAtmosphere,
  previewEventId,
  simulatedDateTime,
  onSelectPreviewEvent,
  onSimulateDateTime,
}: SeasonsDialogProps) {
  const simPresets = useMemo(
    () => [
      {
        label: 'Oct 29 · Halloween Eve',
        value: `${year}-10-29T20:30:00`,
      },
      {
        label: 'Feb 17 · Lunar New Year',
        value: '2026-02-17T19:00:00',
      },
      {
        label: 'Apr 2 · Cherry Blossom',
        value: `${year}-04-02T09:15:00`,
      },
    ],
    [year],
  );

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="seasons-dialog-title"
      title="Seasonal & Worldwide Calendar"
      subtitle={`Active background: ${activeAtmosphere.name} (${activeAtmosphere.regionLabel})`}
      size="wide"
    >
      <div className="seasons-panel">
        <div className="seasons-panel__sim">
          <div className="seasons-panel__sim-head">
            <div>
              <h2 className="section-subhead">
                <Clock size={16} strokeWidth={2} aria-hidden="true" />
                <span>Calendar & Season Preview</span>
              </h2>
              <p className="seasons-panel__hint">
                Preview how the 3D scene and palette adapt on different seasonal calendar dates
                around the year.
              </p>
            </div>
            {(previewEventId || simulatedDateTime) && (
              <button
                type="button"
                className="btn btn--quiet btn--compact"
                onClick={() => {
                  onSelectPreviewEvent(null);
                  onSimulateDateTime(null);
                }}
              >
                <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                <span>Return to live clock</span>
              </button>
            )}
          </div>

          <div className="sim-presets" role="group" aria-label="Time simulation presets">
            {simPresets.map((preset) => {
              const isActive = simulatedDateTime === preset.value;
              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`btn btn--quiet btn--compact ${isActive ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelectPreviewEvent(null);
                    onSimulateDateTime(preset.value);
                  }}
                >
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="seasons-section">
          <h2 className="section-subhead">
            <Globe size={16} strokeWidth={2} aria-hidden="true" />
            <span>Worldwide Cultural & Astronomical Events ({WORLD_EVENTS.length})</span>
          </h2>
          <div className="seasons-grid seasons-grid--events">
            {WORLD_EVENTS.map((ev) => {
              const isCurrent = activeAtmosphere.id === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  className={`season-tile season-tile--event ${isCurrent ? 'is-active' : ''}`}
                  onClick={() => onSelectPreviewEvent(ev.id)}
                >
                  <div className="season-tile__plate" aria-hidden="true">
                    <EventCardArtwork atmosphere={ev} />
                  </div>
                  <div className="season-tile__body">
                    <div className="season-tile__head">
                      <span className="season-tile__name">{ev.name}</span>
                      {isCurrent && <span className="season-tile__active-tag">Active</span>}
                    </div>
                    <span className="season-tile__window">{ev.windowLabel}</span>
                    <span className="season-tile__desc">{ev.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="seasons-section">
          <h2 className="section-subhead">
            <Calendar size={16} strokeWidth={2} aria-hidden="true" />
            <span>Twelve Monthly Seasons</span>
          </h2>
          <div className="seasons-grid seasons-grid--months">
            {MONTHLY_BASELINES.map((m) => {
              const isCurrent = activeAtmosphere.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`season-tile ${isCurrent ? 'is-active' : ''}`}
                  onClick={() => onSelectPreviewEvent(m.id)}
                >
                  <div className="season-tile__swatches" aria-hidden="true">
                    <span style={{ background: m.scene.skyTop }} />
                    <span style={{ background: m.scene.skyBottom }} />
                    <span style={{ background: m.scene.rimLight }} />
                  </div>
                  <div className="season-tile__body">
                    <span className="season-tile__name">{m.name}</span>
                    <span className="season-tile__desc">{m.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {previewEventId && (
          <div className="seasons-footer-bar">
            <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
            <span>Previewing atmosphere manually. Click “Return to live clock” anytime.</span>
          </div>
        )}
      </div>
    </NativeDialog>
  );
});
