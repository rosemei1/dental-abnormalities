// No changes needed in this file
import type { RadiographResponse, RadiographListResponse } from '../types/radiograph';

const API_BASE_URL = 'http://localhost:5000/api';

//https://qz858spl-5000.asse.devtunnels.ms

// Upload a new radiograph
export const uploadRadiograph = async (
  imageFile: File,
  patientName: string,
  birthDate: string
): Promise<RadiographResponse> => {
  const formData = new FormData();
  formData.append('image', imageFile);
  formData.append('patient_name', patientName);
  formData.append('birth_date', birthDate);


  const response = await fetch(`${API_BASE_URL}/radiographs/predict`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to upload radiograph');
  }

  return response.json(); // This includes `original_file` and `predicted_file` as full URLs
};

// Get paginated list of radiographs
export const getRadiographs = async (
  page: number = 1,
  limit: number = 10
): Promise<RadiographListResponse> => {
  const response = await fetch(`${API_BASE_URL}/radiographs?page=${page}&limit=${limit}`);

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Failed to fetch radiographs');
  }

  return response.json();
};

// Delete a single radiograph by ID
export const deleteRadiograph = async (id: number): Promise<{ message: string }> => {
  const response = await fetch(`${API_BASE_URL}/radiographs/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Failed to delete radiograph');
  }

  return response.json();
};

// Bulk delete multiple radiographs by ID
export const bulkDeleteRadiographs = async (
  ids: number[]
): Promise<{ message: string; deleted_count: number; non_existent_ids?: number[] }> => {
  const response = await fetch(`${API_BASE_URL}/radiographs/bulk-delete`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ids }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Failed to perform bulk delete');
  }

  return response.json();
};