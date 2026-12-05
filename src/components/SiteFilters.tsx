interface SiteFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusChange: (value: string) => void;
  onAddClick: () => void;
}

export default function SiteFilters({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusChange,
  onAddClick,
}: SiteFiltersProps) {
  return (
    <div className="filter-bar">
      {/* Left side: Search input and Status dropdown */}
      <div className="filter-left">
        {/* Search Input */}
        <input
          type="text"
          className="search-input"
          placeholder="Search sites"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        {/* Status Dropdown */}
        <select
          className="status-select"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="All">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* Right side: Add site button */}
      <button className="btn-primary" onClick={onAddClick} type="button">
        Add site
      </button>
    </div>
  );
}
