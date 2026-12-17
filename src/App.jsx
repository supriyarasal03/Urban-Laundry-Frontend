import { Navigate, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import Home from "./pages/dashboard/Home.jsx";
import Services from "./pages/dashboard/Services.jsx";
import Items from "./pages/dashboard/Items.jsx";
import Prices from "./pages/dashboard/Prices.jsx";
import NewOrder from "./pages/dashboard/NewOrder.jsx";
import DryClean from "./pages/dashboard/DryClean.jsx";
import Profile from "./pages/dashboard/Profile.jsx";
import { isLoggedIn } from "./auth.js";
import Orders from "./pages/dashboard/Orders.jsx";
import DeletedOrders from "./pages/dashboard/DeletedOrders.jsx";
import Reports from "./pages/dashboard/Reports.jsx";
import ReportCustomers from "./pages/dashboard/ReportCustomers.jsx";
import Loss from "./pages/dashboard/Loss.jsx";

// Blocks the page if there is no token
function ProtectedRoute({ children }) {
  return isLoggedIn() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      >
        <Route index element={<Home />} />
        <Route path="services" element={<Services />} />
        <Route path="items" element={<Items />} />
        <Route path="prices" element={<Prices />} />
        <Route path="new-order" element={<NewOrder />} />
        <Route path="dry-clean" element={<DryClean />} />
        {/* key: each tab starts with its own fresh search and page number */}
        <Route path="orders" element={<Orders key="all" />} />
        <Route path="delayed-orders" element={<Orders key="delayed" delayed />} />
        <Route path="deleted-orders" element={<DeletedOrders />} />
        <Route path="loss" element={<Loss />} />
        <Route path="reports" element={<Reports />} />
        <Route path="reports/customers" element={<ReportCustomers />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}