import { createContext, useContext, useEffect, useState } from "react";
import { authAPI } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("homeocare_token"));
  const [doctor, setDoctor] = useState(() => {
    try {
      const saved = localStorage.getItem("homeocare_doctor");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("homeocare_token")));

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setDoctor(null);
    };
    window.addEventListener("homeocare:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("homeocare:unauthorized", handleUnauthorized);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    authAPI
      .getProfile()
      .then((res) => {
        if (!active) return;
        setDoctor(res.data.doctor);
        localStorage.setItem("homeocare_doctor", JSON.stringify(res.data.doctor));
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem("homeocare_token");
        localStorage.removeItem("homeocare_doctor");
        setToken(null);
        setDoctor(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const setSession = (accessToken, doctorObj) => {
    localStorage.setItem("homeocare_token", accessToken);
    localStorage.setItem("homeocare_doctor", JSON.stringify(doctorObj));
    setToken(accessToken);
    setDoctor(doctorObj);
  };

  const updateDoctorState = (doctorObj) => {
    localStorage.setItem("homeocare_doctor", JSON.stringify(doctorObj));
    setDoctor(doctorObj);
  };

  const logout = async () => {
    try {
      if (token) {
        await authAPI.logout();
      }
    } catch {
      // Proceed with local cleanup even if token already expired
    } finally {
      localStorage.removeItem("homeocare_token");
      localStorage.removeItem("homeocare_doctor");
      setToken(null);
      setDoctor(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        doctor,
        loading,
        isAuthenticated: Boolean(token),
        setSession,
        updateDoctorState,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

