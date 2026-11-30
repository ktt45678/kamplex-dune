export interface UploadSession {
  _id: string;
  url: string;
  partSize?: number; // For s3
  partUrls?: string[];
}
