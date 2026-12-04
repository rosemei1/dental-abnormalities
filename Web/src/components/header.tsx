import type React from "react"
import { useState } from "react"
import UploadModal from "./upload-modal"
import { uploadRadiograph } from "../api/radiograph"

interface HeaderProps {
  onUploadSuccess: () => void
}

const Header: React.FC<HeaderProps> = ({ onUploadSuccess }) => {
  const [isModalOpen, setIsModalOpen] = useState(false)

  const handleUpload = async (name: string, birthDate: string, file: File) => {
    await uploadRadiograph(file, name, birthDate)
    onUploadSuccess()
  }

  return (
    <header className="mb-6 rounded-xl bg-white p-5 px-6 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-5 md:flex-nowrap">
        <div className="logo-container">
          <h1 className="mb-2 text-[1.75rem] font-bold text-gray-800">
            Dental Abnormality Detection
          </h1>
          {/* If you had a paragraph, it would look like this: */}
          {/* <p className="text-base text-gray-600">Your subtitle here</p> */}
        </div>
        <div className="header-actions flex w-full gap-3 md:w-auto">
          <button
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#4a6cf7] px-5 py-3 font-semibold text-white transition-colors duration-200 hover:bg-[#3a5bd9] md:w-auto"
            onClick={() => setIsModalOpen(true)}
          >
            <span className="text-lg font-bold">+</span>
            Upload
          </button>
        </div>
      </div>

      <UploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpload={handleUpload}
      />
    </header>
  )
}

export default Header