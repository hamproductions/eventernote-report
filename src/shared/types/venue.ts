export type VenueStatus = 'ok' | 'no-address' | 'not-found' | 'error';

export interface VenueDetailsResult {
  id: string;
  href: string;
  status: VenueStatus;
  name?: string;
  address?: string;
}
