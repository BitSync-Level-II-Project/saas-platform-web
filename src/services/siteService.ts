import type { Site, Location } from '../types';
export { locationService } from './locationService';
export type { CreateLocationInput, UpdateLocationInput } from './locationService';

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ||
  import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
  'http://localhost:3000/api/v1';
const LOCATIONS_STORAGE_KEY = 'sitetrace_locations';

export interface PaginatedSitesResponse {
  items: Site[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateSiteInput {
  name: string;
  city: string;
  address?: string;
  supervisor?: string;
}

export const siteService = {
  // Fetch sites directly from PostgreSQL via NestJS API
  getSites: async (
    search?: string,
    status?: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<PaginatedSitesResponse> => {
    const params = new URLSearchParams();
    if (search && search.trim()) {
      params.append('search', search.trim());
    }
    if (status && status !== 'All') {
      params.append('status', status);
    }
    params.append('page', page.toString());
    params.append('limit', limit.toString());

    const queryString = params.toString();
    const url = `${API_BASE_URL}/sites${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch sites (HTTP ${response.status})`);
    }

    const data = await response.json();
    return {
      ...(data as PaginatedSitesResponse),
      items: (data.items as Site[]).map((s) => ({
        ...s,
        locations: s.locations ?? 0,
      })),
    };
  },

  // Register a new site directly to PostgreSQL via POST
  addSite: async (input: CreateSiteInput): Promise<Site> => {
    const response = await fetch(`${API_BASE_URL}/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: input.name,
        city: input.city,
        address: input.address || '',
        supervisor:
          input.supervisor === 'Assign later'
            ? 'Unassigned'
            : input.supervisor || 'Unassigned',
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Failed to create site');
    }

    return (await response.json()) as Site;
  },

  // Delete a site directly from PostgreSQL via DELETE
  deleteSite: async (id: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/sites/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Failed to delete site (HTTP ${response.status})`);
    }
  },

  // Update site details or toggle status via PATCH
  updateSite: async (
    id: string,
    data: Partial<Site>,
  ): Promise<Site> => {
    const response = await fetch(`${API_BASE_URL}/sites/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(`Failed to update site (HTTP ${response.status})`);
    }
    return (await response.json()) as Site;
  },

  // Local fallback location helpers
  getLocations: (siteId: string): Location[] => {
    const saved = localStorage.getItem(LOCATIONS_STORAGE_KEY);
    if (!saved) return [];
    try {
      const allLocations = JSON.parse(saved) as Location[];
      return allLocations.filter((loc) => loc.siteId === siteId);
    } catch {
      return [];
    }
  },

  addLocation: (newLocation: Location): Location[] => {
    const saved = localStorage.getItem(LOCATIONS_STORAGE_KEY);
    let allLocations: Location[] = [];
    if (saved) {
      try {
        allLocations = JSON.parse(saved) as Location[];
      } catch {
        allLocations = [];
      }
    }
    const updatedAll = [newLocation, ...allLocations];
    localStorage.setItem(LOCATIONS_STORAGE_KEY, JSON.stringify(updatedAll));
    return updatedAll.filter(
      (loc) => loc.siteId === newLocation.siteId,
    );
  },
};
