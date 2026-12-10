import type * as Location from "expo-location";
import type * as DocumentPicker from "expo-document-picker";

export interface DeliveryAttachmentInfo {
  name: string;
  size?: number;
  mimeType?: string;
  uri: string;
}

export interface DeliveryDraftState {
  location: Location.LocationObject | null;
  addressText: string;
  landmarkNote: string;
  deliveryNote: string;
  locationPhotoUri: string | null;
  attachedDoc: DeliveryAttachmentInfo | null;
}
