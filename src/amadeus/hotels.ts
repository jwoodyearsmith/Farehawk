import { amadeusGet } from "./client.js";

interface HotelListResponse {
  data: Array<{ hotelId: string; name: string; geoCode: { latitude: number; longitude: number } }>;
}

export interface AmadeusHotelOffer {
  hotelId: string;
  name: string;
  latitude: number;
  longitude: number;
  offerId: string;
  price: number;
  currency: string;
  roomType?: string;
}

interface HotelOffersResponse {
  data: Array<{
    hotel: { hotelId: string; name: string; latitude: number; longitude: number };
    offers: Array<{ id: string; price: { total: string; currency: string }; room?: { typeEstimated?: { category?: string } } }>;
  }>;
}

/** Amadeus hotel search is two calls: list hotel IDs in a city, then price offers for those IDs (max ~50 per call). */
export async function searchAmadeusHotels(params: {
  cityCode: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
}): Promise<AmadeusHotelOffer[]> {
  const list = await amadeusGet<HotelListResponse>("/v1/reference-data/locations/hotels/by-city", {
    cityCode: params.cityCode,
  });

  const hotelIds = list.data.slice(0, 50).map((h) => h.hotelId);
  if (hotelIds.length === 0) return [];

  const offers = await amadeusGet<HotelOffersResponse>("/v3/shopping/hotel-offers", {
    hotelIds: hotelIds.join(","),
    checkInDate: params.checkInDate,
    checkOutDate: params.checkOutDate,
    adults: params.adults,
    roomQuantity: 1,
    bestRateOnly: true,
  });

  const results: AmadeusHotelOffer[] = [];
  for (const entry of offers.data ?? []) {
    const offer = entry.offers[0];
    if (!offer) continue;
    results.push({
      hotelId: entry.hotel.hotelId,
      name: entry.hotel.name,
      latitude: entry.hotel.latitude,
      longitude: entry.hotel.longitude,
      offerId: offer.id,
      price: Number(offer.price.total),
      currency: offer.price.currency,
      roomType: offer.room?.typeEstimated?.category,
    });
  }
  return results;
}
