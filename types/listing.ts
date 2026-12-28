export type Landlord = {
  name: string;
  phone: string;
  email: string;
};

export type Listing = {
  id: string;
  slug: string;
  title: string;
  university: string;
  suburb: string;
  city: string;
  roomType: string;
  availabilityOption?: string | null;
  spacesAvailable?: number | null;
  price: number;
  images: string[];
  description: string;
  amenities: string[];
  featured: boolean;
  verified: boolean;
  landlord: Landlord;
  distanceToUniversityKm?: number | null;
};