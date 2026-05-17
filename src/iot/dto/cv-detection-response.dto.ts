export class CvDetectionResponseDto {
  success!: boolean;
  productId?: string;
  productName?: string;
  barcode?: string;
  confidence?: number;
  error?: string;
  message?: string;
  suggestedAction?: string;
  processingTime?: number;
  
}