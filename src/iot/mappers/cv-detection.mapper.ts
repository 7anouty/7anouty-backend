import { CvDetectionResponseDto } from '../dto/cv-detection-response.dto';

export function toCvDetectionResponse(data: any): CvDetectionResponseDto {
  return {
    success: data.status === 'success', 
    productId: data.productId ?? data.data?.productId,
    productName: data.productName ?? data.data?.productName,
    barcode: data.barcode ?? data.data?.barcode,
    confidence: data.confidence ?? data.data?.confidence,
    error: data.error,
    message: data.message,
    
    suggestedAction: data.suggestedAction ?? data.data?.suggestedAction,
    processingTime: data.processingTime ?? data.data?.processingTime,
  };
}
