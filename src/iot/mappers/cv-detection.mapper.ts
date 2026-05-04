import { CvDetectionResponseDto } from '../dto/cv-detection-response.dto';

export function toCvDetectionResponse(data: any): CvDetectionResponseDto {
  return {
    success: data.success ?? false,
    productId: data.data?.productId,
    productName: data.data?.productName,
    barcode: data.data?.barcode,
    confidence: data.data?.confidence,
    error: data.error,
    message: data.message,
    suggestedAction: data.data?.suggestedAction,
    processingTime: data.data?.processingTime,
  };
}