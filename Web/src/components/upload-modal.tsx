"use client"

import React, { useState, type ChangeEvent, type FormEvent, useEffect } from "react"
import clsx from "clsx"

interface UploadModalProps {
  isOpen: boolean
  onClose: () => void
  onUpload: (name: string, birthDate: string, file: File) => Promise<void>
}

const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose, onUpload }) => {
  const [patientName, setPatientName] = useState("")
  const [birthDate, setBirthDate] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Add state to handle exit animations
  const [isShowing, setIsShowing] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setIsShowing(true)
    }
  }, [isOpen])

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.match("image.*")) {
        setError("Please select an image file.")
        setSelectedFile(null)
        setPreviewUrl(null)
        return
      }
      setSelectedFile(file)
      setError(null)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const resetForm = () => {
    setPatientName("")
    setSelectedFile(null)
    setPreviewUrl(null)
    setError(null)
  }

  const handleClose = () => {
    setIsShowing(false)
    // Wait for animation to finish before calling parent's onClose
    setTimeout(() => {
      onClose()
      resetForm()
    }, 300) // Match the duration of the transition
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!patientName.trim()) {
      setError("Please enter a patient name.")
      return
    }
    if (!selectedFile) {
      setError("Please select an image file.")
      return
    }
    setIsUploading(true)
    setError(null)
    try {
      await onUpload(patientName, birthDate, selectedFile)
      handleClose()
    } catch (err: any) {
      setError(err.message || "Failed to upload radiograph.")
    } finally {
      setIsUploading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div
      className={clsx(
        "fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-5 transition-opacity duration-300",
        isShowing ? "opacity-100" : "opacity-0"
      )}
      onClick={handleClose}
    >
      <div
        className={clsx(
          "w-full max-w-lg rounded-xl bg-white shadow-2xl transition-all duration-300",
          isShowing ? "translate-y-0 opacity-100" : "-translate-y-5 opacity-0"
        )}
        onClick={(e) => e.stopPropagation()} // Prevent clicks inside the modal from closing it
      >
        <div className="flex items-center justify-between border-b border-gray-200 p-5">
          <h2 className="text-xl font-semibold text-gray-800">Upload New Radiograph</h2>
          <button
            className="text-2xl text-gray-400 hover:text-gray-700"
            onClick={handleClose}
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-4 rounded-md bg-red-100 p-3 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}

          <div className="mb-5">
            <label htmlFor="patientName" className="mb-2 block font-medium text-gray-700">
              Patient Name
            </label>
            <input
              type="text"
              id="patientName"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Enter patient name"
              disabled={isUploading}
              className="w-full rounded-md border border-gray-300 p-3 text-base shadow-sm transition duration-150 focus:border-[#4a6cf7] focus:outline-none focus:ring-2 focus:ring-[#4a6cf7]/30 disabled:bg-gray-100"
            />
          </div>

          <div className="mb-5">
            <label htmlFor="birthDate" className="mb-2 block font-medium text-gray-700">
              Birth Date
            </label>
            <input
              type="date"
              id="birthDate"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              disabled={isUploading}
              className="w-full rounded-md border border-gray-300 p-3 text-base shadow-sm transition duration-150 focus:border-[#4a6cf7] focus:outline-none focus:ring-2 focus:ring-[#4a6cf7]/30 disabled:bg-gray-100"
            />
          </div>


          <div className="mb-5">
            <label className="mb-2 block font-medium text-gray-700">Radiograph Image</label>
            <div className="relative">
              <input
                type="file"
                id="radiographImage"
                accept="image/*"
                onChange={handleFileChange}
                disabled={isUploading}
                className="absolute h-full w-full cursor-pointer opacity-0"
              />
              <label
                htmlFor="radiographImage"
                className="flex cursor-pointer justify-center rounded-md border-2 border-dashed border-gray-300 p-4 text-gray-500 transition-all hover:border-[#4a6cf7] hover:bg-gray-50 hover:text-[#4a6cf7]"
              >
                {selectedFile ? selectedFile.name : "Click to choose a file"}
              </label>
            </div>
          </div>

          {previewUrl && (
            <div className="mb-5">
              <h3 className="mb-2 text-base font-medium text-gray-700">Preview</h3>
              <img
                src={previewUrl}
                alt="Preview"
                className="max-h-52 w-full rounded-md border border-gray-200 object-contain"
              />
            </div>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              className="rounded-md border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-50"
              onClick={handleClose}
              disabled={isUploading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md border border-transparent bg-[#4a6cf7] px-4 py-2 font-medium text-white shadow-sm transition-colors hover:bg-[#3a5bd9] disabled:cursor-not-allowed disabled:bg-indigo-300"
              disabled={isUploading || !selectedFile || !patientName.trim() || !birthDate}
            >
              {isUploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default UploadModal