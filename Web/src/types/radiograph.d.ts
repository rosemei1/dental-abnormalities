export interface DetectedConditions {
  has_impaksi: boolean;
  has_karies: boolean;
  has_lesi_periapikal: boolean;
  has_resorpsi: boolean;
}

export interface RadiographResponse {
  id: number;
  task_id: string;
  patient_name: string;
  birth_date: string | null;
  status_detection: 'in progress' | 'success' | 'failed'; // Or other statuses you might have
  original_file: string | null; // URL to the original file
  predicted_file: string | null; // URL to the predicted overlay file
  image: string | null; // Base64 encoded image (only present in /predict response)
  detected_conditions: DetectedConditions;
  created_at: string; // ISO 8601 string
  updated_at: string; // ISO 8601 string
  message?: string; // Optional message from API
}

export interface RadiographListResponse {
  data: RadiographResponse[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
}