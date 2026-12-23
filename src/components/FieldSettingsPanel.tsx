import {
  isTimedStationPhotoField,
  isValidIntervalSeconds,
  MAX_TIMED_INTERVAL_SECONDS,
  MIN_TIMED_INTERVAL_SECONDS,
} from "./stationPhotoPreset";
import type { FieldSettingsUpdate, TemplateField } from "./templateTypes";

import "./FieldSettingsPanel.css";

type FieldSettingsPanelProps = {
  field: TemplateField | undefined;
  hasTimedFields: boolean;
  timedPhotoCount: number;
  onUpdateField: (fieldId: string, updates: FieldSettingsUpdate) => void;
  onApplyIntervalToAll: (intervalSeconds: number) => void;
};

export function FieldSettingsPanel({
  field,
  hasTimedFields,
  timedPhotoCount,
  onUpdateField,
  onApplyIntervalToAll,
}: FieldSettingsPanelProps) {
  if (!field) {
    return (
      <aside className="field-settings" aria-labelledby="field-settings-title">
        <h2 id="field-settings-title">Field settings</h2>

        <p className="field-settings__empty">
          Select a field from the canvas to edit its settings.
        </p>
      </aside>
    );
  }

  return (
    <aside className="field-settings" aria-labelledby="field-settings-title">
      <h2 id="field-settings-title">Field settings</h2>

      <p className="field-settings__description">
        Configure the selected field.
      </p>

      <div className="field-settings__control">
        <label htmlFor="selected-field-label">Field label</label>

        <input
          id="selected-field-label"
          type="text"
          value={field.label}
          placeholder="e.g. Received Quantity"
          aria-describedby="field-label-help"
          onChange={(event) =>
            onUpdateField(field.id, {
              label: event.currentTarget.value,
            })
          }
        />

        <p id="field-label-help">This name appears on the collection form.</p>
      </div>

      <label className="field-settings__required">
        <span>
          <span className="field-settings__required-title">Required field</span>

          <span className="field-settings__required-help">
            {isTimedStationPhotoField(field)
              ? "Timed station photos are always required."
              : hasTimedFields && field.type === "date-time"
                ? "Automatically records the UTC capture time."
                : "A response is required for this field."}
          </span>
        </span>

        <input
          type="checkbox"
          checked={field.required}
          disabled={
            isTimedStationPhotoField(field) ||
            (hasTimedFields && field.type === "date-time")
          }
          onChange={(event) =>
            onUpdateField(field.id, {
              required: event.currentTarget.checked,
            })
          }
        />
      </label>

      {isTimedStationPhotoField(field) && (
        <div className="field-settings__control">
          <label htmlFor="timed-photo-interval">
            Seconds between photos
          </label>

          <input
            id="timed-photo-interval"
            type="number"
            min={MIN_TIMED_INTERVAL_SECONDS}
            max={MAX_TIMED_INTERVAL_SECONDS}
            step={1}
            value={
              field.intervalSeconds && field.intervalSeconds > 0
                ? field.intervalSeconds
                : ""
            }
            placeholder="5"
            aria-describedby="timed-photo-interval-help"
            onChange={(event) => {
              const raw = event.currentTarget.valueAsNumber;
              onUpdateField(field.id, {
                intervalSeconds: Number.isFinite(raw) ? Math.trunc(raw) : 0,
              });
            }}
          />

          <p id="timed-photo-interval-help">
            Wait time in seconds ({MIN_TIMED_INTERVAL_SECONDS}–{MAX_TIMED_INTERVAL_SECONDS}) for this photo capture.
          </p>

          {!isValidIntervalSeconds(field.intervalSeconds) && (
            <p className="field-settings__error" role="alert">
              Enter a whole number between {MIN_TIMED_INTERVAL_SECONDS} and {MAX_TIMED_INTERVAL_SECONDS} seconds.
            </p>
          )}

          {timedPhotoCount > 1 && isValidIntervalSeconds(field.intervalSeconds) && (
            <button
              type="button"
              className="tm-button"
              onClick={() => onApplyIntervalToAll(field.intervalSeconds!)}
            >
              Apply {field.intervalSeconds}s to all timed photos
            </button>
          )}
        </div>
      )}
      {field.type === "dropdown" && (
        <div className="field-settings__control">
          <label htmlFor="dropdown-options">Dropdown options</label>

          <textarea
            id="dropdown-options"
            rows={5}
            value={(field.options ?? []).join("\n")}
            placeholder={"Good\nDamaged\nNeeds review"}
            aria-describedby="dropdown-options-help"
            onChange={(event) =>
              onUpdateField(field.id, {
                options: event.currentTarget.value.split("\n"),
              })
            }
          />

          <p id="dropdown-options-help">Enter one option per line.</p>
        </div>
      )}

      {field.type === "number" && (
        <div className="field-settings__number-settings">
          <div className="field-settings__control">
            <label htmlFor="number-minimum">Minimum value</label>

            <input
              id="number-minimum"
              type="number"
              step="any"
              value={field.min ?? ""}
              placeholder="No minimum"
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber;

                onUpdateField(field.id, {
                  min: Number.isFinite(value) ? value : null,
                });
              }}
            />
          </div>

          <div className="field-settings__control">
            <label htmlFor="number-maximum">Maximum value</label>

            <input
              id="number-maximum"
              type="number"
              step="any"
              value={field.max ?? ""}
              placeholder="No maximum"
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber;

                onUpdateField(field.id, {
                  max: Number.isFinite(value) ? value : null,
                });
              }}
            />
          </div>

          {field.min != null && field.max != null && field.min > field.max && (
            <p className="field-settings__error" role="alert">
              Maximum must be greater than or equal to minimum.
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
