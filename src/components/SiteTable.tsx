import type { Site } from '../types';

interface SiteTableProps {
  sites: Site[];
  total?: number;
  currentPage?: number;
  totalPages?: number;
  limit?: number;
  onPageChange?: (page: number) => void;
  onOpenSite?: (site: Site) => void;
  onDeleteSite?: (site: Site) => void;
}

export default function SiteTable({
  sites,
  total = sites.length,
  currentPage = 1,
  totalPages = 1,
  limit = 10,
  onPageChange,
  onOpenSite,
  onDeleteSite,
}: SiteTableProps) {
  const startRecord = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endRecord = Math.min(currentPage * limit, total);

  return (
    <div className="table-container">
      <table className="site-table">
        <thead>
          <tr>
            <th className="table-th">Site</th>
            <th className="table-th">Locations</th>
            <th className="table-th">Supervisor</th>
            <th className="table-th">Status</th>
            <th className="table-th text-right"></th>
          </tr>
        </thead>
        <tbody>
          {sites.length === 0 ? (
            <tr>
              <td colSpan={5} className="empty-state">
                No sites found matching your search.
              </td>
            </tr>
          ) : (
            sites.map((site) => (
              <tr key={site.id} className="table-row">
                {/* Site Name and City */}
                <td className="table-td">
                  <div className="site-name">{site.name}</div>
                  <div className="site-city">{site.city}</div>
                </td>

                {/* Locations Count */}
                <td className="table-td text-muted">
                  {site.locations}
                </td>

                {/* Supervisor Name */}
                <td className="table-td text-dark">
                  {site.supervisor}
                </td>

                {/* Status Badge */}
                <td className="table-td">
                  <span
                    className={
                      site.status === 'Active'
                        ? 'badge-active'
                        : 'badge-inactive'
                    }
                  >
                    {site.status}
                  </span>
                </td>

                {/* Actions: Open & Delete */}
                <td className="table-td text-right">
                  <div className="table-actions">
                    <button
                      className="btn-open"
                      onClick={() => onOpenSite?.(site)}
                      type="button"
                    >
                      Open
                    </button>
                    {onDeleteSite && (
                      <button
                        className="btn-delete"
                        onClick={() => onDeleteSite(site)}
                        type="button"
                        title="Delete site"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Record Counter & Pagination Controls Footer */}
      <div className="table-footer">
        <div className="table-footer-info">
          {totalPages <= 1
            ? `${total} ${total === 1 ? 'record' : 'records'}`
            : `Showing ${startRecord}–${endRecord} of ${total} records`}
        </div>

        {totalPages > 1 && onPageChange && (
          <nav className="pagination-controls" aria-label="Site pagination">
            <button
              type="button"
              className="pagination-btn"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="Previous page"
            >
              Previous
            </button>
            <span className="pagination-info" aria-current="page">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              className="pagination-btn"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
