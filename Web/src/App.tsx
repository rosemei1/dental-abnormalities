import { useState } from "react";
import Header from "./components/header";
import RadiographList from "./components/radiograph-list";
import "./app.css";

function App() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const handleUploadSuccess = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (

    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-7xl">
        <Header onUploadSuccess={handleUploadSuccess} />
        <RadiographList refreshTrigger={refreshTrigger} />
      </div>
    </main>
  );
}

export default App;
