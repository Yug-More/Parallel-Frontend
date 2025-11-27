import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// keep your original styles
import "./index.css";

// load the new futuristic sharp theme
import "./theme.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
