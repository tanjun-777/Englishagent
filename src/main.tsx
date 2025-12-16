import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// 引入 TDesign React 19 适配器
import 'tdesign-react/es/_util/react-19-adapter';
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
