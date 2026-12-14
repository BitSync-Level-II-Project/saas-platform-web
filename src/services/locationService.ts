import type { Location } from '../types';
import { getApiBaseUrl, getAuthHeaders } from './apiBaseUrl';

const API_BASE_URL = getApiBaseUrl();

export interface CreateLocationInput {
  name: string;
  description?: string;
  status?: 'Active' | 'Inactive';
}

export interface UpdateLocationInput {
  name?: string;
  description?: string | null;
  status?: 'Active' | 'Inactive';
}

export const locationService = {
  // 1. Fetch all locations for a given site from the NestJS API
  getLocations: async (siteId: string): Promise<Location[]> => {
    const response = await fetch(
      `${API_BASE_URL}/sites/${siteId}/locations`,
      { headers: getAuthHeaders() },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message ||
          `Failed to fetch locations (HTTP ${response.status})`,
      );
    }

    const data = (await response.json()) as Location[];
    return data.map((loc) => ({
      ...loc,
      assignedWork: loc.assignedWork || '0 tasks',
      description: loc.description ?? undefined,
    }));
  },

  // 2. Create a new location under a site
  createLocation: async (
    siteId: string,
    input: CreateLocationInput,
  ): Promise<Location> => {
    const response = await fetch(
      `${API_BASE_URL}/sites/${siteId}/locations`,
      {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name: input.name.trim(),
          description: input.description?.trim() || undefined,
          status: input.status || 'Active',
        }),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message ||
          `Failed to create location (HTTP ${response.status})`,
      );
    }

    const created = (await response.json()) as Location;
    return {
      ...created,
      assignedWork: created.assignedWork || '0 tasks',
      description: created.description ?? undefined,
    };
  },

  // 3. Update an existing location
  updateLocation: async (
    siteId: string,
    id: string,
    input: UpdateLocationInput,
  ): Promise<Location> => {
    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name.trim();
    if (input.description !== undefined) {
      payload.description =
        input.description === null
          ? null
          : input.description.trim() || undefined;
    }
    if (input.status !== undefined) payload.status = input.status;

    const response = await fetch(
      `${API_BASE_URL}/sites/${siteId}/locations/${id}`,
      {
        method: 'PATCH',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message ||
          `Failed to update location (HTTP ${response.status})`,
      );
    }

    const updated = (await response.json()) as Location;
    return {
      ...updated,
      assignedWork: updated.assignedWork || '0 tasks',
      description: updated.description ?? undefined,
    };
  },

  // 4. Delete a location
  deleteLocation: async (
    siteId: string,
    id: string,
  ): Promise<void> => {
    const response = await fetch(
      `${API_BASE_URL}/sites/${siteId}/locations/${id}`,
      {
        method: 'DELETE',
        headers: getAuthHeaders(),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message ||
          `Failed to delete location (HTTP ${response.status})`,
      );
    }
  },
};
