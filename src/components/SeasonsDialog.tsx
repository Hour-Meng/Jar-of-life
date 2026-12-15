import { Calendar, Clock, Globe, RotateCcw, Sparkles } from 'lucide-react';
import { MONTHLY_BASELINES, WORLD_EVENTS } from '../calendar/worldEvents';
import type { ClockState, SeasonAtmosphere } from '../types/jar';
import { NativeDialog } from './NativeDialog';

interface SeasonsDialogProps {
  open: boolean;
  onClose: () => void;
  clock: ClockState;
  activeAtmosphere: SeasonAtmosphere;
  previewEventId: string | null;
  simulatedDateTime: string | null;
  onSelectPreviewEvent: (eventId: string | null) => void;
  onSimulateDateTime: (isoLocal: string | null) => void;
}

export function SeasonsDialog({
  open,
  onClose,
  clock,
  activeAtmosphere,
  previewEventId,
  simulatedDateTime,
  onSelectPreviewEvent,
  onSimulateDateTime,
}: SeasonsDialogProps) {
  const simPresets = [
    {
      label: 'Oct 29 · Halloween Eve',
      value: `${clock.year}-10-29T20:30:00`,
    },
    {
      label: 'Feb 17 · Lunar New Year',
      value: '2026-02-17T19:00:00',
    },
    {
      label: 'Apr 2 · Cherry Blossom',
      value: `${clock.year}-04-02T09:15:00`,
    },
    {
      label: 'Dec 31 · 10-Min Lock',
      value: `${clock.year}-12-31T23:50:10`,
    },
    {
      label: 'Dec 31 · 8s to Explosion',
      value: `${clock.year}-12-31T23:59:52`,
    },
  ];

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
                <span>Calendar & Year-End Time Preview</span>
              </h2>
              <p className="seasons-panel__hint">
                Test any worldwide event or jump to December 31 to verify the 10-minute lockdown,
                live countdown, and midnight glass shatter.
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
          <div className="seasons-grid">
            {WORLD_EVENTS.map((ev) => {
              const isCurrent = activeAtmosphere.id === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  className={`season-tile ${isCurrent ? 'is-active' : ''}`}
                  onClick={() => onSelectPreviewEvent(ev.id)}
                >
                  <div className="season-tile__swatches" aria-hidden="true">
                    <span style={{ background: ev.scene.skyTop }} />
                    <span style={{ background: ev.scene.horizonGlow }} />
                    <span style={{ background: ev.scene.particleColor }} />
                  </div>
                  <div className="season-tile__body">
                    <span className="season-tile__name">{ev.name}</span>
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
}
