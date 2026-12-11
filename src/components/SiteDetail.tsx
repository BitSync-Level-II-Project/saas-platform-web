import { useCallback, useEffect, useState } from 'react';
import { siteService } from '../services/siteService';
import { locationService } from '../services/locationService';
import AddLocationModal from './AddLocationModal';
import EditLocationModal from './EditLocationModal';
import EditSiteModal from './EditSiteModal';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import type { Site, Location } from '../types';

interface SiteDetailProps {
  site: Site;
  onBack: () => void;
  onLocationAdded?: () => void;
  onSiteUpdated?: (updated: Site) => void;
  onDeleteSite?: (site: Site) => void;
}

export default function SiteDetail({
  site,
  onBack,
  onLocationAdded,
  onSiteUpdated,
  onDeleteSite,
}: SiteDetailProps) {
  // 1. Locations list & live state
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshIndex, setRefreshIndex] = useState(0);

  // 2. Modals state
  const [isAddLocationModalOpen, setIsAddLocationModalOpen] = useState(false);
  const [isEditSiteModalOpen, setIsEditSiteModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [locationToDelete, setLocationToDelete] = useState<Location | null>(null);
  const [isDeletingLocation, setIsDeletingLocation] = useState(false);
  const [deleteLocationError, setDeleteLocationError] = useState<string | null>(null);

  // 3. Trigger reload of locations
  const reloadLocations = useCallback(() => {
    setIsLoading(true);
    setRefreshIndex((prev) => prev + 1);
  }, []);

  // 4. Fetch live locations from NestJS backend API with cancellation safety
  useEffect(() => {
    let isCancelled = false;

    locationService
      .getLocations(site.id)
      .then((data) => {
        if (!isCancelled) {
          setLocations(data);
          setError(null);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          const message =
            err instanceof Error ? err.message : 'Failed to load locations';
          setError(message);
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [site.id, refreshIndex]);

  // 5. Handler to add a new location
  const handleAddLocation = async (data: {
    name: string;
    description?: string;
  }) => {
    await locationService.createLocation(site.id, {
      name: data.name,
      description: data.description,
    });
    reloadLocations();
    onLocationAdded?.();
  };

  // 6. Handler to update site
  const handleUpdateSite = async (
    id: string,
    updatedData: {
      name: string;
      city: string;
      address?: string;
      supervisor: string;
      status: 'Active' | 'Inactive';
    },
  ) => {
    const updated = await siteService.updateSite(id, updatedData);
    onSiteUpdated?.(updated);
  };

  // 7. Handler to update location
  const handleUpdateLocation = async (
    id: string,
    data: {
      name: string;
      description?: string | null;
      status: 'Active' | 'Inactive';
    },
  ) => {
    await locationService.updateLocation(site.id, id, data);
    reloadLocations();
  };

  // 8. Handler to delete location
  const handleDeleteLocation = (loc: Location) => {
    setDeleteLocationError(null);
    setLocationToDelete(loc);
  };

  const handleConfirmDeleteLocation = async () => {
    if (!locationToDelete) return;
    setIsDeletingLocation(true);
    setDeleteLocationError(null);

    try {
      await locationService.deleteLocation(site.id, locationToDelete.id);
      reloadLocations();
      onLocationAdded?.();
      setLocationToDelete(null);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete location';
      setDeleteLocationError(message);
    } finally {
      setIsDeletingLocation(false);
    }
  };

  return (
    <div className="site-detail-view">
      {/* Back navigation link matching Template Creation */}
      <button
        className="back-link"
        onClick={onBack}
        type="button"
      >
        ← Sites
      </button>

      {/* Detail Header */}
      <div className="detail-header">
        <div>
          <h1 className="detail-title">{site.name}</h1>
          <p className="detail-subtitle">
            {site.supervisor} · {site.city}
          </p>
        </div>
        <button
          className="btn-outline"
          type="button"
          onClick={() => setIsEditSiteModalOpen(true)}
        >
          Edit site
        </button>
      </div>

      {/* Tabs */}
      <div className="detail-tabs-bar">
        <div className="detail-tabs">
          <button className="tab-item active" type="button">
            Locations
          </button>
        </div>
      </div>

      {/* Action Row Aligned Right above table */}
      <div className="detail-action-bar">
        <button
          className="btn-primary"
          onClick={() => setIsAddLocationModalOpen(true)}
          type="button"
        >
          Add location
        </button>
      </div>

      {/* Error Banner with Retry */}
      {error && (
        <div className="location-error-banner" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn-retry"
            onClick={reloadLocations}
          >
            Retry
          </button>
        </div>
      )}

      {/* Locations Table */}
      <div className="table-container">
        <table className="site-table">
          <thead>
            <tr>
              <th className="table-th">Location</th>
              <th className="table-th">Assigned work</th>
              <th className="table-th">Status</th>
              <th className="table-th text-right"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={4} className="empty-state">
                  <div className="locations-loading">
                    <span className="spinner" />
                    <span>Loading capture locations...</span>
                  </div>
                </td>
              </tr>
            ) : locations.length === 0 ? (
              <tr>
                <td colSpan={4} className="empty-state">
                  No capture locations added yet. Click &quot;Add location&quot;
                  to register one.
                </td>
              </tr>
            ) : (
              locations.map((loc) => (
                <tr key={loc.id} className="table-row">
                  {/* Location Name & optional description */}
                  <td className="table-td">
                    <div className="location-name">{loc.name}</div>
                    {loc.description && (
                      <div className="location-desc">{loc.description}</div>
                    )}
                  </td>

                  {/* Assigned Work */}
                  <td className="table-td text-muted">
                    {loc.assignedWork || '0 tasks'}
                  </td>

                  {/* Status Badge */}
                  <td className="table-td">
                    <span
                      className={
                        loc.status === 'Active'
                          ? 'badge-active'
                          : 'badge-inactive'
                      }
                    >
                      {loc.status}
                    </span>
                  </td>

                  {/* Actions: Edit & Delete */}
                  <td className="table-td text-right">
                    <div className="table-actions">
                      <button
                        className="btn-open"
                        type="button"
                        onClick={() => setEditingLocation(loc)}
                        title="Edit capture location"
                      >
                        Edit
                      </button>
                      <button
                        className="btn-delete"
                        type="button"
                        onClick={() => void handleDeleteLocation(loc)}
                        title="Delete capture location"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Record Counter Footer */}
        <div className="table-footer">
          {isLoading
            ? 'Loading records...'
            : `${locations.length} ${locations.length === 1 ? 'record' : 'records'}`}
        </div>
      </div>

      {/* Edit Site Modal (keyed so form resets whenever site updates) */}
      {isEditSiteModalOpen && (
        <EditSiteModal
          key={`${site.id}-${site.updatedAt || ''}`}
          isOpen={isEditSiteModalOpen}
          site={site}
          onClose={() => setIsEditSiteModalOpen(false)}
          onUpdateSite={handleUpdateSite}
          onDeleteSite={onDeleteSite}
        />
      )}

      {/* Add Location Modal */}
      <AddLocationModal
        isOpen={isAddLocationModalOpen}
        site={site}
        onClose={() => setIsAddLocationModalOpen(false)}
        onAddLocation={handleAddLocation}
      />

      {/* Edit Location Modal */}
      {editingLocation && (
        <EditLocationModal
          key={`${editingLocation.id}-${editingLocation.updatedAt || ''}`}
          isOpen={Boolean(editingLocation)}
          location={editingLocation}
          siteName={site.name}
          onClose={() => setEditingLocation(null)}
          onUpdateLocation={handleUpdateLocation}
          onDeleteLocation={handleDeleteLocation}
        />
      )}

      {/* Custom Delete Confirmation Modal for Location */}
      <ConfirmDeleteModal
        isOpen={locationToDelete !== null}
        title="Delete Location"
        itemName={locationToDelete?.name || ''}
        itemType="location"
        isDeleting={isDeletingLocation}
        errorMessage={deleteLocationError}
        onConfirm={handleConfirmDeleteLocation}
        onClose={() => {
          if (!isDeletingLocation) {
            setLocationToDelete(null);
            setDeleteLocationError(null);
          }
        }}
      />
    </div>
  );
}
