import { CvDetectionResponseDto } from '../dto/cv-detection-response.dto';

export function toCvDetectionResponse(data: any): CvDetectionResponseDto {
  // Unwrap nested .data if present
  const d = data?.data ?? data;

  const confidence = d.confidence ?? d.score ?? d.probability;

  // productName: handle HuggingFace label formats
  const productName =
    d.productName ??
    d.product_name ??
    d.label ??
    d.class ??
    d.class_name ??
    (Array.isArray(d.predictions) ? d.predictions[0]?.label : undefined);

  // success: true if we got a productName and a confidence — never rely on data.status
  const success =
    typeof confidence === 'number' &&
    confidence > 0 &&
    typeof productName === 'string' &&
    productName.length > 0;

  return {
    success,
    productId: d.productId ?? d.product_id,
    productName,
    barcode: d.barcode,
    confidence,
    error: d.error,
    message: d.message,
    suggestedAction: d.suggestedAction ?? d.suggested_action,
    processingTime: d.processingTime ?? d.processing_time,
  };
}