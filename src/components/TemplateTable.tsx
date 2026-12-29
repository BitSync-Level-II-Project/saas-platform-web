export type Template = {
  id: string;
  name: string;
  updated: string;
  site: string;
  fields: number;
  status: "published" | "draft";
  canContinue?: boolean;
  canView?: boolean;
};

type TemplateTableProps = {
  templates: Template[];
  onContinue: (draftId: string) => void;
  onView: (templateId: string) => void;
  onAssign?: (templateId: string) => void;
  onDelete?: (template: Template) => void;
  busy?: boolean;
};

export function TemplateTable({
  templates,
  onContinue,
  onView,
  onAssign,
  onDelete,
  busy = false,
}: TemplateTableProps) {
  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="template-table">
          <thead>
            <tr>
              <th>Template</th>
              <th>Site</th>
              <th>Fields</th>
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>

          <tbody>
            {templates.map((template) => (
              <tr key={template.id}>
                <td>
                  <strong>{template.name}</strong>
                  <small>Updated {template.updated}</small>
                </td>
                <td>{template.site}</td>
                <td>{template.fields}</td>
                <td>
                  <span className={`status status--${template.status}`}>
                    {template.status === "published" ? "Published" : "Draft"}
                  </span>
                </td>
                <td>
                  <div style={{ display: "inline-flex", gap: "12px", alignItems: "center" }}>
                    <button
                      className="text-action"
                      type="button"
                      disabled={
                        busy || (!template.canContinue && !template.canView)
                      }
                      title={
                        template.canView
                          ? "View published template"
                          : template.canContinue
                            ? "Continue editing this draft"
                            : "This sample has no editable form data"
                      }
                      onClick={() => {
                        if (template.canView) {
                          onView(template.id);
                        } else if (template.canContinue) {
                          onContinue(template.id);
                        }
                      }}
                    >
                      {template.status === "published" ? "View" : "Continue"}
                    </button>
                    {template.canView && onAssign && (
                      <button
                        className="text-action"
                        type="button"
                        disabled={busy}
                        title="Assign this published template to a worker or stationed phone"
                        onClick={() => onAssign(template.id)}
                      >
                        Assign
                      </button>
                    )}
                    {onDelete && (
                      <button
                        className="btn-delete"
                        type="button"
                        disabled={busy}
                        title="Delete this template"
                        onClick={() => onDelete(template)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-footer">{templates.length} records</div>
    </div>
  );
}
