import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AiChatWidget } from "./components/AiChatWidget";
import { AdminRoute } from "./components/AdminRoute";
import { Navbar } from "./components/Navbar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ScrollToTopButton } from "./components/ScrollToTopButton";
import { WhatsAppButton } from "./components/WhatsAppButton";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Account } from "./pages/Account";
import { Cart } from "./pages/Cart";
import { Home } from "./pages/Home";
import { Landing } from "./pages/Landing";
import { Listing } from "./pages/Listing";
import { Login } from "./pages/Login";
import { PcBuilder } from "./pages/PcBuilder";
import { ProductDetail } from "./pages/ProductDetail";
import { Register } from "./pages/Register";

function AppShell() {
  const location = useLocation();
  const isEntryScreen = location.pathname === "/";
  const isPcBuilder = location.pathname.startsWith("/arma-tu-pc");

  return (
    <div
      className={
        isEntryScreen
          ? "min-h-screen overflow-x-hidden bg-black text-[#F4F5F7]"
          : "min-h-screen overflow-x-hidden bg-white text-black"
      }
    >
      {!isEntryScreen && <Navbar />}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/shop" element={<Home />} />
        <Route path="/products" element={<Listing />} />
        <Route path="/catalog" element={<Listing />} />
        <Route path="/arma-tu-pc" element={<PcBuilder />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/cart" element={<Cart />} />
          <Route path="/account" element={<Account />} />
        </Route>

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!isEntryScreen && (
        <div
          className={`fixed right-3 z-50 flex flex-col items-end gap-2 sm:right-5 sm:gap-2.5 ${
            isPcBuilder ? "bottom-20 lg:bottom-5" : "bottom-4 sm:bottom-5"
          }`}
        >
          <ScrollToTopButton />
          <AiChatWidget />
          <WhatsAppButton />
        </div>
      )}
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <CartProvider>
          <AppShell />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
