import { create } from 'zustand';

import { SavedPlace } from '@/domain/types';

type SavedPlacesState = {
  places: SavedPlace[];
  togglePlace: (place: SavedPlace) => void;
  isSaved: (id: string) => boolean;
};

export const useSavedPlaces = create<SavedPlacesState>((set, get) => ({
  places: [
    { id: '103', label: 'Home air', provider: 'cpcb' },
    { id: 'delhi-demo', label: 'Delhi check', provider: 'cpcb' },
  ],
  togglePlace: (place) => {
    set((state) => {
      const exists = state.places.some((item) => item.id === place.id);
      return {
        places: exists
          ? state.places.filter((item) => item.id !== place.id)
          : [place, ...state.places].slice(0, 3),
      };
    });
  },
  isSaved: (id) => get().places.some((place) => place.id === id),
}));
