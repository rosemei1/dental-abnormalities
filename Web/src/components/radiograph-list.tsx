"use client"

import React, { useEffect, useState } from "react"
import { getRadiographs, deleteRadiograph, bulkDeleteRadiographs } from "../api/radiograph"
import type { RadiographResponse } from "../types/radiograph"
import clsx from "clsx"

const BACKEND_BASE_URL = "http://localhost:5000"

//https://qz858spl-5000.asse.devtunnels.ms
interface RadiographListProps {
  refreshTrigger: number
}

const calculateAge = (birthDate: string | null): string => {
  if (!birthDate) return "—"; // or return "Unknown"

  const dob = new Date(birthDate);
  if (isNaN(dob.getTime())) return "—"; // invalid date

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();

  // Adjust if birthday hasn't happened yet this year
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }

  return age.toString();
};


const RadiographList: React.FC<RadiographListProps> = ({ refreshTrigger }) => {
  const [radiographs, setRadiographs] = useState<RadiographResponse[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, limit: 10, total: 0 })
  const [selectedRadiographs, setSelectedRadiographs] = useState<Set<number>>(new Set())

  // MODIFICATION: State to manage the floating image modal. Stores the URL of the image to show.
  const [modalImage, setModalImage] = useState<string | null>(null)

  useEffect(() => {
    fetchRadiographs(pagination.page)
  }, [pagination.page, refreshTrigger])

  const fetchRadiographs = async (page: number) => {
    setLoading(true)
    setError(null)
    try {
      const response = await getRadiographs(page, pagination.limit)
      setRadiographs(response.data)
      setPagination(response.pagination)
    } catch (err: any) {
      setError(err.message || "Failed to fetch radiographs.")
    } finally {
      setLoading(false)
    }
  }

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.total_pages) {
      setPagination((prev) => ({ ...prev, page: newPage }))
    }
  }

  const handleDelete = async (id: number) => {
    if (window.confirm("Are you sure you want to delete this radiograph?")) {
      try {
        await deleteRadiograph(id)
        fetchRadiographs(pagination.page)
        setSelectedRadiographs(new Set())
      } catch (err: any) {
        alert(`Error deleting radiograph: ${err.message}`)
      }
    }
  }

  const handleCheckboxChange = (id: number, isChecked: boolean) => {
    setSelectedRadiographs((prevSelected) => {
      const newSelected = new Set(prevSelected)
      if (isChecked) {
        newSelected.add(id)
      } else {
        newSelected.delete(id)
      }
      return newSelected
    })
  }

  const handleBulkDelete = async () => {
    if (selectedRadiographs.size === 0) {
      alert("Please select at least one radiograph to delete.")
      return
    }

    if (window.confirm(`Are you sure you want to delete ${selectedRadiographs.size} selected radiographs?`)) {
      try {
        const idsToDelete = Array.from(selectedRadiographs)
        const result = await bulkDeleteRadiographs(idsToDelete)
        alert(result.message)
        fetchRadiographs(pagination.page)
        setSelectedRadiographs(new Set())
      } catch (err: any) {
        alert(`Error during bulk delete: ${err.message}`)
      }
    }
  }

  // MODIFICATION: Removed the toggleExpandRow function as it's no longer needed.

  const getAbnormalitiesList = (radio: RadiographResponse) => {
    const abnormalities = []
    if (radio.detected_conditions.has_impaksi) abnormalities.push("Impaksi")
    if (radio.detected_conditions.has_karies) abnormalities.push("Karies")
    if (radio.detected_conditions.has_lesi_periapikal) abnormalities.push("Lesi Periapikal")
    if (radio.detected_conditions.has_resorpsi) abnormalities.push("Resorpsi")

    return abnormalities.length > 0 ? abnormalities : ["None"]
  }

  const renderStatusBadge = (status: string) => {
    const baseClasses = "inline-block rounded-full px-3 py-1.5 text-xs font-medium capitalize"
    let statusClasses = ""

    switch (status.toLowerCase()) {
      case "completed":
        statusClasses = "bg-green-100 text-green-800"
        break
      case "processing":
        statusClasses = "bg-blue-100 text-blue-800"
        break
      case "failed":
        statusClasses = "bg-red-100 text-red-800"
        break
      default:
        statusClasses = "bg-gray-200 text-gray-700"
    }
    return <span className={clsx(baseClasses, statusClasses)}>{status}</span>
  }

  if (loading)
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600"></div>
      </div>
    )
  if (error)
    return (
      <div className="my-5 rounded-lg bg-red-100 p-4 text-red-700" role="alert">
        Error: {error}
      </div>
    )

  return (
    <div className="my-5 rounded-xl bg-white p-6 shadow-lg">
      {/* MODIFICATION: Floating image modal component */}
      {modalImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 transition-opacity"
          onClick={() => setModalImage(null)} // Close modal on backdrop click
        >
          <div className="relative max-w-4xl max-h-[90vh] p-4">
            <button
              onClick={() => setModalImage(null)}
              className="absolute -top-1 -right-1 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow-lg"
              aria-label="Close image view"
            >
              &times;
            </button>
            <img
              src={modalImage}
              alt="Enlarged view"
              className="h-auto w-full max-w-full max-h-[90vh] rounded-lg object-contain"
              onClick={(e) => e.stopPropagation()} // Prevent closing modal when clicking the image itself
            />
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
        <h2 className="m-0 text-2xl font-semibold text-gray-800">Radiograph History</h2>
        {selectedRadiographs.size > 0 && (
          <button
            onClick={handleBulkDelete}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            Delete Selected ({selectedRadiographs.size})
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-4 text-left font-semibold text-gray-600">
                <div className="flex items-center justify-center">
                  <input
                    type="checkbox"
                    className="h-4 w-4 cursor-pointer rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    onChange={(e) => {
                      const isChecked = e.target.checked
                      if (isChecked) {
                        setSelectedRadiographs(new Set(radiographs.map((r) => r.id)))
                      } else {
                        setSelectedRadiographs(new Set())
                      }
                    }}
                    checked={selectedRadiographs.size === radiographs.length && radiographs.length > 0}
                  />
                </div>
              </th>
              <th className="p-4 text-left font-semibold text-gray-600">Patient Name</th>
              <th className="p-4 text-left font-semibold text-gray-600">Age</th>
              <th className="p-4 text-left font-semibold text-gray-600">Status</th>
              <th className="p-4 text-left font-semibold text-gray-600">Abnormalities</th>
              {/* MODIFICATION: Replaced 'Images' with 'Original' and 'Detected' columns */}
              <th className="p-4 text-left font-semibold text-gray-600">Original</th>
              <th className="p-4 text-left font-semibold text-gray-600">Detected</th>
              <th className="p-4 text-left font-semibold text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {radiographs.length === 0 ? (
              <tr>
                {/* MODIFICATION: Adjusted colSpan to 7 to match new column count */}
                <td colSpan={7} className="p-10 text-center text-gray-500">
                  No radiographs found.
                </td>
              </tr>
            ) : (
              radiographs.map((radio) => (
                // MODIFICATION: No longer need React.Fragment just for the key
                <tr
                  key={radio.id}
                  className="border-t border-gray-200 transition-colors hover:bg-gray-50"
                >
                  <td className="p-4 align-middle">
                    <div className="flex items-center justify-center">
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        checked={selectedRadiographs.has(radio.id)}
                        onChange={(e) => handleCheckboxChange(radio.id, e.target.checked)}
                      />
                    </div>
                  </td>
                  <td className="p-4 align-middle font-medium text-gray-800">{radio.patient_name}</td>
                  <td className="p-4 align-middle font-medium text-gray-800">
                    {calculateAge(radio.birth_date)}
                  </td>


                  <td className="p-4 align-middle">
                    <span className="px-3 py-1 rounded-full text-xs font-medium text-white bg-[#198754]">
                      Success
                    </span>
                  </td>

                  <td className="p-4 align-middle">
                    <div className="flex flex-wrap gap-1.5">
                      {getAbnormalitiesList(radio).map((abnormality: string, index: number) => {
                        const colorMap: Record<string, string> = {
                          Impaksi: "#FF5733",         // same as inference
                          Karies: "#33C1FF",
                          "Lesi Periapikal": "#8D33FF",
                          // Add more if needed:
                          "Resorpsi": "#33FF57"
                        };

                        const bgColor = colorMap[abnormality] ?? "#E5E7EB"; // fallback gray
                        const textColor = "#FFFFFF";

                        console.log("Abnormality:", abnormality);


                        return (
                          <span
                            key={index}
                            style={{ backgroundColor: bgColor, color: textColor }}
                            className="rounded-full px-2.5 py-1 text-xs font-medium"
                          >
                            {abnormality}
                          </span>
                        );
                      })}
                    </div>
                  </td>

                  {/* MODIFICATION: New 'Original' image column */}
                  <td className="p-4 align-middle">
                    {radio.original_file && (
                      <img
                        src={`${BACKEND_BASE_URL}${radio.original_file}`}
                        alt="Original Radiograph"
                        className="h-14 w-14 cursor-pointer rounded border border-gray-200 object-cover transition-transform hover:scale-105"
                        onClick={() => setModalImage(`${BACKEND_BASE_URL}${radio.original_file}`)}
                        onError={(e) => {
                          e.currentTarget.src = "https://via.placeholder.com/100?text=Error"
                          e.currentTarget.title = "Image failed to load"
                        }}
                      />
                    )}
                  </td>

                  {/* MODIFICATION: New 'Detected' image column */}
                  <td className="p-4 align-middle">
                    {radio.predicted_file && (
                      <img
                        src={`${BACKEND_BASE_URL}${radio.predicted_file}`}
                        alt="Detected Abnormalities"
                        className="h-14 w-14 cursor-pointer rounded border border-gray-200 object-cover transition-transform hover:scale-105"
                        onClick={() => setModalImage(`${BACKEND_BASE_URL}${radio.predicted_file}`)}
                        onError={(e) => {
                          e.currentTarget.src = "https://via.placeholder.com/100?text=Error"
                          e.currentTarget.title = "Image failed to load"
                        }}
                      />
                    )}
                  </td>

                  <td className="p-4 align-middle">
                    {/* MODIFICATION: Removed the 'View' button */}
                    <div className="flex flex-col gap-2 md:flex-row">
                      <button
                        onClick={() => handleDelete(radio.id)}
                        className="rounded bg-red-100 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-200"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
            {/* MODIFICATION: The entire expanded row block has been deleted. */}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls - Unchanged */}
      <div className="mt-6 flex items-center justify-center gap-4">
        <button
          onClick={() => handlePageChange(pagination.page - 1)}
          disabled={pagination.page === 1}
          className="rounded-md bg-[#4a6cf7] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3a5bd9] disabled:cursor-not-allowed disabled:bg-indigo-200"
        >
          Previous
        </button>
        <span className="font-medium text-gray-600">
          Page {pagination.page} of {pagination.total_pages}
        </span>
        <button
          onClick={() => handlePageChange(pagination.page + 1)}
          disabled={pagination.page === pagination.total_pages}
          className="rounded-md bg-[#4a6cf7] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3a5bd9] disabled:cursor-not-allowed disabled:bg-indigo-200"
        >
          Next
        </button>
      </div>
    </div>
  )
}

export default RadiographList