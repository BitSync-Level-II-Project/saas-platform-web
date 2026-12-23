import type { FieldType } from './templateTypes'

type FieldOption = {
  type: FieldType
  label: string
}

const fieldOptions: FieldOption[] = [
  { type: 'short-text', label: 'Short Text' },
  { type: 'long-text', label: 'Long Text' },
  { type: 'number', label: 'Number' },
  { type: 'dropdown', label: 'Dropdown' },
  { type: 'yes-no', label: 'Yes / No' },
  { type: 'date-time', label: 'Date / Time' },
  { type: 'photo', label: 'Photo' },
  { type: 'barcode', label: 'QR / Barcode' },
  { type: 'location', label: 'Location' },
]

type FieldToolboxProps = {
  onAddField: (type: FieldType, label: string) => void
  onAddTimedPhoto: () => void
  hasTimedFields: boolean
  hasStandardFields: boolean
}

export function FieldToolbox({
  onAddField,
  onAddTimedPhoto,
  hasTimedFields,
  hasStandardFields,
}: FieldToolboxProps) {
  return (
    <section
      className="template-builder__toolbox"
      aria-labelledby="field-toolbox-title"
    >
      <h2 id="field-toolbox-title">Field toolbox</h2>

      <p>Click a field type to add it to your form.</p>

      <div className="template-builder__field-options">
        {fieldOptions.map((option) => (
          <button
            key={option.type}
            type="button"
            className="template-builder__field-option"
            disabled={hasTimedFields}
            onClick={() =>
              onAddField(option.type, option.label)
            }
          >
            <span>{option.label}</span>
            <span aria-hidden="true">+</span>
          </button>
        ))}

        <button
          type="button"
          className="template-builder__field-option"
          disabled={hasStandardFields}
          onClick={onAddTimedPhoto}
        >
          <span>Station Photo + Time</span>
          <span aria-hidden="true">+</span>
        </button>
      </div>

      {hasTimedFields && (
        <p className="template-builder__toolbox-note">
          Timed station templates only allow Station Photo + Time fields.
        </p>
      )}
      {!hasTimedFields && hasStandardFields && (
        <p className="template-builder__toolbox-note">
          Clear manual fields to build a timed station template.
        </p>
      )}
    </section>
  )
}